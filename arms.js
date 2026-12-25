'use strict';
/* Armas, mochila y armerias. Se carga despues de world.js y antes de game.js; usa sus funciones cuando ya existen. */
const ARMS = {
  puno: { n: 'Puños', d: 'Gratis y siempre a mano' },
  bate: { n: 'Bate', d: 'Tumba a cualquiera de un golpe', price: 60, melee: 1, hit: 3, reach: 2.2, cd: .5 },
  pistola: { n: 'Pistola', d: 'Siempre contigo, con munición ilimitada. También desde el coche', price: 0, inf: 1, hit: 1.5, cd: .27, clip: 12, range: 60, sp: .012, give: 36, box: 24, ammo: 40, car: 1, kick: .05 },
  escopeta: { n: 'Escopeta', d: 'Demoledora de cerca, inútil de lejos', price: 750, hit: 1, pel: 8, cd: .85, clip: 6, range: 24, sp: .1, give: 18, box: 12, ammo: 60, kick: .16 },
  subfusil: { n: 'Subfusil', d: 'Ráfagas rápidas. También desde el coche', price: 900, hit: 1, cd: .085, clip: 30, range: 52, sp: .04, auto: 1, give: 90, box: 60, ammo: 80, car: 1, kick: .03 },
  petardo: { n: 'Petardos', d: 'Mecha corta. Tíralos y aléjate', price: 45, thr: 1, cd: .8, give: 1, box: 1, ammo: 45 },
};
const ORD = Object.keys(ARMS), EXTRA = { botiquin: { n: 'Botiquín', d: 'Recupera toda la salud', price: 60 }, chaleco: { n: 'Chaleco', d: 'Para casi todo el daño hasta que se rompe', price: 200 } };
const ICON = {
  puno: '<path d="M14 26V15a4 4 0 0 1 8 0v-2a4 4 0 0 1 8 0v2a4 4 0 0 1 8 0v3a4 4 0 0 1 7 2v11c0 8-6 13-15 13S14 40 14 32Z"/><path d="M14 27h13a4 4 0 0 1 0 8h-6" class="l"/>',
  bate: '<path d="m9 46 4 4 26-21c5-4 9-9 12-15 2-4-3-8-7-6-6 3-11 7-15 12Z"/><path d="m16 40 5 5" class="l"/>',
  pistola: '<path d="M6 16h45v10H30l-2 7h-6l-4 15H7l5-22H6Z"/><path d="M34 20h13M24 27v4" class="l"/>',
  escopeta: '<path d="M2 32 16 24h42v5H40v4H22L8 42H2Z"/><path d="M27 26.500h27" class="l"/>',
  subfusil: '<path d="M4 20h9v-4h30v5h14v5H43v3h-6l3 17h-8l-4-17h-4l-3 12h-8l3-13-3-4H4Z"/><path d="M19 20h20" class="l"/>',
  petardo: '<path d="M20 22h20v30H20Z"/><path d="M20 29h20M20 45h20M30 22c0-8 10-4 10-13" class="l"/><circle cx="41" cy="8" r="4"/>',
  botiquin: '<path d="M8 18h12v-6h20v6h12v32H8Zm16 0h12v-2H24Z"/><path d="M30 26v16M22 34h16" class="l"/>',
  chaleco: '<path d="M14 8h9c1 6 13 6 14 0h9l2 14-5 6v24H17V28l-5-6Z"/><path d="M30 14v38M17 38h26" class="l"/>',
};
const icon = k => `<svg viewBox="0 0 60 60" aria-hidden="true">${ICON[k]}</svg>`;
const SHOPS_AT = [[-150, 262], [130, -330], [1262, 150], [-300, -430], [640, 420]]; // se ajustan a la acera al cargar
const armed = () => { const a = ARMS[G.w]; return !G.inside && a && (a.clip || a.thr) && (!P.car || a.car); };
function resetArms() { G.arms = { puno: { c: 0, r: 0 }, pistola: { c: 12, r: 0 } }; G.w = 'pistola'; G.kit = 0; G.vest = 0; }
function loadArms(s) { resetArms(); if (!s || typeof s !== 'object') return; for (const k of ORD) { const q = s.a && s.a[k]; if (q && typeof q === 'object') G.arms[k] = { c: clamp(q.c | 0, 0, 99), r: clamp(q.r | 0, 0, 999) }; } G.w = s.a && s.a.pistola && G.arms[s.w] ? s.w : 'pistola'; G.kit = clamp(s.k | 0, 0, 9); G.vest = clamp(+s.v || 0, 0, 100); }
const saveArms = () => ({ a: G.arms, w: G.w, k: G.kit, v: Math.round(G.vest) });
const count = k => { const s = G.arms[k]; return s ? s.c + s.r : 0; };

/* ---------- modelos: el canon apunta a -y (en la direccion del brazo) ---------- */
const GEO = {
  bate: [['c', .045, .4, .045, 0, -.12, 0, '#3a2414'], ['c', .085, .55, .085, 0, -.55, 0, '#c08a4a'], ['s', .085, .08, .085, 0, -.83, 0, '#c08a4a']],
  pistola: [['b', .045, .27, .06, 0, -.15, .05, '#23262b'], ['b', .04, .07, .15, 0, -.03, -.03, '#3a2a20'], ['b', .02, .06, .05, 0, -.11, -.01, '#111']],
  escopeta: [['c', .04, .62, .04, 0, -.45, .05, '#24272c'], ['c', .06, .22, .06, 0, -.42, .01, '#6b3f20'], ['b', .05, .42, .09, 0, .05, 0, '#6b3f20'], ['b', .05, .16, .08, 0, -.14, .03, '#24272c']],
  subfusil: [['b', .06, .36, .09, 0, -.16, .05, '#23262b'], ['c', .035, .16, .035, 0, -.4, .06, '#111'], ['b', .04, .07, .22, 0, -.18, -.08, '#15171a'], ['b', .04, .07, .15, 0, -.01, -.04, '#111'], ['b', .03, .22, .05, 0, .12, .05, '#111']],
  petardo: [['c', .08, .24, .08, 0, -.08, 0, '#d4202c'], ['c', .02, .1, .02, 0, -.24, 0, '#eee']],
};
const gunM = {}, armMats = new THREE.MeshLambertMaterial({ vertexColors: true });
for (const k in GEO) { const m = gunM[k] = new THREE.InstancedMesh(prims(GEO[k]), armMats, 24); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
const TN = 40, trG = new THREE.BufferGeometry(), trP = new Float32Array(TN * 6), trL = []; trG.setAttribute('position', new THREE.BufferAttribute(trP, 3)); const trM = new THREE.LineSegments(trG, new THREE.LineBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: .85, fog: false })); trM.frustumCulled = false; scene.add(trM);
const tracer = (x, y, z, a, b, c) => { trL.push([x, y, z, a, b, c, .07]); if (trL.length > TN) trL.shift(); };
const thrown = [], handM = new M4(), ammoLeft = k => ARMS[k].inf ? 1 : G.arms[k].r;
function gunAt(k, m) { const q = gunM[k]; if (q && q.count < 24) q.setMatrixAt(q.count++, m); }
function armsDraw() { for (const k in gunM) { gunM[k].visible = gunM[k].count > 0; gunM[k].instanceMatrix.needsUpdate = true; } trL.forEach((t, i) => trP.set(t.slice(0, 6), i * 6)); trG.setDrawRange(0, trL.length * 2); trG.attributes.position.needsUpdate = true; }
const armsClear = () => { for (const k in gunM) gunM[k].count = 0; for (const p of thrown) { handM.makeRotationX(G.t * 14); handM.setPosition(p.x, p.y, p.z); gunAt('petardo', handM); } };

/* ---------- disparo ---------- */
function boxHit(c, x, z, dx, dz, max) { // rayo contra la caja del coche, en su sistema local
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = x - c.x, rz = z - c.z, o = [rx * fx + rz * fz, -rx * fz + rz * fx], d = [dx * fx + dz * fz, -dx * fz + dz * fx], h = [c.T.L / 2, c.T.W / 2]; let a = 0, b = max;
  for (let i = 0; i < 2; i++) { if (Math.abs(d[i]) < 1e-6) { if (Math.abs(o[i]) > h[i]) return null; continue; } let p = (-h[i] - o[i]) / d[i], q = (h[i] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); if (a > b) return null; } return a;
}
function trace(x, z, yaw, range, skip) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), w = ray(x, z, x + dx * range, z + dz * range), r = { d: range * w, k: w < 1 ? 'muro' : '' };
  for (const p of mpBlancos()) { if (p.st === 'down') continue; const ex = p.x - x, ez = p.z - z, f = ex * dx + ez * dz; if (f > 0 && f < r.d && Math.abs(ex * dz - ez * dx) < .42) { r.d = f; r.k = 'ped'; r.o = p; } }
  for (const c of cars) { if (c === skip || Math.abs(c.x - x) > range + 6 || Math.abs(c.z - z) > range + 6) continue; const f = boxHit(c, x, z, dx, dz, r.d); if (f !== null && f < r.d) { r.d = f; r.k = 'coche'; r.o = c; } }
  r.x = x + dx * r.d; r.z = z + dz * r.d; return r;
}
function aimYaw(a) { // ayuda al apuntado: amplia en tactil y desde el coche, minima con raton
  let best = null, bs = 1e9; const cone = TOUCH ? .4 : P.car ? .2 : .055; for (const p of mpBlancos()) { if (p.st === 'down') continue; const dx = p.x - P.x, dz = p.z - P.z, d = hyp(dx, dz); if (d > a.range || d < .3) continue; const foe = p.st === 'cop' || p.st === 'fight', e = Math.abs(angDiff(Math.atan2(dx, dz), cam.yaw)); if (e > cone * (foe || !TOUCH ? 1 : .35)) continue; const s = e * 30 + d * .3 - (foe ? 8 : 0); if (s < bs && ray(P.x, P.z, p.x, p.z) === 1) { bs = s; best = Math.atan2(dx, dz); } }
  return best ?? cam.yaw;
}
const knockOut = (p, dx, dz, f) => { down(p, dx, dz, f); p.dead = 1; p.t = 22; p.hp = 9; };
function hitPed(p, n, dx, dz, mine, blunt) {
  if (p.net) return mpGolpe(p, n * 11, dx, dz);
  const head = !blunt && Math.random() < .16; p.hp -= head ? 9 : n; bleed(p.x, head ? 1.62 : rnd(1, 1.38), p.z, dx, dz, blunt ? 5 : head ? 20 : 12); p.hurtT = .35; p.fd = Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz > 0 ? -1 : 1; if (!blunt) { p.shot = 1; if (!p.cop) p.wound = 1; } if (p.hp <= 0) { knockOut(p, dx, dz, 3); if (mine && !p.cop && !p.nada) G.money += Math.round(rnd(5, 45)); } else if (!p.cop) { p.st = p.brave ? 'fight' : 'flee'; p.t = 9; p.fx = P.x; p.fz = P.z; } if (mine) crime(p.cop || p.hp <= 0 || p.dead ? 1 : .6, p.cop ? 'atacar a un agente' : blunt ? 'pegar a la gente' : 'disparar a la gente');
}
function blast(x, z, ajena) { // ajena: la ha provocado otro jugador
  if (!ajena) mpEvento('b', mpR(x), mpR(z)); const libre = ajena && (!RED.fuego || G.t < RED.escudo);
  SND.crash(1.6, x, z); shake = Math.max(shake, clamp(1.1 - hyp(x - P.x, z - P.z) / 40, 0, .9)); for (let i = 0; i < 30; i++) puff(x, rnd(.2, 1.4), z, { c: i % 3 ? [1, rnd(.4, .8), .15] : [.2, .18, .17], s: rnd(1, 2.2), gr: 3, l: rnd(.4, 1.3), sp: 6, vy: rnd(1, 6), a: .9 });
  let n = 0; for (const p of peds) { const d = hyp(p.x - x, p.z - z); if (p.st !== 'down' && d < 5.5 && ray(x, z, p.x, p.z) === 1) { p.shot = 1; bleed(p.x, 1.1, p.z, p.x - x, p.z - z, 10); knockOut(p, p.x - x, p.z - z, 6); n++; } } for (const c of cars) { const dx = c.x - x, dz = c.z - z, d = hyp(dx, dz) || 1; if (d < 7) { c.vx += dx / d * 5; c.vz += dz / d * 5; if (!libre || c !== P.car) hurtCar(c, 70 * (1 - d / 10)); } } if (!libre && hyp(P.x - x, P.z - z) < 5) hurt(P.car ? 10 : 45); scare(x, z, 55); if (!ajena) crime(.6 + n * .6, 'explosiones');
}
function reload() { const a = ARMS[G.w], s = G.arms[G.w]; if (!a.clip || G.rl > 0 || !ammoLeft(G.w) || s.c >= a.clip) return; G.rl = G.w === 'escopeta' ? 1.5 : 1.1; SND.click(); }
function attack(first) { // first: pulsacion nueva; si no, boton mantenido
  if (G.paused || over || P.st === 'down' || G.wcd > 0) return; const a = ARMS[G.w], s = G.arms[G.w]; if (!first && !a.auto) return;
  if (G.inside || !armed()) { if (P.car) { if (first && G.w !== 'puno') toastSmall('Desde el coche solo pistola o subfusil'); return; } if (a.melee && !G.inside) { G.wcd = a.cd; swing(a); } else if (first) punch(); return; }
  if (a.thr) { if (!s.r) return; s.r--; G.wcd = a.cd; P.aimT = .4; const y = cam.yaw; thrown.push({ x: P.x + Math.sin(y) * .5, z: P.z + Math.cos(y) * .5, y: 1.6, vx: Math.sin(y) * 13, vz: Math.cos(y) * 13, vy: 4.5, t: 1.7 }); if (!s.r) { delete G.arms.petardo; G.w = 'puno'; } return; }
  if (G.rl > 0) return; if (!s.c) { if (ammoLeft(G.w)) reload(); else if (first) { SND.click(); toastSmall('Sin munición: pásate por una armería'); } return; }
  s.c--; G.wcd = a.cd; P.aimT = .7; const y = aimYaw(a), drunk = G.drunk > 12 ? .08 : 0, ox = P.x + Math.sin(y) * .6 - Math.cos(y) * .25, oz = P.z + Math.cos(y) * .6 + Math.sin(y) * .25, oy = P.car ? 1.15 : P.y + 1.4; shake = Math.max(shake, a.kick); SND.shot(G.w, P.x, P.z); puff(ox, oy, oz, { c: [1, .85, .4], s: .45, gr: 0, l: .06, sp: 0, vy: 0, a: 1 });
  const dmg = new Map(); let tiro; for (let i = 0; i < (a.pel || 1); i++) { const ya = y + (Math.random() + Math.random() - 1) * (a.sp * (P.car ? 1.6 : 1) + drunk), h = trace(P.x, P.z, ya, a.range, P.car); tiro = h; tracer(ox, oy, oz, h.x, 1.2, h.z); if (h.o) { const q = dmg.get(h.o) || { n: 0, k: h.k }; q.n += a.hit; dmg.set(h.o, q); } if (h.k === 'coche') sparks(h.x, .9, h.z, 2); else if (h.k === 'muro') puff(h.x, 1.2, h.z, { c: [.8, .75, .68], s: .3, gr: 1.4, l: .4, a: .6 }); }
  for (const [o, q] of dmg) { if (q.k === 'ped') hitPed(o, q.n, Math.sin(y), Math.cos(y), 1); else if (o.net) hurtCar(o, q.n * 5, 1); else { hurtCar(o, q.n * 5); if (o.ai) { o.fast = 1.7; o.ghost = 5; } crime(o.cop ? .5 : .15, 'disparar a coches'); } }
  mpEvento('s', G.w, mpR(tiro.x), mpR(tiro.z)); scare(P.x, P.z, 45); if (peds.some(p => p.st !== 'down' && hyp(p.x - P.x, p.z - P.z) < 45)) crime(G.stars ? .03 : .22, 'disparos en la calle'); G.shot = G.t; P.kick = .16; if (!s.c && ammoLeft(G.w)) reload();
}
function swing(a) { P.punch = .34; let any = false; for (const p of mpBlancos()) { if (p.st === 'down') continue; const dx = p.x - P.x, dz = p.z - P.z; if (hyp(dx, dz) < a.reach && Math.abs(angDiff(Math.atan2(dx, dz), P.yaw)) < 1.1) { SND.punch(p.x, p.z); hitPed(p, a.hit, dx, dz, 1, 1); any = true; break; } } if (!any) for (const c of cars) if (hyp(c.x - P.x, c.z - P.z) < 2.9) { hurtCar(c, 9, 1); SND.crash(.35, c.x, c.z); sparks(c.x, 1, c.z, 3); if (!c.net) crime(.15, 'romper coches'); any = true; break; } if (any) scare(P.x, P.z, 16); }
function copShoot(p, dt, d) { // solo disparan con tres estrellas o si has disparado hace poco; maximo tres a la vez
  if (G.stars < 3 && !(G.stars > 1 && G.t - (G.shot ?? -99) < 12) || d > 24 || d < 1.6 || P.st === 'down' || over) return false; if (peds.filter(q => q.gun && q !== p).length >= 3 && !p.gun) return false; if (ray(p.x, p.z, P.x, P.z) < 1) { p.gun = 0; return false; }
  p.gun = 1; p.aimT = .5; p.gcd = (p.gcd ?? rnd(.6, 1.4)) - dt; if (p.gcd < 0) { p.gcd = rnd(1, 1.7); SND.shot('pistola', p.x, p.z); const v = P.car ? hyp(P.car.vx, P.car.vz) : P.v, ok = Math.random() < clamp(.62 - d * .014 - v * .025, .12, .6), m = ok ? 0 : rnd(-1.4, 1.4); tracer(p.x + Math.sin(p.yaw) * .6, 1.4, p.z + Math.cos(p.yaw) * .6, P.x + m, 1.2, P.z + m); if (ok) { if (P.car) { hurtCar(P.car, 5); hurt(P.car.T.moto ? 7 : 2); } else { hurt(8); P.hurtT = .3; P.fd = 1; bleed(P.x, P.y + 1.2, P.z, P.x - p.x, P.z - p.z, 6); } } } return true;
}
function armsStep(dt) {
  G.wcd = Math.max(0, (G.wcd || 0) - dt); P.aimT = Math.max(0, (P.aimT || 0) - dt); P.kick = Math.max(0, (P.kick || 0) - dt); P.hurtT = Math.max(0, (P.hurtT || 0) - dt); if (G.rl > 0 && (G.rl -= dt) <= 0) { const a = ARMS[G.w], s = G.arms[G.w]; if (a.clip) { const n = a.inf ? a.clip - s.c : Math.min(a.clip - s.c, s.r); s.c += n; if (!a.inf) s.r -= n; SND.click(); } } if (I.fire) attack(false); if (I.aim && armed()) P.aimT = Math.max(P.aimT, .15);
  for (let i = trL.length - 1; i >= 0; i--) if ((trL[i][6] -= dt) < 0) trL.splice(i, 1);
  for (let i = thrown.length - 1; i >= 0; i--) { const p = thrown[i], ox = p.x, oz = p.z; p.vy -= 13 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (ray(ox, oz, p.x, p.z) < 1) { p.x = ox; p.z = oz; p.vx *= -.3; p.vz *= -.3; } if (p.y < .1) { p.y = .1; p.vy *= -.35; p.vx *= .55; p.vz *= .55; } if (Math.random() < .6) puff(p.x, p.y + .2, p.z, { c: [1, .8, .3], s: .14, gr: 0, l: .25, a: 1 }); if ((p.t -= dt) < 0) { thrown.splice(i, 1); blast(p.x, p.z); } }
}
function setArm(k) { if (!G.arms[k] || k === G.w) return; G.w = k; G.rl = 0; G.wcd = .15; SND.click(); if (!$('inv').hidden) drawInv(); }
function cycle(d) { const L = ORD.filter(k => G.arms[k]); setArm(L[(L.indexOf(G.w) + d + L.length) % L.length]); }
function heal() { if (!G.kit) return toastSmall('No llevas botiquines'); if (P.hp >= 100) return toastSmall('Estás como una rosa'); G.kit--; P.hp = 100; SND.coin(); toastSmall('Como nuevo'); if (!$('inv').hidden) drawInv(); }

/* ---------- mochila y tienda ---------- */
const ammoTxt = k => { const a = ARMS[k], s = G.arms[k]; return a.inf ? `${s.c} / ∞` : a.clip ? `${s.c} / ${s.r}` : a.thr ? `${s.r}` : ''; };
function drawInv() {
  $('invg').innerHTML = ORD.map((k, i) => { const has = !!G.arms[k]; return `<button class="slot${k === G.w ? ' on' : ''}" data-k="${k}" ${has ? '' : 'disabled'}><kbd>${i + 1}</kbd>${icon(k)}<b>${ARMS[k].n}</b><span>${has ? ammoTxt(k) || (k === G.w ? 'En la mano' : 'Lista') : 'No la tienes'}</span></button>`; }).join('') + `<button class="slot" data-k="botiquin" ${G.kit ? '' : 'disabled'}><kbd>G</kbd>${icon('botiquin')}<b>Botiquín</b><span>${G.kit ? G.kit + (P.hp < 100 ? ', tocar para usar' : '') : 'Ninguno'}</span></button><div class="slot${G.vest > 0 ? '' : ' no'}">${icon('chaleco')}<b>Chaleco</b><span>${G.vest > 0 ? Math.ceil(G.vest) + ' %' : 'No llevas'}</span></div>`; const s = ARMS[G.w]; $('invt').textContent = `En la mano: ${s.n}. ${s.d}.`;
}
function drawShop(msg) {
  const row = (k, n, d, p, off, why) => `<li>${icon(k.split('+')[0])}<div><b>${n}</b><span>${d}</span></div><button data-b="${k}" ${off || G.money < p ? 'disabled' : ''}>${off ? why : p + ' €'}</button></li>`;
  $('shopm').textContent = Math.floor(G.money).toLocaleString('es-ES') + ' €'; $('shopt').textContent = msg || 'Marisa: «Aquí no se pregunta para qué. Se paga y se saluda»';
  $('shopl').innerHTML = ORD.slice(1).filter(k => !ARMS[k].inf).map(k => { const a = ARMS[k], has = G.arms[k]; if (a.thr) return row(k + '+', a.n, `${a.d}. Llevas ${count(k)}`, a.ammo, count(k) >= 12, 'Lleno'); return row(k, a.n, a.d + (a.give ? `. Incluye ${a.give} ${k === 'escopeta' ? 'cartuchos' : 'balas'}` : ''), a.price, has, 'Ya la tienes') + (has && a.box ? row(k + '+', `Munición de ${a.n.toLowerCase()}`, `${a.box} ${k === 'escopeta' ? 'cartuchos' : 'balas'}. Llevas ${count(k)}`, a.ammo, count(k) >= 400, 'Lleno') : ''); }).join('') + row('chaleco', 'Chaleco', EXTRA.chaleco.d, 200, G.vest >= 100, 'Puesto') + row('botiquin', 'Botiquín', `${EXTRA.botiquin.d}. Llevas ${G.kit}`, 60, G.kit >= 5, 'Lleno');
}
function buy(id) {
  const plus = id.endsWith('+'), k = id.replace('+', ''), a = ARMS[k], p = a ? plus ? a.ammo : a.price : EXTRA[k]?.price; if (a && a.inf) return; if (!p || G.money < p) return; let msg = '';
  if (k === 'chaleco') { if (G.vest >= 100) return; G.vest = 100; msg = 'Marisa: «Te hace tipazo»'; } else if (k === 'botiquin') { if (G.kit >= 5) return; G.kit++; msg = 'Marisa: «Tiritas no llevo»'; } else if (plus) { if (!a.thr && !G.arms[k]) return; (G.arms[k] = G.arms[k] || { c: 0, r: 0 }).r += a.box; msg = 'Marisa: «Que no se te mojen»'; } else { if (G.arms[k]) return; G.arms[k] = { c: a.clip || 0, r: Math.max(0, (a.give || 0) - (a.clip || 0)) }; G.w = k; msg = `Marisa: «${a.n}, buena elección»`; }
  G.money -= p; SND.coin(); drawShop(msg); save();
}
function panel(id, b) { if (b && (over || fading)) return; $(id).hidden = !b; G.paused = b; I.fire = I.aim = 0; if (b) { document.exitPointerLock?.(); id === 'inv' ? drawInv() : drawShop(); $(id).querySelector('.x').focus(); } else save(); }
const nearShop = () => SHOPS_AT.find(s => hyp(P.x - s[0], P.z - s[1]) < 2.8);
function openShop() { if (G.stars) return toastSmall('Marisa: «Con la policía ahí fuera está cerrado»'); panel('shop', true); }
function placeShops() { SHOPS_AT.forEach((s, i) => { const [x, z] = freeSpot(...s); SHOPS_AT[i] = [x, z]; const y = nearYaw(x, z), bx = x - Math.sin(y) * .9, bz = z - Math.cos(y) * .9; put([['p', .12, 3, .12, 0, 1.5, 0, '#22252a'], ['b', 2.7, .8, .14, 0, 3.1, 0, '#22252a']], bx, bz, y); for (const d of [0, PI]) board('ARMERÍA', '#e8590c', '#fff', 2.6, .7, bx + Math.sin(y + d) * .09, 3.1, bz + Math.cos(y + d) * .09, y + d); }); }
function wireArms() { $('invg').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.k === 'botiquin' ? heal() : setArm(b.dataset.k); }; $('shopl').onclick = e => { const b = e.target.closest('button'); if (b) buy(b.dataset.b); }; $('invx').onclick = () => panel('inv', false); $('shopx').onclick = () => panel('shop', false); $('bbag').onclick = () => { if (!G.paused) panel('inv', true); }; }
const xv = new V3();
function armsHud() { const a = ARMS[G.w], x = $('xh'); setT('wpn', a.n + (ammoTxt(G.w) ? '  ' + ammoTxt(G.w) : '') + (G.rl > 0 ? ' (recargando)' : '')); $('vest').firstChild.style.width = G.vest + '%'; $('vest').hidden = !(G.vest > 0); const on = armed() && a.clip && P.st !== 'down'; x.hidden = !on; if (!on) return; const y = aimYaw(a), h = trace(P.x, P.z, y, a.range, P.car); xv.set(h.x, 1.25, h.z).project(camera); if (xv.z > 1) { x.hidden = true; return; } x.style.transform = `translate(${(xv.x + 1) / 2 * innerWidth}px,${(1 - xv.y) / 2 * innerHeight}px)`; x.className = h.k === 'ped' || h.k === 'coche' ? 'hot' : ''; }
