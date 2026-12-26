// Cruce de Tomas Breton con Alonso Martos y Turmalina: aceras transitables, verjas y muros que paran, nada en la calzada, trafico, aparcamiento y coste. node breton.js [juego|movil]
const T=require('./base.js'),q=process.argv[2]||'juego',ok=(n,b,x='')=>{console.log(b?'  ok ':'  MAL',n,x);if(!b)process.exitCode=1};
T('breton-'+q,q==='movil'?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{},async(p,s)=>{
 await p[q==='movil'?'tap':'click']('#play');await p.waitForFunction(()=>G.on&&!ZON.tapado);
 const r=await p.evaluate(()=>{G.paused=true;const o={};
  const an=pts=>{[P.x,P.z]=pts[0];P.y=0;P.st='walk';P.car=null;let i=1,n=0;while(i<pts.length&&n++<60*110){const[x,z]=pts[i];if(hyp(x-P.x,z-P.z)<.5){i++;continue}cam.yaw=Math.atan2(x-P.x,z-P.z);I.x=0;I.y=1;cars.length=0;footStep(1/60)}I.y=0;return i===pts.length?0:[Math.round(P.x*10)/10,Math.round(P.z*10)/10]};
  const A=(l,a,b)=>[0,1,2,3,4,5,6].map(i=>nbP(a+(b-a)*i/6,l));
  o.bronce=an(A(-4.75,3,86));o.negro=an(A(8.3,2,87));o.parque=an([5.5,12,20,28,36].map(s=>nbQ(s,4.1)));o.colegio=an([[1055.2,2411.4],[1050.5,2407.4],[1041,2399],[1033,2394.4]]);
  o.portal=an([amQ(32,-3.4),amQ(26,-3.15),amQ(22,-3.15),amQ(18,-3.4),amQ(14,-3.5)]);o.casa=an([[1070.5,2490],[1090,2491.4],[1112,2493.4],[1116.2,2492.6],nbP(86,-4.6),nbP(60,-4.75)]);
  o.verjaB=an([nbP(40,-4.7),nbP(40,-9)])!==0;o.verjaN=an([nbP(40,8.3),nbP(40,12.5)])!==0;o.valla=an([nbQ(18,4.2),nbQ(18,8)])!==0;o.puerta=an([[1034,2394.8],[1026,2394.6]])!==0;o.cuna=an([[1060.5,2416],[1064,2421.6]])!==0;o.vidrio=an([[1122,2503],[1121,2514]])!==0;
  const F=W.edges.filter(e=>[347,351,352].includes(e.n));
  o.calzada=[...posts.values()].flat().filter(p=>p.x>1030&&p.x<1135&&p.z>2375&&p.z<2500&&F.some(e=>proj(e,p.x,p.z)[0]<e.w/2-.1)).map(p=>[p.x,p.z,p.k]);
  o.muros=(L=>{for(const e of F)for(let s=2;s<e.len-2;s+=1.5){const p=along(e,1,s,0);if(p.x>1030&&p.x<1130&&p.z>2375&&p.z<2505&&pushOut(p.x,p.z,.6))L.push([Math.round(p.x),Math.round(p.z)])}return L})([]);
  o.fila=PLAZAS_A.filter(p=>p.z>2412&&p.z<2488&&enCruce(p.x,p.z)).length;o.sem=W.sig.has(1047);o.locales=W.surRot.filter(([h])=>enCruce(h.x,h.z)&&singular(h.x,h.z)).length;return o});
 for(const[k,n]of Object.entries({bronce:'acera de los miradores de bronce',negro:'acera de los miradores negros',parque:'acera del parque',colegio:'carril del colegio',portal:'portal de Alonso Martos',casa:'de casa al cruce'}))ok(n,!r[k],JSON.stringify(r[k]));
 for(const[k,n]of Object.entries({verjaB:'verja de bronce',verjaN:'verja de los negros',valla:'valla roja',puerta:'puerta del colegio',cuna:'cuña de la esquina',vidrio:'cilindro de cristal'}))ok(n+' para',r[k]);
 ok('nada en la calzada',!r.calzada.length,JSON.stringify(r.calzada));ok('calzada sin muros',!r.muros.length,JSON.stringify(r.muros));ok('coches aparcados',r.fila>=25,r.fila);ok('sin semaforo en el cruce',!r.sem);ok('sin locales inventados',r.locales===0,r.locales);
 // un coche sube la calle entera y sale por el cruce
 const t=await p.evaluate(()=>{const e=W.edges.find(e=>e.a===1052&&e.b===1047);cars.length=0;peds.length=0;[P.x,P.z]=nbP(30,8.3);const a=along(e,1,3,0),c=newCar('turismo',a.x,a.z,Math.atan2(a.tx,a.tz),{ai:1,e,d:1,ln:0,s:3});c.nx=nextEdge(c,e,1);let m=0,n=0;for(;n<60*60&&c.e===e;n++){aiCar(c,1/60);if(c.e===e)m=Math.max(m,proj(e,c.x,c.z)[0])}cars.length=0;return{sale:c.e!==e,s:Math.round(n/60),desvio:+m.toFixed(2),w:e.w}});ok('el trafico pasa entero',t.sale&&t.desvio<1.6,JSON.stringify(t));
 const c=await p.evaluate(async()=>{[P.x,P.z]=nbP(3,-4.6);P.y=0;cam.yaw=P.yaw=Math.atan2(.5793,.8151);cam.pitch=.05;G.time=12;G.paused=false;await new Promise(r=>setTimeout(r,2500));return[renderer.info.render.triangles,renderer.info.render.calls]});ok('coste de dibujo',c[0]<620000,c.join());await s('breton-'+q);
});
