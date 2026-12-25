'use strict';
/* Ferrari 488 GTB y Lamborghini Aventador: modelo detallado de cerca, sencillo de lejos, puertas, luces y conductor.
   Los modelos salen de coches/ferrari.py y coches/lambo.py y viajan en coches.json, que se carga sin parar el juego. */
const EXO = { on: false, m: {}, pool: { ferrari: [], lambo: [] }, n: {}, mats: null };
const EXO_T = {
  ferrari: { nom: 'Ferrari 488 GTB', L: 4.57, W: 1.95, H: 1.21, vm: 66, acc: 19.5, grip: 9.6, wb: 2.65, exo: 1, cab: [-1.5, -.8, .15, 1.05], cols: ['#a80808', '#a80808', '#a80808', '#f0b400', '#0c0c0e', '#e9e9e6', '#0d2f6e'] },
  lambo: { nom: 'Lamborghini Aventador', L: 4.78, W: 2.03, H: 1.14, vm: 68, acc: 20.5, grip: 9.4, wb: 2.7, exo: 1, cab: [-1.5, -.8, .15, 1.05], cols: ['#f06a00', '#f2c200', '#62b000', '#e9e9e6', '#101113', '#5a1a8c'] },
};
/* sitios fijos donde siempre hay uno aparcado */
const EXO_S = [{ t: 'ferrari', at: [-52, -46], col: '#a80808' }, { t: 'lambo', at: 'casino', col: '#f06a00' }, { t: 'lambo', at: 'gunilla', col: '#62b000' }, { t: 'ferrari', at: 'neptuno', col: '#f0b400' }];

async function exoLoad() {
  const r = await fetch('coches.json'); if (!r.ok) throw new Error('coches.json ' + r.status); const L = await r.json();
  const b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  for (const c of L) {
    const g = {}; for (const k in c.grupos) {
      g[k] = {}; for (const cl in c.grupos[k]) {
        const d = c.grupos[k][cl], G = new THREE.BufferGeometry(), q = new Int16Array(b64(d.p)), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 8000;
        G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(b64(d.m)), 3, true)); const ix = b64(d.i); G.setIndex(new THREE.BufferAttribute(d.g === 4 ? new Uint32Array(ix) : new Uint16Array(ix), 1));
        if (d.c) { const s = new Uint8Array(b64(d.c)), n = s.length / 6, col = new Uint8Array(n * 3), rm = new Uint8Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { col[i * 3 + j] = s[i * 6 + j]; rm[i * 3 + j] = s[i * 6 + 3 + j]; } G.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); G.setAttribute('rm', new THREE.BufferAttribute(rm, 3, true)); }
        g[k][cl] = G;
      }
    }
    EXO.m[c.nombre] = { g, ejes: c.ejes, piv: c.pivotes };
  }
  exoMats(); EXO.on = true;
}
/* reflejos: una calle inventada, de día y de noche */
function exoEnv(dark) {
  const c = cv(512, 256, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h / 2); if (dark) { k.addColorStop(0, '#05070f'); k.addColorStop(1, '#2a2440'); } else { k.addColorStop(0, '#5f97d8'); k.addColorStop(.4, '#c4daee'); k.addColorStop(.6, '#f2f1ea'); k.addColorStop(.8, '#cfc3ae'); k.addColorStop(1, '#a89a86'); } g.fillStyle = k; g.fillRect(0, 0, w, h / 2); g.fillStyle = dark ? '#0d0c10' : '#55524f'; g.fillRect(0, h / 2, w, h / 2);
    if (!dark) { const k = g.createLinearGradient(0, h / 2, 0, h); k.addColorStop(0, '#a89a86'); k.addColorStop(.4, '#6a655f'); k.addColorStop(1, '#3c3a39'); g.fillStyle = k; g.fillRect(0, h / 2, w, h / 2); }
    let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; if (dark) for (let x = 0; x < w;) { const b = 16 + R() * 30, t = 22 + R() * 34; g.fillStyle = '#16131c'; g.fillRect(x, h / 2 - t, b, t); for (let i = 3; i < b - 4; i += 7) for (let j = 5; j < t - 4; j += 9) { g.fillStyle = R() < .45 ? '#ffd890' : '#0b0a10'; g.fillRect(x + i, h / 2 - t + j, 3.4, 5); } x += b; }
    if (dark) for (let x = 12; x < w; x += 40) { const q = g.createRadialGradient(x, 96, 0, x, 96, 9); q.addColorStop(0, '#fff2d0'); q.addColorStop(.35, '#ffcf80'); q.addColorStop(1, '#ffcf8000'); g.fillStyle = q; g.fillRect(x - 9, 87, 18, 18); }
    else { const q = g.createRadialGradient(150, 46, 0, 150, 46, 34); q.addColorStop(0, '#fff'); q.addColorStop(.3, '#fffbe8'); q.addColorStop(1, '#fffbe800'); g.fillStyle = q; g.fillRect(110, 6, 80, 80); }
  });
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding; const p = new THREE.PMREMGenerator(renderer), e = p.fromEquirectangular(t).texture; t.dispose(); p.dispose(); return e;
}
function exoMats() {
  const day = exoEnv(false), dark = exoEnv(true), std = o => new THREE.MeshStandardMaterial({ envMap: day, ...o });
  const S = std({ vertexColors: true, roughness: 1, metalness: 1 });
  S.onBeforeCompile = s => {   // brillo, metal y luz propia por vértice
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rm;varying vec3 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm=rm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRm;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(.06,vRm.x);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRm.y;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.3,1.,vRm.y);material.specularF90=mix(.2,1.,vRm.y);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vRm.z*1.4;');
  };
  EXO.mats = {
    S, day, dark, V: std({ color: '#04070a', roughness: .04, metalness: .1, transparent: true, opacity: .55, depthWrite: false }), C: std({ color: '#dfe8ee', roughness: .03, transparent: true, opacity: .16, depthWrite: false }),
    F: [new THREE.MeshBasicMaterial({ color: '#8b9096' }), new THREE.MeshBasicMaterial({ color: '#fffaf0' })], R: ['#5a0606', '#c40f0b', '#ff3a26'].map(c => new THREE.MeshBasicMaterial({ color: c })),
    halo: new THREE.SpriteMaterial({ map: tex(cv(64, 64, g => { const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fffaf0'); k.addColorStop(.12, '#fff2d0'); k.addColorStop(.3, '#6b6350'); k.addColorStop(.6, '#1c1a14'); k.addColorStop(1, '#000'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }), false), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }),
    sh: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), burnt: new THREE.MeshLambertMaterial({ color: '#14110f' }),
  };
}
const exoPaint = () => TOUCH ? new THREE.MeshStandardMaterial({ metalness: .25, roughness: .26, envMap: EXO.mats.day }) : new THREE.MeshPhysicalMaterial({ metalness: .3, roughness: .42, clearcoat: 1, clearcoatRoughness: .09, envMap: EXO.mats.day });
/* figura sentada al volante */
function exoDriver(c, yo, y0) {
  const q = [], limb = (a, b, r, col, r2 = r) => { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), 9); g.deleteAttribute('uv'); q.push([g, col, new M4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1))]); }, ball = (x, y, z, sx, sy, sz, col) => { const g = new THREE.SphereGeometry(1, 14, 10); g.deleteAttribute('uv'); q.push([g, col, new M4().makeScale(sx, sy, sz).setPosition(x, y, z)]); }, X = .375, Y = y0;
  ball(X, Y + .43, -.2, .2, .27, .13, c.top); ball(X, Y + .27, -.12, .185, .13, .17, c.leg); limb([X, Y + .62, -.27], [X, Y + .74, -.27], .05, c.skin); ball(X, Y + .82, -.25, .084, .112, .1, c.skin); ball(X, Y + .855, -.272, .092, .1, .104, c.hair); ball(X, Y + .8, -.152, .016, .02, .02, c.skin);
  for (const s of [-1, 1]) { limb([X + s * .19, Y + .57, -.22], [X + s * .235, Y + .4, .03], .05, c.top, .042); limb([X + s * .235, Y + .4, .03], [X + s * .15, Y + .52, .34], .04, yo ? c.skin : c.top, .032); ball(X + s * .15, Y + .53, .37, .035, .04, .045, c.skin); limb([X + s * .09, Y + .27, -.05], [X + s * .12, Y + .36, .36], .082, c.leg, .062); limb([X + s * .12, Y + .36, .36], [X + s * .08, Y + .17, .74], .058, c.leg, .045); }
  return mergeG(q);
}
function exoNew(type) {
  const M = EXO.m[type], m = EXO.mats, root = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(), v = { root, near, far, paint: exoPaint(), P: [], glass: [], F: [], R: [], S: [], w: [], cal: [], ds: [] }; root.matrixAutoUpdate = false; root.add(near, far); scene.add(root);
  const put = (g, to) => { for (const cl in M.g[g]) { const o = new THREE.Mesh(M.g[g][cl], cl === 'P' ? v.paint : cl === 'V' ? m.V : cl === 'C' ? m.C : cl === 'F' ? m.F[0] : cl === 'R' ? m.R[0] : m.S); if (cl === 'V' || cl === 'C') { o.renderOrder = 3; v.glass.push(o); } v[cl === 'V' || cl === 'C' ? 'glass' : cl]?.includes(o) || v[cl]?.push(o); to.add(o); } };
  put('caja', near); for (const [k, s] of [['puertaI', 1], ['puertaD', -1]]) { const g = new THREE.Group(); g.position.set(...M.piv[k]); g.rotation.order = 'YXZ'; put(k, g); near.add(g); v.ds.push([g, s]); }
  for (const s of [1, -1]) for (const [k, t] of [[0, 'Del'], [1, 'Tras']]) { const hub = new THREE.Group(), w = new THREE.Group(), cal = new THREE.Group(); hub.position.set(s * M.ejes.x[k], M.ejes.r[k], M.ejes.z[k]); w.rotation.order = 'YXZ'; if (s < 0) { w.rotation.y = PI; } put('rueda' + t, w); put('pinza' + t, cal); cal.scale.x = s; hub.add(w, cal); near.add(hub); v.w.push([hub, w, s, k, M.ejes.r[k]]); }
  far.add(v.fp = new THREE.Mesh(M.g.lejos.P, v.paint), v.fs = new THREE.Mesh(M.g.lejos.S, m.S)); v.lw = v.w.map(([hub, , s, k]) => { const o = new THREE.Mesh(EXO.lw || (EXO.lw = prims([['c', .68, .28, .68, 0, 0, 0, '#141416', 0, 0, PI / 2], ['c', .46, .285, .46, 0, 0, 0, '#74777d', 0, 0, PI / 2]])), vMat); o.position.copy(hub.position); far.add(o); return o; });
  const sh = new THREE.Mesh(M.g.lejos.P, m.sh), s2 = new THREE.Mesh(M.g.lejos.S, m.sh); sh.castShadow = s2.castShadow = true; near.add(sh, s2); v.fp.castShadow = true;   // la sombra la da la versión sencilla
  v.halo = [1, -1].map(s => { const o = new THREE.Sprite(m.halo); o.position.set(s * .72, type === 'lambo' ? .62 : .7, type === 'lambo' ? 1.95 : 1.9); o.scale.set(.55, .55, 1); root.add(o); return o; });
  const y0 = type === 'lambo' ? .1 : .14; v.dr = [new THREE.Mesh(exoDriver(PLAYER, 1, y0), vMat), new THREE.Mesh(exoDriver({ skin: '#c98f6a', hair: '#2a1c14', top: '#e9e6df', leg: '#23262e' }, 0, y0), vMat)]; near.add(...v.dr); return v;
}
const EXO_K = { ferrari: g => [0, -g[1] * 1.05 * g[0], 0], lambo: g => [g[0] * 1.08, -g[1] * g[0] * .16, 0] };   // de bisagra o de tijera
function exoBegin() { for (const k in EXO.pool) EXO.n[k] = 0; if (!EXO.on) return; const m = EXO.mats, e = night > .55 ? m.dark : m.day, i = night > .55 ? 1.25 : lerp(.95, .45, night); EXO.env = e; EXO.i = i; for (const q of [m.S, m.V, m.C]) { q.envMap = e; q.envMapIntensity = i; } }
function exoDraw(c, Rm) {
  if (!EXO.on) return false; const L = EXO.pool[c.type], v = L[EXO.n[c.type]] || (L.push(exoNew(c.type)), L[L.length - 1]), m = EXO.mats; EXO.n[c.type]++;
  v.root.visible = true; v.root.matrix.copy(Rm); v.root.matrixWorldNeedsUpdate = true; const d = Math.hypot(camera.position.x - c.x, camera.position.y - c.y, camera.position.z - c.z), near = d < (TOUCH ? 24 : G.hi ? 48 : 30); v.near.visible = near; v.far.visible = !near; const b = !!c.burnt;
  v.paint.color.set(b ? '#100d0b' : c.col).convertSRGBToLinear(); v.paint.envMap = EXO.env; v.paint.envMapIntensity = b ? .1 : EXO.i * 1.15; v.paint.roughness = b ? 1 : TOUCH ? .26 : c.hp < 50 ? .65 : .42; if (!TOUCH) v.paint.clearcoat = b ? 0 : clamp(c.hp / 60, .2, 1);
  const used = c === P.car || c.ai && !b, lit = !b && (used || !c.parked), on = lit && night > .15 && (camera.position.x - c.x) * Math.sin(c.yaw) + (camera.position.z - c.z) * Math.cos(c.yaw) > 2; for (const o of v.halo) o.visible = on;
  if (!near) { v.fs.material = b ? m.burnt : m.S; for (let i = 0; i < 4; i++) v.lw[i].rotation.set(c.spin, v.w[i][3] ? 0 : c.st, 0, 'YXZ'); return true; }
  for (const o of v.glass) o.visible = !b; for (const o of v.S) if (o.parent === v.near) o.material = b ? m.burnt : m.S; for (const o of v.F) o.material = m.F[lit ? 1 : 0]; const rl = !lit ? 0 : (c.brk || 0) > G.t ? 2 : night > .15 ? 1 : 0; for (const o of v.R) o.material = m.R[rl];
  for (const [hub, w, s, k] of v.w) { hub.rotation.y = k ? 0 : c.st; w.rotation.x = c.spin * s; }
  const a = c.puerta ? exoOpen(G.t - c.puerta) : 0; for (const [g, s] of v.ds) { const q = EXO_K[c.type]([s === (c.lado || 1) ? a : 0, s]); g.rotation.set(q[0], q[1], q[2]); } if (c.puerta && G.t - c.puerta > 2) c.puerta = 0;
  v.dr[0].visible = c === P.car; v.dr[1].visible = c !== P.car && !!c.ai && !b; return true;
}
const exoOpen = t => { const s = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }; return s(t / .4) * (1 - s((t - .8) / .55)); };
function exoEnd() { for (const k in EXO.pool) EXO.pool[k].forEach((v, i) => { if (i >= EXO.n[k]) v.root.visible = false; }); }
function exoDoor(c, s = 1) { if (c.T.exo) { c.puerta = G.t || .001; c.lado = s; } }
/* los aparcados fijos vuelven a aparecer cuando ya no están y no se mira */
function exoStep() {
  for (const s of EXO_S) {
    if (s.c && cars.includes(s.c)) continue; if (s.c) { s.c = null; s.cd = G.t + (s.first ? 40 : 0); } if (!s.p) s.p = exoSpot(s); if (!s.p || s.cd > G.t) continue; const d = hyp(s.p.x - P.x, s.p.z - P.z); if (d > 235 || s.first && (d < 25 || inView(s.p.x, s.p.z))) continue;
    for (const c of cars) if (c !== P.car && hyp(c.x - s.p.x, c.z - s.p.z) < 6.5) c.gone = 1; if (P.car && hyp(P.car.x - s.p.x, P.car.z - s.p.z) < 7) continue; s.c = newCar(s.t, s.p.x, s.p.z, s.p.yaw, { col: s.col, parked: 1 }); s.first = 1;
  }
}
function exoSpot(s) { // hueco junto a la acera más cercana a la puerta
  const [x, z] = typeof s.at === 'string' ? PL[s.at] : s.at, n = nearEdge(x, z, 200, false, 6); if (!n) return null; const e = n.e, W2 = EXO_T[s.t].W / 2, dir = e.o || 1;
  let best = null; for (let k = 0; k < 40; k++) { const q = n.s + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.5; if (q < 5 || q > e.len - 5) continue; for (const sd of [1, -1]) for (const off of [e.w / 2 + .1, e.w / 2 - W2 - .15]) { const t = along(e, dir, dir > 0 ? q : e.len - q, sd * off), d = hyp(t.x - x, t.z - z); if (d > 60 || best && d >= best.d) continue; if ([-1.5, 0, 1.5].some(u => pushOut(t.x + t.tx * u, t.z + t.tz * u, W2 + .1)) || exoPost(t, Math.atan2(t.tx, t.tz))) continue; best = { x: t.x, z: t.z, yaw: Math.atan2(t.tx, t.tz), d }; } }
  if (best) return best;
  const t = along(e, dir, dir > 0 ? n.s : e.len - n.s, e.w / 2 - W2); return { x: t.x, z: t.z, yaw: Math.atan2(t.tx, t.tz) };
}
function exoPost(p, yaw) { const fx = Math.sin(yaw), fz = Math.cos(yaw); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of posts.get(key(Math.floor(p.x / 12) + i, Math.floor(p.z / 12) + j)) || []) { const dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(dx * fx + dz * fz) < 2.5 + q.r && Math.abs(dx * fz - dz * fx) < 1.15 + q.r) return true; } return false; }
const exoIcons = () => EXO_S.filter(s => s.c && s.c !== P.car && !s.c.burnt && cars.includes(s.c)).map(s => [s.c.x, s.c.z, s.t === 'ferrari' ? '#a80808' : '#f06a00', s.t === 'ferrari' ? 'F' : 'L']);
