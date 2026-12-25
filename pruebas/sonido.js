// claxon y sirenas: se generan sin tarjeta de sonido y se mide lo que sale. Deja los .wav en capturas/
const T=require('./base.js'),fs=require('fs'),path=require('path');
T('sonido',{},async(p)=>{
 const R=await p.evaluate(async()=>{
  const rend=async(s,f)=>{const ac=new OfflineAudioContext(2,48000*s,48000);const cmp=ac.createDynamicsCompressor(),o=ac.createGain();o.gain.value=.8;o.connect(cmp).connect(ac.destination);f(ac,o,sonEco(ac,o));const b=await ac.startRendering();return [Array.from(b.getChannelData(0)),Array.from(b.getChannelData(1))]};
  const med=(L,a,b)=>{let pk=0,e=0;for(let i=a*48000|0;i<b*48000;i++){pk=Math.max(pk,Math.abs(L[i]));e+=L[i]*L[i]}return [+pk.toFixed(3),+Math.sqrt(e/((b-a)*48000)).toFixed(4)]};
  const out={wav:{},m:{}};const pon=(k,L,...v)=>{out.wav[k]=L.map(c=>{const q=new Int16Array(c.length);for(let i=0;i<q.length;i++)q[i]=Math.max(-1,Math.min(1,c[i]*1.6))*32767;let s='';const u=new Uint8Array(q.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)});out.m[k]=v.map(([a,b])=>med(L[0],a,b))};
  pon('claxon-coche',await rend(1.6,(ac,o,e)=>sonClaxon(ac,o,e,'coche',.17,0,0,.05).off(.9)),[.1,.8],[1.3,1.6]);
  pon('claxon-tipos',await rend(4.4,(ac,o,e)=>['chico','grande','bus','exo'].forEach((k,i)=>sonClaxon(ac,o,e,k,.17,0,0,.05+i*1.1).off(.6+i*1.1))),[.1,.5],[2.3,2.7]);
  pon('claxon-lejos',await rend(1.6,(ac,o,e)=>sonClaxon(ac,o,e,'coche',.05,.6,.8,.05).off(.5)),[.1,.4]);
  for(const m of ['lamento','rafaga','bitonal'])pon('sirena-'+m,await rend(6,(ac,o,e)=>{const s=sonSirena(ac,o,e,0);s.modo(m,0);s.pon(.085,0,0,1,0)}),[1,6]);
  pon('sirena-pasa',await rend(8,(ac,o,e)=>{const s=sonSirena(ac,o,e,1);s.modo('rafaga',0);for(let t=0;t<8;t+=.05){const x=(t-4)*20,d=Math.hypot(x,6);s.pon(.085*Math.pow(1-Math.min(d/170,1),2.2),Math.sign(x)*Math.min(.85,Math.abs(x)/20),d/170,343/(343+20*x/d),t)}}),[3.5,4.5],[7,8]);
  return out});
 console.log(JSON.stringify(R.m));
 for(const k in R.wav){const [l,r]=R.wav[k].map(b=>Buffer.from(b,'base64')),n=l.length/2,b=Buffer.alloc(44+n*4);b.write('RIFF',0);b.writeUInt32LE(36+n*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(192000,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40);for(let i=0;i<n;i++){l.copy(b,44+i*4,i*2,i*2+2);r.copy(b,46+i*4,i*2,i*2+2)}fs.writeFileSync(path.join(__dirname,'capturas',k+'.wav'),b)}
 // en el juego: pitar mientras se mantiene, soltar, y una patrulla con la sirena puesta
 await p.click('#play');const c=await p.evaluate(async()=>{G.time=12;toT=.01;const w=s=>new Promise(r=>setTimeout(r,s));const e=spawnCar(false)||null;const a=newCar('turismo',P.x+3,P.z,0);cars.push(a);if(!cars.includes(a))cars.push(a);P.car=a;const n0=[];const on=SND.hornOn,of=SND.hornOff;let k=0,z=0;SND.hornOn=c=>{k++;on(c)};SND.hornOff=()=>{z++;of()};K.KeyH=1;I.horn=1;for(let i=0;i<8;i++){I.horn=1;await w(60)}const t=k;K.KeyH=0;I.horn=0;await w(700);const pol=newCar('policia',P.x+20,P.z,0);pol.cop=1;pol.siren=1;if(!cars.includes(pol))cars.push(pol);G.stars=1;await w(500);G.stars=0;return [t,k,z]});console.log('pulsaciones',JSON.stringify(c))});
