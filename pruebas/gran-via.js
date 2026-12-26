// Gran Vía, Cibeles, Plaza Mayor y Colón: comercios en su sitio, plazas accesibles, esculturas y nivel de detalle. node gran-via.js [juego|movil|fallo]
const T=require('./base.js'),q=process.argv[2]||'juego',ok=(n,b,x='')=>console.log(b?'  ok ':'  MAL',n,x);
if(q==='juego')T('gv-juego',{},async p=>{
 await p.click('#play');await p.evaluate(()=>{EST.pedida||zonaEstatuas()});await p.waitForFunction(()=>EST.on,null,{timeout:20000});
 const r=await p.evaluate(()=>{const o={};
  const S=[...W.gvh].map(([n,L])=>[n,L.length]);o.port=S.length;o.sin=PORTALES.map(a=>a[0]).filter(n=>!W.gvh.has(n));o.huecos=S.reduce((a,b)=>a+b[1],0);
  // los pares miran al sur y los impares al norte
  o.lado=[...W.gvh].filter(([n,L])=>L.some(h=>n%2?h.nz>.3:h.nz<-.3)).map(a=>a[0]);
  // se puede ir andando desde el centro de cada plaza hasta la calle
  const llega=(x0,z0,f,R=140)=>{const s=.7,V=new Set(),Q=[[0,0]],k=(a,b)=>a+'_'+b,libre=(x,z)=>{if(pushOut(x,z,.36))return false;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const p of posts.get(key(Math.floor(x/12)+i,Math.floor(z/12)+j))||[])if(Math.hypot(p.x-x,p.z-z)<p.r+.36)return false;return true};let out=[];while(Q.length){const[a,b]=Q.pop();if(V.has(k(a,b)))continue;V.add(k(a,b));const x=x0+a*s,z=z0+b*s;if(Math.abs(a*s)>R||Math.abs(b*s)>R||!libre(x,z))continue;if(ray(x,z,x+.01,z)<1)continue;out.push([x,z]);Q.push([a+1,b],[a-1,b],[a,b+1],[a,b-1])}return f.map(([x,z])=>out.some(p=>Math.hypot(p[0]-x,p[1]-z)<4))};
  o.pm=llega(PMX+8,PMZ+6,[[-256,560],[-254,425],[-285,458],[-120,488],[-150,548],[-161,418],[-230,556],[-128,448]],95);
  o.cib=llega(1010,75,[[985,52],[1035,52],[1080,60]],90);
  // nada nuevo invade la calzada
  let inv=0;for(const L of posts.values())for(const p of L){if(p.k!=='b')continue;for(const e of W.edges){if(e.w<6||Math.min(...e.x)-8>p.x||Math.max(...e.x)+8<p.x||Math.min(...e.z)-8>p.z||Math.max(...e.z)+8<p.z)continue;if(proj(e,p.x,p.z)[0]<e.w/2-.3){inv++;(o.inv=o.inv||[]).push([Math.round(p.x),Math.round(p.z)]);break}}}o.ninv=inv;
  // detalle por distancia
  G.paused=true;camera3=()=>{};const v=(x,z)=>{camera.position.set(x,3,z);setTime(12,1);return EST.L.filter(e=>e.cerca.visible).map(e=>e.n).join()};o.lod=[v(1000,60),v(-201,500),v(200,-40)];
  o.est=EST.L.length;o.cas=W.casetas;o.pmf=W.pmf;o.col=W.colf;o.rel=clock.hands.length;return o});
 ok('72 portales colocados',r.port>=68,`${r.port}, sin sitio: ${r.sin}`);ok('huecos comerciales',r.huecos>200,r.huecos);ok('pares e impares en su acera',!r.lado.length,r.lado.join());
 ok('Plaza Mayor: salidas por los arcos',r.pm.filter(Boolean).length>=6,JSON.stringify(r.pm));ok('Cibeles rodeable',r.cib.every(Boolean),JSON.stringify(r.cib));ok('nada invade la calzada',r.ninv===0,JSON.stringify(r.inv||''));
 ok('esculturas',r.est===37,r.est);ok('detalle cerca/lejos',/cibeles/.test(r.lod[0])&&!/felipe/.test(r.lod[0])&&r.lod[1]==='felipe'&&r.lod[2]==='',JSON.stringify(r.lod));ok('casetas, soportales y Colón',r.cas>=24&&r.pmf>=40&&r.col[1]>=28,JSON.stringify([r.cas,r.pmf,r.col]));
});
if(q==='movil')T('gv-movil',{viewport:{width:844,height:390},hasTouch:true,isMobile:true},async(p,s)=>{await p.tap('#play');await p.evaluate(()=>{EST.pedida||zonaEstatuas()});await p.waitForFunction(()=>EST.on,null,{timeout:20000});await p.evaluate(()=>{P.x=-240;P.z=507;P.yaw=2});await p.waitForTimeout(1500);ok('móvil: juego en marcha',await p.evaluate(()=>G.on&&!G.paused&&EST.L.length===37));await s('gv_movil')});
if(q==='fallo')T('gv-fallo',{},async(p)=>{});
if(q==='fallo')(async()=>{const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),D=path.join(__dirname,'..'),srv=http.createServer((a,r)=>{const f=path.join(D,a.url==='/'?'index.html':a.url);if(/estatuas/.test(f)){r.writeHead(404);return r.end()}fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':f.endsWith('html')?'text/html':'text/javascript'});r.end(b)})}).listen(0),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage(),er=[];p.on('pageerror',e=>er.push(e.message));await p.route('**/three.min.js',r=>r.fulfill({path:path.join(__dirname,'node_modules/three/build/three.min.js'),contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForFunction(()=>!document.getElementById('play').disabled,null,{timeout:60000});await p.click('#play');await p.waitForTimeout(1500);ok('sin estatuas.json el juego arranca',await p.evaluate(()=>G.on&&!EST.on)&&!er.length,er.join());await b.close();srv.close()})();
