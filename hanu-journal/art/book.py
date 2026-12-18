from pathlib import Path
exec(Path(__file__).with_name('places.py').read_text().split('for library in')[0])
jade=0x11645e; gilt=0xffc342;sun=0xffe395
box(0,0,0,1.23,1.55,.26,cream)
for j in range(9):box(.006,0,-.12+j*.029,1.24,1.56,.006,0xbb7333)
for k in (-1,1):
 box(0,0,k*.17,1.35,1.7,.095,jade)
 for y in [-.75,.75]:box(0,y,k*.224,1.15,.022,.02,gilt)
 for x in [-.56,.56]:
  box(x,0,k*.224,.023,1.52,.02,gilt)
  for y in [-.736,.736]:box(x,y,k*.23,.127,.127,.034,gilt,.785)
 for j in range(16):
  a=j*pi/8
  rod((.26*sin(a),.26*cos(a),k*.23),(.409*sin(a),.409*cos(a),k*.23),.055,gilt,.004,8)
 bulb(0,0,k*.227,.237,.237,.062,sun)
 bulb(0,0,k*.261,.158,.158,.066,0xe95e29)
 for y in [-.57,.57]:box(0,y,k*.23,.38,.023,.024,gilt)
post(-.603,-.85,0,.235,1.7,0x803323)
for y in (-.821,-.664,.616,.775):post(-.603,y,0,.244,.046,gilt)
box(.38,-.88,.05,.16,.36,.025,red)
finish('IslandBook')
bpy.ops.export_scene.gltf(filepath=str(base/'models/book.glb'),export_format='GLB')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'art/Island-Book.blend'),compress=True)
