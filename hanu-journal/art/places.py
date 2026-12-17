import bpy,math,random,bmesh
from mathutils import Vector
from math import sin,cos,pi,tau
from pathlib import Path
base=Path(__file__).resolve().parent.parent
dest=base.parent/'outputs'/'Island-Renders'
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(93)
rand=random.uniform
V=Vector
wood=0x8b4928;oak=0xbc7640;gold=0xffbf45;dark=0x462b28;cream=0xffe1ac;red=0xb54128;teal=0x20645f;green=0x679347;stone=0x998476
objects={}
def v(p,c):
 x,y,z=p;vs.append((x,-z,y));colors.append([((c>>i&255)/255)**2.2 for i in [16,8,0]]+[1]);return len(vs)-1
def solid(rows):
 for a,b in zip(rows,rows[1:]):
  for i in range(len(a)):fs.append([a[i-1],a[i],b[i],b[i-1]])
 fs.extend([rows[0],rows[-1]])
def box(x,y,z,w,h,d,c,a=0):
 solid([[v((x+i*cos(a)-j*sin(a),y+j*cos(a)+i*sin(a),z+k),c) for i,j in [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]] for k in [-d/2,d/2]])
def rod(p,q,r,c,b=None,n=10):
 t=(V(q)-V(p)).normalized();u=t.orthogonal().normalized();w=t.cross(u)
 solid([[v(V(o)+(u*cos(i*tau/n)+w*sin(i*tau/n))*d,c) for i in range(n)] for o,d in [(p,r),(q,r if b==None else b)]])
def post(x,y,z,r,h,c,b=None):rod((x,y,z),(x,y+h,z),r,c,b,16)
def bulb(x,y,z,w,h,d,c,a=0):
 solid([[v((x+w*cos(t)*cos(i*pi/6)*cos(a)-d*cos(t)*sin(i*pi/6)*sin(a),y+h*sin(t),z+d*cos(t)*sin(i*pi/6)*cos(a)+w*cos(t)*cos(i*pi/6)*sin(a)),c) for i in range(12)] for t in [-1.55,-.86,-.32,.32,.86,1.55]])
def finish(name):
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update()
 col=m.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(colors):col.data[i].color=c
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);
 if name in ('Bridge','Jetty','Ghat'):
  edges=[e for e in bm.edges if e.calc_face_angle(0)>1.15 and e.calc_length()>1.4]
  bmesh.ops.bevel(bm,geom=edges,offset=.014,segments=1,affect='EDGES',clamp_overlap=True)
 bm.to_mesh(m);bm.free()
 o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
 mat=bpy.data.materials.new(name);mat.use_nodes=True;nodes=mat.node_tree.nodes;paint=nodes.new('ShaderNodeVertexColor');paint.layer_name='Color'
 mat.node_tree.links.new(paint.outputs[0],nodes.get('Principled BSDF').inputs['Base Color']);m.materials.append(mat)
 objects[name]=o;vs.clear();colors.clear();fs.clear()
vs=[];colors=[];fs=[]
for library in [False,True]:
 box(0,.03,0,6.1,.55,4.7,stone)
 for i in range(3):box(0,.05+i*.09,2.86-i*.23,2.8,.15,.36,oak)
 box(0,1.74,-1.77,5.4,3,.22,cream)
 for k in [-1,1]:
  box(k*2.54,1.74,0,.22,3,3.66,cream)
  for z in [-1.91,1.25,2.14]:
   x=k*2.55;post(x,.22,z,.144,3.15,wood)
   for y in [.29,.57,2.81,3.04]:post(x,y,z,.201,.09,gold)
  box(k*1.46,3.93,0,3.65,.25,5.41,teal if library else red,-k*.52)
  for i in range(29):rod((0,4.91,i*.19-2.66),(k*3.13,3.15,i*.19-2.66),.079,0x368479 if library else 0xcf6134)
  for y in [.0,.25,.48]:box(0,3.23+y,2.28,5.5-y*3,.25,.19,oak)
  rod((0,4.87,2.42),(k*3.17,3.09,2.42),.128,dark)
  box(k*1.14,3.96,2.32,2.64,.093,.12,gold,-k*.52)
  if library:
   for j in range(5):
    box(k*1.29,.39+j*.52,-1,2.54,.08,.52,wood)
    for i in range(16):box(k*(.17+i*.15),.64+j*.52,-1,.13,rand(.31,.46),.34,random.choice([red,teal,gold,wood,cream]))
  else:
   box(k*1.62,1.74,1.21,2.05,2.87,.2,cream)
   box(k*1.58,1.85,1.34,1.1,1.23,.12,wood)
   for u in [-1,1]:
    for j in [-1,1]:box(k*1.58+u*.23,1.85+j*.255,1.42,.36,.426,.06,gold)
   box(k*1.57,1.19,1.51,1.33,.108,.38,oak)
  bulb(k*2.11,2.58,2.28,.187,.284,.187,gold)
  post(k*2.11,2.25,2.28,.089,.084,red)
 rod((0,4.94,-2.8),(0,4.94,2.8),.146,wood)
 if library:
  box(0,.79,1.2,2.13,.91,.85,wood);box(0,1.28,1.2,2.32,.1,1,gold)
  for k in [-1,1]:box(k*.41,1.41,1.21,.87,.126,.85,cream,k*.15)
 else:
  box(0,1.52,1.15,1.23,2.54,.16,teal);bulb(.39,1.46,1.3,.074,.074,.074,gold)
  for i in range(8):box(0,3.88,2.22,.12,1.54,.14,wood,i*pi/8)
 for k in [-1,1]:
  for j in range(13):
   x=k*(.15+j*.247);y=4.96-.56*abs(x)
   rod((x,y,2.65),(x,y-.16,2.73),.091,oak if j%2 else gold,.035)
  for j in range(5):
   z=2.29-j*.83
   rod((k*2.58,2.48,z),(k*3.01,3.14,z),.071,dark)
   for l in range(4):
    bulb(k*(2.8+.056*sin(l)),3.11-.13*l,z,.074,.138,.096,green)
  for j in range(7):
   x=k*(2.53-j*.12);post(x,3.08-.074*j,2.28,.044,.16+.076*j,oak)
 for i in range(12):
  box((i-5.5)*.5,.054,2.336,.477,.38,.14,random.choice([stone,0xb29e84,0x947568]))
 finish('Library'  if library else 'Cottage')
# Hand-cut sleepers and lashings, independent load cables and hanging vines.
def deck(z):return -.92*cos(z*pi/14)
for i in range(39):
 z=i*.371-7.05;y=deck(z)
 w=rand(2.23,2.39)
 box(0,y,z,w,.147,rand(.316,.36),random.choice([oak,wood,0xaa6838]),rand(-.018,.018))
 for k in [-1,1]:
  x=k*.99
  post(k*.78,y+.061,z,.032,.036,dark)
  if i%3==0:
   post(x,y,z,.059,1.17,dark)
   for h in [.18,.99,1.055]:post(x,y+h,z,.079,.047,cream)
  if i<38:
   for h in [1.1,.11,-.118]:
    rod((x,y+h,z),(x,deck(z+.371)+h,z+.371),.052,0xc48d50)
   def cable(z):return 1.17+1.12*(z/7)**2
   rod((x,cable(z),z),(x,cable(z+.371),z+.371),.049,dark)
   if i%3==0:post(x,y,z,.023,cable(z)-y,oak)
   if i%2==0:
    a=cable(z)
    solid([[v((x+q,a+b,z+r),[red,teal,gold,cream][(i//2+k)%4]) for b,r in [(0,-.14),(0,.14),(-.31,.057)]] for q in [-.01,.014]])
  if i in [0,38]:
   post(x,-.65,z,.168,3.03,wood)
   for j in range(7):post(x,.91+j*.064,z,.181,.051,oak)
   post(x,2.28,z,.21,.1,dark);post(x,2.38,z,.117,.33,gold);post(x,2.71,z,.227,.23,teal,.013)
  if i%5==2:
   for j in range(7):
    bulb(k*(1.14+.045*sin(j)),y-.09*j,z+.064*cos(j*3),.057,.12,.072,random.choice([0x41754b,0x749537,0x98b247]))
finish('Bridge')
for i in range(23):
 z=i*.37-4.07;box(0,0,z,2.37,.19,.35,random.choice([oak,wood]))
 if i%5==0:
  for k in [-1,1]:post(k*1.1,-1.5,z,.138,2.21,wood);post(k*1.1,.48,z,.149,.115,cream)
finish('Jetty')
for k in [-1,1]:
 for i in range(14):
  a=i/7-1;b=a+1/7
  def hull(u):return (k*.92*(1-u*u),.41+.58*u*u,2.51*u)
  rod(hull(a),hull(b),.074,gold)
  solid([[v((k*w*(1-u*u*.97),y+.58*u*u,2.51*u),c) for w,y,c in [(.92,.41,red),(.67,-.19,wood),(.57,-.19,oak),(.84,.41,oak)]] for u in [a,b]])
box(0,.06,0,1.21,.18,3.1,wood)
for z in [-1,1]:box(0,.32,z,1.36,.091,.32,oak)
post(0,.11,-1.12,.054,3.72,dark)
for i in range(19):box(.78-i*.036,1.1+i*.138,-1.12,1.56-i*.072,.14,.056,red if i%6==0 else cream)
finish('Boat')
for i in range(7):box(0,-.13*i,i*.51,6.42,.27,.55,stone if i%2 else 0xcab18d)
for x in [-2.8,2.8]:
 post(x,0,0,.21,1.84,wood);post(x,1.84,0,.42,.43,gold,.09)
 for j in range(4):post(x,.25+j*.46,0,.13,.09,red,.37)
finish('Ghat')
bulb(0,0,0,.74,.06,.68,0x447e46)
for i in range(16):
 a=i*2.4;r=.32 if i<9 else .178
 bulb(r*cos(a),.128+i*.011,r*sin(a),.258,.104+.008*i,.105,0xff88ad if i<9 else 0xffccce,a)
post(0,.21,0,.139,.18,gold)
finish('Lotus')
for i in range(3):
 x=rand(-.46,.46);z=rand(-.4,.4)
 for j in range(10):
  h=.53+j*.013;rod((x,j*.65,z),(x,j*.65+.65,z),.074,0x719839 if i else 0x456530,n=6);rod((x,j*.65,z),(x,j*.65+.05,z),.089,0xb0b95b,n=6)
  if j>3:
   a=j*2.4+i;rod((x,j*.65,z),(x+cos(a),j*.65+.45,z+sin(a)),.024,green)
   for k in range(7):
    c=random.choice([green,0x9fb848,0x486f32]);b=a+(-1)**k*rand(.4,1.1)
    X=x+cos(a)*(.33+k*.098);Y=j*.65+.45*(.33+k*.098);Z=z+sin(a)*(.33+k*.098)
    fs.append([v((X+u*cos(b)+w*sin(b),Y+d,Z+u*sin(b)-w*cos(b)),c) for u,w,d in [(0,0,0),(.29,.074,.084),(.72,0,-.12),(.29,-.074,.084)]])
finish('Bamboo')
for i in range(-6,7):
 a=i*.16;rod((0,.02,0),(.61*sin(a),.146-.002*i*i,.61*cos(a)),.026,0xffbe95 if i%2 else cream,.069)
finish('Shell')
for r,y,c in [(1.71,0,stone),(1.58,.125,gold),(1.51,.16,teal),(1.17,.193,red),(.97,.22,0xc55321)]:post(0,y,0,r,.08,c)
for i in range(24):bulb(1.33*cos(i*pi/12),.26,1.33*sin(i*pi/12),.138,.031,.065,gold,i*pi/12)
finish('Sanctum')
post(0,0,0,2.2,.23,stone)
for x in [-1,1]:rod((0,1.5,0),(x*.72,.2,.48),.058,wood)
rod((0,1.5,0),(0,.2,-.69),.058,wood)
rod((-.77,1.12,0),(1,2.28,0),.145,teal,.236)
rod((.88,2.2,0),(1.02,2.29,0),.255,gold)
finish('Observatory')
bpy.ops.export_scene.gltf(filepath=str(base/'models/places.glb'),export_format='GLB')
