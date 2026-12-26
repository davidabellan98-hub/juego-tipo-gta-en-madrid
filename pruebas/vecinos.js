// Los vecinos de Tomas Breton, 39, y la curva de Alonso Martos: aceras transitables, portal de casa y encargo accesibles, muros que paran, calzada libre, trafico y coste. node vecinos.js [juego|movil]
const T=require('./base.js'),q=process.argv[2]||'juego',ok=(n,b,x='')=>{console.log(b?'  ok ':'  MAL',n,x);if(!b)process.exitCode=1};
T('vecinos-'+q,q==='movil'?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{},async(p,s)=>{
 await p[q==='movil'?'tap':'click']('#play');await p.waitForFunction(()=>G.on&&!ZON.tapado);
 const r=await p.evaluate(()=>{G.paused=true;const o={};
  const an=pts=>{[P.x,P.z]=pts[0];P.y=0;P.st='walk';P.car=null;let i=1,n=0;while(i<pts.length&&n++<60*60){const[x,z]=pts[i];if(hyp(x-P.x,z-P.z)<.5){i++;continue}cam.yaw=Math.atan2(x-P.x,z-P.z);I.x=0;I.y=1;cars.length=0;footStep(1/60)}I.y=0;return i===pts.length?0:[Math.round(P.x*10)/10,Math.round(P.z*10)/10]};
  o.nones=an([[1046,2487.7],[1036.5,2487],[1024.5,2486],[1012,2484.8],[1000,2483.6]]);o.pares=an([[1012,2495.4],[1000,2494.4],[988,2493.3]]);
  o.curva=an([amQ(19,-3.4),amQ(12,-3.4),amQ(6,-3.5),[1035.6,2437]]);o.mural=an([amQ(16,3.6),amQ(4,3.6),[1028.6,2436],[1028.4,2441]]);
  o.garaje=an([amQ(16,-3.4),amQ(16,-8)])!==0;o.tapia=an([amQ(11,-3.4),amQ(11,-8)])!==0;o.muro=an([[1029,2434],[1020,2434]])!==0;o.muro2=an([[1031,2415],[1022,2415]])!==0;o.amarilla=an([[1026,2486],[1026,2478]])!==0;
  const e=W.edges.filter(e=>e.x.some((x,i)=>hyp(x-1034,e.z[i]-2432)<14)&&e.w>3);o.calles=e.length;o.obst=[];for(const c of e)for(let t=0;t<c.len;t+=1){const a=along(c,1,t,0);if(hyp(a.x-1036,a.z-2432)<18&&pushOut(a.x,a.z,1.1))o.obst.push([Math.round(a.x),Math.round(a.z)])}
  o.inventados=['30','32','33','35','37'].filter(n=>TIENDAS.breton[n]).length;return o});
 for(const[k,n]of Object.entries({nones:'acera de los nones, 41 a 31',pares:'acera de los pares',curva:'acera del garaje',mural:'acera del mural'}))ok(n,!r[k],JSON.stringify(r[k]));
 for(const[k,n]of Object.entries({garaje:'garaje de ladrillo',tapia:'tapia ocre',muro:'muro del mural',muro2:'muro del parque',amarilla:'casa amarilla'}))ok(n+' para',r[k]);
 ok('calzada de la curva libre',r.calles>0&&!r.obst.length,JSON.stringify([r.calles,r.obst]));ok('sin locales inventados',!r.inventados,r.inventados);
 for(const[n,v]of[['casa',[[1037,2493],3.0]],['curva',[[1046,2425.5],-.95]],['mural',[[1037,2429],-1.57]]]){const c=await p.evaluate(async([[x,z],y])=>{[P.x,P.z]=[x,z];P.y=0;cam.yaw=P.yaw=y;cam.pitch=.05;G.time=12;G.paused=false;await new Promise(r=>setTimeout(r,2000));return[renderer.info.render.triangles,renderer.info.render.calls]},v);ok('coste de dibujo, '+n,c[0]<620000,c.join());await s('vecinos-'+q+'-'+n)}
});
