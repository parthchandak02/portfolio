"""Render a still: python still.py <night|day> <out.png> [width] [samples] [camera x y z  target x y z  lens]"""
import sys
import bpy
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import light
import models

look, out = sys.argv[1:3]
width = int(sys.argv[3]) if len(sys.argv) > 3 else 900
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 32
v = [float(x) for x in sys.argv[5:12]] or [0, -21, 17.5, 0, -0.1, 0.7, 50]
bpy.ops.wm.read_factory_settings(use_empty=True)
models.world()
light.light(look)
s = bpy.context.scene
s.render.engine, s.cycles.device, s.cycles.samples, s.cycles.use_denoising = 'CYCLES', 'CPU', samples, True
s.render.resolution_x, s.render.resolution_y = width, int(width * 9 / 16)
s.view_settings.view_transform, s.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
s.collection.objects.link(c)
s.camera, c.location, c.data.lens = c, v[:3], v[6]
light.aim(c, v[3:6])
s.render.filepath = out
bpy.ops.render.render(write_still=True)
print('tris', sum(len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons) for o in s.objects if o.type == 'MESH'))
