# Buttresses flank the bridge, with open landings at each end.
for k in [-1,1]:
 for i in range(-7,8):
  x=i*1.58;z=k*rand(5.97,6.66)
  rock(x,-5.33,z,rand(.91,1.51),rand(4.58,5.26) if abs(i)>1 else 4.42,rand(1.03,1.8),1,9)
  if abs(i)>1:
   leaves(x,-.31,z-k*.51,1.33)
   rock(x,-5.25,z-k*1.55,1.12,rand(1.71,4),1.24,1,8)
 for i in range(14):
  x=k*rand(1.83,4.32);z=random.choice([-1,1])*rand(7.43,9.84)
  rock(x,-.25,z,.51,rand(.33,.94),.63,1,7)
  leaves(x,.025,z,.79)
finish('Banks');start()
