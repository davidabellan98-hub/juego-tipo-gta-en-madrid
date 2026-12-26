// Tomas Breton desde Delicias y la curva de Parroco Eusebio Cuenca: aceras transitables, muros que paran, peldaños, calzada libre, coches aparcados, trafico y coste. node tramo.js [juego|movil]
const T=require('./base.js'),q=process.argv[2]||'juego',ok=(n,b,x='')=>{console.log(b?'  ok ':'  MAL',n,x);if(!b)process.exitCode=1};
T('tramo-'+q,q==='movil'?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{},async(p,s)=>{
 await p[q==='movil'?'tap':'click']('#play');await p.waitForFunction(()=>G.on&&!ZON.tapado);
 const r=await p.evaluate(()=>{G.paused=true;const o={},R=v=>Math.round(v*10)/10;let alto=0;
  const an=pts=>{[P.x,P.z]=pts[0];P.y=0;P.st='walk';P.car=null;let i=1,n=0;while(i<pts.length&&n++<60*60){const[x,z]=pts[i];if(hyp(x-P.x,z-P.z)<.5){i++;continue}cam.yaw=Math.atan2(x-P.x,z-P.z);I.x=0;I.y=1;cars.length=0;footStep(1/60);alto=Math.max(alto,P.y)}I.y=0;return i===pts.length?0:[R(P.x),R(P.z)]};
  const linea=(f,a,b,l,d=12)=>{const L=[];for(let s=a;a<b?s<b:s>b;s+=a<b?d:-d)L.push(f(s,l));L.push(f(b,l));return L};
  o.nones=an(linea(trQ,26,100,4.6));o.pares=an(linea(trQ,30,100,-5.6));o.museo=an(linea(esP,4,170,4.1));o.edif=an(linea(esP,4,56,-6));o.rosa=an(linea(esP,82,172,-6));o.tapia=an(linea(etP,3,22,4.2));o.plaza=an([esP(64,-4),esP(64,-18)]);
  alto=0;o.sube=an([esP(12,4.2),esP(12,7)]);o.alto=R(alto);o.baja=an([esP(12,7),esP(12,13),esP(30,13),esP(30,4)]);o.ybaja=R(P.y);
  o.muroNon=an([trQ(60,4.6),trQ(60,12)])!==0;o.muroPar=an([trQ(60,-5.6),trQ(60,-11)])!==0;o.hiedra=an([etP(12,4),etP(12,9)])!==0;o.verja=an([esP(120,4.2),esP(120,9)])!==0;o.lad=an([esP(30,-6),esP(30,-10)])!==0;o.valla=an([esP(-6,14),esP(-13,14)])!==0;
  const E=[...tramos('breton'),...tramos('eusebio')].filter(e=>e.w>3&&e.x.some((x,i)=>hyp(x-960,e.z[i]-2487)<60||hyp(x-1240,e.z[i]-2510)<90));o.calles=E.length;o.obst=[];for(const c of E)for(let t=0;t<c.len;t+=1)for(const f of[-1.6,0,1.6]){const a=along(c,1,t,f),en=enTramo(a.x,a.z)||enEusebio(a.x,a.z);if(en&&pushOut(a.x,a.z,.9))o.obst.push([R(a.x),R(a.z)])}
  o.plazas=PLAZAS_A.filter(a=>enTramo(a.x,a.z)||enEusebio(a.x,a.z)).length;o.arbol=0;for(let i=0;i<W.props.tree.length;i+=2)if(enTramo(W.props.tree[i],W.props.tree[i+1])||enEusebio(W.props.tree[i],W.props.tree[i+1]))o.arbol++;
  o.inventados=Object.keys(TIENDAS.breton).filter(n=>n>12&&n<38).length;return o});
 for(const[k,n]of Object.entries({nones:'acera de los nones',pares:'acera de los pares',museo:'acera de las vias',edif:'acera del bloque de galerias',rosa:'acera del bloque rosa',tapia:'acera de la tapia',plaza:'plazoleta',sube:'peldaños de la explanada',baja:'vuelta por las vias'}))ok(n,!r[k],JSON.stringify(r[k]));
 ok('la explanada queda en alto',r.alto===.3&&r.ybaja===0,[r.alto,r.ybaja].join());
 for(const[k,n]of Object.entries({muroNon:'casas de los nones',muroPar:'casas de los pares',hiedra:'tapia de la hiedra',verja:'verja del museo',lad:'bloque de galerias',valla:'cerca de chapa'}))ok(n+' para',r[k]);
 ok('calzada libre',r.calles>1&&!r.obst.length,JSON.stringify([r.calles,r.obst.slice(0,8)]));ok('plazas de aparcamiento',r.plazas>15,r.plazas);ok('sin arboles genericos',!r.arbol,r.arbol);ok('sin locales inventados',!r.inventados,r.inventados);
 // mirando hacia Delicias ya se dibujaban unos 675.000 triangulos antes de rehacer la calle
 for(const[n,v]of[['delicias',[[918,2483],1.65]],['meson',[[975,2487.5],1.65]],['curva',[[1192,2463],.95]],['cipreses',[[1215,2478],.61]],['vuelta',[[1262,2545],3.75]]]){const c=await p.evaluate(async([[x,z],y])=>{[P.x,P.z]=[x,z];P.y=0;P.st='walk';cam.yaw=P.yaw=y;cam.pitch=.05;G.time=12;G.paused=false;await new Promise(r=>setTimeout(r,2000));return[renderer.info.render.triangles,renderer.info.render.calls]},v);ok('coste de dibujo, '+n,c[0]<(n==='delicias'||n==='meson'?720000:620000),c.join());await s('tramo-'+q+'-'+n)}
});
