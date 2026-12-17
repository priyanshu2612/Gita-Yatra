"""Blender 5, metres, Y-up game coordinates. Generate models for Hanu Journal."""
import bpy, bmesh, random, math, os
from math import sin,cos,pi,tau
from mathutils import Vector,noise
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parent.parent
random.seed(714)
rand=random.uniform
def start():
 global verts,faces,colors
 verts=[];faces=[];colors=[]
def vert(x,y,z,col):
 verts.append((x,-z,y));colors.append(col)
 return len(verts)-1
def color(hex,k=1):return tuple(min(1,k*((hex>>i&255)/255)**2.2) for i in [16,8,0])
def join(rows):
 for a,b in zip(rows,rows[1:]):
  for i in range(len(a)):faces.append((a[i-1],a[i],b[i],b[i-1]))
 faces.extend([tuple(reversed(rows[0])),tuple(rows[-1])])
def finish(name,bevel=0):
 m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
 layer=m.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(colors):layer.data[i].color=(*c,1)
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
 if bevel:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bevel,segments=1,affect='EDGES',clamp_overlap=True)
 bm.to_mesh(m);bm.free();m.update()
 ob=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(ob)
 mat=bpy.data.materials.new(name);mat.use_nodes=True
 nodes=mat.node_tree.nodes;bs=nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.88
 paint=nodes.new('ShaderNodeVertexColor');paint.layer_name='Color';mat.node_tree.links.new(paint.outputs[0],bs.inputs['Base Color']);m.materials.append(mat)
 for p in m.polygons:p.use_smooth=True
 print(name,len(m.vertices))
def rock(x,y,z,w,h,d,moss=1,n=13):
 phase=rand(0,6);tilt=rand(-.18,.18);lean=rand(-.18,.18)
 rim=[rand(.87,1.13) for i in range(n)]
 rows=[];base=random.choice([0x756e60,0x746e63,0x636668,0x797970,0x676863])
 for t,r in [(-.1,.78),(.08,1),(.25,.96),(.58,.89),(.8,.87),(.94,.74),(1,.48)]:
  row=[]
  for i in range(n):
   a=tau*i/n+phase
   u=cos(a);v=sin(a);k=r*rim[i]*rand(.945,1.055)
   dx=math.copysign(abs(u)**.64,u)*k+tilt*t;dz=math.copysign(abs(v)**.64,v)*k
   Y=y+h*(t+lean*dx*.39+rand(-.028,.028))
   c=base
   if moss and t+rand(-.12,.12)>.876:c=random.choice([0x577132,0x829348,0x677837,0x829347])
   row.append(vert(x+w*dx,Y,z+d*dz,color(c,(.44+t*.65)*rand(.8,1.17))))
  rows.append(row)
 join(rows)
def leaves(x,y,z,s):
 for j in range(12):
  a=j*2.4;w=rand(.04,.12)*s;r=rand(.21,.62)*s;h=rand(.2,.68)*s;c=random.choice([0x698332,0x799534,0x487444,0x8eaa45])
  rows=[]
  for t in [0,.54,1]:
   k=w*(.05+sin(pi*t))
   rows.append([vert(x+r*t*cos(a)+u*k*sin(a),y+h*(1.7*t-.93*t*t)-abs(u)*k*.31,z+r*t*sin(a)-u*k*cos(a),color(c,.38+.81*t)) for u in [-1,0,1]])
  for b,e in zip(rows,rows[1:]):
   for i in range(2):faces.append((b[i],b[i+1],e[i+1],e[i]))
start()
# Cleaved granite, protecting a clear corridor to the cave.
for k in [-1,1]:
 for j in range(4):
  rock(k*(5.4+j*.99),-.98,-.76-j*.66,2.55,rand(8,13)-j*.96,3.5)
 for j in range(5):
  x=k*(4.55+.69*j);z=2.55+.28*j;top=rand(8.8,11.4)-1.7*j
  rock(x,-.79,z,1.72,top+1,1.67)
  for m in range(4):
   yy=top*m*.22
   rock(x+k*rand(-.32,.19),yy-.43,z+1.04-m*.23,rand(1.26,1.72),top*.24+.4,1.22,m%2==1)
   leaves(x,yy+top*.24-.16,z+1.78-m*.23,1.23)
 for j in range(28):
  x=k*rand(2.58,7.98);z=rand(4.08,6.53);s=rand(.14,.86)
  rock(x,-.18,z,s,s*rand(.58,1.5),s*.87,j%4==0,8)
  if j%3==0:leaves(x,.08,z+.32,.95)
for i in range(6):rock(-4+i*1.64,-1,-4.8,2.33,rand(9,14),2.04)
rock(0,5.25,-.13,5.1,2.83,3.61,0)
for i in range(8):rock(-3.5+i,6.2,2.43,1.17,rand(1.66,2.09),.8,0)
for k in [-1,1]:
 for j in range(13):leaves(k*rand(2.38,5.65),rand(7.83,8.32),rand(2.03,3.22),rand(.71,1.63))
exec((out/'art/detail.py').read_text())
# Taper the eastern flank away from the peacock clearing.
verts=[(x if x<=4 else 4+.49*(x-4),y,z) for x,y,z in verts]
finish('Ravine')
start()
# Broken hill shoulders, leaving the south approach open.
for i in range(39):
 a=i*tau/39
 if cos(a)>.73:continue
 r=rand(8.35,9.55);h=rand(8.5,10.4)
 rock(sin(a)*r,-9.53,cos(a)*r,rand(1.25,2.15),h,rand(1.36,2.3))
 for j in range(2):
  rock(sin(a)*(r+2+j),-8.54,cos(a)*(r+2+j),2,7-j*1.65,1.94)
 leaves(sin(a)*r,h-9.55,cos(a)*r,1.7)
for k in [-1,1]:
 for i in range(12):
  x=k*rand(4.42,6.15);z=rand(-3,4.5);s=rand(.33,1.05)
  rock(x,-.39,z,s,s*1.47,s*.86)
  leaves(x,.14,z+.54,1.05)
finish('Tor')
start()
# Curved sandstone shikhara, lotus collar and carved column bases.
def lathe(x,z,profile,n=16,flute=0):
 rows=[]
 for y,r,c in profile:
  row=[]
  for j in range(n):
   a=tau*j/n+pi/n;d=r*(1+flute*(j%2))
   row.append(vert(x+d*cos(a),y,z+d*sin(a),color(c,.94+.06*cos(a*8))))
  rows.append(row)
 join(rows)
sand=0xd8ae7b;light=0xf0cf9c;dark=0x84492d;rust=0xb96a3f;gold=0xedae3a
for k in [-1,1]:
 for z in [-2,0,2]:
  x=2.7*k
  lathe(x,z,[(.27,.43,dark),(.37,.43,sand),(.44,.37,light),(.51,.31,rust),(.81,.32,sand),(.86,.37,light),(.97,.25,dark),(1,.23,light),(2.98,.21,sand),(3.04,.27,gold),(3.11,.29,rust),(3.21,.34,sand),(3.41,.5,light),(3.55,.48,dark),(3.74,.57,sand)],24,.06)
  for a in range(8):
   lathe(x+.26*cos(a*pi/4),z+.26*sin(a*pi/4),[(3.06,.028,dark),(3.31,.076,sand),(3.49,.11,light)],6)
for i in range(13):
 t=i/13;y=4.29+t*4.47;r=3.06*(1-.83*t**1.19)
 lathe(0,0,[(y,r*.98,dark),(y+.062,r*1.012,sand),(y+.133,r,sand),(y+.32,r*.958,rust),(y+.36,r*.93,dark)],48,.032)
for j in range(12):
 a=tau*j/12
 lathe(0,0,[(4.4,3.06,sand),(5.8,2.32,light),(7,1.59,sand),(8.2,.85,sand),(8.69,.62,light)],12) if j==0 else None
 lathe(cos(a)*2.5,sin(a)*2.5,[(4.26,.56,dark),(4.45,.56,light),(4.77,.48,rust),(5.43,.32,sand),(5.91,.13,light),(6.1,.035,gold)],12,.12)
lathe(0,0,[(8.55,.71,dark),(8.71,.84,light),(8.92,.81,gold),(9.04,.47,rust),(9.2,.29,gold),(9.42,.38,gold),(9.77,.034,light)],48,.11)
exec((out/'art/carving.py').read_text())
finish('Sandstone',.012)
start();exec((out/'art/banks.py').read_text())
exec((out/"art/peaks.py" ).read_text())
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.export_scene.gltf(filepath=str(out/'models'/'highlands.glb'),export_format='GLB',export_yup=True)
