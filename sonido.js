'use strict';
/* Claxon y sirenas. Se fabrican al vuelo imitando los aparatos reales, sin grabaciones:
   - claxon: dos bocinas de disco (una grave y otra aguda), con la energía entre 1,5 y 4 kHz, arranque con golpe de membrana y eco de los edificios;
   - sirena: generador electrónico por un altavoz de bocina (recortado y sin graves), con sus tres modos: lamento, ráfaga y bitonal. */
const SON = { onda: {} };
function sonEco(ac, dst) { // rebote en las fachadas
  const e = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900; e.connect(lp); [[.083, .30, -.7], [.147, .24, .7], [.236, .17, -.4], [.371, .10, .5]].forEach(([d, v, p]) => { const q = ac.createDelay(1), g = ac.createGain(); q.delayTime.value = d; g.gain.value = v; lp.connect(q).connect(g); if (ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = p; g.connect(s).connect(dst); } else g.connect(dst); }); return e;
}
function sonOnda(ac, f, tipo) { // timbre de la bocina: armonicos con los picos de resonancia del disco y de la trompeta
  const k = tipo + Math.round(f); if (SON.onda[k] && SON.onda[k].ac === ac) return SON.onda[k].w; const n = Math.min(48, Math.floor(9000 / f)), re = new Float32Array(n + 1), im = new Float32Array(n + 1), P = tipo === 'bus' ? [[620, 420, 1], [1500, 700, .7], [2600, 900, .3]] : [[f, 160, .55], [1750, 520, .75], [2850, 700, 1], [4300, 900, .42]];
  for (let i = 1; i <= n; i++) { const h = f * i; let a = .10 / i; for (const [c, w, v] of P) a += v * Math.exp(-(((h - c) / w) ** 2)); a *= .75 + .5 * Math.abs(Math.sin(i * 12.9898 + f) * 43758.5453 % 1); const p = i * i * 1.7 + f; re[i] = a * Math.cos(p); im[i] = a * Math.sin(p); }
  const w = ac.createPeriodicWave(re, im); SON.onda[k] = { ac, w }; return w;
}
/* tipo: 'coche' (la-do# aprox.), 'chico', 'bus', 'exo'. Devuelve cómo soltarlo. */
const CLAXON = { coche: [[398, 1], [503, .85]], grande: [[338, 1], [421, .9]], chico: [[432, 1], [541, .7]], exo: [[415, .9], [523, .9], [622, .55]], bus: [[262, 1], [311, .9]] };
function sonClaxon(ac, dst, eco, tipo = 'coche', v = 1, pan = 0, lej = 0, t = ac.currentTime, afina = 1) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(), os = [], L = CLAXON[tipo] || CLAXON.coche; lp.type = 'lowpass'; lp.frequency.value = 8500 * (1 - .82 * lej) + 300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 1.12, t + .014); g.gain.setTargetAtTime(v, t + .03, .05);
  for (const [f0, a] of L) { const f = f0 * afina, o = ac.createOscillator(), q = ac.createGain(); o.setPeriodicWave(sonOnda(ac, f0, tipo === 'bus' ? 'bus' : 'c')); o.frequency.setValueAtTime(f * .93, t); o.frequency.exponentialRampToValueAtTime(f * 1.004, t + .035); o.frequency.setTargetAtTime(f, t + .05, .12); q.gain.value = a * .42; o.connect(q).connect(lp); o.start(t); os.push(o); }
  const tr = ac.createOscillator(), tg = ac.createGain(); tr.type = 'triangle'; tr.frequency.value = 27; tg.gain.value = v * .045; tr.connect(tg).connect(g.gain); tr.start(t); os.push(tr);   // temblor de la membrana
  let fin = lp.connect(g); if (ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = pan; fin = g.connect(s); } fin.connect(dst); if (eco) g.connect(eco); let off = false;
  return { off(t1 = ac.currentTime) { if (off) return; off = true; t1 = Math.max(t1, t + .09); if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t1); else { g.gain.cancelScheduledValues(t1); g.gain.setValueAtTime(v, t1); } tg.gain.setTargetAtTime(0, t1, .01); g.gain.setTargetAtTime(0, t1, .017); for (const o of os) { o.frequency.setTargetAtTime(o.frequency.value * (o === tr ? 1 : .97), t1, .03); o.stop(t1 + .16); } } };
}
/* una sirena siempre en marcha y con volumen 0; el juego le dice modo, volumen, lado, distancia y Doppler */
function sonSirena(ac, dst, eco, k = 0) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), pre = ac.createGain(), ws = ac.createWaveShaper(), hp = ac.createBiquadFilter(), pk = ac.createBiquadFilter(), pk2 = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain(), s = ac.createStereoPanner ? ac.createStereoPanner() : null, cu = new Float32Array(513);
  for (let i = 0; i < 513; i++) { const x = i / 256 - 1; cu[i] = Math.tanh(x * 2.6 + .12) * .8; } ws.curve = cu; o.type = 'sawtooth'; o2.type = 'square'; const g2 = ac.createGain(); g2.gain.value = .35; pre.gain.value = .8; hp.type = 'highpass'; hp.frequency.value = 520; hp.Q.value = .8; pk.type = 'peaking'; pk.frequency.value = 1350; pk.Q.value = 1.1; pk.gain.value = 9; pk2.type = 'peaking'; pk2.frequency.value = 2900; pk2.Q.value = 1.4; pk2.gain.value = 5; lp.type = 'lowpass'; lp.frequency.value = 5200; g.gain.value = 0;
  o.connect(pre); o2.connect(g2).connect(pre); pre.connect(ws).connect(hp).connect(pk).connect(pk2).connect(lp).connect(g); (s ? g.connect(s) : g).connect(dst); if (eco) g.connect(eco);
  // modos: [centro Hz, recorrido Hz, ciclos por segundo]
  const M = { lamento: [1010, 385, .21 + k * .013], rafaga: [1040, 350, 3.1 + k * .17], bitonal: [532, 86, .82 + k * .03] }, L = {}, n = 24, re = new Float32Array(n + 1), im = new Float32Array(n + 1), N = 512;
  const curva = f => { for (let h = 1; h <= n; h++) { let a = 0, b = 0; for (let i = 0; i < N; i++) { const y = f(i / N); a += y * Math.cos(2 * PI * h * i / N); b += y * Math.sin(2 * PI * h * i / N); } re[h] = 2 * a / N; im[h] = 2 * b / N; } return ac.createPeriodicWave(re.slice(), im.slice(), { disableNormalization: true }); };
  const W = { lamento: curva(p => p < .36 ? 1 - 2 * Math.exp(-p / .36 * 3.4) : -1 + 2 * Math.exp(-(p - .36) / .64 * 3.0)), rafaga: curva(p => p < .5 ? 1 - 2 * Math.exp(-p / .5 * 3) : -1 + 2 * Math.exp(-(p - .5) / .5 * 3)), bitonal: curva(p => clamp((.25 - Math.abs(p - .25)) * 60, -1, 1)) };
  for (const m in M) { const q = ac.createOscillator(), a = ac.createGain(); q.setPeriodicWave(W[m]); q.frequency.value = M[m][2]; a.gain.value = 0; q.connect(a); a.connect(o.frequency); a.connect(o2.frequency); q.start(); L[m] = a; } o2.detune.value = 4; o.start(); o2.start(); let modo = '';
  const S = { car: null, modo(m, t = ac.currentTime) { if (m === modo) return; modo = m; for (const j in L) L[j].gain.setTargetAtTime(j === m ? M[j][1] * (1 + k * .012) : 0, t, .02); for (const q of [o, o2]) q.frequency.setTargetAtTime(M[m][0] * (1 + k * .017), t, .02); }, pon(v, pan, lej, dop, t = ac.currentTime) { g.gain.setTargetAtTime(v, t, .07); if (s) s.pan.setTargetAtTime(pan, t, .08); lp.frequency.setTargetAtTime(5200 * (1 - .8 * lej), t, .1); const d = clamp(1200 * Math.log2(dop), -220, 220); o.detune.setTargetAtTime(d, t, .1); o2.detune.setTargetAtTime(d + 4, t, .1); } }; S.modo('lamento', 0); return S;
}
/* ---------- Polígono FM: techno de nave industrial, compuesto al vuelo ---------- */
const TEC = {};
function sonTecno(ac, dst, i, t) {
  if (TEC.ac !== ac) { // bombo saturado, eco a tres semicorcheas y reverberación larga de nave
    TEC.ac = ac; const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; TEC.n = n;
    const cu = new Float32Array(257); for (let k = 0; k < 257; k++) cu[k] = Math.tanh((k / 128 - 1) * 2.4); TEC.sat = ac.createWaveShaper(); TEC.sat.curve = cu; const gs = ac.createGain(); gs.gain.value = .8; TEC.sat.connect(gs).connect(dst); TEC.duck = ac.createGain(); TEC.duck.connect(dst);
    const e = TEC.eco = ac.createGain(), q = ac.createDelay(1), fb = ac.createGain(), hp = ac.createBiquadFilter(); q.delayTime.value = 60 / 136 * .75; fb.gain.value = .48; hp.type = 'bandpass'; hp.frequency.value = 1300; hp.Q.value = .5; e.connect(q).connect(hp).connect(fb).connect(q); hp.connect(TEC.duck);
    const ir = ac.createBuffer(2, ac.sampleRate * 1.9 | 0, ac.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let k = 0; k < b.length; k++) b[k] = (Math.random() * 2 - 1) * Math.exp(-k / b.length * 6.5); } TEC.rev = ac.createConvolver(); TEC.rev.buffer = ir; const gr = ac.createGain(); gr.gain.value = .3; TEC.rev.connect(gr).connect(TEC.duck);
    TEC.ac303 = ac.createBiquadFilter(); TEC.ac303.type = 'lowpass'; TEC.ac303.Q.value = 15; const w = ac.createWaveShaper(); w.curve = cu; const ga = ac.createGain(); ga.gain.value = .4; TEC.ac303.connect(w).connect(ga); ga.connect(TEC.duck); ga.connect(e);
  }
  const b = i % 16, bar = Math.floor(i / 16) % 64, s16 = 60 / 136 / 4, hz = n => 440 * 2 ** ((n - 69) / 12), br = bar % 32 >= 24 && bar % 32 < 31, corte = bar % 8 === 7 && b >= 12;
  const osc = (tipo, f, v, l, a, to = dst) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (a) o.frequency.exponentialRampToValueAtTime(a[0], t + a[1]); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + l); o.connect(g).connect(to); o.start(t); o.stop(t + l + .02); return g; };
  const rui = (v, f, l, tipo, Q, to = dst, sube) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = TEC.n; s.loop = true; q.type = tipo; q.frequency.setValueAtTime(f, t); if (sube) q.frequency.exponentialRampToValueAtTime(sube, t + l); q.Q.value = Q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(q).connect(g).connect(to); s.start(t, Math.random() * .8); s.stop(t + l + .02); return g; };
  if (b % 4 === 0 && !br && !corte) { osc('sine', 210, 1.05, .34, [44, .075], TEC.sat); rui(.3, 3500, .012, 'highpass', .7); const g = TEC.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(.28, t); g.linearRampToValueAtTime(1, t + s16 * 2.6); }   // el resto se agacha con cada bombo
  if (b % 4 && !br) { osc('sine', hz(29), b % 4 === 2 ? .5 : .36, .13, [hz(28), .1], TEC.duck); if (b % 4 === 2) osc('sawtooth', hz(29), .05, .09, 0, TEC.duck); }
  if (b % 4 === 2) rui(br ? .16 : .5, 7600, .12, 'highpass', .8); else rui([.08, .16, 0, .2][b % 4], 9500, .03, 'highpass', .8);
  if (bar % 32 >= 8 && !br && b % 4 === 0) rui(.13, 6200, .24, 'bandpass', 1.6);
  if ((b === 4 || b === 12) && bar % 16 >= 4) { const g = rui(.62, 1500, .15, 'bandpass', 1.1); g.connect(TEC.rev); }
  if (bar % 4 === 3 && (b === 7 || b === 14 || b === 15)) osc('square', 330 - b * 9, .045, .05, [120, .04], TEC.eco);
  // linea ácida: abre y cierra el filtro a lo largo de 32 compases
  const L = [0, 0, 12, 0, 3, 0, 0, 15, 0, 12, 0, -2, 0, 7, 0, 10], S = [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1], pos = bar % 32 + b / 16;
  if (bar % 32 >= 4 && S[(b + (bar % 8 > 3 ? 3 : 0)) % 16]) { const ab = .5 - .5 * Math.cos(pos / 32 * 2 * PI), ac2 = b % 3 === 0, f = 190 + ab * 1500 + (br ? (pos - 24) * 260 : 0), o = ac.createOscillator(), g = ac.createGain(), n = hz(41 + L[b] + (bar % 16 > 11 && L[b] < 1 ? 3 : 0)); o.type = 'sawtooth'; o.frequency.setValueAtTime(n * (b % 5 ? 1 : .75), t); o.frequency.exponentialRampToValueAtTime(n, t + .035); g.gain.setValueAtTime(ac2 ? .62 : .4, t); g.gain.setTargetAtTime(0, t + s16 * .7, .02); TEC.ac303.frequency.setValueAtTime(f * (ac2 ? 3.2 : 2), t); TEC.ac303.frequency.exponentialRampToValueAtTime(f, t + s16 * .95); o.connect(g).connect(TEC.ac303); o.start(t); o.stop(t + s16 * 1.4); }
  // acorde seco con eco
  if (bar % 2 === 1 && (b === 3 || b === 10) || bar % 8 === 6 && b === 6) for (const n of [53, 56, 60, 63]) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + 700 * Math.sin(pos * .4); f.Q.value = 1.2; f.connect(TEC.eco); f.connect(TEC.rev); osc('sawtooth', hz(n), .14, .11, 0, f); }
  // subida: colchón, redoble y barrido
  if (br) { if (b === 0) for (const n of [41, 53, 56, 60]) osc('sawtooth', hz(n), .022, 60 / 136 * 4, 0, TEC.rev); const k = (pos - 24) / 7; if (b % (k > .72 ? 1 : k > .4 ? 2 : 4) === 0) rui(.05 + .16 * k, 900 + 1500 * k, .07, 'bandpass', 1.2, dst).connect(TEC.rev); if (bar % 32 === 27 && b === 0) rui(.002, 400, .1, 'highpass', 1); }
  if (bar % 32 === 0 && b === 0) rui(.3, 5200, 1.6, 'highpass', .6).connect(TEC.rev);
}
