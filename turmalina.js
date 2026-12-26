'use strict';
/* La calle de la Turmalina, del parque al cruce con Parroco Eusebio Cuenca, a partir de un video: el muro blanco del museo con su hiedra, la medianera naranja, el bloque rosa sobre zocalo gris,
   el almacen bajo de teja y la tapia de los arboles cubiertos de hiedra. */
const TU0 = [1122.1, 2407.7], TUU = [.5825, .8129], TUR = dir(TUU[0], TUU[1]), tuP = (s, l) => [TU0[0] + TUU[0] * s + TUU[1] * l, TU0[1] + TUU[1] * s - TUU[0] * l]; // s desde el recodo hacia el sureste; l > 0 hacia el museo
const enTurma = (x, z) => { if (x < 1070 || x > 1172 || z < 2384 || z > 2482) return false; const a = x - TU0[0], b = z - TU0[1], s = a * TUU[0] + b * TUU[1], l = a * TUU[1] - b * TUU[0]; return s > -24 && s < 76 && l > -24 && l < 8.6 || x > 1080 && x < 1104 && z > 2390 && z < 2405; };
SINGULAR.push([1118, 1168, 2384, 2438]); for (let s = 4; s < 80; s += 7) { const [x, z] = tuP(s, -6.4); SINGULAR.push([x - 3.4, x + 3.4, z - 3.6, z + 3.6]); }
{ const a = tuP(8, -.8), l = 60; BANDAS.push({ ax: a[0], az: a[1], l, tx: TUU[0], tz: TUU[1], nx: TUU[1], nz: -TUU[0], t: 'l', c: '#6fd08a', w: 2, sinFarol: 1, P: (s, d) => tuP(8 + s, d - .8) }); }
const TU_LUZ = [[4, 5.2], [32, 5.2], [60, 5.2]];
function turmaRec(R) {
  const T = [[1110.9, 2430.1, 18.4, 'turosa', '#8a8078'], [1165.2, 2427, 4.4, 'tualma', '#a5674c'], [1152, 2427.1, 4.4, 'tualma', '#a5674c']]; for (const [x, z, h, s, rc] of T) for (const o of R) if (o.k === 'b' && Math.abs(o.p[0][0] - x * 10) < 2 && Math.abs(o.p[0][1] - z * 10) < 2) { o.h = h; o.z = s; o.rc = rc; if (o.q) o.q = o.q.map(() => 0); }
}
function turmaProps(R) { R.bac = (R.bac || []).concat(TU_LUZ.flatMap(([s, l]) => tuP(s, l - 2.6))); }
function turmaSkins() {
  // ladrillo rosado liso sobre dos fajas: placas grises con ventanas enrejadas y zocalo claro con respiraderos
  SKINS.turosa = pielM(18.4, 12.6, 1, '#8a8078', k => { const { b } = k; b('#cda194', 0, 0, 12.6, 18.4); grain(k.g, k.w, k.h, 900); b('#c9c8c4', 0, 0, 12.6, 1.5); b('#8f8c8a', 0, 1.5, 12.6, 3.1); for (const x of [2.5, 5, 7.6, 10.1, 12.57]) b('#0003', x, 1.5, .03, 3.1); b('#0003', 0, 3.1, 12.6, .03); b('#b3a793', 0, 4.6, 12.6, .34); b('#0002', 0, 4.58, 12.6, .05);
    for (const s of [.7, 1.7, 4.4, 5.3, 8.2, 9.2, 11.6]) { b('#26282a', s, .55, .5, .45); b('#5a5d5f', s, .76, .5, .03); } for (const [s, w] of [[.7, 1.6], [4.4, 1.1], [6.9, 1.1], [9.5, 1.6]]) { b('#4a4644', s - .06, 2.44, w + .12, 1.12); k.v(s, 2.5, w, 1, rnd() < .4); reja(k, s, 2.5, w, 1, '#34302e', Math.round(w / .16)); }
    for (let f = 0; f < 4; f++) { const y = 5.5 + f * 3.15; for (const [s, w, d] of [[.7, 1.5, 1], [3.5, 1, 0], [5.4, 1, 0], [7.4, 1, 0], [9.6, 1.5, 1]]) { b('#5a4a44', s - .05, d ? y - .15 : y + .55, w + .1, d ? 2.35 : 1.45); k.v(s, d ? y - .1 : y + .6, w, d ? 2.25 : 1.35, rnd() < .4); if (d) { b('#8fb0a8aa', s, y - .1, w, .85); b('#4a3e3a', s, y + .75, w, .06); } if (rnd() < .6) { const p = rnd(.3, .9); b('#8d857c', s, (d ? y + 2.15 : y + 1.95) - p, w, p); k.noL(s, (d ? y + 2.15 : y + 1.95) - p, w, p); } } } }, 512, 768);
  SKINS.tualma = pielM(4.4, 12, 1, '#a5674c', k => tuBlanco(k, 12, 4.4), 384, 160);
}
const tuBlanco = (k, l, h, zo = .95) => { const { b } = k; b('#e3e2de', 0, 0, l, h); grain(k.g, k.w, k.h, 500); for (let i = 0; i < l * 3; i++) b(pick(['#8a8d8812', '#6a6a6010', '#ffffff30']), rnd(l), rnd(zo, h), rnd(.05, .5), rnd(.3, 1.8)); b('#8f9092', 0, 0, l, zo); for (let i = 0; i < l * 1.5; i++) b('#5a5c5e55', rnd(l), rnd(.1, zo - .2), rnd(.04, .2), rnd(.1, .5)); };

/* ---------- el recodo: muro blanco del museo, medianera naranja y patio del bloque ---------- */
function tuRecodo(O) {
  // testero de la nave y su costado, encalados; hiedra en la esquina
  const H = 6.7, A = new Fachada(O, ...jdN(95.2, .08), ...jdN(84.5, .08), H, (k, l) => tuBlanco(k, l, H, 1.7), 26), B = new Fachada(O, 1115.5, 2384.7, 1102.2, 2394.5, H, (k, l) => tuBlanco(k, l, H, 1.7), 26); vecHiedra(A, 9.7, 1.4, 6.2, 30, 0, .4); vecHiedra(A, 8.6, 3.6, 2.6, 34, 0, .7); vecHiedra(B, 1.1, 2.2, 1.9, 16, 0, .6);
  // muro que cierra entre la nave y el almacen, con vallas amarillas delante
  const M = new Fachada(O, 1121.5, 2392.6, 1115.5, 2384.7, 2.7, (k, l) => tuBlanco(k, l, 2.7, .7), 26); M.rel([['b', M.l, .1, .3, M.l / 2, 2.74, 0, '#b9b8b2']]); solidBox(...M.P(M.l / 2, -.1), M.l, .3, M.ry); for (const [s, c] of [[2, '#d9a92a'], [4.4, '#4a9a8a'], [6.8, '#d9a92a']]) M.rel([['b', 2.1, .05, .05, s, 1.05, 1.6, c], ['b', 2.1, .05, .05, s, .3, 1.6, c], ...[-1, -.6, -.2, .2, .6, 1].map(d => ['b', .035, .8, .035, s + d, .68, 1.6, c]), ...[-.8, .8].map(d => ['b', .05, .06, .5, s + d, .04, 1.6, c])]);
  // medianera ciega, naranja arriba y rosa abajo, que sigue en una tapia baja
  const G = new Fachada(O, ...tuP(-17.9, -21.95), ...tuP(-7.9, -21.95), 21, (k, l) => { const { b } = k; b('#dda07c', 0, 0, l, 21); b('#c99488', 0, 0, l, 9.4); b('#0001', 0, 9.4, l, .08); grain(k.g, k.w, k.h, 900); for (let y = 1.6; y < 21; y += 1.6) b('#0000000e', 0, y, l, .04); for (let i = 0; i < 26; i++) b('#6a3a2a0c', rnd(l), rnd(18), rnd(.1, .7), rnd(.8, 4)); }, 22);
  const L = nbMarco(O, ...tuP(-25.4, -21.95), ...tuP(-17.9, -21.95)), N = '#1d1f22', pin = (F, l, y) => [['b', l, .05, .05, l / 2, y + .1, -.1, N], ['b', l, .05, .05, l / 2, y + .85, -.1, N], ...Array.from({ length: Math.round(l / .3) }, (_, i) => ['b', .03, 1.05, .03, .15 + i * .3, y + .5, -.1, N]), ...Array.from({ length: Math.round(l / .6) }, (_, i) => ['b', .03, .35, .03, .3 + i * .6, y + 1.12, .02, N, 0, .8])];
  L.rel([['b', L.l, 2.3, .3, L.l / 2, 1.15, -.1, '#c99488'], ['b', L.l + .1, .1, .4, L.l / 2, 2.32, -.1, '#b98478'], ...pin(L, L.l, 2.35)]); solidBox(...L.P(L.l / 2, -.1), L.l, .4, L.ry);
  const Q = nbMarco(O, 1082.7, 2404.1, ...tuP(-25.4, -21.95)), n = 4; Q.rel([['b', Q.l, .95, .3, Q.l / 2, .47, -.1, '#8a4f42'], ...Array.from({ length: n + 1 }, (_, i) => ['b', .5, 2.35, .4, clamp(i * Q.l / n, .25, Q.l - .25), 1.17, -.1, '#8a4f42']), ...Array.from({ length: n + 1 }, (_, i) => ['b', .6, .1, .5, clamp(i * Q.l / n, .25, Q.l - .25), 2.4, -.1, '#b98478']), ['b', Q.l, 1.25, .04, Q.l / 2, 1.6, -.14, '#3a2a28'], ...pin(Q, Q.l, 2.35)]); solidBox(...Q.P(Q.l / 2, -.1), Q.l, .4, Q.ry);
  // seto de hiedra entre los dos cuerpos del bloque, y porton del garaje en el testero gris
  const S = nbMarco(O, ...tuP(-7.9, -21.6), ...tuP(1.9, -21.6)); S.rel([['b', S.l, 2.5, .5, S.l / 2, 1.25, 0, '#466b2c']]); solidBox(...S.P(S.l / 2, 0), S.l, .6, S.ry); { const V = ['#4f7a30', '#5f8f3a', '#426a28', '#75a24a'], T = []; for (let i = 0; i < 60; i++) { const e = .5 + noise(i * 2.1) * .35; T.push(['o', e, e * .8, e * .5, noise(i * 7.3) * S.l, .2 + noise(i * 3.7) * 2.5, .3, V[i % 4], i]); } S.rel(T); }
  const E = nbMarco(O, ...tuP(2, -21.9), ...tuP(2, -6.1)); E.rel([['b', 3.4, 3, .12, E.l - 3, 1.5, .02, '#6b6867'], ['b', 3, 2.75, .14, E.l - 3, 1.37, .04, '#2f2d2e'], ...[.5, 1, 1.5, 2, 2.5].map(y => ['b', 3, .03, .16, E.l - 3, y, .05, '#4a4849'])]);
}
/* ---------- el bloque rosa ---------- */
function tuBloque(O) {
  const F = nbMarco(O, ...tuP(2, -6), ...tuP(77.2, -6.6)), G = nbMarco(O, ...tuP(2.05, -21.9), ...tuP(2, -6)), K = nbMarco(O, ...tuP(77.2, -6.6), ...tuP(77, -22.7)); for (const q of [F, G, K]) q.rel([['b', q.l, .3, .22, q.l / 2, 4.78, .1, '#b9ad99'], ['b', q.l + .2, .22, .5, q.l / 2, 18.4, .2, '#a88a80']]);
  F.rel([16, 41, 64].flatMap(s => [['b', 1.7, 3.1, .1, s, 1.55, .02, '#5d5a59'], ['b', 1.4, 2.9, .12, s, 1.45, .03, '#1d1c1d'], ['b', .5, 2.2, .14, s + .3, 1.15, .04, '#5a6468'], ['b', .05, 2.2, .16, s, 1.15, .05, '#8d9092']]));
}
/* ---------- el almacen de teja, el cobertizo y la tapia de la hiedra ---------- */
function tuMuseo(O) {
  const S0 = -12.6, S1 = 40.9, F = nbMarco(O, ...tuP(S1, 8.25), ...tuP(S0, 8.25)), l = F.l, W = [6, 9.4, 11.8, 21, 24, 33.5, 44, 46.5], T = '#a5674c'; F.rel(W.map(s => ['b', .55, .6, .08, s, 2.1, .02, '#5a4038'])); 
  // cubierta de teja a dos aguas
  esCub(O, S0 - .4, S1 + .4, 7.7, 16.4, 4.3, 5.9, T); F.rel([['b', l + .8, .16, .5, l / 2, 4.32, .3, '#8a5a44']]);
  // cobertizo de cubierta metalica y tapia
  const c = (a, b, h, z, t, tp) => { const [x, y] = tuP((a + b) / 2, z); O.caja(x, 0, y, t, h, b - a, TUR, tp); solidBox(x, y, t, b - a, TUR); }; c(41, 57, 2.7, 8.5, .35, '#b3a595'); { const [x, z] = tuP(49, 10.2); O.pieza([['b', 4, .1, 16.2, 0, 3.05, 0, '#8d7f74', 0, 0, .16], ...Array.from({ length: 11 }, (_, i) => ['b', 4, .06, .08, 0, 3.12, -7.5 + i * 1.5, '#6a5e56', 0, 0, .16])], x, z, TUR); }
  c(57, 75.6, 2, 8.4, .3, '#c9bb98'); O.pieza([['b', .4, .1, 18.6, 0, 2.03, 0, '#b0a27f'], ['b', .32, 1.9, 3.4, -.02, .98, -2, '#c4c4c6']], ...tuP(66.3, 8.4), TUR); const a = tuP(75.6, 8.3), b = etP(3.4, 5.7), Z = nbMarco(O, ...b, ...a); Z.rel([['b', Z.l, 2, .25, Z.l / 2, 1, 0, '#d6d3c8'], ['b', Z.l, .08, .35, Z.l / 2, 2.02, 0, '#b9b5a8']]); solidBox(...Z.P(Z.l / 2, 0), Z.l, .4, Z.ry); vecHiedra(Z, Z.l * .2, 3, 3.6, 40, .2, .6);
  // troncos cubiertos de hiedra detras de la tapia
  const V = ['#3a4f2c', '#46602f', '#304326', '#567238']; for (let i = 0; i < 8; i++) { const [x, z] = tuP(44 + i * 4.3, 11.8 + noise(i * 3.1) * 2.6), h = 5.4 + noise(i * 5) * 2.2, L = [], r = jRama(L); r(0, 0, 0, h, .2, i, 1.5, 0, i); r(0, h * .95, 0, 2.6, .13, i * 2, 1.15, 2, i + 3); for (let j = 0; j < 12; j++) { const q = j / 12, e = 1.5 - q * .8; L.push(['o', e, 1.1, e, (noise(i + j * 2) - .5) * .5, .8 + q * h * .95, (noise(i * 2 + j) - .5) * .5, V[(i + j) % 4], j]); } O.pieza(L.map(jdFina), x, z, i); addPost({ x, z, r: .4, k: 't' }); }
}
const esCub = (O, s0, s1, l0, l1, y0, y1, c) => { const B = new Buf(), M = (l0 + l1) / 2, k = [lin(c), lin('#b57a5c')], v = (s, l, y, n, q) => { const [x, z] = tuP(s, l); return B.v(x, y, z, TUU[1] * n * .4, .9, -TUU[0] * n * .4, 0, 0, q); }; for (const [l, n, q] of [[l0, -1, k[1]], [l1, 1, k[0]]]) { const i = v(s0, l, y0, n, q); v(s1, l, y0, n, q); v(s1, M, y1, n, q); v(s0, M, y1, n, q); B.i.push(i, i + 1, i + 2, i, i + 2, i + 3); } for (const s of [s0 + .4, s1 - .4]) { const i = v(s, l0, y0, 0, lin('#e3e2de')); v(s, l1, y0, 0, lin('#e3e2de')); v(s, M, y1, 0, lin('#e3e2de')); B.i.push(i, i + 1, i + 2); } const m = B.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m); };
/* ---------- platanos, bolardos, señales y suelo ---------- */
function tuAcera(O) {
  const plat = (x, z, i, e = 1) => { const L = [], r = jRama(L); r(0, 0, 0, 3.3 * e, .17 * e, i, 1.53, 0, i); r(0, 3.1 * e, 0, 2.3 * e, .1 * e, i - 1.3, 1.25, 3, i + 2); r(0, 2.8 * e, 0, 2.2 * e, .09 * e, i + 1.7, 1.15, 2, i + 3); for (const p of L) p[7] = p[1] > .12 ? '#b3aa98' : '#8a7f6e'; O.pieza([...L.map(jdFina), ['b', 1.1, .02, 1.1, 0, .02, 0, '#7a6a55']], x, z, .4); addPost({ x, z, r: .2, k: 't' }); };
  for (const [i, s] of [3, 13, 23, 33, 43, 53, 63, 72].entries()) plat(...tuP(s, 5.9), i + 1, .95 + noise(i * 3) * .2); for (const [i, s] of [8, 19, 30, 41, 52, 63, 72].entries()) plat(...tuP(s, -3.5), i + 11, 1 + noise(i * 5) * .2); for (const [i, [s, l]] of [[-1, -8.5], [-14.5, 4.2], [-5, 5.6]].entries()) plat(...tuP(s, l), i + 21, 1.05);
  // arbol verde del recodo, con sus tutores
  { const [x, z] = [1093.6, 2391.6]; trVerde(O, x, z, 5, 1); O.pieza([['p', .1, 1.5, .1, -.35, .75, 0, '#6a553f'], ['p', .1, 1.5, .1, .35, .75, 0, '#6a553f']], x, z, .5); }
  const bol = (x, z) => { if (calzada(x, z, .1) || pushOut(x, z, .18)) return; O.pieza([['p', .13, .85, .13, 0, .42, 0, '#2f3236']], x, z); addPost({ x, z, r: .1, k: 'b' }); }; for (let s = -11; s < 3; s += 2) bol(...tuP(s, 4.4)); for (let i = 0; i < 9; i++) { const t = i / 8; bol(lerp(1086, 1100.6, t), lerp(2399.2, 2404.6, t)); } for (let i = 0; i < 9; i++) bol(...tuP(-13 + i * 1.9, -5.6));
  for (const [s, l] of TU_LUZ) esBaculo(O, ...tuP(s, l), dir(-TUU[1], TUU[0])); trSenal(O, ...tuP(26, 5.3), TUR + PI);
  { const [x, z] = tuP(75, 4.6); O.pieza([['b', .4, 1.7, .32, 0, .85, 0, '#3f464c'], ['b', .3, .3, .02, 0, 1.4, .17, '#9ab0b8']], x, z, TUR + PI); addPost({ x, z, r: .25, k: 'b' }); } motoSitio(...tuP(27, -4.7), TUR + .4, '#1c1c1e'); motoSitio(...tuP(45.5, -4.8), TUR + .3, '#d9d9d6');
}
function tuSuelo() {
  const gris = gm(paver('#a39d92', '#0003', 32, 32)), adoq = gm(paver('#86827a', '#0004', 22, 16)); losa([tuP(-1, 4.4), tuP(76, 4.4), tuP(76, 8.3), tuP(-12.6, 8.3), tuP(-22.4, 8), [1102.2, 2394.5], [1101.6, 2397.6]], gris, -15.9, 3); losa([tuP(2, -2.7), tuP(75, -2.7), tuP(77, -6.6), tuP(2, -6)], gris, -15.9, 3); losa([[1088.6, 2399.4], [1095.8, 2403.8], tuP(-1.5, -4.8), tuP(2, -6), tuP(2, -21.9), tuP(-25.4, -21.9)], gris, -15.9, 3); losa([tuP(-7.5, -5.4), tuP(-3, -4.6), tuP(1.6, -17), tuP(1.8, -21), tuP(-5, -21), tuP(-7.5, -14)], adoq, -15.895, 1.8);
  // flecha del recodo, ceda el paso y linea de detencion
  const L = [], p = (s, l) => tuP(s, l); for (const [a, b] of [[[69, -.9], [69, .9]], [[69, -.9], [71.8, 0]], [[69, .9], [71.8, 0]]]) L.push([p(...a), p(...b), .16]); for (let i = 0; i < 5; i++) L.push([p(78.6, -2.2 + i), p(78.6, -1.7 + i), .3]); const A = [1075.6, 2402.9], u = [.781, -.624], q = (s, l) => [A[0] + u[0] * s - u[1] * l, A[1] + u[1] * s + u[0] * l]; L.push([q(0, 0), q(3.2, 0), .22]); for (let i = 0; i < 6; i++) L.push([q(3.2 + i * .26, -.62 + i * .115), q(3.2 + i * .26, .62 - i * .115), .27]); trLineas(L, '#e4e2dc', -13.94);
}
const TURMALINA = [[tuRecodo], [tuBloque], [tuMuseo], [tuAcera]].map(L => () => { const O = new Obra(60); for (const f of L) f(O); O.lista(L[0] === tuAcera ? 95 : L[0] === tuBloque ? 120 : 140); }).concat(tuSuelo);
