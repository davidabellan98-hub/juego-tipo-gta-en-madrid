// Calle de Alonso Martos y cruce con Tomas Breton: aceras y parque transitables, muros que paran, nada en la calzada, trafico y coste. node alonso.js [juego|movil]
const T=require('./base.js'),q=process.argv[2]||'juego',ok=(n,b,x='')=>{console.log(b?'  ok ':'  MAL',n,x);if(!b)process.exitCode=1};
T('alonso-'+q,q==='movil'?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{},async(p,s)=>{
 await p[q==='movil'?'tap':'click']('#play');await p.waitForFunction(()=>G.on&&!ZON.tapado);
 const r=await p.evaluate(()=>{G.paused=true;const o={};
  const an=pts=>{[P.x,P.z]=pts[0];P.y=0;P.st='walk';P.car=null;let i=1,n=0;while(i<pts.length&&n++<60*110){const[x,z]=pts[i];if(hyp(x-P.x,z-P.z)<.5){i++;continue}cam.yaw=Math.atan2(x-P.x,z-P.z);I.x=0;I.y=1;cars.length=0;footStep(1/60)}I.y=0;return i===pts.length?0:[Math.round(P.x*10)/10,Math.round(P.z*10)/10]};
  const A=l=>[8,16,24,32,40,48,56,62].map(s=>amP(s,l));
  o.crema=an(A(4.75).slice(1));o.color=an(A(-4.15));o.curva=an([amP(60,-4.1),amQ(-3.2,-3.9),amQ(4,-3.7),amQ(12,-3.6),amQ(20,-3.35),amQ(24,-3.35)]);o.verja=an([amQ(3,3.5),amQ(9,3.7),amQ(16,3.7),amQ(21,3.7)]);
  o.casa=an([[CASA.x+CASA.nx*1.2,CASA.z+CASA.nz*1.2],[1045,2487],[1053.5,2487.6],amP(16,4.7)]);o.breton=an([[1070.5,2490],[1080,2490.4],[1092,2491.2],[1110,2492.6]]);
  o.parque=an([[1029,2434],[1029.2,2425],[1032.3,2416],[1034,2407],[1035.6,2399.6]]);
  o.muro=an([[1029.5,2425],[1022,2425]])!==0;o.tapia=an([amP(12,-4.1),amP(12,-9)])!==0;o.reja=an([amQ(10,3.6),amQ(10,8)])!==0;o.junta=an([amP(57,-4),amP(57,-9)])!==0;
  const F=W.edges.filter(e=>e.n===351||e.n===347);
  o.calzada=[...posts.values()].flat().filter(p=>p.x>1024&&p.x<1115&&p.z>2412&&p.z<2505&&F.some(e=>proj(e,p.x,p.z)[0]<e.w/2-.1)).map(p=>[p.x,p.z,p.k]);
  o.locales=W.surRot.filter(([h])=>h.x>1023&&h.x<1129&&h.z>2430&&h.z<2521&&singular(h.x,h.z)).length;o.plazas=PLAZAS_A.filter(p=>p.z<2482).length;
  o.eje=W.edges.filter(e=>e.n===351&&e.w===4.3).length;o.caja=(L=>{for(let s=12;s<62;s+=1)for(const l of[-1.4,.5])if(pushOut(...amP(s,l),.2))L.push([s,l]);return L})([]);return o});
 for(const[k,n]of Object.entries({crema:'acera de las casas blancas',color:'acera de las casas de colores',curva:'acera de la curva',verja:'acera de la verja',casa:'del portal de casa a la calle',breton:'acera de Tomas Breton',parque:'se cruza el parque'}))ok(n,!r[k],JSON.stringify(r[k]));
 ok('el muro pintado para',r.muro);ok('la tapia de la escuela para',r.tapia);ok('la verja para',r.reja);ok('las casas estan cerradas',r.junta);ok('nada en la calzada',!r.calzada.length,JSON.stringify(r.calzada));ok('calzada sin muros',!r.caja.length,JSON.stringify(r.caja));ok('sin locales inventados encima',r.locales===0,r.locales);ok('coches aparcados en la banda',r.plazas>=5,r.plazas);ok('calzada estrecha',r.eje===1,r.eje);
 // un coche de la IA recorre la calle entera, a paso fijo
 const t=await p.evaluate(()=>{const e=W.edges.find(e=>e.n===351&&e.w===4.3);cars.length=0;peds.length=0;[P.x,P.z]=amP(30,20);const a=along(e,1,3,0),c=newCar('turismo',a.x,a.z,Math.atan2(a.tx,a.tz),{ai:1,e,d:1,ln:0,s:3});c.nx=nextEdge(c,e,1);let m=0,n=0;for(;n<60*60&&c.e===e;n++){aiCar(c,1/60);if(c.e===e)m=Math.max(m,proj(e,c.x,c.z)[0])}cars.length=0;return{sale:c.e!==e,s:Math.round(n/60),desvio:+m.toFixed(2)}});ok('el trafico pasa entero',t.sale&&t.desvio<1.6,JSON.stringify(t));
 const c=await p.evaluate(async()=>{[P.x,P.z]=amP(4,5);P.y=0;cam.yaw=P.yaw=Math.atan2(-.5865,-.81);cam.pitch=.05;G.time=12;G.paused=false;await new Promise(r=>setTimeout(r,2500));return[renderer.info.render.triangles,renderer.info.render.calls]});ok('coste de dibujo',c[0]<620000,c.join());await s('alonso-'+q);
});
