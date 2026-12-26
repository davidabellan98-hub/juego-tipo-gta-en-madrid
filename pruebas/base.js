const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const D=path.resolve(process.env.GAME||path.join(__dirname,'..'));
fs.mkdirSync(path.join(__dirname,'capturas'),{recursive:true});
module.exports=async(name,opt,fn)=>{
 const srv=http.createServer((q,r)=>{const f=path.join(D,q.url==='/'?'index.html':q.url.split('?')[0]);if(opt.sin&&opt.sin.test(f)){r.writeHead(404);return r.end()}fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':'application/json'});r.end(b)})}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const c=await b.newContext({viewport:{width:960,height:540},...opt,sin:undefined});const p=await c.newPage();const errs=[];
 p.on('pageerror',e=>errs.push('PAGE '+e.stack.slice(0,400)));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|ERR_|GroupMarker/.test(m.text()))errs.push(m.text().slice(0,300))});
 await p.route('**/three.min.js',r=>r.fulfill({path:path.join(__dirname,'node_modules/three/build/three.min.js'),contentType:'text/javascript'}));
 await p.route('**/fonts.g*/**',r=>r.abort());
 const t0=Date.now();await p.goto('http://localhost:'+srv.address().port+'/');
 try{await p.waitForFunction(()=>!document.getElementById('play').disabled||/No se/.test(document.getElementById('play').textContent),null,{timeout:60000});console.log(name,'load',Date.now()-t0,'ms');
 const shot=n=>p.screenshot({path:`${__dirname}/capturas/${n}.png`,timeout:60000});await fn(p,shot);}catch(e){process.exitCode=1;console.log(name,'FAIL',e.message.slice(0,500))}
 console.log(name,'errors',[...new Set(errs)].slice(0,8));await b.close();srv.close();};
