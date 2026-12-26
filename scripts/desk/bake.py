"""Bake the light into textures and export the desk.

    python bake.py <night|day|model> <out dir> [size] [samples]

`night` and `day` write one picture per atlas (desk, mat, car, rides, left, right); `model` writes desk.glb. Run all three
after any change to models.py: they unwrap the same way each time, so the pictures always fit the model.
"""
import os
import sys
import time
import bpy
import bmesh
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import light
import models

look, out = sys.argv[1:3]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 64
RIDES = ['semi', *(f'semiaxle{i}' for i in range(5)), 'shelter', 'shelteraxle0', 'shelteraxle1', 'sideL', 'sideR', 'lidL', 'lidR']
# These move about on the site, so the desk must not carry their shadow
CAR = ['car', 'doorL', 'doorR', *(f'wheel{i}' for i in range(4))]
MOVES = [*CAR, 'aeroplane', 'furnace', 'pen', 'display', 'photo', 'newspaper', *RIDES]
only = sys.argv[5].split(',') if len(sys.argv) > 5 else None
ATLAS = {
    'desk': ['desk'],
    'mat': ['mat'],
    'car': CAR,
    'rides': RIDES,
    'left': ['headphones', 'band', *(n + s for n in ('shell', 'driver', 'cushion') for s in 'LR'), 'microphone', 'lamp', 'photo', 'notebook', 'newspaper', 'tablet', 'pen'],
    'right': ['laptop', 'lid', 'aeroplane', 'furnace', 'printer', 'gantry', 'head', 'robot', 'sprout', 'electronics', 'display', 'trophy', 'mug', 'plant'],
}
bpy.ops.wm.read_factory_settings(use_empty=True)
models.world()
s = bpy.context.scene
bpy.context.view_layer.update()
obs = {o.name: o for o in s.objects if o.type == 'MESH' and not o.get('live')}
missing = set(obs) ^ {n for a in ATLAS.values() for n in a}
assert not missing, missing


def pick(names):
    bpy.ops.object.select_all(action='DESELECT')
    for n in names:
        obs[n].select_set(True)
    bpy.context.view_layer.objects.active = obs[names[0]]


def trim(o, name):
    """Drop faces no camera can reach, so the atlas is spent on what shows."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    gone = []
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        if name == 'desk':
            hide = n.z < -0.5 or (c.z < -0.5 and n.y > 0.2)
        elif name == 'mat':
            hide = n.z < 0.5 and max(e.calc_length() for e in f.edges) > 0.1 and c.z > 0.0695 or n.z < -0.5 or (c.z > 0.0695 and n.z < 0.5)
        else:
            hide = n.z < -0.9 and (o.matrix_world @ c).z < 0.12
        if hide:
            gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    bm.to_mesh(o.data)
    bm.free()


for names in ATLAS.values():
    pick(names)
    for n in names:
        trim(obs[n], n)
        me = obs[n].data
        while me.uv_layers:
            me.uv_layers.remove(me.uv_layers[0])
        me.uv_layers.new(name='bake')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0015, margin_method='FRACTION')
    if names == ['desk'] or names == ['mat']:
        # One big top: fill the square with it, stretched, rather than leave two thirds of the picture empty
        bpy.ops.object.mode_set(mode='OBJECT')
        me = obs[names[0]].data
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        lo, hi = uv.min(0), uv.max(0)
        uv = 0.004 + 0.992 * (uv - lo) / (hi - lo)
        me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    else:
        bpy.ops.object.mode_set(mode='OBJECT')

if look == 'model':
    slots = {}
    for atlas, names in ATLAS.items():
        for n in names:
            me = obs[n].data
            kind = ['brass' if m.name == 'brass' else m['finish'] for m in me.materials]
            keys = sorted(set(kind))
            idx = [keys.index(kind[p.material_index]) for p in me.polygons]
            me.materials.clear()
            for k in keys:
                key = f'{atlas}_{k}'
                slots.setdefault(key, bpy.data.materials.new(key))
                me.materials.append(slots[key])
            me.polygons.foreach_set('material_index', idx)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'desk.glb'), export_format='GLB', export_yup=True, export_apply=True,
                              export_animations=False, export_lights=False, export_cameras=False, export_image_format='NONE')
    sys.exit()

light.light(look)
s.render.engine, s.cycles.device, s.cycles.samples = 'CYCLES', 'CPU', samples
s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.sample_clamp_indirect = 5, 4, 4
s.render.bake.margin = max(2, size // 256)
s.render.bake.use_pass_glossy = False
s.render.bake.use_clear = True

def filmic(x):
    """Bake straight to screen colours, so the site needs no tone mapping (AgX-like soft shoulder)."""
    x = np.maximum(x, 0) * (1.0 if look == 'day' else 1.15)
    lum = x.max(axis=-1, keepdims=True)
    k = np.where(lum > 0.55, 0.55 + 0.45 * (1 - np.exp(-(lum - 0.55) / 0.45)), lum) / np.maximum(lum, 1e-6)
    y = x * k
    return np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(np.maximum(y, 1e-8), 1 / 2.4) - 0.055)


def denoise(img):
    """Run the picture through the compositor's denoiser (OpenImageDenoise)."""
    t = bpy.data.node_groups.new('dn', 'CompositorNodeTree')
    t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    a, b, c = t.nodes.new('CompositorNodeImage'), t.nodes.new('CompositorNodeDenoise'), t.nodes.new('NodeGroupOutput')
    a.image = img
    t.links.new(a.outputs[0], b.inputs['Image'])
    t.links.new(b.outputs[0], c.inputs[0])
    n = bpy.data.scenes.new('dn')
    n.compositing_node_group = t
    n.render.resolution_x = n.render.resolution_y = size
    n.render.image_settings.file_format, n.render.image_settings.color_depth = 'OPEN_EXR', '32'
    n.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    n.collection.objects.link(n.camera)
    n.render.engine, n.render.compositor_device = 'CYCLES', 'CPU'
    n.cycles.samples = 1
    path = os.path.join(out, f'_{look}_{img.name}.exr')
    n.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=n.name)
    r = bpy.data.images.load(path)
    px = np.empty(size * size * 4, np.float32)
    r.pixels.foreach_get(px)
    os.remove(path)
    return px.reshape(size, size, 4)[..., :3]


from PIL import Image
for atlas, names in ATLAS.items():
    if only and atlas not in only:
        continue
    t0 = time.time()
    for n in MOVES:
        if n in bpy.data.objects:  # gone once its atlas has been joined
            bpy.data.objects[n].hide_render = atlas in ('desk', 'mat')
    img = bpy.data.images.new(atlas, size, size, float_buffer=True)
    for n in names:
        for m in obs[n].data.materials:
            nd = m.node_tree.nodes.get('bake') or m.node_tree.nodes.new('ShaderNodeTexImage')
            nd.name, nd.image = 'bake', img
            m.node_tree.nodes.active = nd
    # One object bakes several times faster than ten, and the unwrap goes with it
    pick(names)
    if len(names) > 1:
        bpy.ops.object.join()
    bpy.ops.object.bake(type='COMBINED')
    px = filmic(denoise(img))
    Image.fromarray((np.clip(px[::-1], 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(out, f'{look}-{atlas}.png'))
    print('BAKED', look, atlas, round(time.time() - t0), 's', flush=True)
