// Calle de la Turmalina, gente que no se amontona y peso por fotograma. node turmalina.js [juego|movil]
const T=require('./base.js'),q=process.argv[2]||'juego',ok=(n,b,x='')=>{console.log(b?'  ok ':'  MAL',n,x);if(!b)process.exitCode=1};
T('turmalina-'+q,q==='movil'?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{},async(p,s)=>{
 await p[q==='movil'?'tap':'click']('#play');await p.waitForFunction(()=>G.on&&!ZON.tapado);
 const r=await p.evaluate(()=>{G.paused=true;const o={},R=v=>Math.round(v*10)/10;
  const an=pts=>{[P.x,P.z]=pts[0];P.y=0;P.st='walk';P.car=null;let i=1,n=0;while(i<pts.length&&n++<60*60){const[x,z]=pts[i];if(hyp(x-P.x,z-P.z)<.5){i++;continue}cam.yaw=Math.atan2(x-P.x,z-P.z);I.x=0;I.y=1;cars.length=0;footStep(1/60)}I.y=0;return i===pts.length?0:[R(P.x),R(P.z)]};
  const lin=(a,b,l)=>{const L=[];for(let s=a;s<=b;s+=6)L.push(tuP(s,l));return L};
  o.museo=an(lin(0,72,7.1));o.bloque=an(lin(4,74,-4.7));o.plaza=an([tuP(-3,-5),tuP(-3,-18)]);
  o.muro=an([tuP(20,7),tuP(20,12)])!==0;o.cober=an([tuP(49,7),tuP(49,12)])!==0;o.tapia=an([tuP(68,7),tuP(68,12)])!==0;o.casa=an([tuP(30,-4.6),tuP(30,-10)])!==0;o.medianera=an([tuP(-12,-18),tuP(-12,-26)])!==0;o.seto=an([tuP(-3,-18),tuP(-3,-25)])!==0;
  const E=W.edges.filter(e=>!e.tun&&e.x.some((x,i)=>hyp(x-1122,e.z[i]-2407)<6)&&e.w>3);o.calles=E.length;o.obst=[];for(const c of E)for(let t=0;t<c.len;t++)for(const f of[-1.4,0,1.4]){const a=along(c,1,t,f);if(enTurma(a.x,a.z)&&pushOut(a.x,a.z,.7))o.obst.push([R(a.x),R(a.z)])}
  o.plazas=PLAZAS_A.filter(a=>enTurma(a.x,a.z)).length;o.arbol=0;for(let i=0;i<W.props.tree.length;i+=2)if(enTurma(W.props.tree[i],W.props.tree[i+1]))o.arbol++;
  // dos minutos y medio de peatones: nadie puede quedarse clavado ni formar corros
  o.corro={};for(const[n,[x,z]]of Object.entries({'junto al 48':[1103,2500],'portal del 39':[1060,2493]})){[P.x,P.z]=[x,z];cars.length=0;peds.length=0;G.time=12;const c={};let m=0,k25=0;for(let k=0;k<1500;k++){G.stars=0;P.hp=100;population(.1);cars.length=0;for(const q of peds)pedStep(q,.1);if(k>=600&&k%10===0){m++;for(const q of peds){const w=Math.floor(q.x/5)+','+Math.floor(q.z/5);c[w]=(c[w]||0)+1;if(hyp(q.x-x,q.z-z)<25)k25++}}}o.corro[n]=[R(Math.max(...Object.values(c))/m),R(k25/m),peds.length]}
  P.hp=100;return o});
 for(const[k,n]of Object.entries({museo:'acera del museo',bloque:'acera del bloque rosa',plaza:'plazoleta del garaje'}))ok(n,!r[k],JSON.stringify(r[k]));
 for(const[k,n]of Object.entries({muro:'almacen',cober:'cobertizo',tapia:'tapia de los arboles',casa:'bloque rosa',medianera:'medianera',seto:'seto'}))ok(n+' para',r[k]);
 ok('calzada libre',r.calles>0&&!r.obst.length,JSON.stringify([r.calles,r.obst.slice(0,8)]));ok('plazas de aparcamiento',r.plazas>6,r.plazas);ok('sin arboles genericos',!r.arbol,r.arbol);
 for(const n in r.corro)ok('sin corros de gente, '+n,r.corro[n][0]<2.5&&r.corro[n][1]<7,'media en el punto mas lleno, a 25 m y en total: '+r.corro[n].join());
 // antes: 552.000 + 566.000 de sombras (movil 371.000 + 387.000) en el portal y 808.000 + 417.000 (713.000 + 338.000) en Delicias
 for(const[n,v,t]of[['turmalina',[[1129,2417],.62],[400,300]],['portal',[[1060,2493],1.6],[420,330]],['delicias',[[918,2483],1.65],[560,500]]]){const c=await p.evaluate(async([[x,z],y])=>{[P.x,P.z]=[x,z];P.y=0;P.st='walk';cam.yaw=P.yaw=y;cam.pitch=.05;G.time=12;G.paused=false;await new Promise(r=>setTimeout(r,2500));G.paused=true;if(!G.hi){G.hi=true;quality()}const I=renderer.info,S=renderer.shadowMap,m=b=>{I.autoReset=false;I.reset();S.autoUpdate=false;S.needsUpdate=b;renderer.render(scene,camera);const t=I.render.triangles;I.autoReset=true;return t},a=m(false);return[Math.round(a/1e3),Math.round((m(true)-a)/1e3)]},v);ok('miles de triangulos por fotograma, '+n,c[0]+c[1]/2<(q==='movil'?t[1]*1.1:t[0]*1.35),'vista '+c[0]+', sombra '+c[1]+' (uno de cada dos)');await s('turmalina-'+q+'-'+n)}
 // si va lento, la resolucion baja por escalones antes de quitar las sombras
 const n=await p.evaluate(async()=>{const d=Object.getOwnPropertyDescriptor(window,'devicePixelRatio');Object.defineProperty(window,'devicePixelRatio',{value:3,configurable:true});G.hi=true;nitidez=0;quality();const a=renderer.getPixelRatio();nitidez=2;quality();const b=renderer.getPixelRatio();nitidez=0;quality();return[a,b,renderer.shadowMap.enabled]});ok('escalones de resolucion',n[0]>n[1]&&n[2],n.join());
});
