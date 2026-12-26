'use strict';
/* La ciudad por zonas. Al construirla, cada textura y cada trozo de edificio se guarda comprimido y se suelta el original;
   solo se descomprime y se sube a la tarjeta gráfica lo que está dentro de la distancia de visión, y al alejarte se libera.
   Lo que se va cargando no se dibuja hasta estar completo. Las calles, los muros y el tráfico existen siempre en toda la ciudad. */
const ZON = { G: [], T: [], M: [], porTex: new Map(), foco: null, on: 0, ox: 1e9, oz: 1e9, t: 0, cola: 0, tapado: 0, gz: typeof CompressionStream === 'function' && typeof DecompressionStream === 'function' };
const zEspera = ms => new Promise(r => setTimeout(r, ms));
/* ---------- guardar ---------- */
const zMini = document.createElement('canvas'); zMini.width = zMini.height = 64;
const zBlobs = new Map(); // un mismo lienzo puede servir a varias texturas
function zGuarda(c) {
  const c0 = c;
  let b = zBlobs.get(c); if (b) return b; const g = zMini.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 64, 64); g.drawImage(c, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data; let alfa = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { alfa = true; break; }
  const negra = c.luz && !alfa && d.every((v, i) => i % 4 === 3 || !v), menos = negra ? 8 / Math.max(c.width, c.height) : !TOUCH ? 1 : c.luz === 1 ? .5 : c.width * c.height > 6e5 ? .66 : c.width * c.height > 2.4e5 ? .72 : 1;
  if (menos < 1) { const m = document.createElement('canvas'); m.width = Math.max(4, Math.round(c.width * menos)); m.height = Math.max(4, Math.round(c.height * menos)); const k = m.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(c, 0, 0, m.width, m.height); c = m; } // en el móvil, las más grandes a dos tercios, las medianas a algo menos de tres cuartos y las luces de las fachadas a la mitad; sin una sola luz, al mínimo
  b = new Promise(ok => c.toBlob(ok, alfa ? 'image/png' : 'image/jpeg', .93)).then(b => { if (b) { b.w = c.width; b.h = c.height; } if (c !== c0) c.width = c.height = 0; return b; }); zBlobs.set(c0, b); return b;
}
/* se llama entre barrio y barrio al construir: así nunca se acumulan todos los lienzos a la vez */
async function zonaSuelta() {
  const L = TEXS.splice(0), cs = new Set(); await Promise.all(L.map(async t => { const c = t.image, b = await zGuarda(c); if (!b) return; const { w, h } = b; // si no se puede comprimir, se queda como estaba
    cs.add(c); t.image = { width: w, height: h }; t.version = 0; const q = { t, b, w, h, e: 0, u: [], fija: 0 }; ZON.T.push(q); ZON.porTex.set(t, q); }));
  for (const c of cs) { c.width = c.height = 0; zBlobs.delete(c); }
}
const zAtr = g => [...Object.values(g.attributes), ...(g.index ? [g.index] : [])], zPartes = q => q.L.flatMap(l => zAtr(l.g)); // un paquete = las mallas de una cuadrícula de 200 m
async function zEmpaca(q) { // junta los datos de sus mallas y los comprime
  const P = zPartes(q); q.f = P.map(a => [a.array.constructor, a.array.length]); let n = 0; for (const a of P) n += a.array.byteLength + 3 & ~3; const u = new Uint8Array(n); n = 0; for (const a of P) { u.set(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength), n); n += a.array.byteLength + 3 & ~3; }
  q.n = n; q.b = await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('gzip'))).blob(); for (const l of q.L) if (q.e !== 2 || l.up) zVacia(l.g);
}
const zVacia = g => { for (const a of zAtr(g)) a.array = null; };
/* ---------- traer y soltar ---------- */
const zLista = m => { m.o.layers.mask = m.g.e === 2 && m.t.every(t => t.e === 2) ? 1 : 0; };
async function zTraeG(q) {
  q.e = 1; if (q.b) { const buf = await new Response(q.b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); let n = 0; zPartes(q).forEach((a, i) => { const [C, l] = q.f[i]; a.array = new C(buf, n, l); n += a.array.byteLength + 3 & ~3; }); }
  for (const l of q.L) l.up = 0; q.e = 2; q.m.forEach(zLista);
}
async function zTraeT(q) {
  q.e = 1; const i = new Image(), u = URL.createObjectURL(q.b); i.src = u; try { await i.decode(); } catch { await new Promise(r => { i.onload = i.onerror = r; if (i.complete) r(); }); } if (!ZON.prisa) await new Promise(r => { ZON.subir.push(r); });
  q.t.image = i; q.t.needsUpdate = true; renderer.initTexture(q.t); q.t.image = { width: q.w, height: q.h }; URL.revokeObjectURL(u); q.e = 2; q.u.forEach(zLista);
}
ZON.subir = [];
function zSueltaG(q) { q.e = 0; q.m.forEach(zLista); for (const l of q.L) { l.g.dispose(); if (q.b) zVacia(l.g); l.up = 0; } }
function zSueltaT(q) { q.e = 0; q.u.forEach(zLista); q.t.dispose(); q.t.version = 0; }
/* ---------- registro: cada malla nueva de la calle, con su sitio, su radio y sus texturas ---------- */
const zTexs = o => { const r = new Set(); for (const m of [].concat(o.material)) for (const k of ['map', 'emissiveMap', 'alphaMap']) { const q = m[k] && ZON.porTex.get(m[k]); if (q) r.add(q); } return [...r]; };
function zonaRegistra(lista) { // solo lo que es ciudad: nada de coches, gente u objetos que se muevan
  const det = new Map(DET.map(d => [d[0], d[3]])), porG = new Map(), paq = new Map(), v = new V3(); scene.updateMatrixWorld(true);
  for (const o of lista) {
    const g = o.geometry, T = o.material ? zTexs(o) : []; if (!o.isMesh || o.isInstancedMesh || !o.frustumCulled || g.userData.viva) { for (const q of T) q.fija = 1; continue; }
    if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, e = o.matrixWorld.elements, r = s.radius * hyp(e[0], e[1], e[2]) * 1.01; v.copy(s.center).applyMatrix4(o.matrixWorld); if (r > 1500) { for (const q of T) q.fija = 1; continue; }
    const d = det.get(o) ?? 0; let q = porG.get(g);
    if (!q) { let n = 0; for (const a of zAtr(g)) n += a.array.byteLength; const k = [Math.floor(v.x / 200), Math.floor(v.z / 200), d ? Math.ceil(d / 150) : 'l', n > 6e5 ? g.id : ''].join(); q = paq.get(k); if (!q) { paq.set(k, q = { L: [], m: [], e: 2 }); ZON.G.push(q); } porG.set(g, q); const l = { g, up: 0 }, Q = q; q.L.push(l); for (const a of zAtr(g)) a.onUpload(() => { l.up = 1; if (Q.b) a.array = null; }); }
    const m = { o, g: q, t: T, x: v.x, z: v.z, r, d }; q.m.push(m); for (const t of T) t.u.push(m); ZON.M.push(m); zLista(m);
  }
  for (const q of ZON.T) if (!q.u.length) q.fija = 1;
}
/* ---------- decidir ---------- */
function zonaMira() { // apunta lo que falta y suelta lo que sobra; devuelve lo pendiente
  const F = [camera.position]; if (ZON.foco) F.push(ZON.foco); const far = camera.far, L = []; for (const q of ZON.G) q.k = 1e9; for (const q of ZON.T) q.k = q.fija ? -1e9 : 1e9;
  for (const m of ZON.M) { let d = 1e9; for (const f of F) d = Math.min(d, hyp(m.x - f.x, m.z - f.z)); d -= m.d || m.r + far; if (d < m.g.k) m.g.k = d; for (const t of m.t) if (d < t.k) t.k = d; } // k = metros que faltan para que se vea
  for (const q of ZON.G) if (q.e === 0 && q.k < 110) L.push(q); else if (q.e === 2 && q.k > 210) zSueltaG(q); for (const q of ZON.T) if (q.e === 0 && q.k < 110) L.push(q); else if (q.e === 2 && q.k > 210) zSueltaT(q);
  return L.sort((a, b) => a.k - b.k);
}
const zTrae = async q => { ZON.cola++; try { await (q.t ? zTraeT(q) : zTraeG(q)); } catch (e) { q.e = 0; console.warn('Zona sin cargar:', e.message); } ZON.cola--; };
async function zonaYa() { ZON.prisa = 1; for (const r of ZON.subir.splice(0)) r(); const L = zonaMira(); for (let i = 0; i < L.length; i += 24) await Promise.all(L.slice(i, i + 24).map(q => q.e ? 0 : zTrae(q))); while (ZON.cola) { for (const r of ZON.subir.splice(0)) r(); await zEspera(4); } ZON.prisa = 0; }
function zonaStep(dt) { const t0 = performance.now(); zonaPaso(dt); ZON.ms = Math.max(ZON.ms || 0, performance.now() - t0); }
function zonaPaso(dt) {
  if (!ZON.on) return; for (let i = 0; i < 2 && ZON.subir.length; i++) ZON.subir.shift()(); if (G.inside || ZON.prisa) return; const c = camera.position, d = hyp(c.x - ZON.ox, c.z - ZON.oz); ZON.t -= dt; if (!EST.pedida && EST.pend.some(o => hyp(o.x - c.x, o.z - c.z) < camera.far + 250)) zonaEstatuas();
  if (d > 160 && G.on) { ZON.ox = c.x; ZON.oz = c.z; const f = $('fade'); f.style.transition = 'none'; f.style.opacity = 1; ZON.tapado = 1; zonaYa().then(() => { ZON.tapado = 0; f.style.transition = ''; if (!fading && !over) f.style.opacity = 0; }); return; } // salto largo: se tapa la pantalla hasta que la zona está lista
  if (ZON.t > 0 && d < 12) return; ZON.t = .3; ZON.ox = c.x; ZON.oz = c.z; for (const q of zonaMira()) { if (ZON.cola > 10) { ZON.t = .05; break; } zTrae(q); }
}
async function zonaEstatuas() { EST.pedida = 1; try { await estatuasLoad(); } catch (e) { console.warn('Estatuas', e.message); } zonaRegistra(EST.L.flatMap(o => [o.cerca, o.lejos])); zEmpacaTodo(); }
async function zEmpacaTodo() { if (!ZON.gz || ZON.emp) return; ZON.emp = 1; const L = ZON.G.filter(q => !q.b); await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { let q; while (q = L.pop()) if (!q.b) await zEmpaca(q); })); ZON.emp = 0; ZON.listo = 1; }
async function zonaInicio(lista, foco) { await zonaSuelta(); zonaRegistra(lista); ZON.foco = TOUCH ? null : foco; ZON.on = 1; ZON.ox = camera.position.x; ZON.oz = camera.position.z; const t0 = performance.now(); await zEmpacaTodo(); ZON.tz = performance.now() - t0; await zonaYa(); }
/* si el móvil retira la tarjeta gráfica al cambiar de aplicación, se vuelve a subir todo desde lo comprimido */
renderer.domElement.addEventListener('webglcontextrestored', () => { for (const q of ZON.G) if (q.e === 2) zSueltaG(q); for (const q of ZON.T) if (q.e === 2) zSueltaT(q); ZON.ox = 1e9; });
/* cuánto ocupa cada cosa, en MB (para las pruebas) */
const zonaMem = () => { const M = v => +(v / 1048576).toFixed(1), r = { geoCPU: 0, geoGPU: 0, geoZip: 0, texGPU: 0, texZip: 0 }; for (const q of ZON.G) { const b = q.n || zPartes(q).reduce((s, a) => s + (a.array ? a.array.byteLength : 0), 0); if (zPartes(q)[0].array) r.geoCPU += b; if (q.e === 2) r.geoGPU += b; r.geoZip += q.b ? q.b.size : 0; } for (const q of ZON.T) { if (q.e === 2) r.texGPU += q.w * q.h * 5.33; } for (const b of new Set(ZON.T.map(q => q.b))) r.texZip += b.size; for (const k in r) r[k] = M(r[k]); return { ...r, mallas: ZON.M.filter(m => m.o.layers.mask).length + '/' + ZON.M.length, texturas: ZON.T.filter(q => q.e === 2).length + '/' + ZON.T.length }; };
