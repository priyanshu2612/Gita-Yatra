"""Build the island sports equipment in metres, with each local origin at its animation pivot."""
from pathlib import Path
exec(Path(__file__).with_name('places.py').read_text().split('for library in')[0])
ivory=0xfff2be;rose=0xd73738;honey=0xffb71b;sea=0x008d95;blue=0x213858
def lathe(profile,n=32,ridges=0):
 solid([[v(((r+ridges*(i%2))*sin(tau*i/n),y,(r+ridges*(i%2))*cos(tau*i/n)),c) for i in range(n)] for y,r,c in profile])
def band(y,r,w,c):lathe([(y-w,r,c),(y,r+.009,c),(y+w,r,c)])
def turn():
 vs[:]=[(x,-h,-z) for x,z,h in vs]
# Archery backstop with inlaid enamel rings and studded edge
lathe([(-.16,1.17,dark),(-.095,1.24,wood),(.02,1.24,oak),(.07,1.18,gold),(.075,1.14,wood)],64)
for i,c in enumerate([ivory,blue,sea,rose,honey]):
 r=1.14-i*.226;h=.082+i*.014
 lathe([(h,r,c),(h+.009,r-.009,c)],64)
for i in range(24):
 a=i*tau/24;bulb(1.187*sin(a),.062,1.187*cos(a),.026,.029,.026,ivory)
turn();finish('Target')
# Recurved limbs with gold bindings
for k in [-1,1]:
 prev=(0,-.12,.2)
 for j in range(1,21):
  u=j/20;q=(k*1.05*u,-.12+.34*u*u+.064*sin(u*7),.2-.23*sin(u*2.12))
  rod(prev,q,.058-.035*u,honey if j in [3,4,9,16,18,20] else (red if j<3 else wood),n=10)
  prev=q
 bulb(*prev,.049,.071,.052,honey)
 rod(prev,(0,0,.58),.006,ivory)
rod((-.14,-.12,.2),(.14,-.12,.2),.067,teal)
for j in range(6):rod((-.121+.047*j,-.12,.2),(-.11+.047*j,-.12,.2),.069,gold)
finish('Bow')
for spear in [True,False]:
 r=.036 if spear else .017;L=1.55 if spear else .92
 rod((0,0,0),(0,0,L),r,wood)
 for i in range(7):rod((0,0,L-.04*i),(0,0,L-.04*i-.023),r*1.24,red if i%2 else gold)
 rod((0,0,-.21),(0,0,.085),.001,0xdaeafa,.11 if spear else .063,6)
 for k in [-1,1]:
  rod((0,0,.06),(.086*k,0,.054),.021,honey)
  if spear:rod((.086*k,0,.055),(.129*k,0,-.13),.032,gold,.001)
  else:rod((0,0,.69),(k*.091,0,.87),.034,rose,.006)
 finish('Spear' if spear else 'Arrow')
lathe([(-.397,.143,dark),(-.34,.24,red),(-.22,.343,0xf48747),(0,.402,0xe35620),(.129,.37,0xcc4119),(.24,.287,0xf08338),(.299,.185,red),(.38,.18,red),(.4,.23,oak),(.44,.22,gold),(.44,.16,dark),(.2,.16,dark)])
for y,r,c in [(-.18,.36,cream),(-.12,.38,sea),(.12,.38,sea),(.18,.34,cream),(.35,.20,gold)]:band(y,r,.018,c)
for j in range(24):
 def pot(i):return (.405*cos(i*pi/12),.087*(-1)**i,.405*sin(i*pi/12))
 rod(pot(j),pot(j+1),.013,ivory,n=5)
finish('Jar')
lathe([(-.1,.06,gold),(0,.09,red),(.1,.07,gold),(.8,.06,wood),(.9,.13,rose),(1,.24,gold),(1.1,.21,red)])
lathe([(1,.2,honey),(1.12,.35,0xd1720a),(1.3,.43,honey),(1.4,.44,gold),(1.62,.39,honey),(1.76,.25,0xb56312),(1.8,.08,red)],40,.05)
for y,r in [(.15,.08),(.8,.09),(1.1,.39),(1.4,.5),(1.73,.31),(1.8,.14)]:band(y,r,.03,ivory)
post(0,1.8,0,.14,.24,honey,.012);finish('Gada')
lathe([(-.22,.41,0x7d3910),(-.146,.37,gold),(.1,.29,honey),(.38,.201,gold),(.45,.09,oak)],32,.01)
for y,r in [(-.2,.42),(-.11,.38),(.3,.24)]:band(y,r,.02,ivory)
bulb(0,-.3,0,.112,.13,.112,dark)
finish('Bell')
lathe([(0,.15,wood),(.04,.18,oak),(.21,.21,ivory),(.4,.18,cream),(.5,.12,ivory),(.6,.088,ivory),(.7,.09,cream),(.8,.14,ivory),(.9,.12,cream),(.96,.03,wood)])
for y in [.57,.65]:band(y,.10,.026,rose)
finish('Pin')
for i in range(30):
 a=i*tau/30
 def p(t):return (.36*cos(t)*sin(a),.36*sin(t),.36*cos(t)*cos(a))
 for j in range(8):
  t=j*pi/8-pi/2
  rod(p(t),p(t+pi/8),.005,random.choice([oak,dark,wood]),n=4)
bulb(0,0,0,.36,.36,.36,0x7a421e)
for a in [0,2,4]:bulb(.13*cos(a),.13*sin(a),.33,.05,.05,.04,dark)
finish('Coconut')
for i in range(24):
 a=i*tau/24
 def wheel(a,r):return (r*cos(a),0,r*sin(a))
 rod(wheel(a,.24),wheel(a+tau/24,.24),.033,honey)
 rod(wheel(a,.24),wheel(a+.13,.32),.032,ivory,.002,6)
 if i%3==0:rod(wheel(a,0),wheel(a,.24),.015,gold)
bulb(0,0,0,.06,.03,.06,red);finish('Chakra')
corners=[(0,1,0),(.73,.04,0),(0,-1.15,0),(-.73,.04,0)]
for j,c in enumerate([rose,gold,sea,ivory]):
 a,b=corners[j],corners[(j+1)%4]
 solid([[v((x,y,z+d),c) for x,y,z in [(0,0,.23),a,b]] for d in [-.015,.015]])
 rod(a,b,.018,gold);rod(a,(0,0,.26),.016,ivory)
bulb(0,0,.26,.14,.14,.06,honey);finish('Kite')
bulb(0,0,0,.18,.23,.17,honey)
bulb(.08,.21,.02,.13,.04,.06,green);finish('Mango')
for k in [-1,1]:
 bulb(k*.93,.14,0,.27,.36,.27,red)
 post(k*.93,.2,0,.038,1.8,ivory)
 solid([[v((k*x,y,z),honey) for x,y in [(.93,1.9),(1.4,1.6),(.93,1.5)]] for z in [-.02,.02]])
for j in range(40):
 a=j*pi/20
 def pt(t):return (1.05*cos(t),.96+1.05*sin(t),0)
 rod(pt(a),pt(a+pi/20),.058,ivory if j%5==0 else honey)
finish('Gate')
# Weathered slate with an irregular mineral seam
for k in range(3):
 rim=[rand(.83,1.07) for i in range(18)]
 rows=[]
 for r,y,c in [(.7,-.2,0x383945),(.97,-.13,0x484552),(1,.01,0x6f6260),(.99,.027,0xb89c79),(.995,.042,0x706866),(.93,.128,0x827b74),(.72,.19,0xa99f8d)]:
  rows.append([v((r*d*cos(i*tau/18),y+rand(-.006,.006),.76*r*d*sin(i*tau/18)),c) for i,d in enumerate(rim)])
 solid(rows);finish('Slate'+str(k))
for i in range(48):
 def arc(j,r):return (r*sin(j*tau/48),r*cos(j*tau/48),0)
 rod(arc(i,.77),arc(i+1,.77),.072,honey if i%6 else ivory)
 rod(arc(i,.87),arc(i+1,.87),.036,sea)
 if i%6==0:bulb(*arc(i,.86),.078,.078,.078,gold)
finish('Hoop')
bpy.ops.export_scene.gltf(filepath=str(base/'models/games.glb'),export_format='GLB')
# Arrange a separate inspection view without changing the in-game origins.
for i,(name,o) in enumerate(objects.items()):
 if name in ('Spear','Arrow','Bow','Chakra'):o.rotation_euler.x=1.47
 bpy.context.view_layer.update()
 center=sum([o.matrix_world@V(p) for p in o.bound_box],V())/8
 o.location=V(((i%5-(.5 if i>=15 else 2))*3.35,0,(1.5-i//5)*3.25))-center
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   sp=area.spaces.active
   sp.shading.color_type='VERTEX';sp.overlay.show_overlays=False
   sp.region_3d.view_rotation=(.707107,.707107,0,0)
   sp.region_3d.view_perspective='ORTHO';sp.region_3d.view_distance=15
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'art/Island-Games.blend'),compress=True)
