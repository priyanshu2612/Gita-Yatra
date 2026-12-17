# Damp ledges, irregular scree and curtains of maidenhair.
for k in [-1,1]:
 for i in range(16):
  x=k*rand(1.83,2.84);z=rand(-1.56,3.47)
  s=rand(.21,.69)
  rock(x,-.14,z,s,s*rand(.69,1.95),s*.88,i%3==0,8)
  if i%3==0:leaves(x,.23,z,.74)
 for j in range(13):
  a=rand(2.45,4.02);length=rand(5,21)
  for i in range(int(length)):
   x=k*(a+sin(.61*i+j)*.095)
   z=3.64+.09*cos(j+i*.31)
   y=8.36-i*.125
   for s in [-1,1]:
    c=random.choice([0x3e6e39,0x518342,0x7c9c3a,0x70874a])
    w=rand(.068,.19)
    faces.append((vert(x,y,z,color(c,.53)),vert(x+w*s,y+.03,z+.075,color(c,1)),vert(x+w*1.37*s,y-.174,z+.12,color(c,1.1)),vert(x+.053*s,y-.121,z,color(c,.78))))
for j in range(32):
 x=rand(-2.92,2.92);z=rand(-2.26,3.41)
 rock(x,-.125,z,rand(.46,1.07),rand(.176,.256),rand(.58,.95),0,8)
for j in range(17):
 x=rand(-2.86,2.86)
 rock(x,-.155,-2.12,rand(.28,.64),rand(.45,1.43),.61,0,8)
