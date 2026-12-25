'use strict';
/* Luces de los vehículos. Cada faro ilumina de verdad lo que tiene delante (suelo, fachadas, coches y gente) con el corte
   de una luz de cruce europea, se atenúa con la distancia, no atraviesa edificios y, en tu coche, proyecta sombras.
   Se hace dentro de los sombreadores de three.js: una sola lista de luces compartida por todos los materiales. */
const LUZ = { modo: 0, N: TOUCH ? 4 : 8, O: TOUCH ? 6 : 14, S: TOUCH ? 5 : 12, n: 0, px: 0, cars: [] };   // modo: 0 automático, 1 largas, 2 apagadas
LUZ.F = new Float32Array(4 + LUZ.N * 16); LUZ.P = new Float32Array(LUZ.O * 12); LUZ.B = new Float32Array(LUZ.S * 4);
{
  const C = THREE.ShaderChunk, D = `
#ifndef LUZ_COCHES
#define LUZ_COCHES
uniform vec4 luzF[${1 + LUZ.N * 4}];uniform vec4 luzP[${LUZ.O * 3}];uniform vec4 luzB[${LUZ.S}];
vec3 luzPelicula(vec3 c){return c/(1.+max(c.r,max(c.g,c.b))*1.15);}
float luzTope(float e){return e/(1.+e*.2);}
vec3 luzCoches(vec3 p,vec3 n,vec3 v,float brillo){
  vec3 T=vec3(0.);
  vec2 so=vec2(1.); if(luzF[0].x>0.&&luzF[0].z>0.){ vec3 d=p-luzF[1].xyz; float z=dot(d,luzF[2].xyz); if(z>.4&&z<60.){ vec3 R=luzF[3].xyz; float y=dot(d,cross(R,luzF[2].xyz)); vec2 a=vec2(-1.,1.)*abs(luzF[3].w),dx=vec2(dot(d,R))-a,rr=dx*dx+z*z;
    for(int j=0;j<${LUZ.S};j++){ if(float(j)>=luzF[0].z)break; vec4 O=luzB[j]; vec2 u=((O.x-a)*dx+O.y*z)/rr,px=a+dx*u-O.x,pz=z*u-O.y,pe=.03+.07*(1.-u)/max(u,vec2(.08)); so*=mix(vec2(1.),smoothstep(O.z-pe,O.z+pe,sqrt(px*px+pz*pz)),step(.01,u)*step(u,vec2(.985))*step(y*u,O.ww)); } } }
  for(int i=0;i<${LUZ.N};i++){ if(float(i)>=luzF[0].x)break;
    vec4 A=luzF[1+i*4],B=luzF[2+i*4],R=luzF[3+i*4],L=luzF[4+i*4]; vec3 d=p-A.xyz; float z=dot(d,B.xyz); if(z<.12||z>95.)continue;
    float x=dot(d,R.xyz); if(abs(x)>z*1.7+1.2)continue; float y=dot(d,cross(R.xyz,B.xyz)),q=x/z,lim=q<0.?mix(L.z,L.y,min(1.,-q*2.2)):mix(L.z,L.w,min(1.,q*2.2)),muro=1.-smoothstep(lim+.5,lim+2.5,length(vec2(x,z))); if(muro<=0.)continue;
    float bo=abs(R.w)<.05?.03:.009,t=y/z,w=max(0.,-t),an=.13+.62*min(w*9.,1.),d2=z*z+x*x+y*y; vec2 I=i==0?vec2(A.w,B.w)*so:vec2(A.w+B.w,0.),h=(i==0?vec2(x)+vec2(1.,-1.)*abs(R.w):vec2(x))/z,cut=-.011+clamp(h,0.,.17)*.27,h2=h*h;
    vec2 cr=5200./(1.+pow(w/.03,2.4))*exp(-h2/(an*an))*smoothstep(cut+bo,cut-bo,vec2(t))+15.*exp(-h2*2.5-t*t*3.)+L.x*10000.*exp(-h2/.028-t*t/.007);
    vec3 l=-d/sqrt(d2); float e=dot(I,cr)/(d2+.4),E=e*sqrt(max(dot(n,l),0.)),G=brillo>0.?e*pow(max(dot(n,normalize(l+v)),0.),70.)*brillo:0.;
    T+=(luzTope(E)+min(G,4.))*muro*(R.w<0.?vec3(.86,.94,1.1):vec3(1.12,.93,.66)); }
  for(int i=0;i<${LUZ.O};i++){ if(float(i)>=luzF[0].y)break;
    vec4 A=luzP[i*3],c=luzP[1+i*3],D=luzP[2+i*3]; vec3 l=A.xyz-p; float d2=dot(l,l); if(d2>A.w*A.w)continue; float r=sqrt(d2); l/=r; float f=1.-d2/(A.w*A.w),k=c.w>.5?smoothstep(-.15,.75,dot(-l,D.xyz)):1.; T+=c.rgb*(f*f*k*(pow(max(dot(n,l),0.),.6)+brillo*.6*pow(max(dot(n,normalize(l+v)),0.),50.))/(d2+.35)); }
  return T; }
#endif
`;
  C.lights_pars_begin += D;
  C.lights_fragment_end += `
#if defined(LAMBERT)||defined(PHONG)||defined(STANDARD)
if(luzF[0].x+luzF[0].y>0.){
#if defined(STANDARD)
  reflectedLight.directDiffuse+=luzPelicula((material.diffuseColor+.05)*luzCoches(geometry.position,geometry.normal,geometry.viewDir,clamp(1.-material.roughness,0.,1.)*1.5));
#elif defined(PHONG)
  reflectedLight.directDiffuse+=luzPelicula(material.diffuseColor*luzCoches(geometry.position,geometry.normal,geometry.viewDir,1.));
#else
  reflectedLight.directDiffuse+=luzPelicula(material.diffuseColor*luzCoches(geometry.position,geometry.normal,geometry.viewDir,0.));
#endif
}
#endif
`;
  for (const k of ['lambert', 'phong', 'standard', 'physical']) Object.assign(THREE.ShaderLib[k].uniforms, { luzF: { value: LUZ.F }, luzP: { value: LUZ.P }, luzB: { value: LUZ.B } });
}
/* faros y pilotos como objetos: cada vértice sabe a qué luz pertenece y cada coche manda su estado */
const LUZ_T = { fija: 0, faro: 1, piloto: 2, atras: 3, izq: 4, der: 5, freno: 6 }, luzMat = new THREE.MeshBasicMaterial({ vertexColors: true }), luzAmb = { value: 1 };
luzMat.onBeforeCompile = s => { s.uniforms.luzAmb = luzAmb; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tl;attribute vec4 e1;attribute vec3 e2;varying float vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=tl<.5?1.:tl<1.5?e1.x:tl<2.5?e1.y*.45+e1.z*1.5:tl<3.5?e1.w:tl<4.5?e2.x:tl<5.5?e2.y:e1.z*1.5;if(tl>.5&&e2.z>.5)vE=-1.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE;uniform float luzAmb;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vE<0.?vec3(.01):diffuseColor.rgb*(luzAmb*.42+vE*1.9)+max(vE-.55,0.)*.35;'); };
function luzGeo(l, max) { // [geometría, color, matriz, tipo]
  const g = mergeG(l), n = g.attributes.position.count, t = new Float32Array(n); let o = 0; for (const [q, , , k] of l) { const m = q.index ? q.index.count : q.attributes.position.count; t.fill(k || 0, o, o + m); o += m; }
  g.setAttribute('tl', new THREE.BufferAttribute(t, 1)); for (const [k, s] of [['e1', 4], ['e2', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } return g;
}
/* resplandor: lo que ve el ojo al mirar de frente una lámpara. Depende del ángulo y de la distancia */
const LG_N = 900, lgP = new Float32Array(LG_N * 3), lgC = new Float32Array(LG_N * 3), lgS = new Float32Array(LG_N), lgG = new THREE.BufferGeometry(); let lgN = 0;
lgG.setAttribute('position', new THREE.BufferAttribute(lgP, 3)); lgG.setAttribute('col', new THREE.BufferAttribute(lgC, 3)); lgG.setAttribute('sz', new THREE.BufferAttribute(lgS, 1)); for (const k in lgG.attributes) lgG.attributes[k].setUsage(THREE.DynamicDrawUsage);
const lgM = new THREE.Points(lgG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: 800 } }, vertexShader: 'attribute vec3 col;attribute float sz;uniform float h;varying vec3 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=-p.z;p.xyz*=1.-min(.35,d*.04)/max(d,.1);c=col*exp(-d*.0045);gl_Position=projectionMatrix*p;gl_PointSize=clamp(sz*h/d,2.,260.);}', fragmentShader: 'varying vec3 c;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=length(q);if(r>1.)discard;float k=exp(-r*r*70.)*1.35+exp(-r*r*10.)*.26+.07*(1.-r)*(1.-r)/(r+.12)+.10*exp(-abs(q.y)*26.)*(1.-r)*(1.-r);vec3 o=c*k;gl_FragColor=vec4(o+max(max(o.r,max(o.g,o.b))-1.,0.)*.5,1.);}' })); lgM.frustumCulled = false; lgM.renderOrder = 4; scene.add(lgM);
const luzHalo = (x, y, z, r, g, b, s) => { if (lgN >= LG_N) return; lgP[lgN * 3] = x; lgP[lgN * 3 + 1] = y; lgP[lgN * 3 + 2] = z; lgC[lgN * 3] = r; lgC[lgN * 3 + 1] = g; lgC[lgN * 3 + 2] = b; lgS[lgN++] = s; };

/* ---------- estado: qué lleva encendido cada uno ---------- */
const luzLed = c => c.T.exo || /deportivo|policia|taxi|moto|escuter/.test(c.type);
function luzGiro(c) { // hacia dónde va a girar un conductor en el próximo cruce
  if (!c.nx || !c.e || c.rev > 0) return 0; if (c.gk !== c.nx) { c.gk = c.nx; const a = along(c.e, c.d, c.e.len - .5, 0), y = Math.atan2(a.tx, a.tz), f = W.edges[c.nx[0]], b = along(f, c.nx[1], Math.min(6, f.len / 2), 0), g = angDiff(Math.atan2(b.tx, b.tz), y); c.gs = Math.abs(g) > .42 && Math.abs(g) < 2.8 ? Math.sign(g) : 0; } return c.e.len - c.s < 34 ? c.gs : 0;
}
function luzEstado(c, dt) {
  const L = c.luz || (c.luz = { f: 0, hi: 0, r: 0, b: 0, m: 0, i: 0, d: 0, id: rnd(), bl: 0, lado: 0, lt: 0, dec: 0, va: c.vf || 0, lim: [60, 60, 60], tl: 0 }), yo = c === P.car && !c.net, viva = !c.burnt && c.hp > 0, uso = viva && (c === P.car || c.ai || c.net), v = Math.abs(c.vf || 0), led = luzLed(c); if (dt > 0) { const a = (Math.abs(L.va) - v) / dt; L.dec += (clamp(a, -20, 30) - L.dec) * Math.min(1, 9 * dt); L.va = c.vf || 0; }
  // encendido: con la tarde cada conductor se acuerda en un momento distinto
  const noche = night > .1 + L.id * .3, on = uso && (yo && LUZ.modo ? LUZ.modo === 1 : noche); let hi = yo && LUZ.modo === 1 ? 1 : 0, br = uso && ((c.brk || 0) > G.t || c.net && L.dec > 2.5 || c.ai && v < .5 && !(c.rev > 0) || yo && v < .3 && !I.gas) ? 1 : 0, m = uso && (yo ? c.vf < -.2 && I.brake : (c.rev > 0 || c.net) && c.vf < -.25) ? 1 : 0; if (m) br = 0;
  if (br && L.dec > 8.5 && v > 13) br = Math.floor(G.t * 9) % 2;   // frenada de emergencia: el freno parpadea
  // intermitentes
  let g = 0; if (uso) { if (c.dazed > 0 || c.hp < 22) g = 2; else if (c.ai && !(c.cop && c.siren)) g = luzGiro(c); else if (!c.ai && v < 12 && v > .4 && Math.abs(c.st) > .17) { L.lado = Math.sign(c.st) * Math.sign(c.vf || 1); L.lt = G.t + .7; } if (!c.ai && !g && L.lt > G.t) g = L.lado; } if (c.alarma > G.t) g = 2;
  if (g !== L.g) { L.g = g; L.bl = 0; } L.bl += dt * (c.hp < 40 ? 2.5 : 1.45); const fl = g && L.bl % 1 < .52, son = fl ? 1 : 0; if (yo && g && son !== L.son && !G.paused) SND.rele(son); L.son = son;
  // una bombilla tarda en calentarse y en apagarse; un led, no
  const k = (o, t) => o + (t - o) * Math.min(1, dt / (led ? .018 : t > o ? .07 : .11)), temb = c.hp < 28 && viva ? noise(Math.floor(G.t * 13) + L.id * 50) < .35 ? .15 : 1 : 1;
  L.f = k(L.f, on ? temb : 0); L.hi = k(L.hi, on ? hi : 0); L.r = k(L.r, on ? 1 : 0); L.b = k(L.b, br); L.m = k(L.m, m); L.i = k(L.i, fl && (g === 1 || g === 2) ? 1 : 0); L.d = k(L.d, fl && (g === -1 || g === 2) ? 1 : 0); L.dia = uso && !on && led ? .5 : 0; L.roto = c.hp < 62 ? L.id < .5 ? -1 : 1 : 0; return L;
}

/* ---------- cada fotograma ---------- */
const lzV = new V3(), lzM = new M4(), lzE = [];
function luzBegin() { LUZ.cars.length = 0; lgN = 0; const n = performance.now(); LUZ.dt = Math.min(.1, (n - (LUZ.t0 || n)) / 1000); LUZ.t0 = n; }
function luzCoche(c, M, K, i) { // se llama al dibujar cada vehículo: M = su matriz, K = su malla de luces
  const L = luzEstado(c, G.on && G.paused ? 0 : LUZ.dt); if (K) { const a = K.geometry.attributes, o = i * 4, q = i * 3; a.e1.array[o] = Math.max(L.f, L.dia); a.e1.array[o + 1] = L.r; a.e1.array[o + 2] = L.b; a.e1.array[o + 3] = L.m; a.e2.array[q] = L.i; a.e2.array[q + 1] = L.d; a.e2.array[q + 2] = c.burnt ? 1 : 0; }
  const cx = camera.position.x - c.x, cz = camera.position.z - c.z, d = hyp(cx, cz); if (c.burnt || d > 330) return; const e = M.elements, T = c.T.luz, algo = L.f + L.r + L.b + L.m + L.i + L.d + L.dia > .02; if (!algo && !(c.cop && c.siren)) return;
  const at = (x, y, z) => lzV.set(x, y, z).applyMatrix4(M), Mf = c.T.moto ? moA : M, D = Math.max(d, .5), nx = cx / D, nz = cz / D, del = e[8] * nx + e[10] * nz, no = .22 + .78 * night, s0 = 1 + Math.min(d, 120) * .012;
  // faros: el ojo se deslumbra si está dentro del haz
  if (del > -.05) for (const s of T.uno ? [0] : [1, -1]) { const w = Math.max(del, 0), p = L.f * (s && s === L.roto ? 0 : 1) * (.25 + .5 * w + (1.1 + 2.4 * L.hi) * Math.pow(w, 26)) * no + L.dia * .3 * w; if (p > .02) { lzV.set(s * T.fx, T.fy, T.fz).applyMatrix4(Mf); c.T.exo || luzLed(c) ? luzHalo(lzV.x, lzV.y, lzV.z, p * .9, p * .97, p * 1.12, (.5 + .75 * p * no) * s0) : luzHalo(lzV.x, lzV.y, lzV.z, p * 1.15, p * .93, p * .62, (.5 + .75 * p * no) * s0); } }
  if (del < .1) { const w = .35 + .65 * Math.max(-del, 0); for (const s of T.uno ? [0] : [1, -1]) { const p = (L.r * .3 + L.b * 1.1) * w * (.35 + .65 * night); if (p > .02) { at(s * T.tx, T.ty, T.tz); luzHalo(lzV.x, lzV.y, lzV.z, p * 1.25, p * .1, p * .06, (.38 + .5 * L.b) * s0); } } if (L.b > .05 && !T.uno && T.ay) { at(0, T.ay, T.az); luzHalo(lzV.x, lzV.y, lzV.z, L.b * w * .7 * no, L.b * w * .05, L.b * w * .03, .4 * s0); } if (L.m > .05 && !T.uno) for (const s of [1, -1]) { at(s * (T.tx - .085), T.ty - .09, T.tz); const p = L.m * w * no; luzHalo(lzV.x, lzV.y, lzV.z, p * .8, p * .82, p * .85, .55 * s0); } }
  for (const [p, s] of [[L.i, 1], [L.d, -1]]) if (p > .04) { const q = p * (.4 + .6 * night); at(s * T.ix, del > 0 ? T.iy : T.jy, del > 0 ? T.iz : T.jz); luzHalo(lzV.x, lzV.y, lzV.z, q * 1.2, q * .55, q * .04, .55 * s0); }
  if (d < 100) LUZ.cars.push([c === P.car ? -1 : d, c, M.elements.slice(), L, Mf.elements.slice()]);
}
function luzSirena(c, M, t) { // dos focos azules que destellan en doble pulso
  const f = t * 2.1 % 1, on = f < .5 ? 1 : -1, g = f % .5, p = g < .07 || g > .13 && g < .2 || g > .26 && g < .33 ? 1 : 0, T = c.T, z = (T.cab[1] + T.cab[2]) / 2; if (p) { lzV.set(on * .28, T.H + .17, z).applyMatrix4(M); luzHalo(lzV.x, lzV.y, lzV.z, .25, .55, 2.2, 1.6 + 1.5 * night); c.azul = [lzV.x, lzV.y + .15, lzV.z]; } else c.azul = null; return p ? on : 0;
}
function luzEnd() {
  const F = LUZ.F, B = LUZ.P, S = LUZ.B, v = camera.matrixWorldInverse; camera.updateMatrixWorld(); v.copy(camera.matrixWorld).invert(); const w = v.elements, pt = (o, a, x, y, z) => { a[o] = w[0] * x + w[4] * y + w[8] * z + w[12]; a[o + 1] = w[1] * x + w[5] * y + w[9] * z + w[13]; a[o + 2] = w[2] * x + w[6] * y + w[10] * z + w[14]; }, dr = (o, a, x, y, z, f = 1) => { a[o] = (w[0] * x + w[4] * y + w[8] * z) * f; a[o + 1] = (w[1] * x + w[5] * y + w[9] * z) * f; a[o + 2] = (w[2] * x + w[6] * y + w[10] * z) * f; };
  F.fill(0); LUZ.nf = LUZ.np = 0; if (!G.inside) {
    const L = LUZ.cars.sort((a, b) => a[0] - b[0]), con = L.filter(q => q[3].f > .02 && night > .03), tope = con.length > LUZ.N ? con[LUZ.N][0] : 100; let n = 0;
    for (const [d, c, , q, e] of con) {
      if (n >= LUZ.N) break; const T = c.T.luz, o = 4 + n * 16, k = q.f * clamp((tope - d) / 14, 0, 1) * clamp(night * 1.6, 0, 1), P3 = (x, y, z) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]], p = P3(0, T.fy, T.fz), h = hyp(e[8], e[10]) || 1, ux = e[8] / h, uz = e[10] / h;
      if (G.t - q.tl > .07 || !q.tl) { q.tl = G.t || .01; const m = L => ray(c.x, c.z, p[0] + (ux * 1 + uz * L) * 55, p[2] + (uz * 1 - ux * L) * 55); const u = (a, i) => { q.lim[i] = m(a) * (55 * hyp(1, a) + c.T.L / 2) - c.T.L / 2; if (q.lim[i] > 53) q.lim[i] = 99; }; u(.45, 0); u(0, 1); u(-.45, 2); }   // hasta dónde llega sin chocar con un muro
      pt(o, F, ...p); F[o + 3] = k * (T.uno ? .5 : q.roto === 1 ? 0 : 1); dr(o + 4, F, e[8], e[9], e[10]); F[o + 7] = k * (T.uno ? .5 : q.roto === -1 ? 0 : 1); dr(o + 8, F, e[0], e[1], e[2], -1); F[o + 11] = Math.max(T.uno ? .03 : T.fx, .03) * (luzLed(c) ? -1 : 1); F[o + 12] = q.hi; F[o + 13] = q.lim[0]; F[o + 14] = q.lim[1]; F[o + 15] = q.lim[2];
      if (n === 0) F[2] = luzTapan(c, p, e, S); n++;
    }
    F[0] = LUZ.nf = n; let m = 0; const pon = (x, y, z, r, R, V, A, dx, dy, dz) => { if (m >= LUZ.O) return; const o = m++ * 12; pt(o, B, x, y, z); B[o + 3] = r; B[o + 4] = R; B[o + 5] = V; B[o + 6] = A; B[o + 7] = dx === undefined ? 0 : 1; if (dx !== undefined) dr(o + 8, B, dx, dy, dz); }, ng = clamp(night * 1.3, 0, 1);
    for (const [, c] of L) if (c.azul && c.siren) pon(...c.azul, 26, .12 * (2 + 4 * ng), .55 * (2 + 4 * ng), 4.6 * (2 + 4 * ng));
    if (ng > .05) for (const [d, c, e, q] of L) { if (d > 45) break; const T = c.T.luz, at = (x, y, z) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]], r = (q.r * .28 + q.b * .9) * ng, w = q.m * 1.5 * ng; if (r + w > .05) pon(...at(0, T.ty, T.tz - .12), 7 + 3 * q.b, r * 1.5 + w, r * .07 + w, r * .05 + w, -e[8], -e[9], -e[10]); for (const [k, s] of [[q.i, 1], [q.d, -1]]) if (k > .05) pon(...at(s * (T.ix + .22), T.iy, 0), 6, k * 1.0 * ng, k * .45 * ng, .02, s * e[0], s * e[1], s * e[2]); }
    F[1] = LUZ.np = m;
  }
  lgG.setDrawRange(0, lgN); lgM.visible = lgN > 0 && !G.inside; for (const k in lgG.attributes) lgG.attributes[k].needsUpdate = true; lgM.material.uniforms.h.value = fxM.material.uniforms.h.value; luzAmb.value = lerp(1, .16, night);
}
/* lo que se interpone delante de los faros de tu coche: personas, coches, farolas y árboles */
function luzTapan(c, p, e, S) {
  const h = hyp(e[8], e[10]) || 1, fx = e[8] / h, fz = e[10] / h, L = lzE; L.length = 0; const mete = (x, z, r, alto) => { const dx = x - p[0], dz = z - p[2], b = dx * fx + dz * fz, a = -dx * fz + dz * fx; if (b > .5 && b < 48 && Math.abs(a) < b * .9 + 1.5) L.push([b + Math.abs(a), a, b, r, alto - p[1]]); };
  for (const q of peds) if (Math.abs(q.x - p[0]) < 48 && Math.abs(q.z - p[2]) < 48) mete(q.x, q.z, .23, q.st === 'down' ? .35 : 1.75); if (P.car !== c) mete(P.x, P.z, .23, 1.75);
  for (const o of cars) if (o !== c && Math.abs(o.x - p[0]) < 48 && Math.abs(o.z - p[2]) < 48) { const r = o.T.W / 2, k = o.T.L / 2 - r, sx = Math.sin(o.yaw), sz = Math.cos(o.yaw); for (const u of k > .3 ? [k, -k] : [0]) mete(o.x + sx * u, o.z + sz * u, r, o.T.H * .92); }
  const X = Math.floor(p[0] / 12), Z = Math.floor(p[2] / 12); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const q of posts.get(key(X + i, Z + j)) || []) if (!q.down) mete(q.x, q.z, Math.min(q.r, .3) * (q.k === 'l' ? .6 : .9), q.k === 'b' ? 1.1 : 5);
  L.sort((a, b) => a[0] - b[0]); const n = Math.min(L.length, LUZ.S); for (let i = 0; i < n; i++) { S[i * 4] = L[i][1]; S[i * 4 + 1] = L[i][2]; S[i * 4 + 2] = L[i][3]; S[i * 4 + 3] = L[i][4]; } return n;
}
function luzTecla() { if (!P.car || P.car.net) return; LUZ.modo = (LUZ.modo + 1) % 3; SND.rele(1); toastSmall(['Luces automáticas', 'Luces largas', 'Luces apagadas'][LUZ.modo]); }
