// Run from the Unity project after building Yatra.unity to Builds/YatraWeb.
// Plain assets work on static hosts without a Content-Encoding configuration.
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const source = 'Builds/YatraWeb'
const out = process.argv[2]
if (!out || !fs.existsSync(path.join(out,'unity-island.html'))) throw Error('Pass the hanu-journal folder')
const target = path.join(out,'unity')
const files = new Map()
for (const ext of ['loader.js','framework.js','wasm','data']) {
  const name = 'YatraWeb.' + ext
  const base = path.join(source,'Build',name)
  let bytes
  if(fs.existsSync(base+'.br')) bytes = zlib.brotliDecompressSync(fs.readFileSync(base+'.br'))
  else if(fs.existsSync(base+'.gz')) bytes = zlib.gunzipSync(fs.readFileSync(base+'.gz'))
  else bytes = fs.readFileSync(base)
  if (ext === 'wasm' && !WebAssembly.validate(bytes)) throw Error('Invalid Wasm')
  if (ext === 'data' && !bytes.toString('ascii',0,16).startsWith('UnityWebData')) throw Error('Invalid game data')
  files.set(name,bytes)
}
fs.mkdirSync(target,{recursive:true})
for(const [name,bytes] of files){
  fs.writeFileSync(path.join(target,name),bytes)
  console.log(name,bytes.length)
}
const streaming = path.join(source,'StreamingAssets')
if(fs.existsSync(streaming)) fs.cpSync(streaming,path.join(target,'StreamingAssets'),{recursive:true})
