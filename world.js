'use strict';
/* Mundo: lee map.json (OpenStreetMap / Overture), levanta calles, edificios, arbolado, rotulos y la discoteca. */
const V3 = THREE.Vector3, M4 = THREE.Matrix4;
const TOUCH = matchMedia('(pointer:coarse)').matches;
const lin = h => new THREE.Color(h).convertSRGBToLinear();
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0], hyp = Math.hypot, PI = Math.PI;
const angDiff = (a, b) => { let d = (a - b) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };
const noise = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !TOUCH, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .25, TOUCH ? 420 : 590);
scene.fog = new THREE.Fog('#cfe2f0', 90, TOUCH ? 400 : 560);
const hemi = new THREE.HemisphereLight('#fff', '#a08a70', 1), sun = new THREE.DirectionalLight('#fff', 1);
sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .5;
Object.assign(sun.shadow.camera, TOUCH ? { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 520 } : { left: -100, right: 100, top: 100, bottom: -100, near: 10, far: 520 });
scene.add(hemi, sun, sun.target);

/* ---------- ayudas de geometria ---------- */
function mergeG(parts) { // [geometry, color, matrix]
  let n = 0; const gs = parts.map(([g, c, m]) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); n += g.attributes.position.count; return [g, lin(c)]; });
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), k = new Float32Array(n * 3); let o = 0;
  for (const [g, c] of gs) {
    p.set(g.attributes.position.array, o); q.set(g.attributes.normal.array, o);
    for (let i = 0; i < g.attributes.position.count; i++) { k[o + i * 3] = c.r; k[o + i * 3 + 1] = c.g; k[o + i * 3 + 2] = c.b; }
    o += g.attributes.position.count * 3;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(q, 3)); r.setAttribute('color', new THREE.BufferAttribute(k, 3));
  return r;
}
const eul = new THREE.Euler(), qua = new THREE.Quaternion();
// piezas: [tipo, sx, sy, sz, x, y, z, color, ry, rx, rz]  b = caja, c = cilindro, k = cono, s = esfera, t = aro
function prims(list) {
  return mergeG(list.map(([t, sx, sy, sz, x, y, z, c, ry = 0, rx = 0, rz = 0]) => {
    const g = t === 'b' ? new THREE.BoxGeometry(1, 1, 1) : t === 'c' ? new THREE.CylinderGeometry(.5, .5, 1, Math.max(sx, sz) < .1 ? 6 : Math.max(sx, sz) < .2 ? 9 : 14) : t === 'k' ? new THREE.CylinderGeometry(.02, .5, 1, 12) : t === 'o' ? new THREE.IcosahedronGeometry(.5, 0) : t === 'e' ? new THREE.CylinderGeometry(.5, .5, 1, 8).rotateY(PI / 8) : t === 'f' ? new THREE.CylinderGeometry(.4, .5, 1, 3, 1, true) : t === 'p' ? new THREE.CylinderGeometry(.5, .5, 1, 6, 1, sz < .15) : t === 't' ? (sx < .5 ? new THREE.TorusGeometry(.5, .03, 3, 14) : new THREE.TorusGeometry(.5, .025, 6, 28)) : sx < .22 ? new THREE.SphereGeometry(.5, 8, 6) : new THREE.SphereGeometry(.5, 14, 10); // lo menudo, con menos caras
    return [g, c, new M4().compose(new V3(x, y, z), qua.setFromEuler(eul.set(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz))];
  }));
}
const vMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
function cv(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
const TEXS = []; let texAbre = true; // texturas de la calle a la espera de zonaSuelta()
function tex(c, rep = true) { const t = new THREE.CanvasTexture(c); if (texAbre) TEXS.push(t); t.encoding = THREE.sRGBEncoding; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 6; return t; }
class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, v, c, s = 1) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.u.push(u, v); this.c.push(c.r * s * 255, c.g * s * 255, c.b * s * 255, 255); return this.p.length / 3 - 1; }
  mesh(mat) {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8ClampedArray(this.c), 4, true));
    g.setIndex(this.i); this.p = this.n = this.u = this.c = this.i = []; const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m;
  }
}

/* ---------- texturas ---------- */
function facade(style) {
  const lit = cv(1024, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }), L = lit.getContext('2d');
  const day = cv(1024, 512, (g, w, h) => {
    g.fillStyle = '#f4f0ea'; g.fillRect(0, 0, w, h);
    if (style === 1) { for (let y = 0; y < h; y += 6) for (let x = (y / 6 % 2) * 8; x < w; x += 16) { g.fillStyle = `rgba(${rnd() < .5 ? '90,40,20' : '255,240,220'},${rnd(.05, .2)})`; g.fillRect(x, y, 15, 5); } }
    else for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(80,60,40,${rnd(.05)})`; g.fillRect(rnd(w), rnd(h), rnd(2, 14), rnd(2, 10)); }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
      const x = c * 128, y = r * 128, on = rnd() < .36, warm = pick(['#ffd58a', '#ffc46b', '#fff0c4', '#ffe0a3']);
      const pane = (a, b, d, e) => {
        const k = g.createLinearGradient(0, b, 0, b + e); k.addColorStop(0, '#56708a'); k.addColorStop(1, '#1f2c3a'); g.fillStyle = k; g.fillRect(a, b, d, e);
        if (on) { L.fillStyle = warm; L.fillRect(a, b, d, e); }
      };
      if (style === 0) {
        g.fillStyle = '#fffdf8'; g.fillRect(x + 36, y + 14, 56, 100); g.fillStyle = '#0003'; g.fillRect(x + 36, y + 112, 56, 4);
        pane(x + 42, y + 20, 44, 88); g.fillStyle = '#efe8dc'; g.fillRect(x + 62, y + 20, 4, 88); g.fillRect(x + 42, y + 44, 44, 3); L.fillStyle = '#000'; L.fillRect(x + 62, y + 20, 4, 88);
        if (rnd() < .35) { const a = rnd(16, 60); g.fillStyle = pick(['#4d6b52', '#8a5b3c', '#e9e3d6']); g.fillRect(x + 42, y + 20, 44, a); L.fillStyle = '#000'; L.fillRect(x + 42, y + 20, 44, a); }
        g.strokeStyle = '#23211f'; g.lineWidth = 2.4; g.beginPath(); for (let i = 26; i <= 102; i += 7) { g.moveTo(x + i, y + 76); g.lineTo(x + i, y + 112); } g.moveTo(x + 24, y + 76); g.lineTo(x + 104, y + 76); g.stroke(); g.fillStyle = '#7a7268'; g.fillRect(x + 22, y + 112, 84, 6);
      } else if (style === 1) {
        g.fillStyle = '#ece4d6'; g.fillRect(x + 26, y + 26, 76, 72); pane(x + 32, y + 32, 64, 60); g.fillStyle = '#ddd'; g.fillRect(x + 62, y + 32, 4, 60);
        if (rnd() < .45) { g.fillStyle = '#2f6b45'; g.beginPath(); g.moveTo(x + 28, y + 28); g.lineTo(x + 100, y + 28); g.lineTo(x + 108, y + 62); g.lineTo(x + 20, y + 62); g.fill(); g.fillStyle = '#fff3'; for (let i = 0; i < 5; i++) g.fillRect(x + 26 + i * 16, y + 28, 6, 34); L.fillStyle = '#000'; L.fillRect(x + 20, y + 28, 88, 34); }
      } else if (style === 2) {
        g.fillStyle = '#0000001c'; g.fillRect(x, y, 14, 128); g.fillStyle = '#ffffffb0'; g.fillRect(x + 3, y, 7, 128); g.fillStyle = '#6b5f5066'; g.fillRect(x, y + 118, 128, 4); g.fillStyle = '#fff'; g.fillRect(x, y + 122, 128, 6);
        g.fillStyle = '#fffaf0'; g.fillRect(x + 28, y + 12, 84, 102); for (const a of [34, 73]) pane(x + a, y + 20, 33, 86);
        if (r % 2) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 24, y + 14); g.lineTo(x + 70, y); g.lineTo(x + 116, y + 14); g.fill(); g.strokeStyle = '#88807a'; g.lineWidth = 1.5; g.stroke(); }
        else { g.strokeStyle = '#2a2725'; g.lineWidth = 2; g.beginPath(); for (let i = 26; i < 116; i += 8) { g.moveTo(x + i, y + 84); g.lineTo(x + i, y + 112); } g.moveTo(x + 24, y + 84); g.lineTo(x + 116, y + 84); g.stroke(); }
      } else { pane(x + 6, y + 16, 116, 92); g.fillStyle = '#ffffff26'; g.fillRect(x + 12, y + 20, 34, 84); g.fillStyle = '#c8c8c8'; g.fillRect(x + 62, y + 16, 3, 92); }
    }
  });
  lit.luz = 1; return new THREE.MeshLambertMaterial({ map: tex(day), emissiveMap: tex(lit), emissive: '#fff', emissiveIntensity: 0, vertexColors: true });
}
const SHOPS = [['BAR MANOLO', '#7a1420', '#ffe9b0'], ['FARMACIA', '#0f7a3d', '#fff'], ['CHURRERÍA', '#e0a020', '#3a1a00'], ['LOTERÍA', '#1b4fa8', '#ffe14a'], ['MODA', '#161616', '#fff'], ['LIBROS', '#3f2a1c', '#f5dfb0'], ['JAMONES', '#a01c1c', '#fff'], ['CAFÉ', '#2d4a3a', '#f3e6c8'], ['ZAPATOS', '#d8d2c6', '#222'], ['TABACOS', '#6d2e10', '#ffcf4a'], ['TEATRO', '#5a0f2e', '#ffd86b'], ['HOSTAL', '#224', '#fff'], ['SOUVENIRS', '#e4152b', '#ffd400'], ['MÓVILES', '#0a6fd0', '#fff'], ['PORTAL', '', ''], ['CALAMARES', '#f3c21b', '#5b1200']];
function shops() {
  const lit = cv(2048, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }), L = lit.getContext('2d');
  const day = cv(2048, 512, (g, w, h) => {
    g.fillStyle = '#d6cdbf'; g.fillRect(0, 0, w, h);
    SHOPS.forEach(([t, b, f], i) => {
      const x = i % 8 * 256, y = (i >> 3) * 256; g.fillStyle = '#8c8375'; g.fillRect(x, y + 232, 256, 24);
      if (t === 'PORTAL') { g.fillStyle = '#5b3a20'; g.beginPath(); g.moveTo(x + 70, y + 256); g.lineTo(x + 70, y + 100); g.arc(x + 128, y + 100, 58, PI, 0); g.lineTo(x + 186, y + 256); g.fill(); g.fillStyle = '#3a2413'; g.fillRect(x + 126, y + 60, 4, 196); g.fillStyle = '#d8b24a'; g.fillRect(x + 134, y + 170, 8, 8); return; }
      const k = g.createLinearGradient(x, y, x, y + 250); k.addColorStop(0, '#7b97a8'); k.addColorStop(1, '#2a3742'); g.fillStyle = k; g.fillRect(x + 14, y + 78, 228, 156);
      L.fillStyle = '#e0b878'; L.fillRect(x + 14, y + 78, 228, 156);
      for (let j = 0; j < 9; j++) { const a = x + 24 + j * 24, e = rnd(26, 64); g.fillStyle = `hsl(${rnd(360)} 45% 52%)`; g.fillRect(a, y + 230 - e, 17, e); L.fillStyle = '#7a5a3a'; L.fillRect(a, y + 230 - e, 17, e); }
      g.fillStyle = '#e8e2d8'; g.fillRect(x + 160, y + 78, 5, 156); g.fillRect(x + 236, y + 78, 6, 156);
      g.fillStyle = b; g.fillRect(x + 8, y + 22, 240, 52); g.fillStyle = f; g.font = '700 38px Barlow,Arial'; g.textAlign = 'center'; g.fillText(t, x + 128, y + 61, 224);
      L.fillStyle = b; L.fillRect(x + 8, y + 22, 240, 52); L.fillStyle = f; L.font = g.font; L.textAlign = 'center'; L.fillText(t, x + 128, y + 61, 224);
    });
  });
  lit.luz = 1; return new THREE.MeshLambertMaterial({ map: tex(day), emissiveMap: tex(lit), emissive: '#fff', emissiveIntensity: 0, vertexColors: true });
}
const speck = (base, a, n, s = 3) => cv(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd(a)})`; g.fillRect(rnd(w), rnd(h), rnd(1, s), rnd(1, s)); } });
const paver = (base, k, w0, h0) => { const c = speck(base, .09, 2500); const g = c.getContext('2d'); g.strokeStyle = k; g.lineWidth = 2; for (let y = 0, r = 0; y < 256; y += h0, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); for (let x = r % 2 * w0 / 2; x <= 256; x += w0) { g.moveTo(x, y); g.lineTo(x, y + h0); } g.stroke(); } return c; };
const nightMats = [facade(0), facade(1), facade(2), facade(3), shops()], roofMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const gm = (t, o) => new THREE.MeshLambertMaterial({ map: tex(t), depthWrite: false, depthTest: false, ...o });
const GROUND = {
  base: gm(paver('#a69d90', '#0002', 64, 64)), grass: gm(speck('#5d8a3c', .16, 9000, 4)), plaza: gm(paver('#b5a48d', '#0002', 32, 32)), kerb: gm(speck('#cfcac0', .05, 500)),
  road: gm(speck('#4c4c52', .1, 7000)), water: gm(speck('#2f7fae', .12, 900, 9)), pista: gm(speck('#3f7f8a', .06, 1500)), juego: gm(speck('#c77a45', .12, 5000)), via: gm(speck('#8d857a', .3, 9000, 5)), mark: gm(speck('#f2f1ec', .1, 1200)),
};
const ORDER = { base: -20, grass: -19, plaza: -18, pista: -17.6, juego: -17.6, via: -17.4, kerb: -17, road: -16, water: -15, mark: -14 };

/* ---------- datos ---------- */
const W = { edges: [], paths: [], nodes: null, names: [], b: [], sig: new Set(), adj: [], props: null, tun: [], vias: [], pistas: [], bosque: [] };
const solid = { cell: 12, map: new Map(), x1: [], z1: [], x2: [], z2: [] };
const posts = new Map(); // farolas y arboles: celda -> [{x,z,r,k,i}]
const key = (a, b) => (a + 500) * 4096 + b + 500;
function addWall(x1, z1, x2, z2) {
  const s = solid, i = s.x1.length; s.x1.push(x1); s.z1.push(z1); s.x2.push(x2); s.z2.push(z2);
  const n = Math.ceil(hyp(x2 - x1, z2 - z1) / 5) || 1, seen = new Set();
  for (let k = 0; k <= n; k++) { const q = key(Math.floor(lerp(x1, x2, k / n) / 12), Math.floor(lerp(z1, z2, k / n) / 12)); if (!seen.has(q)) { seen.add(q); let a = s.map.get(q); if (!a) s.map.set(q, a = []); a.push(i); } }
}
function addPost(o) { const q = key(Math.floor(o.x / 12), Math.floor(o.z / 12)); let a = posts.get(q); if (!a) posts.set(q, a = []); a.push(o); }
// saca un circulo de los muros. devuelve null o {x,z,nx,nz}
const hit = { x: 0, z: 0, nx: 0, nz: 0 };
function pushOut(x, z, r) {
  let any = false, X = x, Z = z; const s = solid;
  for (let it = 0; it < 2; it++) {
    const a0 = Math.floor((X - r) / 12), a1 = Math.floor((X + r) / 12), b0 = Math.floor((Z - r) / 12), b1 = Math.floor((Z + r) / 12);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      const L = s.map.get(key(a, b)); if (!L) continue;
      for (const i of L) {
        const ax = s.x1[i], az = s.z1[i], dx = s.x2[i] - ax, dz = s.z2[i] - az, l2 = dx * dx + dz * dz; if (l2 < .001) continue;
        const t = clamp(((X - ax) * dx + (Z - az) * dz) / l2, 0, 1), ex = X - ax - dx * t, ez = Z - az - dz * t, d = hyp(ex, ez);
        if (d >= r) continue;
        const l = Math.sqrt(l2), nx = dz / l, nz = -dx / l, side = ex * nx + ez * nz;
        if (t > 0 && t < 1) { const p = r - side; X += nx * p; Z += nz * p; hit.nx = nx; hit.nz = nz; }
        else if (d > .0001) { const p = (r - d) / d; X += ex * p; Z += ez * p; hit.nx = ex / d; hit.nz = ez / d; } else continue;
        any = true;
      }
    }
  }
  if (!any) return null; hit.x = X; hit.z = Z; return hit;
}
// distancia libre de un rayo en planta (0..1)
function ray(x0, z0, x1, z1) {
  const s = solid, dx = x1 - x0, dz = z1 - z0, n = Math.ceil(hyp(dx, dz) / 4) + 1; let best = 1, last = 0;
  for (let k = 0; k <= n; k++) {
    const q = key(Math.floor((x0 + dx * k / n) / 12), Math.floor((z0 + dz * k / n) / 12)); if (q === last) continue; last = q;
    const L = s.map.get(q); if (!L) continue;
    for (const i of L) {
      const ex = s.x2[i] - s.x1[i], ez = s.z2[i] - s.z1[i], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue;
      const ax = s.x1[i] - x0, az = s.z1[i] - z0, t = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den;
      if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    if (best < 1 && k / n > best) break;
  }
  return best;
}

async function loadMap(onP) {
  const r = await fetch('map.json'); if (!r.ok) throw new Error('No se pudo leer el mapa (' + r.status + ')');
  const total = 3440000, rd = r.body.getReader(), ch = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; onP(Math.min(.5, n / total * .5)); }
  return JSON.parse(await new Blob(ch).text());
}
const tick = () => new Promise(r => setTimeout(r, 0));
const CH = 260, chunks = new Map(), nightThings = [];
const ringArea = r => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(a) / 200; };

async function buildWorld(rec, onP) {
  const antes = new Set(); scene.traverse(o => antes.add(o));
  const meta = rec[0], nd = rec[1]; W.names = meta.names; [W.x0, W.z0, W.x1, W.z1] = meta.b; W.nodes = nd.p.length / 2; W.nx = i => nd.p[i * 2]; W.nz = i => nd.p[i * 2 + 1]; W.sig = new Set(nd.s);
  W.adj = Array.from({ length: W.nodes }, () => []);
  const path = (p) => { const x = [], z = [], s = [0]; for (let i = 0; i < p.length; i += 2) { x.push(p[i] / 10); z.push(p[i + 1] / 10); } for (let i = 1; i < x.length; i++) s.push(s[i - 1] + hyp(x[i] - x[i - 1], z[i] - z[i - 1])); return { x, z, s, len: s[s.length - 1] }; };
  const LM = meta.lim, borde = (x, z) => { let d = 1e9; for (let i = 0; i < LM.length; i += 2) { const j = (i + 2) % LM.length, ax = LM[i] / 10, az = LM[i + 1] / 10, bx = LM[j] / 10 - ax, bz = LM[j + 1] / 10 - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); d = Math.min(d, hyp(x - ax - bx * t, z - az - bz * t)); } return d; };
  const gnd = new Map(), bbuf = new Map(), bs = []; arreglaMapa(rec); bretonRec(rec); jardinRec(rec); vecinosRec(rec); tramoRec(rec); eusebioRec(rec); turmaRec(rec);
  for (const o of rec) {
    if (o.k === 'e') { const e = { ...path(o.p), a: o.a, b: o.b, w: o.w, o: o.o, c: o.c, n: o.n, i: W.edges.length, tun: !!o.t }; if (e.len < .2) e.len = .2; e.out = !!o.u || e.x.some((v, i) => borde(v, e.z[i]) < e.w / 2 + 2); W.edges.push(e); // out: se sale del mapa jugable
      if (e.tun) { W.tun.push(e); continue; } // el trafico no entra en el tunel: acaba en la boca
      if (e.o >= 0) W.adj[e.a].push([e.i, 1]); if (e.o <= 0) W.adj[e.b].push([e.i, -1]); }
    else if (o.k === 'v') W.vias.push(path(o.p)); else if (o.f === 'wood') W.bosque.push(o.p); else if (o.k === 'f') { const l = o.f === 'pitch' ? 'pista' : 'juego', k = '0_0_' + l + Math.floor(o.p[0] / 6000) + Math.floor(o.p[1] / 6000); W.pistas.push(o); let a = gnd.get(k); if (!a) gnd.set(k, a = []); a.push({ p: [o.p] }); }
    else if (o.k === 'w') W.paths.push({ ...path(o.p), w: o.w, n: o.n });
    else if (o.k === 'g') { const k = o.t[0] + '_' + o.t[1] + '_' + o.l; let a = gnd.get(k); if (!a) gnd.set(k, a = []); a.push(o); }
    else if (o.k === 'b') { const f = fixB(o); if (f) bs.push(f); } else if (o.k === 'props') W.props = o;
  }
  /* suelo */
  const white = new THREE.Color(1, 1, 1);
  const flat = (B, rings, y, c, uvs) => {
    const cont = rings.map(r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i] / 10, r[i + 1] / 10)); return a; });
    let f; try { f = THREE.ShapeUtils.triangulateShape(cont[0], cont.slice(1)); } catch { return; }
    const all = cont.flat(), b0 = B.p.length / 3; for (const q of all) B.v(q.x, y, q.y, 0, 1, 0, q.x / uvs, q.y / uvs, c);
    for (const [a, b, d] of f) { const A = all[a], Q = all[b], D = all[d], up = (Q.x - A.x) * (D.y - A.y) - (Q.y - A.y) * (D.x - A.x) < 0; up ? B.i.push(b0 + a, b0 + b, b0 + d) : B.i.push(b0 + a, b0 + d, b0 + b); }
  };
  const base = new THREE.Mesh(new THREE.PlaneGeometry(6000, 8000), GROUND.base); base.rotation.x = -PI / 2; base.position.z = 1300; GROUND.base.map.repeat.set(1500, 2000); base.renderOrder = -20; base.receiveShadow = true; scene.add(base);
  for (const [k, L] of gnd) { const l = k.split('_')[2].replace(/\d+$/, ''), B = new Buf(); for (const o of L) flat(B, o.p, 0, white, l === 'road' ? 9 : 5); const m = B.mesh(GROUND[l]); if (m) { m.renderOrder = ORDER[l]; m.receiveShadow = true; scene.add(m); } }
  onP(.58); await tick();
  /* pasos de cebra y lineas */
  const mk = new Map(), mq = (cx, cz, a, l, w) => { const k = Math.floor(cx / 400) + '_' + Math.floor(cz / 400); let B = mk.get(k); if (!B) mk.set(k, B = new Buf()); const dx = Math.cos(a) * l / 2, dz = Math.sin(a) * l / 2, ex = -Math.sin(a) * w / 2, ez = Math.cos(a) * w / 2; const i = B.p.length / 3; B.v(cx - dx - ex, 0, cz - dz - ez, 0, 1, 0, 0, 0, white); B.v(cx + dx - ex, 0, cz + dz - ez, 0, 1, 0, 1, 0, white); B.v(cx + dx + ex, 0, cz + dz + ez, 0, 1, 0, 1, 1, white); B.v(cx - dx + ex, 0, cz - dz + ez, 0, 1, 0, 0, 1, white); B.i.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  const cr = W.props.cross; for (let i = 0; i < cr.length; i += 4) { const a = cr[i + 2], w = cr[i + 3]; for (let o = -w / 2 + .5; o < w / 2; o += 1) mq(cr[i] - Math.sin(a) * o, cr[i + 1] + Math.cos(a) * o, a, 3, .5); }
  for (const e of W.edges) {
    if (e.w < 7 || e.len < 16 || e.tun) continue; const lanes = e.o ? (e.w >= 10 ? [-e.w / 6, e.w / 6] : [0]) : e.w >= 12 ? [-e.w / 4, 0, e.w / 4] : [0];
    for (const off of lanes) for (let s = 7; s < e.len - 7; s += off === 0 && !e.o && e.w >= 12 ? 3 : 6) { const p = along(e, 1, s, off); mq(p.x, p.z, Math.atan2(p.tz, p.tx), off === 0 && !e.o && e.w >= 12 ? 3.1 : 2, .14); }
  }
  for (const B of mk.values()) { const m = B.mesh(GROUND.mark); m.renderOrder = -14; m.receiveShadow = true; scene.add(m); }
  /* edificios */
  texAbre = true; await zonaSuelta(); makeSkins(); await zonaSuelta(); W.pinn = [];
  const terr = ['#b2694b', '#a65f45', '#bd7a58', '#9c5a42'].map(lin), grey = ['#a39c90', '#8f8a82', '#b7ada0'].map(lin), dome = lin('#39424e');
  for (let q = 0; q < bs.length; q++) {
    if (q % 900 === 0) { onP(.6 + .3 * q / bs.length); await tick(); }
    const o = bs[q], r0 = o.p[0]; if (o.n === 'Puerta de Alcalá') { (W.gate = W.gate || []).push(r0); continue; } const cx = r0[0] / 10, cz = r0[1] / 10, k = Math.floor(cx / CH) + '_' + Math.floor(cz / CH);
    let C = bbuf.get(k); if (!C) bbuf.set(k, C = [0, 1, 2, 3, 4, 5].map(() => new Buf()));
    const nm = o.n || '', mono = /Alcalá|Iglesia|Parroquia|Catedral|Bas[ií]lica|Monumento|Oratorio|Capilla|Monasterio|Convento/.test(nm) || o.h < 6 || ringArea(r0) < 30, pal = /Cibeles|Banco de España|Bellas Artes|Metrópolis|Cervantes/.test(nm);
    const col = lin(pal ? '#e9e4d8' : /Puerta de Alcal/.test(nm) ? '#cfc7b8' : /Telefónica|Carrión|Prensa/.test(nm) ? '#dccdb0' : o.c), m = o.m || 0, rh = o.r ? o.rh : 0, top = o.h - rh, hs = q, sk = skinOf(o); let wi = 0;
    for (const r of o.p) for (let i = 0; i < r.length; i += 2, wi++) {
      const j = (i + 2) % r.length, ax = r[i] / 10, az = r[i + 1] / 10, bx = r[j] / 10, bz = r[j + 1] / 10, qv = o.q ? o.q[wi] : 0;
      const dx = bx - ax, dz = bz - az, l = hyp(dx, dz); if (l < .05) continue; const nx = dz / l, nz = -dx / l;
      if (m < 2.5 && !o.x) addWall(ax, az, bx, bz); // tambien las medianeras ocultas: no se dibujan, pero son solidas
      if (qv < 0) continue;
      let y0 = Math.max(m, qv / 10); if (top - y0 < .05) continue;
      const quad = (B, ya, yb, u0, u1, v0, v1, sh0, sh1) => { const a = B.v(bx, ya, bz, nx, 0, nz, u0, v0, col, sh0); B.v(ax, ya, az, nx, 0, nz, u1, v0, col, sh0); B.v(ax, yb, az, nx, 0, nz, u1, v1, col, sh1); B.v(bx, yb, bz, nx, 0, nz, u0, v1, col, sh1); B.i.push(a, a + 1, a + 2, a, a + 2, a + 3); };
      if (sk) { sk.tint ? col.set(o.c).convertSRGBToLinear().lerp(new THREE.Color(1, .97, .9), .45) : col.setRGB(1, 1, 1); const n = Math.max(1, Math.round(l / sk.bay)) / sk.n; if (l < 1.6) quad(sk.B, y0, top, 0, .006, y0 / sk.H, top / sk.H, .9, 1); else quad(sk.B, y0, top, 0, n, y0 / sk.H, top / sk.H, .88, 1.02); if (sk === SKINS.cibeles && l > 4 && top > 13) W.pinn.push([ax, az, bx, bz, top]); continue; }
      if (y0 < .1 && top > 6 && l > 3 && !mono && !pal) { const n = Math.max(1, Math.round(l / 4.2)), s = Math.floor(noise(hs * 3.7 + i) * 8), row = noise(hs + i * 7.1) < .5 ? 0 : .5; quad(C[4], 0, 4, s / 8, (s + n) / 8, row, row + .5, .82, 1); y0 = 4; }
      const n = l < 2.2 || mono ? 0 : Math.max(1, Math.round(l / 3.1)), fl = Math.max(1, Math.round((top - y0) / 3.3)), v0 = Math.floor(noise(hs) * 4) / 4, u0 = Math.floor(noise(hs * 1.3 + i) * 8) / 8;
      if (top - y0 < 2.2 || n === 0) quad(C[o.s], y0, top, 0, .012, .02, .03, .9, 1); else quad(C[o.s], y0, top, u0, u0 + n / 8, v0, v0 + fl / 4, .86, 1.04);
    }
    const rc = sk && !o.r ? lin(sk.roof) : o.rc ? lin(o.rc) : o.r === 2 ? dome : o.s >= 2 || o.h > 34 ? grey[q % 3] : terr[q % 4], R = C[5];
    if (m > 2.5) flat(R, o.p, m, col, 5);
    if (!o.r) flat(R, o.p, top, rc, 5);
    else {
      const pts = []; let mx = 0, mz = 0; for (let i = 0; i < r0.length; i += 2) { pts.push([r0[i] / 10, r0[i + 1] / 10]); mx += r0[i] / 10; mz += r0[i + 1] / 10; } mx /= pts.length; mz /= pts.length;
      const rings = o.r === 2 ? [0, .2, .4, .6, .8, 1].map(t => [Math.cos(t * PI / 2), Math.sin(t * PI / 2)]) : o.r === 3 ? [[1, 0], [.45, 1], [0, 1]] : [[1, 0], [0, 1]];
      for (let a = 0; a < rings.length - 1; a++) for (let i = 0; i < pts.length; i++) {
        const P = pts[i], Q = pts[(i + 1) % pts.length], f = (p, g) => [mx + (p[0] - mx) * g[0], top + rh * g[1], mz + (p[1] - mz) * g[0]], A = f(P, rings[a]), B = f(Q, rings[a]), D = f(Q, rings[a + 1]), E = f(P, rings[a + 1]);
        const dx = B[0] - A[0], dz = B[2] - A[2], l = hyp(dx, dz) || 1, t = o.r === 2 ? (a + .5) / 5 : .6, nx = dz / l * (1 - t * .8), nz = -dx / l * (1 - t * .8), b0 = R.v(...B, nx, t, nz, 0, 0, rc); R.v(...A, nx, t, nz, 0, 0, rc); R.v(...E, nx, t, nz, 0, 0, rc); R.v(...D, nx, t, nz, 0, 0, rc); R.i.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
      }
    }
  }
  for (const C of bbuf.values()) C.forEach((B, i) => { const m = B.mesh(i === 5 ? roofMat : nightMats[i]); if (m) { m.castShadow = m.receiveShadow = true; scene.add(m); } });
  for (const k in SKINS) { const m = SKINS[k].B.mesh(SKINS[k].mat); if (m) { m.castShadow = m.receiveShadow = true; scene.add(m); } }
  onP(.92); await tick();
  for (const f of [arbolesSur, props, landmarks, sights, granVia, plazas, sur, casaFuera, barrio, manzana, ...JUANA, ...ALONSO, ...BRETON, ...JARDIN, ...VECINOS, ...TRAMO, ...EUSEBIO, ...TURMALINA, xmas, buildClubDoor]) { f(); await zonaSuelta(); } texAbre = false;
  onP(.97); await tick(); buildClub(); buildCasino(); buildCasa();
  const lim = W.lim = LM; for (let i = 0; i < lim.length; i += 2) { const j = (i + 2) % lim.length; addWall(lim[j] / 10, lim[j + 1] / 10, lim[i] / 10, lim[i + 1] / 10); addWall(lim[i] / 10, lim[i + 1] / 10, lim[j] / 10, lim[j + 1] / 10); } // borde del mapa, al final para que nadie lo tome por fachada
  const nuevo = []; scene.traverse(o => { if (!antes.has(o)) nuevo.push(o); }); return nuevo;
}
// punto sobre una via. dir 1 = a->b
const AP = { x: 0, z: 0, tx: 0, tz: 1 };
function along(e, dir, s, off, out = AP) {
  s = clamp(s, 0, e.len); const q = dir > 0 ? s : e.len - s; let i = 1; while (i < e.s.length - 1 && e.s[i] < q) i++;
  const l = e.s[i] - e.s[i - 1] || 1, t = (q - e.s[i - 1]) / l; let tx = (e.x[i] - e.x[i - 1]) / l, tz = (e.z[i] - e.z[i - 1]) / l; if (dir < 0) { tx = -tx; tz = -tz; }
  out.x = lerp(e.x[i - 1], e.x[i], t) - tz * off; out.z = lerp(e.z[i - 1], e.z[i], t) + tx * off; out.tx = tx; out.tz = tz; return out;
}

/* ---------- mobiliario ---------- */
const lampState = { pole: null, off: [] };
/* cada grupo se ve hasta una distancia; los arboles, ademas, pasan a una forma sencilla en cuanto se alejan */
const GRUPOS = [], gruposStep = () => { const c = camera.position; for (const g of GRUPOS) { const d = hyp(c.x - g.x, c.z - g.z) - g.R, v = d < g.max; if (g.lod) { g.m.visible = v && d < g.cerca; g.lod.visible = v && d >= g.cerca; } else g.m.visible = v; } };
function inst(geo, mat, list, f, shadow, lod) { // reparte instancias por zonas para que el motor descarte las lejanas
  const by = new Map(); list.forEach((q, i) => { const p = lod ? 90 : 260, k = Math.floor(q.x / p) + '_' + Math.floor(q.z / p); let a = by.get(k); if (!a) by.set(k, a = []); a.push([q, i]); });
  const o = new THREE.Object3D();
  for (const a of by.values()) {
    let cx = 0, cz = 0; for (const [q] of a) { cx += q.x; cz += q.z; } cx /= a.length; cz /= a.length; let R = 0; for (const [q] of a) R = Math.max(R, hyp(q.x - cx, q.z - cz));
    const crea = (geo, sombra) => { const g = geo.clone(); g.boundingSphere = new THREE.Sphere(new V3(0, 5, 0), R + 14); const m = new THREE.InstancedMesh(g, mat, a.length); m.position.set(cx, 0, cz); m.frustumCulled = true; m.castShadow = !!sombra; scene.add(m); return m; }, m = crea(geo, shadow), L = lod && crea(lod, false); GRUPOS.push({ m, lod: L, x: cx, z: cz, R, cerca: TOUCH ? 30 : 60, max: lod || mat !== vMat ? TOUCH ? 300 : 430 : TOUCH ? 130 : 220 }); // three.js no descarta instancias por defecto
    a.forEach(([q, i], j) => { o.position.set(q.x - cx, 0, q.z - cz); o.rotation.set(0, 0, 0); o.scale.setScalar(1); const c = f(o, i, q); o.updateMatrix(); q.im = q.im || []; for (const k of L ? [m, L] : [m]) { k.setMatrixAt(j, o.matrix); if (c) k.setColorAt(j, c); q.im.push([k, j]); } });
  }
}
const pairs = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push({ x: a[i], z: a[i + 1] }); return r; };
let sigMesh = [[], []];
function props() {
  const P = W.props, todos = pairs(P.tree), trees = todos.filter(q => !esPino(q.x, q.z)), pinos = todos.filter(q => esPino(q.x, q.z)), pineG = ['#4f8a4a', '#5a9460', '#6f9f7c'].map(lin), lamps = pairs(P.lamp).filter(q => hyp(q.x - SOL.tree[0], q.z - SOL.tree[1]) > 9 && hyp((q.x - SOL.font[0]) / 11, (q.z - SOL.font[1]) / 7) > 1.05 && hyp(q.x - 174.5, q.z - 327.8) > 11), bench = pairs(P.bench), bus = pairs(P.bus);
  const crown = new THREE.IcosahedronGeometry(1, 1), pa = crown.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 1 + .09 * Math.sin(pa.getX(i) * 5 + 1) * Math.cos(pa.getY(i) * 4) + .06 * Math.sin(pa.getZ(i) * 7); pa.setXYZ(i, pa.getX(i) * k * 2.1, pa.getY(i) * k * 2.3 + 5.4, pa.getZ(i) * k * 2.1); } crown.computeVertexNormals();
  const tg = mergeG([[crown, '#ffffff'], [new THREE.CylinderGeometry(.13, .22, 4, 6), '#8a705c', new M4().makeTranslation(0, 2, 0)]]);
  const greens = ['#5f8f3e', '#4d7d38', '#7a9a45', '#93983f', '#3f6e3a', '#a88a3a'].map(lin);
  inst(tg, vMat.clone(), trees, (o, i, q) => { const s = .75 + noise(i) * .65; o.scale.set(s, s * (.9 + noise(i + 9) * .3), s); o.rotation.y = noise(i + 3) * 6; addPost({ x: q.x, z: q.z, r: .32, k: 't' }); return greens[(noise(i * 7) * 6) | 0]; }, true, mergeG([[new THREE.IcosahedronGeometry(1, 0).scale(2.2, 2.4, 2.2).translate(0, 5.4, 0), '#ffffff'], [new THREE.CylinderGeometry(.13, .22, 4, 3, 1, true), '#8a705c', new M4().makeTranslation(0, 2, 0)]]));
  inst(prims([['c', .3, 2, .3, 0, 1, 0, '#8a6a50'], ['k', 3.9, 3.2, 3.9, 0, 2.9, 0, '#8fa88a'], ['k', 3.1, 2.9, 3.1, 0, 4.7, 0, '#a5bea0'], ['k', 2.2, 2.6, 2.2, 0, 6.4, 0, '#bcd4b6'], ['k', 1.2, 2, 1.2, 0, 7.9, 0, '#d2e6cc']]), vMat.clone(), pinos, (o, i, q) => { const s = .7 + noise(i * 3) * .7; o.scale.set(s, s * (.9 + noise(i + 9) * .35), s); o.rotation.y = noise(i + 3) * 6; addPost({ x: q.x, z: q.z, r: .32, k: 't' }); return pineG[(noise(i * 7) * 3) | 0]; }, true, mergeG([[new THREE.ConeGeometry(1.75, 5.2, 5, 1, true).translate(0, 3.9, 0), '#99b194'], [new THREE.ConeGeometry(1.05, 3.6, 5, 1, true).translate(0, 7.1, 0), '#c6dac0']]));
  inst(prims([['p', .16, 5.2, .16, 0, 2.6, 0, '#23302b'], ['p', .4, .7, .4, 0, .35, 0, '#1c2723'], ['k', .7, .3, .7, 0, 5.95, 0, '#1c2723'], ['b', 1, .05, .05, 0, 4.6, 0, '#23302b']]), vMat, lamps, (o, i, q) => { q.k = 'l'; q.r = .16; addPost(q); });
  const hm = new THREE.MeshBasicMaterial({ color: '#fff' }); inst(prims([['o', .5, .6, .5, 0, 5.5, 0, '#fff']]), hm, lamps, () => { });
  nightThings.push(n => hm.color.set(n > .4 ? '#ffd9a0' : '#c9c9c0').convertSRGBToLinear());
  const pool = tex(cv(128, 128, g => { const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, '#ffc97acc'); k.addColorStop(.5, '#ff9d4044'); k.addColorStop(1, '#ff900000'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); }), false);
  const pm = new THREE.MeshBasicMaterial({ map: pool, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }), pg = new THREE.PlaneGeometry(17, 17); pg.rotateX(-PI / 2); pg.translate(0, .04, 0); inst(pg, pm, lamps.concat(pairs(P.bac || [])), () => { });
  nightThings.push(n => { pm.opacity = n * .62; pm.visible = n > .02; });
  inst(prims([['b', 1.7, .08, .5, 0, .48, 0, '#7a4a2a'], ['b', 1.7, .4, .06, 0, .75, -.25, '#7a4a2a'], ['b', .08, .48, .5, -.7, .24, 0, '#222'], ['b', .08, .48, .5, .7, .24, 0, '#222']]), vMat, bench, (o, i, q) => { o.rotation.y = nearYaw(q.x, q.z); });
  inst(prims([['b', 3.4, .1, 1.5, 0, 2.5, 0, '#2a56a5'], ['b', 3.4, 2, .05, 0, 1.4, -.7, '#8fb0c4'], ['b', .1, 2.5, .1, -1.6, 1.25, .6, '#444'], ['b', .1, 2.5, .1, 1.6, 1.25, .6, '#444'], ['b', .1, 2, 1.3, 1.65, 1.3, 0, '#e4152b'], ['b', 2.2, .08, .4, -.3, .5, -.4, '#ccc']]), vMat, bus, (o, i, q) => { o.rotation.y = nearYaw(q.x, q.z); });
  /* semaforos: dos grupos que se alternan */
  const S = [[], []];
  for (const n of W.sig) { let ref = null; W.edges.forEach(e => { if (e.a !== n && e.b !== n || e.c > 4 || e.len < 9) return; for (const d of [1, -1]) { if ((d > 0 ? e.b : e.a) !== n || e.o && e.o !== d) continue; const p = along(e, d, e.len - 5, e.w / 2 + .7), a = Math.atan2(p.tx, p.tz); if (ref === null) ref = a; const g = Math.abs(Math.cos(a - ref)) > .7 ? 0 : 1; (e.sg = e.sg || {})[d] = g; S[g].push({ x: p.x, z: p.z, a }); } }); }
  const pole = prims([['p', .12, 3, .12, 0, 1.5, 0, '#2b2f33'], ['b', .34, .95, .3, 0, 3.2, 0, '#15181b']]);
  S.forEach((L, g) => { if (!L.length) return; inst(pole, vMat, L, (o, i, q) => { o.rotation.y = q.a + PI; }); [3.5, 3.2, 2.9].forEach((y, k) => { const m = new THREE.MeshBasicMaterial(); sigMesh[g].push(m); inst(prims([['o', .22, .22, .1, 0, y, .15, '#fff']]), m, L, (o, i, q) => { o.rotation.y = q.a + PI; }); }); });
}
// fase: devuelve true si el grupo g esta en rojo
let sigT = 0; const isRed = g => { const p = sigT % 20; return g === 0 ? p > 8.5 : p < 10 || p > 18.5; }, isAmber = g => { const p = sigT % 20; return g === 0 ? p > 7 && p <= 8.5 : p > 17 && p <= 18.5; };
function sigUpdate(dt) { sigT += dt; sigMesh.forEach((m, g) => { if (!m.length) return; const r = isRed(g), a = isAmber(g); m[0].color.set(r ? '#ff2a1a' : '#300'); m[1].color.set(a ? '#ffb000' : '#321f00'); m[2].color.set(!r && !a ? '#1aff6a' : '#022a10'); }); }
const segGrid = new Map();
function nearEdge(x, z, max = 160, named, maxC = 9) {
  if (!segGrid.size) W.edges.forEach(e => { if (e.tun) return; for (let s = 0; s <= e.len; s += 12) { const p = along(e, 1, s, 0), k = key(Math.floor(p.x / 40), Math.floor(p.z / 40)); let a = segGrid.get(k); if (!a) segGrid.set(k, a = new Set()); a.add(e); } });
  let best = null, bd = 1e9, bs = 0; const cx = Math.floor(x / 40), cz = Math.floor(z / 40);
  for (let R = 0; R * 40 < max + 40; R++) {
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== R) continue; const S = segGrid.get(key(cx + a, cz + b)); if (S) for (const e of S) { if (named && e.n < 0 || e.c > maxC) continue; const [d, s] = proj(e, x, z); if (d < bd) { bd = d; best = e; bs = s; } } }
    if (best && bd < R * 40) break;
  }
  return best && { e: best, d: bd, s: bs };
}
function proj(e, x, z) { let bd = 1e9, bs = 0; for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1], az = e.z[i - 1], dx = e.x[i] - ax, dz = e.z[i] - az, l2 = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = hyp(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; bs = e.s[i - 1] + t * (e.s[i] - e.s[i - 1]); } } return [bd, bs]; }
function nearYaw(x, z) { const n = nearEdge(x, z, 60); if (!n) return 0; const p = along(n.e, 1, n.s, 0); return Math.atan2(p.x - x, p.z - z); }

/* ---------- rotulos de la Gran Via, luces y monumentos ---------- */
function board(text, bg, fg, w, h, x, y, z, ry, font = 'Bungee', px = 512) {
  const c = cv(px, Math.round(px * h / w), (g, W2, H) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W2, H); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = text.split('\n'), s = H / L.length * .78; g.font = `400 ${s}px ${font},Impact,Arial`; L.forEach((t, i) => g.fillText(t, W2 / 2, H * (i + .54) / L.length, W2 * .92)); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(c, false), transparent: !bg, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}
function put(list, x, z, ry = 0, s = 1, y = 0, mat = vMat) { const m = new THREE.Mesh(prims(list), mat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = true; scene.add(m); return m; }
const figure = (y, c, s = 1) => [['c', .7 * s, 1.3 * s, .6 * s, 0, y + .65 * s, 0, c], ['c', .5 * s, .8 * s, .4 * s, 0, y + 1.6 * s, 0, c], ['s', .36 * s, .44 * s, .38 * s, 0, y + 2.25 * s, 0, c], ['c', .14 * s, .9 * s, .14 * s, .4 * s, y + 1.8 * s, .1, c, 0, 0, .7]];
const wallRing = (x, z, r, n = 10) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; addWall(x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r); } };
function landmarks() {
  gate();
  // cupula del Metropolis: linterna dorada y victoria alada
  put([['c', 3, 1.4, 3, 0, .7, 0, '#d9b24a'], ...figure(1.4, '#5a6a60', 1.7), ['b', 3.4, 1.9, .12, 0, 4.4, -.3, '#5a6a60', 0, 0, .12]], 650.5, 105, .9, 1, 41.5);
}
function gate() { // Puerta de Alcala: tres arcos y dos puertas adinteladas, orientada con la planta real
  if (!W.gate) return; let n = 0, mx = 0, mz = 0; const P = W.gate.flatMap(r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i] / 10, r[i + 1] / 10]); return a; }); for (const [x, z] of P) { mx += x; mz += z; n++; } mx /= n; mz /= n; let a = 0, b = 0, c = 0; for (const [x, z] of P) { a += (x - mx) ** 2; b += (x - mx) * (z - mz); c += (z - mz) ** 2; } const th = .5 * Math.atan2(2 * b, a - c), ux = Math.cos(th), uz = Math.sin(th); let l0 = 1e9, l1 = -1e9; for (const [x, z] of P) { const t = (x - mx) * ux + (z - mz) * uz; l0 = Math.min(l0, t); l1 = Math.max(l1, t); } mx += ux * (l0 + l1) / 2; mz += uz * (l0 + l1) / 2;
  const st = '#d5cdbd', s2 = '#b9ae9a', H = 14, D = 6, box = (x0, x1, h, holes) => { const s = new THREE.Shape([[x0, 0], [x1, 0], [x1, h], [x0, h]].map(p => new THREE.Vector2(...p))); for (const [x, w, y, arc] of holes) { const q = new THREE.Path(); q.moveTo(x - w / 2, .01); q.lineTo(x - w / 2, y); if (arc) q.absarc(x, y, w / 2, PI, 0, true); else q.lineTo(x + w / 2, y); q.lineTo(x + w / 2, .01); s.holes.push(q); } const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -D / 2); g.deleteAttribute('uv'); return g; };
  const L = [['b', 26, 1, D + 1.2, 0, H + .3, 0, s2], ['b', 12, 3.6, D * .8, 0, H + 2.4, 0, st], ['b', 13, .5, D, 0, H + 4.4, 0, s2], ['s', 2.4, 2.8, 1.4, 0, H + 5.6, 0, s2], ['b', 41, .8, D + .8, 0, 10.4, 0, s2]]; for (const x of [-11.8, -4.3, 4.3, 11.8]) for (const z of [-1, 1]) L.push(['c', 1, 10, 1, x - .6, 5.2, z * (D / 2 + .5), st], ['c', 1, 10, 1, x + .6, 5.2, z * (D / 2 + .5), st]); for (const x of [-19.5, 19.5]) L.push(['s', 1.6, 2.4, 1.4, x, 11.8, 0, s2]);
  const g = new THREE.Group(), geo = mergeG([[box(-20.5, 20.5, 10, [[-16.2, 3.4, 5.6, 0], [-8, 4.6, 5.8, 1], [0, 4.8, 6, 1], [8, 4.6, 5.8, 1], [16.2, 3.4, 5.6, 0]]), st], [box(-13, 13, H, [[-8, 4.6, 5.8, 1], [0, 4.8, 6, 1], [8, 4.6, 5.8, 1]]).scale(1, 1, 1.04), st]]);
  for (const q of [geo, prims(L)]) { const m = new THREE.Mesh(q, vMat); m.castShadow = m.receiveShadow = true; g.add(m); } g.position.set(mx, 0, mz); g.rotation.y = -th; const k = (l1 - l0) / 41; g.scale.set(k, 1, 1); scene.add(g); W.gateAt = [mx, mz, th];
  const w = (x0, x1) => { const c = (x, z) => [mx + ux * x * k - uz * z, mz + uz * x * k + ux * z], A = c(x0, -3.4), B = c(x1, -3.4), C = c(x1, 3.4), E = c(x0, 3.4); addWall(...A, ...B); addWall(...B, ...C); addWall(...C, ...E); addWall(...E, ...A); }; w(-20.5, -17.9); w(-14.5, -10.3); w(-5.7, -2.4); w(2.4, 5.7); w(10.3, 14.5); w(17.9, 20.5);
}
function xmas() {
  const L = [], cs = ['#ffd27a', '#ff4a4a', '#5ad1ff', '#7aff9a', '#ffffff'].map(lin);
  for (const [name, step] of [['Gran Vía', 46], ['Calle de Alcalá', 60], ['Calle Preciados', 34], ['Calle de la Montera', 34]]) {
    const id = W.names.indexOf(name); if (id < 0) continue; const P = W.edges.filter(e => e.n === id).concat(W.paths.filter(e => e.n === id)); let acc = 10;
    for (const e of P) for (let s = 0; s < e.len; s += 2) { acc += 2; if (acc < step) continue; acc = 0; const p = { ...along(e, 1, s, 0) }, w = name.startsWith('Calle P') || name.endsWith('Montera') ? 5 : 13; for (let i = 0; i <= 30; i++) { const o = (i / 15 - 1) * w, y = 9.5 + 2.4 * Math.pow(Math.abs(i / 15 - 1), 2) + (i % 2) * .5; L.push({ x: p.x - p.tz * o, z: p.z + p.tx * o, y, c: cs[(i + (s | 0)) % 5] }); if (i % 5 === 0) for (let j = 1; j < 5; j++) L.push({ x: p.x - p.tz * o, z: p.z + p.tx * o, y: y - j * .42, c: cs[4] }); } }
  }
  for (let i = 0; i < 1300; i++) { const t = 1 - Math.sqrt(1 - i / 1300), a = t * 88, r = (1 - t) * 7.1 + .1; L.push({ x: SOL.tree[0] + Math.cos(a) * r, z: SOL.tree[1] + Math.sin(a) * r, y: 2.6 + t * 31.5, c: i % 9 === 0 ? cs[1] : i % 4 === 0 ? cs[4] : cs[0] }); }
  const m = new THREE.MeshBasicMaterial(); inst(new THREE.OctahedronGeometry(.15, 0), m, L, (o, i, q) => { o.position.y = q.y; if (i % 3 === 0) o.scale.setScalar(1.5); return q.c; });
  nightThings.push((n, t) => m.color.setScalar(lerp(.7, 1.5 + .3 * Math.sin(t * 3), n)));
}

/* ---------- cielo ---------- */
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunD: { value: new V3() }, sunC: { value: new THREE.Color() }, st: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunD,sunC;uniform float st;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(n,sunD),0.);c+=sunC*(pow(s,700.)*2.+pow(s,9.)*.28);
vec2 g=floor(n.xz/(n.y+.4)*130.);c+=st*step(.9965,h(g))*step(.12,n.y)*.7;
float w=sin(n.x*9./(n.y+.25)+2.)*sin(n.z*7./(n.y+.25))+.5*sin(n.x*23./(n.y+.25)+n.z*17.);c=mix(c,mix(hor,vec3(1.),.35)*(1.-st*.8),smoothstep(.55,1.3,w)*.45*smoothstep(.02,.25,n.y));gl_FragColor=vec4(c,1.);
#include <encodings_fragment>
}` }));
sky.renderOrder = -30; sky.frustumCulled = false; scene.add(sky);
const KEYS = [[0, '#050818', '#161c3c', '#8fa3ff', .16, .62], [5.8, '#0c1330', '#3a3358', '#8fa3ff', .16, .62], [7, '#3b5a9a', '#f3a878', '#ffc08a', .8, .8], [9, '#2f79d0', '#c4dcee', '#fff0d8', 1.35, .95], [16.5, '#2f79d0', '#cfe0ea', '#fff0d8', 1.35, .95], [19, '#3d4f9a', '#ffab66', '#ffb066', 1.2, .85], [20.4, '#1c2154', '#b2577a', '#ff7a5a', .45, .7], [21.6, '#070b22', '#1f2348', '#8fa3ff', .16, .62], [24, '#050818', '#161c3c', '#8fa3ff', .16, .62]].map(k => [k[0], lin(k[1]), lin(k[2]), lin(k[3]), k[4], k[5]]);
let night = 0; const sunDir = new V3();
function setTime(h, t) {
  let i = 1; while (KEYS[i][0] < h) i++; const A = KEYS[i - 1], B = KEYS[i], k = (h - A[0]) / (B[0] - A[0]);
  skyU.top.value.copy(A[1]).lerp(B[1], k); skyU.hor.value.copy(A[2]).lerp(B[2], k); sun.color.copy(A[3]).lerp(B[3], k); sun.intensity = lerp(A[4], B[4], k) * 1.25; hemi.intensity = lerp(A[5], B[5], k) * .82;
  scene.fog.color.copy(skyU.hor.value); renderer.setClearColor(scene.fog.color);
  night = clamp(h < 12 ? (7.4 - h) / 1.4 : (h - 18.9) / 1.6, 0, 1);
  const a = (h - 6.4) / 14 * PI, day = h > 6.4 && h < 20.4; if (day) sunDir.set(Math.cos(a) * .9, Math.max(.1, Math.sin(a) * .85), .42).normalize(); else sunDir.set(-.4, .75, .4).normalize();
  skyU.sunD.value.copy(sunDir); skyU.sunC.value.copy(sun.color).multiplyScalar(day ? 1 : .12); skyU.st.value = night;
  hemi.color.copy(skyU.top.value).lerp(new THREE.Color(1, 1, 1), .62 - night * .3); hemi.groundColor.set('#c9ab88').convertSRGBToLinear().multiplyScalar(lerp(1, .55, night));
  for (let j = 0; j < 5; j++) nightMats[j].emissiveIntensity = night * (j === 4 ? 1 : .85); for (const f of nightThings) f(night, t);
}

/* ---------- Gunilla: puerta en el Paseo de Recoletos 16 ---------- */
const CLUB = { x: 1181.93, z: -311.5, nx: -.935, nz: -.355, yaw: Math.atan2(-.935, -.355) };
function buildClubDoor() {
  const g = new THREE.Group(), gold = '#d8ac4c', red = '#8f0f22', dark = '#17090d';
  const L = [['b', 9.4, 4.6, .3, 0, 2.3, .1, dark], ['b', 2.8, 3.1, .12, 0, 1.6, .3, red], ['b', .1, 3.1, .16, 0, 1.6, .32, gold], ['b', .22, 3.5, .4, -1.55, 1.75, .3, gold], ['b', .22, 3.5, .4, 1.55, 1.75, .3, gold], ['b', 3.5, .25, .45, 0, 3.4, .3, gold], ['b', 5.4, .22, 2.6, 0, 3.75, 1.4, dark], ['b', 5.5, .1, 2.7, 0, 3.6, 1.4, gold], ['b', 2.4, .03, 5, 0, .02, 2.7, '#a5122a']];
  for (const x of [-.3, .3]) L.push(['c', .05, .9, .05, x, 1.6, .42, gold]);
  for (const x of [-3.4, 3.4]) L.push(['b', 1.6, 2.6, .1, x, 2, .28, '#4a0b18'], ['b', 1.75, .1, .16, x, 3.35, .3, gold], ['b', 1.75, .1, .16, x, .68, .3, gold], ['c', .7, .6, .7, x * 1.25, .3, 1.2, gold], ['s', .95, 1.2, .95, x * 1.25, 1.15, 1.2, '#2f5a35']);
  for (const x of [-1.4, 1.4]) for (const z of [1.4, 3, 4.6]) L.push(['c', .07, 1, .07, x, .5, z, gold], ['s', .15, .15, .15, x, 1.03, z, gold], ['c', .34, .05, .34, x, .03, z, gold]);
  for (const x of [-1.4, 1.4]) for (const z of [2.2, 3.8]) L.push(['c', .06, 1.6, .06, x, .84, z, '#b3152c', 0, PI / 2]);
  g.add(new THREE.Mesh(prims(L), vMat)); const bulbs = []; for (let i = 0; i < 20; i++) bulbs.push(['s', .11, .11, .11, -2.6 + i * .274, 3.6, 2.78, '#ffe0a0']); g.add(new THREE.Mesh(prims(bulbs), glowMat));
  const sign = tex(cv(1024, 220, (c, w, h) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 150px "Playfair Display",Georgia,serif'; c.shadowColor = '#ff9a3a'; c.shadowBlur = 34; c.fillStyle = '#ffe6b0'; for (let i = 0; i < 2; i++) c.fillText('GUNILLA', w / 2, h / 2, w * .92); }), false), sm = new THREE.MeshBasicMaterial({ map: sign, transparent: true, side: THREE.DoubleSide });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.38), sm); s.position.set(0, 4.55, 2.72); g.add(s); const s3 = s.clone(); s3.position.set(0, 7.2, .35); s3.scale.setScalar(1.25); g.add(s3);
  g.position.set(CLUB.x, 0, CLUB.z); g.rotation.y = CLUB.yaw; scene.add(g);
}

/* ---------- Gunilla: sala ---------- */
const club = { scene: new THREE.Scene(), walls: [], beams: [], room: { x: 12, z0: -16, z1: 14, h: 11 }, UP: 4.4 };
function clubFloor(x, z, y) {
  if (x > 9.5 && z > 2 && z < 10) return clamp((z - 2) / 8, 0, 1) * club.UP;
  if (y > 3.4 && z > -12 && (Math.abs(x) > 7.6 || z > 8)) return club.UP;
  return Math.abs(x) > 6.8 && z < -7.4 ? .4 : 0;
}
function clubPush(o, r) {
  for (let it = 0; it < 2; it++) for (const [x1, z1, x2, z2, y0, y1] of club.walls) { if (o.y < y0 || o.y > y1) continue; const dx = x2 - x1, dz = z2 - z1, t = clamp(((o.x - x1) * dx + (o.z - z1) * dz) / (dx * dx + dz * dz), 0, 1), ex = o.x - x1 - dx * t, ez = o.z - z1 - dz * t, d = hyp(ex, ez); if (d < r && d > 1e-5) { o.x += ex / d * (r - d); o.z += ez / d * (r - d); } }
}
function buildClub() {
  const S = club.scene, R = club.room, U = club.UP, gold = '#d8a83e', red = '#8a1022', velvet = '#a3132b', dark = '#1a0a0f', wood = '#3a1a12', L = [], G = [];
  const wall = (a, b, c, d, y0 = -1, y1 = 99) => club.walls.push([a, b, c, d, y0, y1]), boxW = (x, z, w, d, y0 = -1, y1 = 3.4) => { wall(x - w / 2, z - d / 2, x + w / 2, z - d / 2, y0, y1); wall(x + w / 2, z - d / 2, x + w / 2, z + d / 2, y0, y1); wall(x + w / 2, z + d / 2, x - w / 2, z + d / 2, y0, y1); wall(x - w / 2, z + d / 2, x - w / 2, z - d / 2, y0, y1); };
  // paredes de damasco rojo y dorado
  const damask = tex(cv(256, 256, g => { g.fillStyle = '#7d1022'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#c4893a'; g.fillStyle = '#961a2c'; g.lineWidth = 3; for (const [x, y] of [[64, 64], [192, 192]]) { for (const k of [1, .62, .3]) { g.beginPath(); g.moveTo(x, y - 62 * k); g.bezierCurveTo(x + 10 * k, y - 34 * k, x + 46 * k, y - 30 * k, x + 40 * k, y + 4 * k); g.bezierCurveTo(x + 36 * k, y + 34 * k, x + 8 * k, y + 36 * k, x, y + 62 * k); g.bezierCurveTo(x - 8 * k, y + 36 * k, x - 36 * k, y + 34 * k, x - 40 * k, y + 4 * k); g.bezierCurveTo(x - 46 * k, y - 30 * k, x - 10 * k, y - 34 * k, x, y - 62 * k); g.fill(); g.stroke(); g.fillStyle = k === 1 ? '#6d0c1c' : '#a8283a'; } g.fillStyle = '#961a2c'; } }));
  const dm = new THREE.MeshLambertMaterial({ map: damask, side: THREE.DoubleSide }), plane = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 2.4, u.getY(i) * h / 2.4); const m = new THREE.Mesh(g, dm); m.position.set(x, y, z); m.rotation.y = ry; S.add(m); };
  plane(30, 11, -12, 5.5, -1, PI / 2); plane(30, 11, 12, 5.5, -1, -PI / 2); plane(24, 11, 0, 5.5, -16, 0); plane(10, 11, -7, 5.5, 14, PI); plane(10, 11, 7, 5.5, 14, PI); plane(4, 7.6, 0, 7.2, 14, PI); plane(6, 3.6, -2, 1.8, 17, PI / 2); plane(6, 3.6, 2, 1.8, 17, -PI / 2); plane(4, 3.6, 0, 1.8, 20, PI);
  wall(-12, -16, 12, -16); wall(-12, -16, -12, 14); wall(12, -16, 12, 14); wall(-12, 14, -2, 14); wall(2, 14, 12, 14); wall(-2, 14, 2, 14, 3.4); wall(-2, 14, -2, 20); wall(2, 14, 2, 20); wall(-2, 20, 2, 20);
  // suelo, techo artesonado y pista de losas de luz
  L.push(['b', 24, .1, 36, 0, -.06, 2, '#5a2a24'], ['b', 24, .2, 30, 0, 11.1, -1, '#1d0b10'], ['b', 4, .2, 6, 0, 3.7, 17, dark]);
  for (let x = -12; x <= 12; x += 4) L.push(['b', .3, .45, 30, x, 10.8, -1, gold]); for (let z = -16; z <= 14; z += 5) L.push(['b', 24, .45, .3, 0, 10.8, z, gold]);
  const tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.42, 1.42).rotateX(-PI / 2), new THREE.MeshBasicMaterial(), 80); club.tiles = tiles; const m = new M4(); let q = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 10; j++) { tiles.setMatrixAt(q, m.makeTranslation(-5.25 + i * 1.5, .012, -7.4 + j * 1.5)); tiles.setColorAt(q++, new THREE.Color(.1, .02, .03)); } tiles.frustumCulled = false; S.add(tiles);
  // pilastras, molduras y apliques
  for (const s of [-1, 1]) {
    for (let z = -14; z <= 13; z += 4.5) { L.push(['b', .3, 10.6, .7, s * 11.85, 5.3, z, gold], ['b', .45, .5, .95, s * 11.8, 10.3, z, gold], ['b', .45, .6, .95, s * 11.8, .3, z, gold]); if (z < 12) for (const y of [2.5, 6.9]) { L.push(['b', .2, .5, .12, s * 11.7, y, z + 2.2, gold]); G.push(['s', .17, .26, .17, s * 11.55, y + .35, z + 2, '#ffd9a0'], ['s', .17, .26, .17, s * 11.55, y + .35, z + 2.4, '#ffd9a0']); } }
    L.push(['b', .3, .3, 30, s * 11.85, 3.95, -1, gold]);
  }
  // planta alta en U, columnas y barandilla de cristal
  L.push(['b', 4.4, .35, 20, -9.8, U - .19, -2, '#2b1012'], ['b', 1.9, .35, 20, 8.55, U - .19, -2, '#2b1012'], ['b', 2.5, .35, 14, 10.75, U - .19, -5, '#2b1012'], ['b', 21.5, .35, 6, -1.25, U - .19, 11, '#2b1012'], ['b', 2.5, .35, 4, 10.75, U - .19, 12, '#2b1012'], ['b', .14, .5, 20, -7.55, U - .2, -2, gold], ['b', .14, .5, 20, 7.55, U - .2, -2, gold], ['b', 15.1, .5, .14, 0, U - .2, 7.95, gold]);
  const glass = new THREE.MeshLambertMaterial({ color: '#bfe6ff', transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }), gl = [['b', .05, 1, 20, -7.6, U + .55, -2, '#fff'], ['b', .05, 1, 20, 7.6, U + .55, -2, '#fff'], ['b', 15.2, 1, .05, 0, U + .55, 8, '#fff'], ['b', .05, 1, 8, 9.5, U + .55, 6, '#fff'], ['b', 2.5, 1, .05, 10.75, U + .55, 2, '#fff']]; S.add(new THREE.Mesh(prims(gl), glass));
  for (const p of gl) { const [, w, , d, x, , z] = p; L.push(['b', Math.max(w, .09), .07, Math.max(d, .09), x, U + 1.08, z, gold]); if (w < d) wall(x, z - d / 2, x, z + d / 2, 3.4); else wall(x - w / 2, z, x + w / 2, z, 3.4); }
  wall(-12, -12, -7.6, -12, 3.4); wall(7.6, -12, 12, -12, 3.4); L.push(['b', 4.4, 1, .1, -9.8, U + .5, -12, gold], ['b', 4.4, 1, .1, 9.8, U + .5, -12, gold]);
  for (const s of [-1, 1]) for (const z of [-7, -1, 5, 8]) { L.push(['c', .42, U, .42, s * 7.7, U / 2, z, gold], ['c', .7, .3, .7, s * 7.7, .15, z, wood], ['c', .7, .25, .7, s * 7.7, U - .45, z, gold]); boxW(s * 7.7, z, .4, .4); }
  // escalera
  for (let i = 0; i < 22; i++) L.push(['b', 2.4, .2, .37, 10.75, (i + 1) * .2 - .1, 2 + (i + .5) * 8 / 22, i % 2 ? velvet : '#8c1024']); L.push(['b', .1, .1, 9.1, 9.5, 3.2, 6, gold, 0, -.503]); wall(9.5, 2, 9.5, 10, -1, 3.4); wall(9.5, 10, 12, 10, -1, 3); boxW(10.75, 9, 2.4, .1, -1, 1);
  // escenario con telon, arco y cabina
  L.push(['b', 13.6, 1.1, 4, 0, .55, -14, wood], ['b', 13.6, .12, .12, 0, 1.12, -12, gold]); boxW(0, -14, 13.6, 4);
  for (const s of [-1, 1]) { L.push(['b', .7, 9, .7, s * 6.6, 4.5, -12.2, gold]); for (let i = 0; i < 6; i++) L.push(['c', .55, 8.2, .5, s * (6.1 - i * .34), 5, -12.7 - (i % 2) * .18, i % 2 ? velvet : red]); }
  for (let i = 0; i < 13; i++) L.push(['c', 1.1, 1.5 + .5 * Math.cos(i * PI), .5, -6 + i, 8.6, -12.5, i % 2 ? velvet : red]); L.push(['b', 14.4, .7, .8, 0, 9.4, -12.2, gold], ['s', 1.6, 1.3, .6, 0, 9.9, -12.1, gold], ['b', 3.6, 1.15, 1, 0, 1.65, -12.9, dark], ['b', 3.7, .08, 1.1, 0, 2.24, -12.9, gold], ['c', .6, .06, .6, -1, 2.31, -12.9, '#111'], ['c', .6, .06, .6, 1, 2.31, -12.9, '#111'], ['b', .6, .1, .6, 0, 2.32, -12.9, '#333']);
  for (const s of [-1, 1]) L.push(['b', 1.1, 2.2, .9, s * 3.6, 2.2, -13, '#0c0c0e'], ['c', .7, .1, .7, s * 3.6, 2.7, -12.5, '#333', 0, PI / 2], ['c', .7, .1, .7, s * 3.6, 1.85, -12.5, '#333', 0, PI / 2]);
  club.led = cv(384, 144, () => { }); club.ledT = tex(club.led, false); const led = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.6), new THREE.MeshBasicMaterial({ map: club.ledT })); led.position.set(0, 5.2, -15.6); S.add(led);
  const front = board('GUNILLA', '#2a060d', '#ffd98a', 3.4, .9, 0, 1.68, -12.38, 0, 'Georgia'); scene.remove(front); S.add(front);
  // reservados
  club.seats = []; const sofa = (x, z, ry, y) => { const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], P = (t, sx, sy, sz, a, h, b, k) => { const [u, v] = at(a, b); L.push([t, sx, sy, sz, u, y + h, v, k, ry]); }; P('b', 2.6, .42, .8, 0, .21, -.5, velvet); P('b', 2.6, .8, .22, 0, .65, -.9, red); P('b', .24, .65, .9, -1.35, .33, -.5, gold); P('b', .24, .65, .9, 1.35, .33, -.5, gold); P('c', .75, .06, .75, 0, .5, .45, gold); P('c', .1, .5, .1, 0, .25, .45, gold); P('c', .09, .34, .09, .12, .7, .4, '#1f4a2c'); P('c', .2, .2, .2, -.14, .63, .5, '#cfd8dc'); const [u, v] = at(-.05, .62); G.push(['s', .09, .13, .09, u, y + .6, v, '#ffcf7a']); boxW(x, z, Math.abs(c) > .5 ? 2.6 : 1.8, Math.abs(c) > .5 ? 1.8 : 2.6, y - .6, y + 1.4); for (const a of [-.7, .7]) { const [e, f] = at(a, -.45); club.seats.push([e, y - .32, f, ry]); } };
  L.push(['b', 5.2, .4, 8.6, -9.4, .2, -11.7, wood], ['b', 5.2, .4, 8.6, 9.4, .2, -11.7, wood]); for (const s of [-1, 1]) { sofa(s * 10.9, -13.8, -s * PI / 2, .4); sofa(s * 10.9, -9.9, -s * PI / 2, .4); sofa(s * 10.9, -9.5, -s * PI / 2, U); sofa(s * 10.9, -5, -s * PI / 2, U); } sofa(-10.9, 0, PI / 2, U); sofa(-10.9, 4.6, PI / 2, U); sofa(-5.5, 13, PI, U); sofa(0, 13, PI, U); sofa(5.5, 13, PI, U);
  // barra con botellero iluminado
  const bar = (x, z, len, y) => { L.push(['b', .8, 1.1, len, x + 1.9, y + .55, z, wood], ['b', 1, .08, len + .2, x + 1.9, y + 1.13, z, gold], ['b', .06, .7, len - .3, x + 2.32, y + .55, z, velvet]); boxW(x + 1.9, z, .9, len, y - .5, y + 3); wall(x, z - len / 2, x + 2.3, z - len / 2, y - .5, y + 3); wall(x, z + len / 2, x + 2.3, z + len / 2, y - .5, y + 3); for (let k = 0; k < 3; k++) { L.push(['b', .35, .05, len - .6, x + .22, y + 1.25 + k * .6, z, gold]); G.push(['b', .04, .5, len - .7, x + .05, y + 1.55 + k * .6, z, ['#ff9a4a', '#ff7a5a', '#ffb36a'][k]]); for (let i = 0; i < len / .3 - 3; i++) L.push(['c', .1, .3 + noise(i + k) * .12, .1, x + .22, y + 1.45 + k * .6, z - len / 2 + .5 + i * .3, ['#2f6b3a', '#c9d8d2', '#7a3a12', '#d8b24a', '#234a7a'][(noise(i * 3 + k * 7) * 5) | 0]]); } for (let i = 0; i < len / 1.4 - 1; i++) { const a = z - len / 2 + 1 + i * 1.4; L.push(['c', .42, .08, .42, x + 3, y + .78, a, velvet], ['c', .07, .78, .07, x + 3, y + .39, a, gold]); } };
  bar(-12, .5, 10, 0); club.bar = { x: -8.9, z: .5 };
  // cortinajes y guardarropa del vestibulo
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) L.push(['c', .3, 3.5, .3, s * (1.9 - i * .22), 1.75, 14.1, i % 2 ? velvet : red]); L.push(['b', 4, .5, .2, 0, 3.45, 14.1, gold], ['b', 1.6, 3, .1, 0, 1.5, 19.92, gold], ['b', 1.4, 2.8, .12, 0, 1.45, 19.9, '#3a0a12']); G.push(['b', .8, .22, .06, 0, 3.2, 19.88, '#39ff88']);
  // lamparas de arana
  club.lamps = []; for (const [z, s] of [[-6, 1], [1.5, 1.35], [8.6, .9]]) { const l = [], g2 = []; for (const [r, y, n] of [[2.4, 0, 18], [1.6, .7, 12], [.8, 1.3, 7]]) { l.push(['t', r * 2, r * 2, r, 0, y, 0, gold, 0, PI / 2]); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; l.push(['c', .05, .24, .05, Math.cos(a) * r, y + .12, Math.sin(a) * r, '#f4e6c4']); g2.push(['s', .11, .19, .11, Math.cos(a) * r, y + .34, Math.sin(a) * r, '#ffdca0'], ['s', .09, .3, .09, Math.cos(a + .1) * r, y - .24, Math.sin(a + .1) * r, '#fff6e0']); } } l.push(['c', .12, 2.6, .12, 0, 1.5, 0, gold], ['s', .7, .8, .7, 0, -.2, 0, gold]); const o = new THREE.Group(); o.add(new THREE.Mesh(prims(l), vMat), new THREE.Mesh(prims(g2), glowMat)); o.position.set(0, 7.9, z); o.scale.setScalar(s * .85); S.add(o); club.lamps.push(o); }
  S.add(new THREE.Mesh(prims(L), vMat), new THREE.Mesh(prims(G), glowMat));
  // focos moviles
  const cone = new THREE.CylinderGeometry(.06, 1.25, 11, 14, 1, true); cone.translate(0, -5.5, 0); const ct = tex(cv(8, 128, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#fff'); k.addColorStop(1, '#000'); g.fillStyle = k; g.fillRect(0, 0, w, h); }), false);
  for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); b.position.set((i % 5 - 2) * 2.7, 10.4, i < 5 ? -10.5 : 5); S.add(b); club.beams.push(b); }
  club.h = new THREE.HemisphereLight('#ffd9bd', '#8a3040', .85); club.p = [new THREE.PointLight('#ff3050', 2, 26, 1.4), new THREE.PointLight('#ffb050', 2, 26, 1.4), new THREE.PointLight('#c040ff', 1.6, 24, 1.4)]; club.p[0].position.set(-4, 6, -7); club.p[1].position.set(0, 7, 3); club.p[2].position.set(4, 5, -2); S.add(club.h, ...club.p); S.fog = new THREE.Fog('#1a060c', 14, 60); S.background = lin('#0a0205');
}
const hueC = new THREE.Color();
function clubUpdate(t, beat) { // beat: tiempo musical en negras
  const k = Math.pow(1 - beat % 1, 2), bar = Math.floor(beat / 4), hues = [.97, .1, .86, .03][bar % 4];
  club.beams.forEach((b, i) => { b.rotation.x = Math.sin(t * .9 + i * 1.3) * .6; b.rotation.z = Math.cos(t * .7 + i * 2.1) * .65; b.material.color.setHSL((hues + i % 3 * .05) % 1, .95, .55); b.material.opacity = .1 + .22 * k * ((i + Math.floor(beat)) % 2); });
  for (let i = 0; i < 80; i++) { const on = (Math.floor(i / 10) + i % 10 + Math.floor(beat)) % 3 === 0; club.tiles.setColorAt(i, hueC.setHSL((hues + (i % 10) * .012) % 1, .9, on ? .1 + .28 * k : .035)); } club.tiles.instanceColor.needsUpdate = true;
  club.p[0].intensity = 1 + 2.4 * k; club.p[1].intensity = 1.5; club.p[2].intensity = .6 + 2 * (Math.floor(beat) % 2 ? k : 0); club.lamps.forEach((l, i) => l.rotation.y = t * .06 * (i % 2 ? -1 : 1));
  const g = club.led.getContext('2d'); g.fillStyle = '#12020a'; g.fillRect(0, 0, 384, 144); for (let i = 0; i < 32; i++) { const h = (12 + 66 * Math.abs(Math.sin(i * .7 + t * 3) * Math.sin(i * .23 - t * 1.7))) * (.45 + .6 * k); g.fillStyle = `hsl(${hues * 360 + i * 2} 90% ${34 + k * 14}%)`; g.fillRect(i * 12 + 1, 144 - h, 10, h); } g.fillStyle = `rgba(255,${205 + 40 * k | 0},150,1)`; g.textAlign = 'center'; g.font = `700 ${58 + 7 * k}px Georgia,serif`; g.fillText('GUNILLA', 192, 78); club.ledT.needsUpdate = true;
}
texAbre = false;
