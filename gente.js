'use strict';
/* Personas realistas: cuerpos, caras y ropa de MakeHuman (CC0) preparados por personas/crea.py y guardados en gente.json.
   Cada persona ocupa una fila de una textura con sus 17 articulaciones y sus colores; cada pieza (cabeza, top, pantalón, pelo, calzado) es una malla repetida
   que lee esa fila en la tarjeta gráfica. Las poses las sigue calculando people.js. Si el archivo no carga, people.js dibuja los muñecos sencillos. */
const GE = { ok: false, m: {}, all: [], esq: null, n: 0, D: null, T: null, sc: null }, GE_N = 128, GE_J = 17;
const GE_VP = `attribute vec4 aJ;attribute vec4 aW;attribute float aT;attribute float aR;uniform highp sampler2D gT;varying vec3 vT;
mat4 gM(float j){int x=int(j+.5)*3,y=int(aR+.5);vec4 a=texelFetch(gT,ivec2(x,y),0),b=texelFetch(gT,ivec2(x+1,y),0),c=texelFetch(gT,ivec2(x+2,y),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
mat4 gB(){return gM(aJ.x)*aW.x+gM(aJ.y)*aW.y+gM(aJ.z)*aW.z+gM(aJ.w)*aW.w;}
`;
function geShader(m, pelo, dep) {
  m.onBeforeCompile = s => {
    s.uniforms.gT = { value: GE.T }; s.vertexShader = GE_VP + s.vertexShader; const beg = 'vec3 transformed=(gB()*vec4(position,1.)).xyz;vT=texelFetch(gT,ivec2(51+int(aT+.5),int(aR+.5)),0).rgb;';
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', beg).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=mat3(gB())*normal;'); if (dep) return;
    s.fragmentShader = 'varying vec3 vT;\n' + s.fragmentShader.replace('#include <map_fragment>', pelo ? 'vec4 gq=texture2D(map,vUv);if(gq.a<.42)discard;diffuseColor.rgb*=gq.rgb*vT;' : 'vec4 gq=texture2D(map,vUv);diffuseColor.rgb*=gq.rgb*mix(vec3(1.),vT,clamp((gq.a-.35)/.65,0.,1.));');
  }; m.customProgramCacheKey = () => 'gente' + (pelo ? 1 : 0) + (dep ? 'd' : ''); return m;
}
async function geLoad() {
  if (!renderer.capabilities.isWebGL2) throw new Error('gente: hace falta WebGL2'); const r = await fetch('gente.json'); if (!r.ok) throw new Error('gente.json ' + r.status); const L = await r.json();
  const s = atob(L.bin), u8 = new Uint8Array(s.length); for (let i = 0; i < u8.length; i++) u8[i] = s.charCodeAt(i); const B = u8.buffer;
  const maps = await Promise.all(L.tex.map(t => new Promise((ok, no) => { const im = new Image(); im.onload = () => { const q = new THREE.Texture(im); q.encoding = THREE.sRGBEncoding; q.anisotropy = TOUCH ? 2 : 6; q.needsUpdate = true; ok(q); }; im.onerror = () => no(new Error('gente: imagen')); im.src = 'data:image/webp;base64,' + t; })));
  GE.D = new Float32Array(64 * 4 * GE_N); GE.T = new THREE.DataTexture(GE.D, 64, GE_N, THREE.RGBAFormat, THREE.FloatType); GE.T.needsUpdate = true; GE.K = 1 / L.K;
  const mats = [0, 1, 2].map(k => geShader(new THREE.MeshLambertMaterial({ map: maps[k === 2 ? 1 : 0], side: k === 1 ? THREE.DoubleSide : THREE.FrontSide }), k === 1)), dep = geShader(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false, true);
  for (const z of L.piezas) {
    const q = GE.m[z.n] = z.lod.map(d => {
      if (!d) return null; const g = new THREE.InstancedBufferGeometry(), p = new Int16Array(B, d.p, d.v * 3), f = new Float32Array(p.length); for (let i = 0; i < f.length; i++) f[i] = p[i] / 30000;
      g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B, d.nn, d.v * 3), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(B, d.u, d.v * 2), 2, true)); g.setAttribute('aJ', new THREE.BufferAttribute(new Uint8Array(B, d.j, d.v * 4), 4)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(B, d.w, d.v * 4), 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(new Uint8Array(B, d.t, d.v), 1));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(B, d.ix, d.i), 1)); const R = new THREE.InstancedBufferAttribute(new Float32Array(GE_N), 1); R.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aR', R); g.instanceCount = 0;
      const o = new THREE.Mesh(g, mats[z.mat]); o.customDepthMaterial = dep; o.frustumCulled = false; o.castShadow = !z.n.endsWith('_ojo'); o.visible = false; o.n = 0; o.R = R; GE.all.push(o); return o;
    }); if (!q[0]) delete GE.m[z.n]; else if (!q[1]) q[1] = z.n.endsWith('_ojo') ? null : q[0];
  }
  GE.esq = {}; for (const s in L.esq) { const e = L.esq[s]; GE.esq[s] = { ...e, bi: Float32Array.from(e.bi.flat()), leg: e.muslo + e.pierna, finM: ['L', 'R'].map(k => { const f = e.fin[k]; return new M4().set(f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7], f[8], f[9], f[10], f[11], 0, 0, 0, 1); }) }; }
  GE.ok = true; peopleTo(GE.sc || scene);
}
const geLum = h => { const c = colr(h); return c.r * .3 + c.g * .59 + c.b * .11; }, geMujer = c => c.face === 2 || !!c.skirt || !!c.cara;
/* qué piezas lleva cada uno, según su descripción (la misma que usan los muñecos sencillos) */
function gePiezas(h, c) {
  const id = h.id || .5, yo = h === P || h.net, m = geMujer(c), s = m ? '_m' : '_h', q = [], v = (n, k) => (id * k * 97 % 1 * n) | 0, dark = geLum(c.skin) < .11, cana = c.hair && geLum(c.hair) > .2 && Math.abs(colr(c.hair).r - colr(c.hair).b) < .1;
  const ca = yo ? 'hP' : m ? dark ? 'mD' : c.face === 3 || cana ? 'mC' : 'mA' : dark ? 'hD' : c.face === 3 || cana ? 'hC' : c.face === 1 ? 'hB' : 'hA'; q.push(ca, ca + '_ojo');
  if (!yo && c.hair && c.hs !== 3 && !(dark && !m && c.hs !== 2) && !(c.hat && c.hs === 2)) q.push(m ? c.hs === 2 ? 'rizado_m' : c.hat ? 'coleta_m' : ['largo_m', 'coleta_m', 'melena_m'][c.pelo ?? v(3, 3)] : c.hs === 2 ? 'rizado_h' : ['corto1_h', 'corto2_h', 'corto3_h'][v(3, 5)]);
  const falda = m && c.skirt, vest = falda && !c.sk && (c.sl || id > .5); let top;
  if (c.chandal && !m) top = 'chaqueta'; else if (c.traje) top = 'traje' + s; else if (c.cop) top = 'jersey' + s; else if (c.vest) top = (geLum(c.vest) > .3 ? 'jersey' : 'camisa') + s; else if (vest) top = 'vestido_m'; else if (c.coat) top = (id > .55 && !yo && !c.cara ? 'traje' : 'cazadora') + s; else if (c.in) top = (yo || id > .35 ? 'cazadora' : 'camisa') + s; else if (c.sl) top = 'camiseta' + s; else top = ['jersey', 'camisa'][v(2, 7)] + s;
  q.push(top); if (c.vest) q.push((geLum(c.vest) > .3 ? 'chaleco' : 'chalina') + s);
  if (falda) q.push(c.boot ? 'muslos_m' : 'piernas_m'); if (!vest) q.push(falda ? 'falda_m' : (m ? 'vaqueros_m' : c.cop || c.traje || top === 'traje_h' || c.vest && !yo ? 'pantalon_h' : 'vaqueros_h')); const cl = geLum(c.shoe || '#1a1a1a'); q.push(c.boot && falda ? 'bota_m' : (cl > .3 || c.chandal ? 'deportiva' : 'zapato') + s);
  return q;
}
function geFila(h, c, sexo) { // abre una fila para esta persona: colores y piezas
  if (GE.n >= GE_N) return -1; const r = GE.n++, o = r * 256, D = GE.D, K = GE.K, k = (c.top || '') + (c.in || '') + (c.leg || '') + (c.hat || '') + (c.shoe || '') + (c.coat ? 1 : 0) + (c.sl || 0) + (c.chandal ? 1 : 0) + (c.traje ? 1 : 0) + (c.vest || ''); if (h.gk !== k || h.gc !== c) { h.gk = k; h.gc = c; h.gp = gePiezas(h, c); }
  const put = (i, col, f = K) => { const a = o + (51 + i) * 4, q = colr(col); D[a] = q.r * f; D[a + 1] = q.g * f; D[a + 2] = q.b * f; }; D[o + 204] = D[o + 205] = D[o + 206] = 1; put(1, c.skin, K * .88); c.hs === 3 ? put(2, c.skin, K * .62) : put(2, c.hair || '#1c1512'); put(3, c.top || '#444'); put(4, c.in || '#e8e4da'); put(5, c.sk || c.leg || '#222'); put(6, c.boot || c.shoe || '#1a1a1a'); put(7, c.tights || c.skin, c.tights ? K : K * .88); put(8, c.vest || '#333'); return r;
}
function geJunta(r, j, M, bi) { // matriz de piel = articulación × reposo inverso
  const a = M.elements, o = r * 256 + j * 12, D = GE.D, b = j * 12; for (let i = 0; i < 3; i++) { const x = a[i], y = a[i + 4], z = a[i + 8]; for (let k = 0; k < 4; k++) D[o + i * 4 + k] = x * bi[b + k] + y * bi[b + 4 + k] + z * bi[b + 8 + k] + (k === 3 ? a[i + 12] : 0); }
}
function gePon(h, r, d) { const l = d > (TOUCH ? 9 : 17) ? 1 : 0; for (const n of h.gp) { const q = GE.m[n], o = q && (q[l] || (l ? null : q[0])); if (o && o.n < GE_N) o.R.array[o.n++] = r; } }
function geEnd() { if (!GE.ok) return; for (const o of GE.all) { o.visible = o.n > 0; o.geometry.instanceCount = o.n; if (o.n) o.R.needsUpdate = true; } GE.T.needsUpdate = GE.n > 0; }
const geBegin = () => { GE.n = 0; for (const o of GE.all) o.n = 0; };
