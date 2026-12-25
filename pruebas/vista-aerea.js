const T=require('./base.js');T('m',{},async(p,s)=>{await p.click('#play');console.log(await p.evaluate(()=>JSON.stringify({b0:Object.keys(W.b[0]||{}),n:W.b.length,props:Object.keys(W.props||{}),edges:Object.keys(W.edges[0])})));
 for(const [n,x,z,h] of [['sol',52,352,150],['callao',-62,-62,150],['cib',985,82,190]]){await p.evaluate(([x,z,h])=>{G.time=12;G.paused=true;camera3=()=>{};P.x=x;P.z=z;cam.x=x;cam.z=z;scene.fog&&(scene.fog.near=900,scene.fog.far=1000);camera.position.set(x,h,z+1);camera.lookAt(x,0,z);$('hud').hidden=true},[x,z,h]);await p.waitForTimeout(1500);await s('top_'+n)}
});
