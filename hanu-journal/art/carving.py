# Scalloped, stepped lintel and pilaster relief.
for depth,c,w in [(1.95,dark,.19),(2.08,sand,.14),(2.18,light,.055)]:
 rows=[]
 for i in range(65):
  a=pi*i/64;x=2.65*cos(a)
  y=2.19+1.48*sin(a)+.116*abs(sin(9*a))
  rows.append([vert(x,y+u,depth+v,color(c,f)) for u,v,f in [(0,0,.62),(w,0,1.14),(w,-.087,.79),(0,-.087,.48)]])
 join(rows)
for k in [-1,1]:
 for i in range(4):
  lathe(k*2.7,2,[(1.16+i*.52,.227,dark),(1.2+i*.52,.268,light),(1.26+i*.52,.241,gold),(1.29+i*.52,.214,rust)],16)
 for i in range(4):
  x=k*(2.7-i*.163);y=2.25+i*.27
  lathe(x,2,[(y,.14,rust),(y+.05,.235,light),(y+.123,.214,dark),(y+.31,.17,sand)],8)
# Recessed central shrine, repeated ribbing on the spire and suspended floral swags
# Four projecting flights of miniature shrines around a tapered central tower.
for i in range(8):
 a=i*tau/8
 for j in range(6):
  t=j/6; y=4.29+t*4.47
  r=3.06*(1-.83*t**1.19);w=(.69-.46*t)*(1 if i%2==0 else .69)
  x=r*sin(a);z=r*cos(a)
  lathe(x,z,[(y-.02,w,dark),(y+.08,w*1.07,light),(y+.18,w,rust),(y+.29,w*.92,sand),(y+.38,w*.88,light),(y+.52,w*.67,rust),(y+.68,w*.42,sand),(y+.76,w*.35,gold),(y+.87,.04,light)],12,.089)
  for k in [-1,1]:
   lathe(x+w*k*.71*cos(a),z-w*k*.71*sin(a),[(y,.124,dark),(y+.09,.146,sand),(y+.24,.106,rust),(y+.33,.12,light),(y+.49,.019,gold)],8)
for i in range(-19,20):
 x=i*.188
 lathe(x,3.145,[(3.48,.001,dark),(3.63,.086,rust),(3.77,.105,light),(3.89,.11,dark)],8)
for x0 in [-1.31,1.31]:
 for j in range(39):
  a=j/38;x=x0+(a-.5)*2.6;y=3.6-.65*sin(pi*a)
  c=[0xf58116,0xffc632,0xa9341c,0xf79521][j%4]
  lathe(x,2.38,[(y-.064,.02,rust),(y,.072,c),(y+.069,.033,c)],7)
  if j%3==0:lathe(x,2.39,[(y-.204,.002,0x46733b),(y-.08,.062,0x84a438),(y,.025,0x4a712c)],5)
for i in range(33):
 a=i*pi/32
 x=1.27*cos(a);y=1.47+1.48*sin(a)
 lathe(x,-1.86,[(y-.14,.119,rust),(y,.15,light),(y+.16,.13,sand)],8)
for k in [-1,1]:
 for j in range(4):
  x=k*(1.25+j*.36)
  lathe(x,-1.9,[(.29,.24,dark),(.54,.24,light),(.58,.16,dark),(2.97,.142,sand),(3.24,.25,rust),(3.62,.213,light)],12,.086)
