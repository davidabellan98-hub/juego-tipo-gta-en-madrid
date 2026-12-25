'use strict';
/* Motos: la naked y el escúter que hay aparcados por el barrio. Se cogen, se tumban en las curvas y te puedes caer.
   Lejos se dibuja un modelo simple; al acercarte, el detallado. */
const MOTO_T = {
  moto: { nom: 'la moto', L: 2.06, W: .72, H: 1.12, vm: 58, acc: 14.5, grip: 8.6, wb: 1.42, moto: 1, lat: 10.5, r: .31, asiento: .83, cab: [0, 0, 0, 0], cols: ['#c8102e', '#1c1c1e', '#1f3f7a', '#d8a516', '#e9e9e4'] },
  escuter: { nom: 'el escúter', L: 1.86, W: .7, H: 1.16, vm: 31, acc: 9.5, grip: 7.8, wb: 1.3, moto: 1, lat: 8.8, r: .225, asiento: .8, cab: [0, 0, 0, 0], cols: ['#f1f1ee', '#c8102e', '#2a4a8a', '#3a3a3c', '#d8a516'] },
};
const MOTOS = [], motoSitio = (x, z, yaw, col) => { MOTOS.push({ x, z, yaw, t: noise(x * 1.3 + z * 2.1) < .5 ? 'moto' : 'escuter', col, o: null }); addPost({ x, z, r: .45, k: 'm' }); };
const tubo = (pts, r, col, n = 14) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'catmullrom', .4), n, r, 7); g.deleteAttribute('uv'); return [g, col]; };
const bola = (x, y, z, sx, sy, sz, col, rx = 0) => { const g = new THREE.SphereGeometry(1, 18, 12); g.deleteAttribute('uv'); return [g, col, new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new V3(sx, sy, sz))]; };
const cil = (x, y, z, r, l, col, rx = 0, rz = 0, r2 = r, n = 16) => { const g = new THREE.CylinderGeometry(r2, r, l, n); g.deleteAttribute('uv'); return [g, col, new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new V3(1, 1, 1))]; };
const caj = (x, y, z, sx, sy, sz, col, rx = 0, k, ry = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.deleteAttribute('uv'); return [g, col, new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new V3(1, 1, 1)), k]; };
const perf = (pts, w, col, b = .03) => [extr(pts, w, b), col];
/* devuelve [cuerpo, luces fijas]; la dirección (horquilla, manillar y faro) va aparte porque gira */
function motoGeo(n, T) {
  const q = [], l = [], dk = '#17181b', gr = '#4a4e54', me = '#a9adb3', R = T.wb / 2, K = LUZ_T, D = [];
  if (n === 'moto') {
    // motor, chasis multitubular y escape
    q.push(perf([[-.2, .3], [.24, .3], [.3, .42], [.2, .56], [-.22, .56], [-.27, .42]], .3, gr), perf([[.02, .5], [.26, .56], [.2, .76], [-.02, .7]], .24, '#33363b', .02)); for (let i = 0; i < 5; i++) q.push(caj(0, .55 + i * .036, .11 + i * .004, .3, .012, .23, me, -.2));
    for (const s of [-1, 1]) { q.push(cil(s * .17, .43, -.05, .095, .05, '#5d6268', 0, PI / 2), cil(s * .172, .42, .13, .07, .05, '#3a3d42', 0, PI / 2), tubo([[s * .05, .93, .42], [s * .15, .74, .24], [s * .15, .6, -.14], [s * .12, .4, -.28]], .02, '#c8ccd0'), tubo([[s * .15, .74, .24], [s * .13, .52, .28], [s * .1, .34, .2]], .016, '#c8ccd0'), tubo([[s * .15, .66, -.02], [s * .11, .79, -.34], [s * .07, .84, -.7]], .016, dk), tubo([[s * .1, .4, -.24], [s * .1, .35, -.45], [s * .095, .31, -R]], .026, gr), caj(s * .24, .34, -.2, .13, .025, .05, dk), caj(s * .2, .42, -.52, .1, .02, .045, dk), tubo([[s * .15, .42, -.3], [s * .19, .42, -.5]], .012, gr)); }
    for (const s of [-.07, 0, .07]) q.push(tubo([[s, .62, .24], [s * 1.1, .5, .4], [s * 1.1, .3, .34], [.08, .24, .06]], .021, '#8b7d6c')); q.push(tubo([[.08, .24, .06], [.12, .25, -.2], [.17, .33, -.42]], .03, '#8e9297'), cil(.185, .4, -.62, .062, .42, '#c4c8cc', PI / 2 - .2), cil(.19, .443, -.835, .045, .03, dk, PI / 2 - .2), tubo([[.0, .46, -.2], [0, .62, -.34], [0, .74, -.4]], .035, '#c8102e'), caj(0, .55, .36, .3, .3, .05, '#22252a', -.1));
    // depósito, asiento y colín
    q.push(bola(0, .88, .16, .165, .15, .3, '#fff', .16), bola(0, .84, .27, .185, .12, .17, '#fff', .3), cil(0, 1.02, .2, .04, .02, me, .16), perf([[-.14, .8], [-.1, .87], [-.34, .855], [-.62, .93], [-.7, .92], [-.66, .85], [-.4, .77]], .24, '#141416', .035), perf([[-.3, .72], [-.32, .8], [-.62, .87], [-.86, .93], [-.84, .86], [-.6, .77]], .2, '#fff', .03)); for (const s of [-1, 1]) q.push(perf([[-.08, .64], [-.02, .8], [-.3, .79], [-.26, .66]], .05, '#fff', .02).concat([new M4().makeTranslation(s * .13, 0, 0)]));
    q.push(caj(0, .66, -.92, .15, .02, .3, dk, .95), caj(0, .6, -1.0, .19, .15, .012, '#f5f5f5', .25)); l.push(caj(0, .875, -.875, .16, .05, .03, '#e01818', 0, K.piloto)); for (const s of [-1, 1]) { q.push(caj(s * .13, .82, -.85, .1, .015, .015, dk)); l.push(caj(s * .2, .82, -.86, .05, .035, .045, '#ff9a1a', 0, s > 0 ? K.izq : K.der)); }
    // dirección: horquilla invertida, faro redondo, manillar ancho y espejos
    for (const s of [-1, 1]) { D.push(cil(s * .1, .5, .62, .03, .42, me, -.42), cil(s * .1, .8, .485, .037, .34, '#b98a2e', -.42), tubo([[0, 1.03, .4], [s * .14, 1.1, .4], [s * .24, 1.09, .36], [s * .37, 1.06, .3]], .013, dk), tubo([[s * .25, 1.085, .355], [s * .37, 1.06, .3]], .021, '#0e0e10', 4), tubo([[s * .22, 1.09, .37], [s * .3, 1.2, .38]], .008, dk, 4), bola(s * .32, 1.235, .375, .062, .042, .016, '#2a3036'), tubo([[s * .24, 1.07, .4], [s * .36, 1.05, .36]], .007, me, 4), caj(s * .17, .87, .47, .1, .015, .015, dk)); l.push(caj(s * .235, .87, .475, .05, .035, .045, '#ff9a1a', 0, s > 0 ? K.izq : K.der)); }
    D.push(bola(0, .88, .52, .115, .115, .1, dk), cil(0, .88, .6, .112, .03, me, PI / 2), caj(0, .98, .42, .24, .03, .12, me, -.42), caj(0, 1.06, .46, .13, .09, .03, '#101114', -.7), perf([[R + .1, .3 + .34], [R + .24, .57], [R + .3, .46], [R + .34, .47], [R + .27, .61], [R + .1, .69], [R - .14, .66], [R - .14, .62]], .12, '#fff', .015)); D.push(cil(0, .88, .622, .092, .02, '#d9dfe2', PI / 2));
    T.luz = { uno: 1, fx: 0, fy: .88, fz: .66, tx: 0, ty: .875, tz: -.9, ix: .22, iy: .87, iz: .5, jy: .82, jz: -.88 };
  } else {
    // escúter: escudo, suelo plano, cuerpo trasero, asiento largo y baúl
    q.push(perf([[.36, .3], [.56, .34], [.54, .62], [.43, .98], [.34, .98], [.42, .6], [.34, .4]], .42, '#fff', .05), perf([[-.2, .26], [.4, .26], [.42, .36], [-.2, .36]], .34, '#24262a', .03), perf([[-.18, .34], [-.12, .62], [-.16, .72], [-.62, .78], [-.86, .72], [-.9, .62], [-.62, .44], [-.42, .36]], .34, '#fff', .06), perf([[-.12, .72], [-.1, .8], [-.42, .8], [-.48, .86], [-.82, .86], [-.86, .78], [-.6, .75]], .27, '#141416', .04), perf([[-.52, .2], [-.26, .2], [-.22, .36], [-.7, .4], [-.72, .28]], .2, gr, .03));
    for (const s of [-1, 1]) q.push(caj(s * .2, .33, .1, .05, .03, .5, '#3a3d42'), tubo([[s * .12, .84, -.6], [s * .15, .88, -.82], [0, .9, -.94]], .014, me)); q.push(cil(.19, .32, -.62, .06, .4, '#3a3d42', PI / 2 - .12), cil(.19, .345, -.83, .04, .02, me, PI / 2 - .12), perf([[-.68, .92], [-.66, 1.2], [-.72, 1.24], [-1.02, 1.22], [-1.06, 1.16], [-1.04, .92]], .4, '#1c1d20', .05), caj(0, 1.06, -1.09, .3, .035, .02, '#7a1016'), caj(0, .52, -.95, .19, .15, .012, '#f5f5f5', .3), caj(0, .47, -.84, .16, .02, .24, dk, .8));
    l.push(caj(0, .69, -.91, .24, .06, .03, '#e01818', 0, K.piloto)); for (const s of [-1, 1]) { l.push(caj(s * .15, .69, -.9, .06, .05, .04, '#ff9a1a', 0, s > 0 ? K.izq : K.der), caj(s * .17, .72, .55, .08, .05, .04, '#ff9a1a', -.3, s > 0 ? K.izq : K.der)); }
    for (const s of [-1, 1]) D.push(cil(s * .085, .42, .6, .024, .4, me, -.24), tubo([[0, 1.05, .33], [s * .16, 1.07, .33], [s * .33, 1.05, .24]], .014, dk), tubo([[s * .22, 1.065, .3], [s * .33, 1.05, .24]], .022, '#0e0e10', 4), tubo([[s * .2, 1.08, .32], [s * .26, 1.2, .35]], .008, dk, 4), bola(s * .28, 1.235, .345, .06, .045, .016, '#2a3036'));
    D.push(perf([[.26, .98], [.3, 1.1], [.42, 1.08], [.5, .98], [.46, .92]], .26, '#fff', .04), caj(0, 1.115, .33, .14, .02, .09, '#101114', -.3), perf([[R + .02, .25 + .24], [R + .2, .42], [R + .25, .3], [R + .28, .31], [R + .23, .46], [R + .02, .53], [R - .16, .5], [R - .16, .46]], .13, '#fff', .02), perf([[.44, 1.08], [.385, 1.29], [.37, 1.29], [.42, 1.07]], .3, '#7f949e', .004)); D.push(bola(0, 1.0, .515, .1, .055, .02, '#d9dfe2', -.4));
    T.luz = { uno: 1, fx: 0, fy: 1.0, fz: .56, tx: 0, ty: .69, tz: -.94, ix: .17, iy: .72, iz: .58, jy: .69, jz: -.93 };
  }
  T.dir = mergeG(D); return [mergeG(q), l];
}
/* rueda con cubierta, llanta de cinco palos y disco */
function motoRueda(r, an) { const q = [], g = new THREE.TorusGeometry(r - an * .5, an * .52, 10, 26).rotateY(PI / 2); g.deleteAttribute('uv'); q.push([g, '#121214']); const a = new THREE.TorusGeometry(r - an * 1.02, .014, 6, 26).rotateY(PI / 2); a.deleteAttribute('uv'); a.scale(3, 1, 1); q.push([a, '#33363b']); for (let i = 0; i < 5; i++) { const t = i / 5 * 2 * PI, m = (r - an) / 2; q.push(caj(0, Math.cos(t) * m, Math.sin(t) * m, .04, r - an, .035, '#33363b', t)); } q.push(cil(0, 0, 0, .04, .13, '#8a8f95', 0, PI / 2)); for (const s of [-1, 1]) q.push(cil(s * .055, 0, 0, r * .5, .008, '#b9bdc2', 0, PI / 2, r * .5, 20)); return mergeG(q); }
/* el color de cada moto solo tiñe la chapa (lo blanco puro); motor, horquilla y asiento conservan el suyo */
const motoTinte = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif(min(color.r,min(color.g,color.b))<.985&&dot(instanceColor,vec3(1.))>.012)vColor.xyz=color.rgb;\n#endif'); }; m.customProgramCacheKey = () => 'moto'; return m; };
const MO = { mat: motoTinte(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#777' })), sim: motoTinte(new THREE.MeshLambertMaterial({ vertexColors: true })) };
function motoMallas(max) { // tras crear los tipos
  const im = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.castShadow = true; for (let i = 0; i < n; i++) q.setColorAt(i, new THREE.Color(1, 1, 1)); q.n = 0; scene.add(q); return q; };
  MO.dir = {}; MO.rue = {}; for (const k in MOTO_T) { MO.dir[k] = im(TYPES[k].dir, MO.mat, max); MO.rue[k] = im(motoRueda(TYPES[k].r, k === 'moto' ? .13 : .11), vMat, max * 2); } MO.lejos = im(prims(moto('#fff')), MO.sim, 120); MO.lista = [...Object.values(MO.dir), ...Object.values(MO.rue), MO.lejos];
}
const moA = new M4(), moB = new M4(), moC = new M4();
function motoDraw(c, Rm) { // dirección y ruedas; el cuerpo y las luces van con los demás vehículos
  const T = c.T, D = MO.dir[c.type], W = MO.rue[c.type]; if (D.n >= D.instanceMatrix.count) return; const col = colr(c.burnt ? '#0a0908' : c.col), giro = c.parked && !c.caida ? .45 : clamp(c.st * 1.15, -.6, .6), y0 = c.type === 'moto' ? .98 : .95, z0 = c.type === 'moto' ? .4 : .42, inc = c.type === 'moto' ? -.42 : -.24;
  // el eje de la dirección está inclinado: mover a él, girar y volver
  moA.makeTranslation(0, y0, z0).multiply(moB.makeRotationX(inc)).multiply(moB.makeRotationY(giro)).multiply(moB.makeRotationX(-inc)).multiply(moB.makeTranslation(0, -y0, -z0)).premultiply(Rm); D.setMatrixAt(D.n, moA); D.setColorAt(D.n++, col);
  (c.md || (c.md = new M4())).copy(moA); moB.makeRotationX(c.spin * .33 / T.r).setPosition(0, T.r, T.wb / 2).premultiply(moA); W.setMatrixAt(W.n++, moB); moB.makeRotationX(c.spin * .33 / T.r).setPosition(0, T.r, -T.wb / 2).premultiply(Rm); W.setMatrixAt(W.n++, moB); return moA;
}
const motoGiro = (c, dt) => { // inclinación: la que equilibra el giro a esa velocidad; parada, se apoya en la pata
  const v = Math.abs(c.vf); return clamp(-Math.atan(c.yr * c.vf / 9.8) * 1.05 - c.st * .12 * clamp(1 - v / 6, 0, 1), -.86, .86); };
function motoPose(c) { return c.caida ? 1.38 * c.caida : c === P.car || c.net ? c.roll : -.13; }
/* piernas y brazos por cinemática inversa: los pies van a las estriberas y las manos a los puños, gire lo que gire */
const ikT = new V3(), ikX = new V3(), ikZ = new V3(), ikA = new M4(), ikB = new M4(), ikI = new M4(), ikP = new V3();
function ik(o1, o2, padre, p, T, L1, L2, sg, rx, ry, rz) { // T en coordenadas del mundo; sg = 1 dobla hacia atrás (rodilla), -1 hacia delante (codo)
  ikT.copy(T).applyMatrix4(ikI.copy(padre).invert()); ikT.x -= p[0]; ikT.y -= p[1]; ikT.z -= p[2]; const d = clamp(ikT.length(), Math.abs(L1 - L2) + .05, L1 + L2 - .004), k = Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1)); ikT.normalize();
  ikX.set(rx, ry, rz).addScaledVector(ikT, -(rx * ikT.x + ry * ikT.y + rz * ikT.z)).normalize(); ikZ.crossVectors(ikX, ikT); ikA.makeBasis(ikX, ikT, ikZ); const y = -(L1 + L2 * Math.cos(k)) / d, z = -L2 * Math.sin(k) * sg / d; ikB.set(1, 0, 0, 0, 0, y, z, 0, 0, -z, y, 0, 0, 0, 0, 1); // traspuesta de la base de partida
  o1.multiplyMatrices(ikA, ikB); o1.setPosition(p[0], p[1], p[2]); o1.premultiply(padre); joint(o2, o1, 0, -L1, 0, k * sg);
}
function motoPie(h, q, E) { const k = h.mo, na = k.type === 'moto', e = q > 0 && !h.pas ? h.pie || 0 : 0, b = h.pas ? [q * .2, .5, -.5] : na ? [q * .235, .44, -.22] : [q * .13, .46, .2]; ikP.set(lerp(b[0], .3, e), lerp(b[1], .09, e), lerp(b[2], .06, e)).applyMatrix4(h.mt); ik(JN.hip, JN.knee, JN.pel, [q * E.hip[0], E.hip[1], E.hip[2]], ikP, E.muslo, E.pierna, 1, 1, 0, -q * (na ? .3 : .15)); ikP.set(0, -E.pierna, 0).applyMatrix4(JN.knee); JN.foot.copy(h.mt).multiply(ikA.makeRotationFromEuler(eul.set(na && e < .5 ? .25 : 0, q * .15, 0))).setPosition(ikP); }
function motoMano(h, q, E) { const k = h.mo, na = k.type === 'moto'; if (h.pas) ikP.set(q * .17, k.T.asiento + .28, -.12).applyMatrix4(h.mt); else ikP.set(q * (na ? .325 : .285), na ? 1.115 : 1.1, na ? .25 : .19).applyMatrix4(k.md || h.mt); ik(JN.sho, JN.elb, JN.tor, [q * E.sho[0], E.sho[1], E.sho[2]], ikP, E.brazo, E.ante, -1, 1, q * .6, 0); }
/* quién va montado: la persona se dibuja con la matriz de la moto */
function motoJinete(h, c, atras) { h.mt = c.mw; h.mo = c; h.pas = atras ? 1 : 0; h.casco = atras ? '#e9e9e4' : c.type === 'moto' ? '#16171a' : '#e9e9e4'; const s = h.st, x = h.x, y = h.y, z = h.z, v = h.v; h.st = 'moto'; h.v = 0; drawH(h, G.t, 0); h.st = s; h.x = x; h.y = y; h.z = z; h.v = v; h.mt = h.mo = null; h.casco = ''; }
function motoDibuja(t) { // después de los coches: las aparcadas que aún no son vehículos
  for (const s of MOTOS) { if (s.c || s.cd > G.t) continue; const d = hyp(s.x - camera.position.x, s.z - camera.position.z); if (d > (TOUCH ? 120 : 210)) continue; if (d > (TOUCH ? 22 : 40)) { const m = MO.lejos; if (m.n < m.instanceMatrix.count) { moB.makeRotationFromEuler(eul.set(0, s.yaw, -.13, 'YXZ')).setPosition(s.x, 0, s.z); m.setMatrixAt(m.n, moB); m.setColorAt(m.n++, colr(s.col)); } } else drawCar(s.o || (s.o = motoObj(s)), t); }
}
const motoObj = s => { const c = newCar(s.t, s.x, s.z, s.yaw, { col: s.col, parked: 1, ran: s }); cars.pop(); return c; };
const motoBegin = () => { for (const m of MO.lista) m.n = 0; }, motoEnd = () => { for (const m of MO.lista) { m.count = m.n; m.visible = m.n > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } };
/* las cercanas pasan a ser vehículos de verdad; las que nadie ha tocado vuelven a su sitio al alejarte */
function motoStep() {
  for (const s of MOTOS) {
    const d = hyp(s.x - P.x, s.z - P.z), c = s.c; if (c) { const suya = c !== P.car && !c.net && !c.left && !c.caida && hyp(c.x - s.x, c.z - s.z) < .4; if (!cars.includes(c)) { s.c = s.o = null; s.cd = G.t + 60; } else if (suya && d > 48) { cars.splice(cars.indexOf(c), 1); s.o = null; s.c = null; } continue; }
    if (s.cd) { if (s.cd > G.t || d < 60 || inView(s.x, s.z)) continue; s.cd = 0; } if (d < 34 && !cars.some(o => hyp(o.x - s.x, o.z - s.z) < 1 + (o.T.moto ? -.3 : .6))) { s.c = s.o || motoObj(s); s.o = null; cars.push(s.c); }
  }
}
function motoLista() { for (const [k, L] of posts) { const q = L.filter(p => p.k !== 'm'); if (q.length !== L.length) q.length ? posts.set(k, q) : posts.delete(k); } }   // al montar la ciudad guardaban el hueco
/* caída: quien va encima sale despedido y la moto queda en el suelo */
function motoCae(c, v, dx, dz) {
  if (!c.T.moto || c.caida || c.net) return; c.caida = Math.random() < .5 ? 1 : -1; c.st = 0; c.yr = rnd(-3, 3); SND.crash(.5, c.x, c.z); sparks(c.x, .3, c.z, 8); if (c !== P.car) return;
  P.car = null; c.parked = 1; c.left = G.t; P.x = c.x; P.z = c.z; P.y = .7; P.yaw = c.yaw; P.v = 0; P.aimT = 0; down(P, dx, dz, clamp(v * .75, 2, 13)); P.t = clamp(v * .16, 1.3, 2.8); bleed(P.x, 1, P.z, dx, dz, 5); hurt(Math.max(4, (v - 6) * 2.7)); if (P.hp > 0) toastSmall('Te has caído de la moto'); else mpBaja();
}
