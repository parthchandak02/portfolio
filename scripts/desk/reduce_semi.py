"""Make source/tesla-semi.glb from the model as downloaded (see source/README.md): fewer faces, metres, nose to +x.

    python reduce_semi.py <downloaded .glb>
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix

# The part each mesh of the original belongs to, and how much of its detail to keep
PARTS = {
    'Truck_0': ('body', 0.42), 'Truck_1': ('window', 0.3), 'Truck_2': ('light', 0.6), 'Plane.001_0': ('wiper', 0.45),
    'Plane_0': ('badge', 0.6), 'Frame_0': ('frame', 0.7), 'Handle_0': ('hitch', 0.6), 'Bumper_0': ('bumper', 0.6),
    'Tires_0': ('tyre0', 1), 'Disks_0': ('disk0', 0.6),
    'Tires.003_0': ('tyre1', 1), 'Tires.005_0': ('dual1', 0.5), 'Disks.002_0': ('disk1', 0.45),
    'Tires.002_0': ('tyre2', 1), 'Tires.004_0': ('dual2', 0.5), 'Disks.001_0': ('disk2', 0.45),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[1])
# The original runs along +y from its nose, with the road at -0.89
stand = Matrix.Rotation(math.radians(90), 4, 'Z') @ Matrix.Translation((0, 0, 0.89))
keep = []
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    name, ratio = PARTS[o.name]
    me = o.data.copy()
    me.transform(stand @ o.matrix_world)
    me.materials.clear()
    n = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(n)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bm.to_mesh(me)
    bm.free()
    bpy.ops.object.select_all(action='DESELECT')
    n.select_set(True)
    bpy.context.view_layer.objects.active = n
    if me.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    if ratio < 1:
        d = n.modifiers.new('d', 'DECIMATE')
        d.ratio = ratio
        bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32))
    keep.append(n)
bpy.ops.object.select_all(action='DESELECT')
for n in keep:
    n.select_set(True)
    print(n.name, len(n.data.polygons), [(round(min(v.co[i] for v in n.data.vertices), 2), round(max(v.co[i] for v in n.data.vertices), 2)) for i in range(3)])
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'source', 'tesla-semi.glb')
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_materials='NONE', export_yup=True)
print(os.path.getsize(out))
