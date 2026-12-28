const fs=require('fs'),z=require('zlib'),vm=require('vm')
const src=process.argv[2]+'/',dest='Assets/Yatra/Resources/'
const read=f=>fs.readFileSync(src+f),write=(f,data)=>fs.writeFileSync(dest+f,data)
for(let name of ['ram-grove','seva-huts'])write(name+'.glb',z.gunzipSync(read('models/'+name+'.bin')))
for(let name of ['book','places','companions','games'])write(name+'.glb',read('models/'+name+'.glb'))
for(let name of ['birds.mp3','flute.mp3'])write(name,read('audio/'+name))
const h=Buffer.from(JSON.parse(read('m3d/hanu_walk.json')).b64,'base64')
const j=JSON.parse(h.toString('utf8',20,20+h.readUInt32LE(12)))
for(let a of j.animations)for(let c of a.channels)if(c.target.path==='translation'){
 let ac=j.accessors[a.samplers[c.sampler].output],v=j.bufferViews[ac.bufferView],o=28+h.readUInt32LE(12)+(v.byteOffset||0)+(ac.byteOffset||0)
 for(let k=1;k<ac.count;k++)for(let d of [0,8])h.copy(h,o+k*12+d,o+d,o+d+4)
}
write('Walker.glb',h)
let b=z.gunzipSync(read('models/spring.bin')),n=b.readUInt32LE(),[meshes,trees,paths]=JSON.parse(b.toString('utf8',4,n+4))
write('Spring.bytes',b.subarray(4+n))
let ctx={window:{}}
vm.runInNewContext(read('island-plan.js').toString(),ctx)
let sites=vm.runInNewContext(read('tree3d.js').toString().split('const retreats=')[1].split('];')[0]+']')
let lines=ctx.window.IslandPlan.paths.flatMap(p=>p.slice(1).map(([x,y],i)=>({x:p[i][0],y:-p[i][1],u:x,v:-y})))
write('Map.json',JSON.stringify({lines,sites:sites.map(([id,name,x,z,yaw,h,...lines])=>({id,name,x,z:-z,yaw,lines})),meshes:meshes.map(([name,color,n,f])=>({name,color,n,f})),trees:trees.map(([_,x,y,z,s])=>({x:51+x,y,z:40-z,s}))}))
const painted=read('painted-island.js').toString()
let models=JSON.parse(painted.split('\n')[1].split("models=")[1].replace(/;$/,""))
let chunks=[]
for(let name of ['Oak','Aspen','Pine','Fir','Brush','Stone']){
 let [v,f,c]=models[name]
 chunks.push(Buffer.from(Uint32Array.of(c.length,f.length).buffer),Buffer.from(Float32Array.from(v).buffer),Buffer.from(Uint32Array.from(f).buffer),Buffer.from(Uint32Array.from(c).buffer))
}
write("Wood.bytes",Buffer.concat(chunks))
let H=vm.runInNewContext('const unity=false,M=Math,{sin,cos,abs,hypot,min,max,floor}=M;'+painted.slice(painted.indexOf('let seed='),painted.indexOf('const data=new Uint8Array'))+';H',ctx)
let heights=new Float32Array(641*641)
for(let i=0;i<heights.length;i++)heights[i]=H(i%641*.5-160,160-Math.floor(i/641)*.5)
write("Heights.bytes",Buffer.from(heights.buffer))
