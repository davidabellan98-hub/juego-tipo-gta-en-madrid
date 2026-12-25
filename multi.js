'use strict';
/* Partida con amigos: hasta tres jugadores en la misma ciudad, con la funcion "room" de la pagina.
   Cada pantalla mueve su propio trafico y sus peatones; entre jugadores viajan la posicion, el coche, los disparos y los golpes.
   Todo va en el estado de presencia de cada uno (nada de mensajes sueltos), asi que un paquete perdido no descuadra la partida.
   Lo que llega de fuera se trata como dato sin confianza: se comprueba, se acota y solo se pinta con textContent. */
const RED = { max: 3, col: ['#e4152b', '#2f8fff', '#22b455'], api: undefined, sala: null, code: '', nombre: '', t: 0, slot: 0, J: new Map(), ev: [], n: 0, fuego: true, reloj: 0, ult: '', bajas: 0, escudo: 0, agresor: null };
const mpNum = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, mpTxt = v => String(typeof v === 'string' ? v : '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14) || 'Alguien', mpR = (v, k = 100) => Math.round(v * k) / k;
const RED_ERR = { not_granted: 'No se ha podido conectar. Abre el juego con tu cuenta de Claude; si el juego no es tuyo, su dueño tiene que invitarte desde Compartir.', not_permitted: 'Tu invitación no permite entrar en partidas. Pide al dueño del juego que te invite otra vez desde Compartir.', limit_reached: 'Ahora mismo no caben más partidas. Prueba en un rato.', invalid_argument: 'Ese código no vale.' };
const mpOtros = () => [...RED.J.values()].filter(j => j.ok), mpHost = () => !!RED.sala && RED.slot === 0;

/* ---------- conexion ---------- */
async function mpApi() { if (RED.api !== undefined) return RED.api; let r = null; try { r = await window.claude?.use?.('room') || null; } catch { } return RED.api = r; }
function mpVestibulo(R, code) { // si las salas con nombre no estan disponibles: la sala comun, separada por codigo
  return { presence: p => R.presence(p), onPeers: (f, e) => R.onPeers(f, e), leave: () => R.presence(Object.fromEntries(['q', 'n', 't', 's', 'c', 'p', 'e', 'o', 'h', 'f', 'k'].map(k => [k, null]))) };
}
async function mpEntrar(code, crear) {
  if (RED.liado || RED.sala) return false; RED.liado = 1; mpDice('Conectando…'); mpPinta(); let S = null, off = null;
  try {
    const R = await Promise.race([mpApi(), new Promise(r => setTimeout(r, 20000, 'tarde'))]); if (R === 'tarde') { mpDice('La conexión está tardando. Prueba otra vez en un momento.'); return false; } if (!R) { mpDice(RED_ERR.not_granted); return false; }
    try { S = await R.join('canalla-' + code.toLowerCase()); } catch (e) { if (e?.code !== 'not_permitted') throw e; S = mpVestibulo(R, code); }
    RED.J.clear(); RED.code = code; let gente = []; off = S.onPeers(c => { gente = c.peers; if (RED.sala) mpGente(c); }, e => { if (RED.sala === S) { mpFuera(); mpDice(RED_ERR[e?.code] || 'Se ha cortado la conexión.'); toastSmall('Se ha cortado la partida con amigos'); } });
    await new Promise(r => setTimeout(r, 1800)); const L = gente.filter(p => !p.sameTab && p.presence?.q === code && typeof p.presence.t === 'number');
    if (L.length >= RED.max || !crear && !L.length) { off(); await S.leave(); RED.code = ''; mpDice(L.length ? 'Esa partida ya está completa: son tres como mucho.' : 'No hay nadie en la partida ' + code + '. Mira que el código esté bien.'); return false; }
    RED.sala = S; RED.off = off; RED.t = Math.max(Date.now(), ...L.map(p => mpNum(p.presence.t, 0, 9e15) + 1)); RED.ev = []; RED.ult = ''; RED.bajas = 0; RED.reloj = 0; RED.yo = gente.find(p => p.sameTab)?.peer; mpGente({ peers: gente }); mpEnvia(true); mpDice(''); return true;
  } catch (e) { off?.(); RED.code = ''; mpDice(RED_ERR[e?.code] || 'No se ha podido conectar. Prueba otra vez.'); return false; } finally { RED.liado = 0; mpPinta(); }
}
function mpFuera() { const S = RED.sala; if (!S) return; RED.sala = null; RED.off?.(); for (const j of RED.J.values()) mpQuita(j); RED.J.clear(); RED.code = ''; RED.slot = 0; RED.fuego = true; vestir(G.ropa || 0); Promise.resolve(S.leave()).catch(() => { }); mpPinta(); }
function mpQuita(j) { mpSuelta(j); j.tag?.remove(); }
function mpGente(c) {
  const vivos = new Set(); for (const p of c.peers) { if (p.sameTab) { RED.yo = p.peer; continue; } if (p.kind !== 'viewer' || p.presence?.q !== RED.code || typeof p.presence.t !== 'number') continue; vivos.add(p.peer); let j = RED.J.get(p.peer); if (!j) { if (RED.J.size > 8) continue; RED.J.set(p.peer, j = mpNuevo(p.peer)); } if (j.pr !== p.presence) { j.pr = p.presence; mpLee(j, p.presence); } }
  for (const [k, j] of RED.J) if (!vivos.has(k)) { mpQuita(j); RED.J.delete(k); if (j.ok) toastSmall(j.n + ' ha salido de la partida'); }
  const orden = [[RED.t, RED.yo || '~', null], ...[...RED.J.values()].map(j => [j.t, j.peer, j])].sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)); orden.forEach((o, i) => { if (o[2]) { const j = o[2], ok = i < RED.max; if (ok && !j.ok) toastSmall(j.n + ' ha entrado en la partida'); j.ok = ok; if (j.slot !== i) { j.slot = i; j.look = ''; } if (i === 0) { RED.fuego = j.f; RED.hora = j.hora; } } else RED.slot = i; });
  if (RED.slot >= RED.max) { mpFuera(); mpDice('Esa partida ya está completa: son tres como mucho.'); return; } mpTraje(); mpPinta();
}
const mpTraje = () => { if (!G.ropa) PLAYER.top = RED.sala ? RED.col[RED.slot] : PLAYER.top; };
const mpNuevo = peer => ({ peer, ok: false, slot: 1, last: -1, at: 0, t: 0, n: '', f: true, car: null, h: { net: 1, x: 0, y: 0, z: 0, yaw: 0, v: 0, st: 'walk', ph: 0, id: rnd(.05, .95), w: 'pistola', hp: 100, c: PLAYER, fall: 0, fd: 1 }, s: null });

/* ---------- lo que se envia ---------- */
const mpEvento = (...a) => { if (!RED.sala) return; RED.ev.push([++RED.n, ...a]); RED.ev.at(-1).hasta = performance.now() + 1800; if (RED.ev.length > 30) RED.ev.shift(); };
function mpEstado() {
  const c = P.car, m = c || P, st = !G.on ? 5 : c ? c.net ? 4 : 3 : P.st === 'down' ? 1 : P.st === 'dance' ? 2 : 0, quieto = G.paused && !(c && c.net), now = performance.now(); RED.ev = RED.ev.filter(e => e.hasta > now);
  const o = { q: RED.code, n: RED.nombre, t: RED.t, o: G.ropa || 0, k: RED.bajas, e: RED.ev.map(e => [...e]), s: [mpR(m.x), mpR(P.y), mpR(m.z), mpR(m.yaw % (2 * PI), 1000), quieto ? 0 : mpR(c ? c.vx : Math.sin(P.md ?? P.yaw) * P.v), quieto ? 0 : mpR(c ? c.vz : Math.cos(P.md ?? P.yaw) * P.v), st, P.aimT > 0 ? 1 : 0, P.punch > 0 ? 1 : 0, G.w, G.inside ? G.room : '', Math.round(P.hp), G.paused || document.hidden ? 1 : 0] };
  o.c = st === 3 ? [c.type, c.col, Math.round(c.hp), c.burnt ? 1 : 0, c.siren ? 1 : 0, mpR(c.st)] : null; o.p = st === 4 ? c.net : null; o.h = mpHost() ? mpR(G.time, 50) : null; o.f = mpHost() ? RED.fuego : null; return o;
}
function mpEnvia(ya) { if (!RED.sala) return; const o = mpEstado(), s = JSON.stringify(o); if (s === RED.ult && !ya) return; RED.ult = s; Promise.resolve(RED.sala.presence(o)).catch(() => { }); }

/* ---------- lo que llega ---------- */
function mpLee(j, p) {
  j.n = mpTxt(p.n); j.t = mpNum(p.t, 0, 9e15); j.k = mpNum(p.k, 0, 999) | 0; j.f = p.f !== false; j.hora = typeof p.h === 'number' ? mpNum(p.h, 0, 24) : null; const o = mpNum(p.o, 0, OUT.length - 1) | 0; if (j.o !== o) { j.o = o; j.look = ''; }
  const a = Array.isArray(p.s) ? p.s : []; j.s = { x: mpNum(a[0], W.x0, W.x1), y: mpNum(a[1], -5, 60), z: mpNum(a[2], W.z0, W.z1), yaw: mpNum(a[3], -7, 7), vx: mpNum(a[4], -90, 90), vz: mpNum(a[5], -90, 90), st: a.length ? mpNum(a[6], 0, 5) | 0 : 5, aim: a[7] === 1, pun: a[8] === 1, w: Object.hasOwn(ARMS, a[9]) ? a[9] : 'puno', room: ['gunilla', 'casino', 'casa'].includes(a[10]) ? a[10] : '', hp: mpNum(a[11], 0, 100, 100), pausa: a[12] === 1, con: typeof p.p === 'string' ? p.p : null }; j.at = performance.now();
  const c = Array.isArray(p.c) && j.s.st === 3 && Object.hasOwn(TYPES, p.c[0]) ? p.c : null; j.s.c = c && { type: c[0], col: /^#[0-9a-f]{3,6}$/i.test(c[1]) ? c[1] : '#8d9299', hp: mpNum(c[2], -99, 100, 100), burnt: c[3] === 1, siren: c[4] === 1, st: mpNum(c[5], -1, 1) };
  if (Array.isArray(p.e)) { const L = p.e.filter(e => Array.isArray(e) && typeof e[0] === 'number').slice(0, 30), nuevo = j.last < 0; for (const e of L) if (e[0] > j.last) { j.last = e[0]; if (!nuevo && j.ok && G.on) mpPasa(j, e); } if (nuevo) j.last = Math.max(0, j.last); }
}
function mpPasa(j, [, k, a, b, c, d]) {
  const h = j.h, fuera = !G.inside && !j.s.room;
  if (k === 's' && fuera && Object.hasOwn(ARMS, a)) { const x = mpNum(b, W.x0, W.x1), z = mpNum(c, W.z0, W.z1), o = j.car || h; if (hyp(x - o.x, z - o.z) > 90) return; const y = Math.atan2(x - o.x, z - o.z), ox = o.x + Math.sin(y) * .7, oz = o.z + Math.cos(y) * .7, oy = j.car ? 1.15 : h.y + 1.4; tracer(ox, oy, oz, x, 1.2, z); puff(ox, oy, oz, { c: [1, .85, .4], s: .45, gr: 0, l: .06, sp: 0, vy: 0, a: 1 }); h.kick = .16; h.aimT = .6; SND.shot(a, o.x, o.z); scare(o.x, o.z, 45); }
  else if (k === 'h' && a === RED.yo && fuera && RED.fuego && !over && G.t > RED.escudo && !P.car && P.st !== 'down') { const n = mpNum(b, 0, 60), dx = mpNum(c, -1, 1), dz = mpNum(d, -1, 1); RED.agresor = { j, t: G.t }; P.hurtT = .3; P.fd = Math.sin(P.yaw) * dx + Math.cos(P.yaw) * dz > 0 ? -1 : 1; bleed(P.x, P.y + 1.2, P.z, dx, dz, 8); SND.punch(P.x, P.z); hurt(n); mpBaja(); }
  else if (k === 'c' && a === RED.yo && RED.fuego && P.car && !P.car.net && G.t > RED.escudo) { RED.agresor = { j, t: G.t }; hurtCar(P.car, mpNum(b, 0, 60)); sparks(P.car.x, .9, P.car.z, 3); }
  else if (k === 'b' && fuera) { const x = mpNum(a, W.x0, W.x1), z = mpNum(b, W.z0, W.z1); if (hyp(x - P.x, z - P.z) < 260) { RED.agresor = { j, t: G.t }; blast(x, z, 1); mpBaja(); } }
  else if (k === 'x' && P.car && P.car.net === j.peer) { P.car = null; hurt(150); }
  else if (k === 'k' && a === RED.yo) { RED.bajas++; toastSmall('Has tumbado a ' + j.n); SND.coin(); }
}
function mpBaja() { const g = RED.agresor; if (P.hp <= 0 && g && G.t - g.t < 6 && RED.J.has(g.j.peer)) { mpEvento('k', g.j.peer); toastSmall(g.j.n + ' te ha tumbado'); RED.agresor = null; } }

/* ---------- lo que usa el resto del juego ---------- */
const mpBlancos = () => RED.sala && RED.fuego && !G.inside ? [...peds, ...mpOtros().filter(j => j.s && !j.s.room && (j.s.st === 0 || j.s.st === 2)).map(j => j.h)] : peds; // a quien se puede dar
const mpDe = h => mpOtros().find(j => j.h === h), mpDuen = c => RED.J.get(c.net);
function mpGolpe(h, n, dx, dz) { const j = mpDe(h), l = hyp(dx, dz) || 1; if (!j) return; h.hurtT = .35; h.fd = Math.sin(h.yaw) * dx + Math.cos(h.yaw) * dz > 0 ? -1 : 1; bleed(h.x, h.y + 1.2, h.z, dx, dz, 10); mpEvento('h', j.peer, Math.min(60, Math.round(n)), mpR(dx / l), mpR(dz / l)); }
function mpGolpeCoche(c, n) { if (RED.fuego && RED.J.has(c.net)) mpEvento('c', c.net, Math.min(60, Math.round(n))); }
function mpSubir(c) { if (hyp(c.vx, c.vz) > 4) return toastSmall('Espera a que frene'); P.car = c; P.st = 'walk'; P.v = 0; cam.idle = 9; exoDoor(c); SND.door(); toastSmall('Vas con ' + (mpDuen(c)?.n || 'tu amigo')); }
function mpSuelta(j) { // el coche del amigo se queda aparcado; si ibas dentro, pasas al volante
  const c = j.car; j.car = null; if (!c) return; c.net = 0; c.keep = 0; c.vx = c.vz = c.yr = c.vf = 0; if (c.burnt) { c.dead = 14; if (P.car === c) P.car = null; return; } if (P.car === c) { c.parked = 0; toastSmall('Ahora conduces tú'); } else { c.parked = 1; c.left = G.t; }
}
function mpIrCon(j) { if (!j.s || j.s.st === 5) return toastSmall(j.n + ' aún no ha empezado'); if (over || G.job && G.job.safe) return; if (G.inside) return toastSmall('Sal antes a la calle'); if (G.stars) return toastSmall('Con la policía detrás no puedes'); if (P.car) { if (hyp(P.car.vx, P.car.vz) > 4) return toastSmall('Para antes el coche'); if (!P.car.net) { P.car.parked = 1; P.car.left = G.t; } P.car = null; } const q = mpSitio(j); tp(q[0] + 1.6, q[1] + 1.6); P.st = 'walk'; P.v = 0; cam.d = 1; if (j.car && hyp(j.car.vx, j.car.vz) < 4) mpSubir(j.car); }
const mpSitio = j => j.s.room ? PL[j.s.room] : j.car ? [j.car.x, j.car.z] : j.s.st === 4 && RED.J.get(j.s.con)?.car ? [RED.J.get(j.s.con).car.x, RED.J.get(j.s.con).car.z] : j.s.st === 4 ? [j.s.x, j.s.z] : [j.h.x, j.h.z];
const mpIconos = () => mpOtros().filter(j => j.s && j.s.st !== 5).map(j => [...mpSitio(j), RED.col[j.slot], j.n[0].toUpperCase(), 1]);

/* ---------- cada fotograma ---------- */
function mpStep(dt) {
  if (!RED.sala) return; if ((RED.reloj -= dt) <= 0) { RED.reloj = .075; mpTraje(); mpEnvia(); } if (!G.on) return;
  if (RED.eraOver && !over) RED.escudo = G.t + 4; RED.eraOver = over; if (!mpHost() && typeof RED.hora === 'number') { const d = (RED.hora - G.time + 36) % 24 - 12; G.time = (G.time + (Math.abs(d) > .5 ? d : d * Math.min(1, dt)) + 24) % 24; }
  const now = performance.now(); for (const j of mpOtros()) {
    const s = j.s, h = j.h; if (!s) continue; if (j.look !== j.slot + '-' + j.o) { j.look = j.slot + '-' + j.o; h.c = { ...(PLAYER0 || PLAYER), ...OUT[j.o][1] }; if (h.c.in === null) delete h.c.in; if (!j.o) h.c.top = RED.col[j.slot]; }
    const e = Math.min(.3, (now - j.at) / 1000), x = s.x + s.vx * e, z = s.z + s.vz * e, k = 1 - Math.exp(-(s.st === 3 ? 13 : 15) * dt);
    if (s.st === 3 && s.c) {
      let c = j.car; if (c && c.type !== s.c.type) { mpSuelta(j); c = null; } if (!c) { for (let i = cars.length - 1; i >= 0; i--) { const q = cars[i]; if (!q.net && q !== P.car && q.type === s.c.type && q.col === s.c.col && !q.ai && hyp(q.x - x, q.z - z) < 8) { q.gone = 1; cars.splice(i, 1); } } c = j.car = newCar(s.c.type, x, z, s.yaw, { col: s.c.col, keep: 1, net: j.peer }); } c.gone = 0; if (!cars.includes(c)) cars.push(c);
      if (hyp(c.x - x, c.z - z) > 18) { c.x = x; c.z = z; c.yaw = s.yaw; } else { c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.yaw += angDiff(s.yaw, c.yaw) * k; } c.vx = s.vx; c.vz = s.vz; c.yr = 0; c.vf = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); c.spin += c.vf * dt / .33; c.st += (s.c.st - c.st) * k; c.hp = s.c.hp; c.siren = s.c.siren; c.col = s.c.col; c.burnt = s.c.burnt ? 1 : 0; c.fuse = 0; h.x = c.x; h.z = c.z; h.y = 0;
      if (P.car === c) { P.x = c.x; P.z = c.z; if (c.hp < 45 && Math.random() < .2) puff(c.x + Math.sin(c.yaw) * 1.6, 1, c.z + Math.cos(c.yaw) * 1.6, { c: [.3, .3, .32], s: .5, gr: 1.6, l: 1.1, vy: 1.8, a: .5 }); }
    } else {
      if (j.car) { const c = j.car; h.x = s.x; h.z = s.z; c.burnt = c.burnt || s.st === 1 && c.hp <= 0 ? 1 : 0; mpSuelta(j); }
      const lejos = hyp(h.x - x, h.z - z) > 12 || j.sala !== s.room; if (lejos) { h.x = x; h.z = z; h.y = s.y; } else { h.x += (x - h.x) * k; h.z += (z - h.z) * k; h.y += (s.y - h.y) * k; } j.sala = s.room; h.yaw += angDiff(s.yaw, h.yaw) * k; const v = hyp(s.vx, s.vz), at = v > .3 && Math.cos(angDiff(Math.atan2(s.vx, s.vz), h.yaw)) < -.1 ? -1 : 1; h.v = v; h.ph += gait(v) * dt * at;
      h.st = s.st === 1 ? 'down' : s.st === 2 ? 'dance' : 'walk'; h.fall = s.st === 1 ? Math.min(1, h.fall + dt * 3) : 0; h.aimT = s.aim ? .3 : Math.max(0, (h.aimT || 0) - dt); if (s.pun && !j.pun) h.punch = .34; j.pun = s.pun; h.w = s.w;
    }
    h.punch = Math.max(0, (h.punch || 0) - dt); h.kick = Math.max(0, (h.kick || 0) - dt); h.hurtT = Math.max(0, (h.hurtT || 0) - dt); h.o = h.o || rnd(3);
  }
}
function mpDraw(t, beat) { if (RED.sala) for (const j of mpOtros()) if (j.s && j.s.st < 3 && j.s.room === (G.inside ? G.room : '')) drawH(j.h, t, beat); }
function mpJinetes() { if (RED.sala) for (const j of mpOtros()) if (j.s && !j.s.room) { if (j.s.st === 3 && j.car && j.car.T.moto && !j.car.burnt) motoJinete(j.h, j.car); else if (j.s.st === 4 && j.s.con === RED.yo && P.car && P.car.T.moto) { j.h.x = P.x; j.h.z = P.z; motoJinete(j.h, P.car, 1); } } }
const mpV = new THREE.Vector3();
function mpTags() { // nombre y vida encima de cada amigo
  for (const j of RED.J.values()) {
    let e = j.tag; if (!e) { e = j.tag = document.createElement('div'); e.className = 'tag'; e.append(document.createElement('b'), document.createElement('i')); $('tags').append(e); } const s = j.s, d = s ? hyp(j.h.x - P.x, j.h.z - P.z) : 1e9; let ver = RED.sala && j.ok && s && s.st < 4 && !G.paused && G.on && s.room === (G.inside ? G.room : '') && d < 220 && !(P.car && P.car === j.car);
    if (ver) { mpV.set(j.h.x, j.car ? j.car.T.H + .75 : j.h.y + (j.h.st === 'down' ? .9 : 2.1), j.h.z).project(camera); ver = mpV.z < 1 && Math.abs(mpV.x) < 1.05 && Math.abs(mpV.y) < 1.05; }
    e.hidden = !ver; if (!ver) continue; e.style.transform = `translate(${(mpV.x + 1) / 2 * innerWidth}px,${(1 - mpV.y) / 2 * innerHeight}px) translate(-50%,-100%)`; const tx = j.n + (s.pausa ? ' (en pausa)' : d > 30 ? ' · ' + Math.round(d / 5) * 5 + ' m' : ''); if (e.tx !== tx) { e.tx = tx; e.firstChild.textContent = tx; } e.lastChild.style.cssText = `width:${Math.max(4, s.hp * .56)}px;background:${RED.col[j.slot]}`;
  }
}

/* ---------- panel ---------- */
const mpDice = t => { $('mpt').textContent = t; }, mpDonde = j => !j.s || j.s.st === 5 ? 'En la portada' : j.s.pausa ? 'En pausa' : j.s.room ? 'En ' + LBL[j.s.room] : j.s.st === 3 ? 'Conduciendo' : j.s.st === 4 ? 'De copiloto' : 'A pie';
function mpPinta() {
  if ($('multi').hidden) return; const on = !!RED.sala; $('mpoff').hidden = on; $('mpon').hidden = !on; for (const k of ['mpc', 'mpj']) $(k).disabled = !!RED.liado; if (!on) return; $('mpcode').textContent = RED.code; $('mpgo').textContent = G.on ? 'Seguir jugando' : 'Jugar'; $('mpgo').disabled = !G.on && $('play').disabled;
  const sig = JSON.stringify([RED.nombre, RED.slot, RED.bajas, G.on, RED.fuego, mpOtros().map(j => [j.peer, j.n, j.slot, j.k, mpDonde(j)])]); if (RED.sig === sig && $('mpl').firstChild) return; RED.sig = sig; // sin cambios no se rehace la lista: un clic a medias no se pierde
  const fila = (n, d, c, j) => { const li = document.createElement('li'), a = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = n; b.style.borderColor = c; s.textContent = d; a.append(b, s); li.append(a); if (j && G.on) { const q = document.createElement('button'); q.textContent = 'Ir a su lado'; q.dataset.p = j.peer; li.append(q); } return li; }, tum = k => k ? ` · ${k} tumbado${k > 1 ? 's' : ''}` : '';
  const foc = document.activeElement?.dataset?.p; $('mpl').replaceChildren(fila(RED.nombre + ' (tú)', (mpHost() ? 'Has creado la partida' : 'Dentro') + tum(RED.bajas), RED.col[RED.slot]), ...mpOtros().sort((a, b) => a.slot - b.slot).map(j => fila(j.n, mpDonde(j) + tum(j.k), RED.col[j.slot], j))); if (foc) [...$('mpl').querySelectorAll('button')].find(b => b.dataset.p === foc)?.focus();
  $('mpfal').textContent = mpOtros().length + 1 < RED.max ? `Queda${RED.max - 1 - mpOtros().length > 1 ? 'n' : ''} ${RED.max - 1 - mpOtros().length} sitio${RED.max - 1 - mpOtros().length > 1 ? 's' : ''}. Pasa el código a quien falte.` : 'Partida completa.'; $('mpf').textContent = 'Fuego entre amigos: ' + (RED.fuego ? 'sí' : 'no'); $('mpf').disabled = !mpHost();
}
function mpOpen(b) { if (b && (over || fading)) return; $('multi').hidden = !b; if (G.on) G.paused = b; I.fire = I.aim = 0; if (b) { document.exitPointerLock?.(); mpApi(); mpPinta(); (RED.sala ? $('mpgo') : $('mpn')).focus({ preventScroll: true }); } }
function wireMulti() {
  vestir(0);   try { $('mpn').value = localStorage.getItem(KEY + '-nombre') || ''; } catch { } const nom = () => { RED.nombre = mpTxt($('mpn').value); if (RED.nombre === 'Alguien') { mpDice('Pon antes tu nombre.'); $('mpn').focus(); return false; } try { localStorage.setItem(KEY + '-nombre', RED.nombre); } catch { } return true; };
  const crea = () => { if (nom()) mpEntrar(Array.from(crypto.getRandomValues(new Uint8Array(4)), v => 'ABCDEFGHJKLMNPRSTUVWXYZ23456789'[v % 31]).join(''), true); }, une = () => { const c = $('mpk').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!nom()) return; if (c.length !== 4) return mpDice('El código tiene cuatro letras o números.'); mpEntrar(c, false); };
  $('mpc').onclick = crea; $('mpj').onclick = une; $('mpk').onkeydown = e => { if (e.key === 'Enter') une(); }; $('mpx').onclick = () => mpOpen(false); $('mps').onclick = () => { mpFuera(); mpDice('Has salido de la partida.'); }; $('mpf').onclick = () => { RED.fuego = !RED.fuego; mpEnvia(); mpPinta(); }; $('mpgo').onclick = () => { mpOpen(false); if (!G.on) start(); };
  $('mpl').onclick = e => { const j = RED.J.get(e.target.dataset?.p); if (j) { mpOpen(false); mpIrCon(j); } }; $('amigos').onclick = () => mpOpen(true); $('mam').onclick = () => { menu(false); mpOpen(true); }; $('multi').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') mpOpen(false); });
  document.addEventListener('visibilitychange', () => { if (RED.sala) mpEnvia(); }); setInterval(() => { if (RED.sala && !$('multi').hidden) mpPinta(); }, 1000);
}
