# Sculpt a second staggered ridge, shadowed scree and exposed snow gullies.
for layer in range(2):
 grid=[];N=232;M=52
 for i in range(N+1):
  row=[];x=(i-N/2)*1.16
  for j in range(M+1):
   z=-128-34*layer+(j-M/2)*1.06
   def ridges(s):return 1-abs(noise.noise(Vector((x*s,z*s,2.3+layer)),noise_basis='PERLIN_NEW'))
   u=x+3*sin(z*.29)+1.8*sin(x*.61+z*.13)
   h=max((H+layer*14)*max(0,1-math.hypot((u-X+layer*16)/W,(z-Z+layer*34)/26)) for X,Z,H,W in [(-107,-132,29,34),(-72,-126,23,37),(-36,-128,32,40),(-15,-133,31,42),(14,-127,32,40),(35,-124,41,32),(62,-129,31,32),(93,-132,29,36),(122,-132,23,28)])
   h=h*(.65+.43*ridges(.064))+(8*ridges(.14)+3*ridges(.32)+ridges(.53)-8)*min(1,h/6)-3.6
   c=0x3e6260 if h<7 else 0x577676 if h<14 else 0x84969b if h<23+8*ridges(.24)+2*layer else 0xf3f4e9
   row.append(vert(x,h,z,color(c,.82+.28*ridges(.31))))
  grid.append(row)
 for i in range(N):
  for j in range(M):
   a=grid[i];b=grid[i+1];faces.append((a[j],a[j+1],b[j+1],b[j]))
 finish('Crest' if layer==0 else 'Summits');start()
