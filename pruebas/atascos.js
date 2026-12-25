const T=require('./base.js');const sim=(p,f,a)=>p.evaluate(f,a);
const walk=()=>{window.walkOut=()=>{const a=[P.x,P.z];let far=0;for(let k=0;k<12;k++){P.x=a[0];P.z=a[1];cam.yaw=k*Math.PI/6;for(let i=0;i<240;i++){I.x=0;I.y=1;I.run=1;footStep(1/60)}far=Math.max(far,Math.hypot(P.x-a[0],P.z-a[1]))}P.x=a[0];P.z=a[1];return far|0}};
const fase=process.argv[2];
Promise.all([
T('preso',{},async(p,s)=>{await p.click('#play');await sim(p,walk);await sim(p,()=>{G.time=12;busted()});await p.waitForTimeout(4200);
 console.log(fase,'sale a pie (m):',await sim(p,()=>{const r=[P.x|0,P.z|0,walkOut()];cars.length=0;return JSON.stringify(r)}));if(fase==='despues'){await sim(p,()=>{toT=.01});await p.waitForTimeout(1200);await s('libre')}}),
...(fase==='despues'?[T('puntos',{},async(p)=>{await p.click('#play');await sim(p,walk);console.log(await sim(p,()=>{const bad=[];for(const k in PL)if(!canLeave(...PL[k]))bad.push(k);for(const g of GAR)if(!canLeave(...g))bad.push('taller');
 startJob({...MIS[6]});const it=G.job.pts.filter(q=>!canLeave(...q)).length;G.job=null;let worst=1e9;hitByCars=()=>{};for(let i=0;i<40;i++){tp(...(()=>{const L=[];for(let i=0;i<W.lim.length;i+=2)L.push([W.lim[i]/10,W.lim[i+1]/10]);for(;;){const q=[rnd(W.x0+60,W.x1-60),rnd(W.z0+60,W.z1-60)];if(dentroDe(L,...q))return q}})());worst=Math.min(worst,walkOut())}return JSON.stringify({malos:bad,items:it,peor_de_40_sitios_al_azar:worst})}))}),
T('guardada',{},async(p)=>{await p.evaluate(()=>localStorage.setItem('madrid-canalla-1',JSON.stringify({x:-395,z:-215,m:320,mi:2,t:12})));await p.reload();await p.waitForFunction(()=>!document.getElementById('play').disabled);await p.click('#play');await sim(p,walk);console.log('partida guardada dentro:',await sim(p,()=>JSON.stringify([P.x|0,P.z|0,G.money,G.mi,walkOut()])));
 await sim(p,()=>{P.x=-395;P.z=-215});await p.click('#bmenu');await p.click('#mfree');console.log('boton atascado:',await sim(p,()=>JSON.stringify([P.x|0,P.z|0,canLeave(P.x,P.z)])))})]:[])]);
