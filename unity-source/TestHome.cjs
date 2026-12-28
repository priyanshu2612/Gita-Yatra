// Offline contract test for the bridge used by Assets/Scenes/Yatra.unity.
// Run with node unity-source/TestHome.cjs from the repository root.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const size=641*641
const HEAPF32=new Float32Array(size+100)
const api={}
const context=vm.createContext({
  window:{},document:{baseURI:'https://example.test/',head:{append(script){script.onload()}},createElement:()=>({style:{},setAttribute(){},addEventListener(){},remove(){}}),addEventListener(){}},
  LibraryManager:{library:api},mergeInto:Object.assign,HEAPF32,
  console,performance,clearInterval,setInterval,setTimeout,clearTimeout,URL,devicePixelRatio:2,createUnityInstance:async()=>({})
})
vm.runInContext(read('Assets/Yatra/Plugins/Yatra.jslib'),context)
assert.equal(api.YatraJoin(0),0,'Standalone player uses its own inputs')
vm.runInContext(read('../hanu-journal/unity-home.js'),context)
const home=context.window.YatraHome
const mounted=home.start({
  classList:{contains:()=>false},isConnected:true,clientWidth:375,clientHeight:812,
  prepend(){},querySelector(){return null}
})
const offset=4,center=320*641+320
HEAPF32[offset+center]=5
HEAPF32[offset+center+1]=6
HEAPF32[offset+center+641]=7
HEAPF32[offset+center+642]=10
assert.equal(api.YatraJoin(offset*4),1)
HEAPF32.fill(0)
assert.equal(home.height(0,0),5)
assert.equal(home.height(.125,-.125),5.75)
assert.equal(home.height(.375,-.375),8.25)
HEAPF32.set([0,0,0,1,7,1,8,.5],offset)
api.YatraTrees(offset*4,8)
assert.deepEqual([...home.trunks],[0,0,0,1,7,1,8,.5])
assert.equal(api.YatraView(0),0,'Inactive Home skips landscape rendering')
const projection=Array.from({length:16},(_,i)=>i+.5)
const lens={matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,9,10,11,1]},projectionMatrix:{elements:projection}}
for(const [sky,phase] of [['morning',-1],['day',0],['night',1]]){
  try {
    home.run(()=>home.camera(lens,{x:12,y:13,z:14},sky,false))
    assert.equal(api.YatraView(offset*4),1)
    assert.deepEqual(Array.from(HEAPF32.slice(offset,offset+29),v=>v||0),[9,10,11,0,0,-1,0,1,0,...projection,12,13,14,phase])
    home.run(()=>home.camera(lens,{x:0,y:0,z:0},sky,true))
    assert.equal(api.YatraView(0),0,'Mini-games skip the landscape draw')
  }finally{home.detach()}
}
mounted.then(()=>console.log('Unity Home bridge passed'))
