"""Pack painted vertex colors and normals after exporting from Blender."""
import json, struct
from pathlib import Path
def pack(path):
 data=path.read_bytes()
 end=20+struct.unpack_from('<I',data,12)[0]
 meta=json.loads(data[20:end]);src=data[end+8:];buf=bytearray()
 kinds={}
 for mesh in meta['meshes']:
  for prim in mesh['primitives']:
   for kind,index in prim['attributes'].items():
    if kind in ['NORMAL','COLOR_0']:kinds[index]=kind
 assert len(meta['accessors'])==len(meta['bufferViews'])
 for i,a in enumerate(meta['accessors']):
  view=meta['bufferViews'][a['bufferView']]
  start=view.get('byteOffset',0)
  block=src[start:start+view['byteLength']]
  if i in kinds:
   assert a['type']=='VEC3' and a['componentType']==5126
   normal=kinds[i]=='NORMAL'
   out=bytearray()
   for x,y,z in struct.iter_unpack('<fff',block):
    if normal:out.extend(struct.pack('<bbbb',round(127*x),round(127*y),round(127*z),0))
    else:out.extend([max(0,min(255,round(f*255))) for f in (x,y,z,1)])
   block=out
   view['byteStride']=4
   a.update(componentType=5120 if normal else 5121,normalized=True)
   if not normal:a['type']='VEC4'
  view.update(byteOffset=len(buf),byteLength=len(block))
  buf.extend(block);buf.extend(bytes(-len(buf)%4))
 for field in ['extensionsUsed','extensionsRequired']:
  meta.setdefault(field,[]).append('KHR_mesh_quantization')
 meta['buffers'][0]['byteLength']=len(buf)
 raw=json.dumps(meta,separators=(',',':')).encode()
 raw+=b' '*(-len(raw)%4)
 path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(raw)+len(buf),len(raw),b'JSON')+raw+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
for name in ['highlands','places','companions']:
 pack(Path(__file__).resolve().parent.parent/'models'/(name+'.glb'))
