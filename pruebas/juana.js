// Calle de Juana Doña: fachadas en su sitio, aceras transitables, nada en la calzada y coste de dibujo. node juana.js [juego|movil]
const T=require('./base.js'),q=process.argv[2]||'juego',ok=(n,b,x='')=>{console.log(b?'  ok ':'  MAL',n,x);if(!b)process.exitCode=1};
T('juana-'+q,q==='movil'?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{},async(p,s)=>{
 await p[q==='movil'?'tap':'click']('#play');await p.waitForFunction(()=>G.on&&!ZON.tapado);
 const r=await p.evaluate(()=>{G.paused=true;const o={};
  const an=pts=>{[P.x,P.z]=pts[0];P.y=0;P.st='walk';P.car=null;let i=1,n=0;while(i<pts.length&&n++<60*70){const[x,z]=pts[i];if(hyp(x-P.x,z-P.z)<.5){i++;continue}cam.yaw=Math.atan2(x-P.x,z-P.z);I.x=0;I.y=1;cars.length=0;footStep(1/60)}I.y=0;return i===pts.length?0:[Math.round(P.x*10)/10,Math.round(P.z*10)/10]};
  const A=BANDAS[6],B=BANDAS[7],L=(b,d)=>[2,12,25,40,53].map(s=>b.P(s,d));
  o.pares=an(L(A,5.9));o.impares=an(L(B,6.0));
  o.calzada=[...posts.values()].flat().filter(p=>p.x>1020&&p.x<1050&&p.z>2494&&p.z<2563&&p.k==='b'&&calzada(p.x,p.z,-.2)).map(p=>[p.x,p.z]);
  o.locales=W.surRot.filter(([h])=>enJuana(h.x,h.z)&&h.z<2556).length;o.plazas=PLAZAS_A.filter(p=>p.x>1024&&p.x<1048&&p.z<2618).length;return o});
 ok('acera de los pares',!r.pares,JSON.stringify(r.pares));ok('acera de los impares',!r.impares,JSON.stringify(r.impares));ok('nada en la calzada',!r.calzada.length,JSON.stringify(r.calzada));ok('sin locales inventados encima',r.locales===0,r.locales);ok('siguen los coches aparcados',r.plazas>=14,r.plazas);
 const c=await p.evaluate(async()=>{P.x=1034.5;P.z=2500;P.y=0;cam.yaw=P.yaw=-.05;cam.pitch=.05;G.time=12;G.paused=false;await new Promise(r=>setTimeout(r,2500));return[renderer.info.render.triangles,renderer.info.render.calls]});ok('coste de dibujo',c[0]<620000,c.join());await s('juana-'+q);
});
