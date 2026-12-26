// Los peatones no pisan la calzada: conduciendo por el carril no hay atropellos. La policia no persigue por atropellar a la gente, solo si es a un agente. node atropellos.js [turismo|moto]
const T=require('./base.js'),q=process.argv[2]||'turismo',ok=(n,b,x='')=>{console.log(b?'  ok ':'  MAL',n,x);if(!b)process.exitCode=1};
T('atropellos-'+q,{},async p=>{await p.click('#play');await p.waitForFunction(()=>G.on&&!ZON.tapado);
 const r=await p.evaluate(tipo=>{renderer.render=()=>{};G.paused=true;const R={golpes:0,m:0,pasos:0,cal:0,huyen:0,huyenCal:0,gente:[],quietos:0,estrellas:0},D=down;down=(p,...a)=>{if(p!==P)R.golpes++;return D(p,...a)};const S=spawnCar;spawnCar=()=>{};
  const llena=()=>{cars.length=0;spT=0;population(.13)};
  for(const[X,Z]of[[1036,2494],[62,0],[900,1500],[100,346]]){tp(X,Z);peds.length=0;G.stars=G.heat=0;const n=nearEdge(X,Z,80,false,5),e=n.e,s=Math.min(e.len*.5,n.s),a=along(e,1,s,0),c=newCar(tipo,a.x,a.z,Math.atan2(a.tx,a.tz));putAI(c,e,e.o||1,s);P.car=c;P.x=c.x;P.z=c.z;for(let i=0;i<60;i++)spawnPed(true);
   for(let i=0;i<60*45;i++){c.hp=100;c.fast=1.6;if(i%600===300)scare(P.x,P.z,25);const v=peds.splice(0),x=c.x,z=c.z;cars.length=0;cars.push(c);aiCar(c,1/60);if(c.gone){c.gone=0;putAI(c,c.e,-c.d,2)}/* calle sin salida: media vuelta */peds.push(...v);R.m+=hyp(c.x-x,c.z-z);P.x=c.x;P.z=c.z;for(const o of peds){pedStep(o,1/60);hitByCars(o,false)}if(i%6===0){llena();cars.push(c)}
    if(i%60===0){R.gente.push(peds.length);for(const o of peds){const k=enCalzada(o.x,o.z,-.3);if(o.st==='walk'){R.pasos++;k&&R.cal++}if(o.st==='flee'){R.huyen++;k&&R.huyenCal++}}}}
   R.estrellas=Math.max(R.estrellas,G.stars);P.car=null}
  R.media=Math.round(R.gente.reduce((a,b)=>a+b,0)/R.gente.length);delete R.gente;
  // andan de verdad: nadie se queda dando vueltas en el sitio
  cars.length=peds.length=0;tp(1036,2494);for(let i=0;i<200&&peds.length<40;i++)spawnPed(true);const ini=peds.map(o=>[o,o.x,o.z,0]);for(let i=0;i<60*12;i++)for(const w of ini){pedStep(w[0],1/60);w[3]=Math.max(w[3],hyp(w[0].x-w[1],w[0].z-w[2]))}R.quietos=ini.filter(w=>w[3]<2.5).length;R.n=ini.length;
  // atropellar a la gente no sube estrellas, por muchos que sean; a un policia, si
  const u=ini.find(w=>!enCalzada(w[0].x,w[0].z,.3))[0],c=newCar(tipo,0,0,0);P.car=c;const g=R.golpes,pega=cop=>{peds.length=0;peds.push(u);u.st='walk';u.cop=cop;u.hp=2;c.x=u.x;c.z=u.z-.5;c.vx=0;c.vz=12;c.pushed=-9;hitByCars(u,false);return u.st==='down'};G.stars=G.heat=0;
  R.caen=0;for(let i=0;i<20;i++)R.caen+=pega(0);R.gente20=[G.heat,G.stars];pega(1);R.agente=G.stars;R.golpes=g;P.car=null;return R},q);
 console.log(' ',JSON.stringify(r));ok('recorrido',r.m>1500,(r.m/1000).toFixed(2)+' km');ok('sin atropellos en el carril',r.golpes===0,r.golpes);ok('sin estrellas',r.estrellas===0);ok('nadie anda por la calzada',r.cal/r.pasos<.005,r.cal+'/'+r.pasos);ok('ni al huir',r.huyenCal/Math.max(1,r.huyen)<.05,r.huyenCal+'/'+r.huyen);ok('sigue habiendo gente',r.media>=30,r.media);ok('y anda',r.quietos<=r.n*.1,r.quietos+'/'+r.n);ok('atropellar a 20 no trae a la policia',r.caen===20&&!r.gente20[0]&&!r.gente20[1],r.caen+' '+r.gente20);ok('a un agente, si',r.agente===1,r.agente)});
