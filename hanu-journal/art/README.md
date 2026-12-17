# Island models

Run these commands from this folder with Blender 5.3 and Python 3.
Each Blender script clears its own background scene and exports to ../models.
The companion generator shares mesh functions with places.py.
Run pack.py once after all three exports to encode colors and normals at eight bits per channel.

    blender --background --factory-startup --python-exit-code 1 --python highlands.py
    blender --background --factory-startup --python-exit-code 1 --python places.py
    blender --background --factory-startup --python-exit-code 1 --python companions.py
    python3 pack.py

Keep the object names and local origins aligned with the animation pivots in tree3d.js.
