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
