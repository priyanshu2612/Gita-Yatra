from pathlib import Path
exec(Path(__file__).with_name('places.py').read_text().split('for library in')[0])
from math import sqrt,exp
def tint(c,f):
 return sum(min(255,int(((c>>i)&255)*f))<<i for i in [0,8,16])
def done(name):
 finish(name)
 for p in objects[name].data.polygons:p.use_smooth=True
def form(pos,r,c,n=16,m=10,warp=None):
 rows=[]
 for j in range(m+1):
  t=pi*(j/m-.5)*.998;y=sin(t);row=[]
  for i in range(n):
   a=tau*i/n;x=cos(t)*sin(a);z=cos(t)*cos(a)
   X,Y,Z=warp(x,y,z) if warp else (x,y,z)
   row.append(v(tuple(b+d*q for b,d,q in zip(pos,r,(X,Y,Z))),tint(c,.925+.084*y+.064*z+.018*sin(a*5+t*12))))
  rows.append(row)
 solid(rows)
def stroke(points,c,n=9):
 rows=[];a=V((1,0,0))
 for j,pt in enumerate(points):
  tangent=(V(points[min(j+1,len(points)-1)][:3])-V(points[max(0,j-1)][:3])).normalized()
  if abs(a.dot(tangent))>.99:a=tangent.orthogonal().normalized()
  b=tangent.cross(a).normalized();a=b.cross(tangent).normalized()
  rows.append([v(V(pt[:3])+pt[3]*(a*cos(i*tau/n)+b*sin(i*tau/n)),tint(c,.92+.08*sin(i*tau/n))) for i in range(n)])
 solid(rows)
def line(c,r,*pts):stroke([(*p,r) for p in pts],c,7)
ink=0x32182a;pearl=0xfff9df;pink=0xff8273;skin=0xffb590;ruby=0xd82a3c;gold=0xffbd38;blue=0x124199;turq=0x049a9b
def eye(x,y,z,s):
 k=1 if x>0 else -1
 def pt(u,w,d):return (x+s*k*u,y+s*w,z+s*(d-u*.34))
 for c,u,w,d,a,b,h in [(0xfff4eb,0,0,0,.154,.176,.09),(ink,-.009,0,.027,.132,.165,.094),(0x904329,-.012,-.018,.051,.113,.134,.083),(0x231429,-.016,.02,.087,.095,.117,.059),(0xfffefa,-k*.055,.076,.144,.041,.042,.014),(0xffeda4,k*.043,-.062,.138,.018,.018,.009)]:
  form(pt(u,w,d),(s*a,s*b,s*h),c,14,8)
 for j in [0,.077]:
  stroke([(*pt(u,w+j,.057-j*.9),s*r) for u,w,r in [(-.14,.053,.006),(-.091,.151,.019),(-.03,.18,.024),(.059,.179,.021),(.128,.127,.018),(.175,.133,.002)]],ink)
def necklace(x,y,z,w,h,d,count,size):
 for i in range(count):
  a=(i/(count-1)-.5)*pi
  form((x+w*sin(a),y-h*cos(a),z+d*cos(a)),(size,)*3,gold if i%2 else pearl,8,5)
def gem(x,y,z,s):
 for c,r,f in [(0xa54816,1,0),(gold,.88,.15),(ruby,.65,.31),(0xffdb85,.19,.59)]:
  form((x,y+(s*.19 if r<.2 else 0),z+f*s),(s*r,s*r*1.28,s*r*.49),c,10,7)
# Soft cheeks, tapered prehensile trunk and curled ear margins
form((0,0,0),(.685,.616,.61),skin,38,24,lambda x,y,z:(x*(1-.12*y),y,z*(1-.11*y)))
for k in [-1,1]:
 def ear(x,y,z):return (x*(1+.26*y)+k*y*.18,y+.06*sin(x*5)*y,z+.68*x*x-.78*k*x)
 for c,w,h,d in [(skin,.398,.517,-.123),(0xff897e,.322,.409,-.071)]:
  form((k*.674,.015,d),(w,h,.174),c,28,16,ear)
 stroke([(k*.57,-.19,.19,.007),(k*.74,-.086,.107,.031),(k*.825,.09,.087,.033),(k*.78,.22,.12,.008)],skin)
 gem(k*.777,-.314,.15,.092)
 form((k*.777,-.447,.15),(.06,.082,.061),pearl)
 eye(k*.283,-.015,.535,1)
 form((k*.421,-.173,.485),(.096,.043,.032),pink)
 stroke([(k*.172,-.24,.49,.081),(k*.201,-.318,.572,.074),(k*.238,-.388,.61,.046),(k*.258,-.438 if k<0 else -.398,.656,.004)],pearl,14)
stroke([(0,.063,.422,.195),(0,-.098,.55,.173),(0,-.227,.604,.145),(-.007,-.39,.655,.124),(.021,-.503,.694,.106),(.095,-.592,.724,.098),(.184,-.621,.735,.089),(.285,-.598,.745,.083),(.352,-.535,.75,.083),(.383,-.456,.778,.105)],skin,26)
for i in range(4):
 y=-.19-i*.062;z=.747+i*.008
 line(0xd37859,.006,(-.066,y,z-.02),(0,y-.017,z),(.063,y,z-.02))
form((.389,-.44,.824),(.071,.04,.061),0xab4e43)
line(pearl,.024,(-.09,.325,.504),(-.067,.217,.567),(0,.163,.59),(.067,.217,.567),(.09,.325,.504))
form((0,.282,.553),(.024,.075,.024),ruby)
# Embossed crown with petal settings and pearl fringe
form((0,.46,0),(.62,.434,.57),0xe18018,40,16,lambda x,y,z:(x*(1-.32*y),y,z*(1-.32*y)))
for j in range(18):
 a=j*tau/18
 stroke([(sin(a)*w,y,cos(a)*w*.94,r) for w,y,r in [(.6,.459,.047),(.559,.573,.068),(.441,.703,.058),(.23,.842,.036),(.08,.907,.017)]],gold)
 gem(.602*sin(a),.436,.566*cos(a),.05)
for y,w in [(.389,.615),(.489,.613),(.875,.2)]:
 line(gold,.031,*[(sin(j*tau/42)*w,y,cos(j*tau/42)*w*.94) for j in range(43)])
gem(0,.53,.592,.139);gem(0,.962,0,.093)
done('GaneshaHead')
form((0,.83,0),(.546,.604,.503),skin,26,16,lambda x,y,z:(x*(1-.18*y),y,z))
post(0,.012,0,.99,.162,0xc67328)
for i in range(18):
 a=i*tau/18
 form((.77*sin(a),.2, .77*cos(a)),(.174,.121,.31),[0xf47191,0xffaec0][i%2],12,8,lambda x,y,z:(x*cos(a)+z*sin(a)*1.6,y+.51*z,z*cos(a)-x*sin(a)*.58))
for k in [-1,1]:
 form((k*.373,.468,.156),(.464,.26,.51),0xff8e1b,28,16,lambda x,y,z:(x,y+.067*sin(16*x+2*y),z+.04*cos(16*x+2*y)))
 form((k*.231,.411,.612),(.22,.119,.12),skin)
 for i in range(4):form((k*(.1+i*.055),.43,.723),(.036,.053,.033),skin,9,6)
 stroke([(k*.36,1.09,.04,.154),(k*.54,.952,.1,.163),(k*.625,.78,.21,.14),(k*.622,.797,.39,.115)],skin,16)
 for j in range(3):line([ruby,gold,ruby][j],.024,(k*(.34+j*.036),1.19,.18),(k*(.23+j*.035),.87,.46),(k*(.083+j*.04),.65,.5),(k*(.03+j*.039),.522,.4))
necklace(0,1.13,.21,.46,.36,.306,21,.041);gem(0,.715,.548,.09)
form((.633,.793,.426),(.199,.107,.2),skin)
post(.633,.85,.43,.17,.076,gold,.246)
stroke([(.633,.9,.43,.128),(.633,.971,.43,.14),(.633,1.04,.43,.08),(.64,1.12,.43,.008)],pearl,12)
done('Ganesha')
form((0,.113,0),(.146,.141,.077),skin)
for j in range(4):
 x=(j-1.5)*.063
 form((x,.235-.26*abs(x),0),(.037,.105,.04),skin)
form((.124,.13,.01),(.058,.085,.056),skin);form((0,.122,.079),(.039,.039,.008),ruby)
post(0,-.021,0,.142,.057,gold)
done('Blessing')
# Zebu with a curved horn silhouette, embroidered blanket and marigold mala
milk=0xfff4da
form((0,0,0),(.528,.535,.482),milk,32,18,lambda x,y,z:(x*(1+.18*y),y,z-.19*y))
form((0,-.213,.398),(.39,.227,.28),0xf4b391,26,14,lambda x,y,z:(x,y+.12*x*x,z))
for k in [-1,1]:
 stroke([(k*.29,.335,0,.145),(k*.387,.49,.01,.109),(k*.477,.6,.044,.066),(k*.5,.746,.082,.033),(k*.47,.826,.106,.003)],0x534042,16)
 stroke([(k*.33,.397,.01,.144),(k*.376,.475,.018,.125)],gold,16)
 for c,f,d in [(milk,1,0),(0xf3a090,.74,.047)]:
  form((k*.618,.077,d),(.322*f,.157*f,.091),c,20,10,lambda x,y,z:(x,y*(1-k*x*.31)+k*.49*x+.27*x*x,z+.37*y*y))
 eye(k*.251,.063,.395,.82)
 form((k*.151,-.17,.65),(.057,.036,.02),0x673932)
 gem(k*.637,-.062,.05,.062)
for i in range(3):line(0xffbe53,.016,(-.158,.22+i*.05,.389-.04*i),(0,.209+i*.05,.42-.04*i),(.158,.22+i*.05,.389-.04*i))
form((0,.278,.412),(.037,.084,.038),ruby)
line(ink,.009,(-.14,-.31,.626),(0,-.332,.635),(.14,-.31,.626))
done('NandiHead')
post(0,-.1,0,1.36,.21,0x9f6441,1.29)
form((0,.735,0),(.674,.623,1.123),milk,30,16,lambda x,y,z:(x,y+.49*exp(-((z-.44)*3.1)**2)*max(0,y),z))
stroke([(0,.67,.61,.46),(0,.96,.785,.505),(0,1.28,1.01,.36)],milk,21)
for k in [-1,1]:
 form((k*.47,.343,-.068),(.281,.23,.931),milk)
 form((k*.51,.31,.876),(.16,.135,.23),0x63413c)
 for i in range(11):
  a=i*.155
  form((k*.53*cos(a),1.19-.59*sin(a),.88+.42*sin(a)),(.084,.082,.091),ruby if i%3==0 else gold,9,6)
for i in range(25):
 t=i/24;z=-.86+.99*t
 line(gold if i in [0,2,22,24] else (0x206e72 if i%4 else 0x2c8b8e),.038,*[(.69*sin(a)*sqrt(1-(z/1.16)**2),.735+.665*cos(a)*sqrt(1-(z/1.16)**2),z) for a in [j*.15 for j in range(-12,13)]])
post(0,.48,1.36,.145,.204,gold,.065);gem(0,.67,1.33,.096)
done('Nandi')
# Peacock
form((0,.22,0),(.43,.42,.42),blue,28,18,lambda x,y,z:(x*(1-.117*y),y,z))
for k in [-1,1]:
 form((k*.212,.24,.32),(.193,.19,.101),pearl,20,12,lambda x,y,z:(x,y+k*.34*x,z-.8*k*x))
 eye(k*.185,.24,.395,.755)
stroke([(0,.137,.349,.134),(0,.13,.47,.109),(0,.06,.623,.03),(0,.01,.636,.003)],gold,13)
for i in range(-2,3):
 line(blue,.013,(0,.55,0),(.102*i,.94-.03*i*i,-.106))
 form((.102*i,.954-.03*i*i,-.106),(.056,.091,.047),turq)
done('PeacockHead')
form((0,.69,0),(.384,.49,.48),blue,26,18,lambda x,y,z:(x*(1-.3*y),y,z+.35*y))
for k in [-1,1]:
 stroke([(k*.13,.1,0,.031),(k*.13,.36,0,.049)],gold)
 for j in [-1,0,1]:line(gold,.018,(k*.13,.06,0),(k*.13+j*.06,.04,.17))
 for i in range(6):
  for j in range(4):
   form((k*(.43-j*.025-i*.008),.72-i*.061+.03*j,.11-j*.112-i*.04),(.067,.12,.16),[blue,0x146fae,turq,0x35c6ad][j],10,6,lambda x,y,z:(x,y+z*.7,z))
necklace(0,.97,.2,.31,.17,.34,17,.033)
done('Peacock')
for row,count in enumerate([25,17,11]):
 for i in range(count):
  a=(i/(count-1)-.5)*2.91;L=(2.57-.48*row)*(1-.22*sin(a)**2+.018*sin(23*a));w=.19-.012*row
  def pt(x,y,z):return (x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),z+.10*row-.18*sin(a)**2-.13*(y/L)**2)
  rows=[]
  for j in range(15):
   t=j/14;y=L*(.12+.88*t);width=w*(.1+.9*sin(pi*t**2.5)**.4)
   rows.append([v(pt(x*width,y-.12*x*x,.02*(1-x*x)),tint([0x0e675e,0x00877d,0x0a9592][row],1.23-.4*abs(x)+.1*sin(j))) for x in [-1,-.45,0,.45,1]])
  for u,b in zip(rows,rows[1:]):
   for j in range(4):fs.append([u[j],u[j+1],b[j+1],b[j]])
  line(0x99c366,.009,*[pt(0,L*t,.021) for t in [.05,.4,.68,.88]])
  for j in range(16):
   t=.3+j*.034
   for k in [-1,1]:
    x=k*w*(.23+t)
    fs.append([v(pt(0,L*t,.024),0x069d81),v(pt(x,L*t+.13,.023),0x88dc87),v(pt(0,L*t+.029,.025),0x198486)])
  for j,col in enumerate([0x79c157,0xffb641,0x07c9c9,0x21367f,0x16174d]):
   r=w*(.88-j*.14)
   form(pt(0,L-.19-j*.01,.03+j*.016),(r,1.2*r,.02),col,12,6,lambda x,y,z:(x*cos(a)+1.2*y*sin(a),y*cos(a)-x*sin(a)/1.2,z))
done('Fan')
bpy.ops.export_scene.gltf(filepath=str(base/'models/companions.glb'),export_format='GLB',export_texcoords=False)
