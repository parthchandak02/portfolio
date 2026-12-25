"""The desk and everything on it, modelled in code. One unit is about 10 cm; -y faces the visitor.

Each function returns one joined object whose origin is where it stands, so the site can lift or turn it.
Colours are the bake's albedo. `finish` picks the live material on the site: matte, gloss or metal.
"""
import math
import bpy
import bmesh
from mathutils import Vector

COLORS = {
    'oak': ((0.52, 0.33, 0.19), 'matte'),
    'leg': ((0.05, 0.05, 0.06), 'matte'),
    'mat': ((0.030, 0.034, 0.045), 'matte'),
    'matline': ((0.10, 0.11, 0.14), 'matte'),
    'white': ((0.78, 0.77, 0.74), 'gloss'),
    'soft': ((0.62, 0.61, 0.59), 'matte'),
    'paper': ((0.80, 0.78, 0.72), 'matte'),
    'graphite': ((0.045, 0.047, 0.055), 'matte'),
    'black': ((0.012, 0.012, 0.015), 'gloss'),
    'glass': ((0.03, 0.045, 0.055), 'gloss'),
    'alu': ((0.42, 0.43, 0.45), 'metal'),
    'steel': ((0.30, 0.31, 0.33), 'metal'),
    'brass': ((0.62, 0.40, 0.13), 'metal'),
    'mint': ((0.36, 0.74, 0.60), 'gloss'),
    'red': ((0.72, 0.08, 0.06), 'gloss'),
    'orange': ((0.85, 0.26, 0.05), 'gloss'),
    'yellow': ((0.86, 0.56, 0.06), 'gloss'),
    'green': ((0.09, 0.36, 0.14), 'matte'),
    'leaf': ((0.12, 0.42, 0.13), 'matte'),
    'pcb': ((0.02, 0.20, 0.16), 'gloss'),
    'blue': ((0.07, 0.20, 0.62), 'gloss'),
    'violet': ((0.27, 0.13, 0.55), 'matte'),
    'pink': ((0.75, 0.22, 0.36), 'gloss'),
    'soil': ((0.06, 0.035, 0.02), 'matte'),
    'sand': ((0.46, 0.38, 0.25), 'matte'),
    'sandline': ((0.36, 0.29, 0.19), 'matte'),
    'cloud': ((0.86, 0.87, 0.90), 'matte'),
    'clay': ((0.60, 0.24, 0.13), 'matte'),
}


def mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    rgb, finish = COLORS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = {'matte': 0.75, 'gloss': 0.28, 'metal': 0.3}[finish]
    m['finish'] = finish
    if name == 'oak':
        # A little grain along the desk
        t = m.node_tree
        co, sc, no, mx = (t.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'ValToRGB'))
        sc.inputs['Scale'].default_value = (0.35, 5.5, 5.5)
        no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 1.6, 6
        mx.color_ramp.elements[0].position, mx.color_ramp.elements[1].position = 0.3, 0.72
        mx.color_ramp.elements[0].color = (*[c * 0.80 for c in rgb], 1)
        mx.color_ramp.elements[1].color = (*[c * 1.12 for c in rgb], 1)
        t.links.new(co.outputs['Object'], sc.inputs['Vector'])
        t.links.new(sc.outputs[0], no.inputs['Vector'])
        t.links.new(no.outputs[0], mx.inputs[0])
        t.links.new(mx.outputs[0], b.inputs['Base Color'])
    return m


def glow(name, rgb, power):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Emission Color'].default_value = (*rgb, 1)
    b.inputs['Emission Strength'].default_value = power
    m['finish'] = 'matte'
    return m


def finish(o, m, bevel=0.0, seg=3, smooth=True):
    o.data.materials.clear()
    o.data.materials.append(mat(m) if isinstance(m, str) else m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, 'ANGLE', math.radians(40)
        b.harden_normals = True
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
        o.data.set_sharp_from_angle(angle=math.radians(42))
    return o


def link(name, me):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def box(m, size, at=(0, 0, 0), bevel=0.03, rot=(0, 0, 0), seg=3):
    """A box standing on `at` (its bottom centre)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, size[2] / 2), verts=bm.verts)
    me = bpy.data.meshes.new('box')
    bm.to_mesh(me)
    bm.free()
    o = finish(link('box', me), m, bevel, seg)
    o.location, o.rotation_euler = at, rot
    return o


def slab(m, w, d, h, r, at=(0, 0, 0), bevel=0.03, rot=(0, 0, 0), n=10):
    """A plate with corners of radius r."""
    pts = []
    for cx, cy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            pts.append((cx * (w / 2 - r) + r * math.cos(t), cy * (d / 2 - r) + r * math.sin(t)))
    return extrude(m, pts, h, at, bevel, rot)


def extrude(m, pts, h, at=(0, 0, 0), bevel=0.02, rot=(0, 0, 0)):
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('ex')
    bm.to_mesh(me)
    bm.free()
    o = finish(link('ex', me), m, bevel)
    o.location, o.rotation_euler = at, rot
    return o


def lathe(m, profile, at=(0, 0, 0), rot=(0, 0, 0), n=40, bevel=0.0):
    """Turn a list of (radius, height) around z."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            vs = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            vs = list(dict.fromkeys(vs))
            if len(vs) > 2:
                bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('lathe')
    bm.to_mesh(me)
    bm.free()
    o = finish(link('lathe', me), m, bevel)
    o.location, o.rotation_euler = at, rot
    return o


def cyl(m, r, h, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, n=40):
    b = min(bevel, r * 0.4, h * 0.4)
    return lathe(m, [(0, 0), (r - b, 0), (r - b * 0.3, b * 0.3), (r, b), (r, h - b), (r - b * 0.3, h - b * 0.3), (r - b, h), (0, h)], at, rot, n)


def ball(m, r, at=(0, 0, 0), scale=(1, 1, 1), n=24):
    o = lathe(m, [(r * math.sin(math.pi * i / 12), -r * math.cos(math.pi * i / 12)) for i in range(13)], at, n=n)
    o.scale = scale
    return o


def torus(m, R, r, at=(0, 0, 0), rot=(0, 0, 0), n=48):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=n, minor_segments=12, location=at, rotation=rot)
    return finish(bpy.context.object, m)


def tube(m, pts, r, res=10, sides=3, poly=False):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', r, sides, True
    cu.resolution_u = res
    if poly:
        s = cu.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts):
            p.co = (*q, 1)
    else:
        s = cu.splines.new('BEZIER')
        s.bezier_points.add(len(pts) - 1)
        for p, q in zip(s.bezier_points, pts):
            p.co, p.handle_left_type, p.handle_right_type = q, 'AUTO', 'AUTO'
    c = link('tube', cu)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(c)
    return finish(link('tube', me), m)


def plane(name, w, h, at, rot=(0, 0, 0)):
    """A picture surface: UVs run 0..1, and the site paints it live."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='bake')
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    o = link(name, me)
    o.data.materials.append(mat('black'))
    o.location, o.rotation_euler = at, rot
    o['live'] = True
    return o


def join(name, parts, at=(0, 0, 0), turn=0.0):
    """Bake the modifiers in, join the parts and stand the result at `at`, turned by `turn` degrees."""
    dg = bpy.context.evaluated_depsgraph_get()
    bpy.context.view_layer.update()
    dg.update()
    bpy.ops.object.select_all(action='DESELECT')
    done = []
    for o in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_world)
        n = link(name, me)
        bpy.data.objects.remove(o)
        n.select_set(True)
        done.append(n)
    bpy.context.view_layer.objects.active = done[0]
    if len(done) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.location = at
    o.rotation_euler = (0, 0, math.radians(turn))
    return o


def child(o, parent):
    """Put o, made in parent's own coordinates, under parent."""
    o.parent = parent
    return o


# How far the laptop's lid stands up from flat, in degrees
LID = 72


# ---------------------------------------------------------------- the desk

def desk():
    # Deeper towards the visitor than the mat: the robotaxi's road runs along the front
    p = [slab('oak', 19, 12, 0.42, 0.55, (0, -0.7, -0.42), 0.07)]
    for x in (-8.2, 8.2):
        for y in (-5.6, 4.2):
            p.append(lathe('leg', [(0, -7), (0.16, -7), (0.27, -0.42), (0, -0.42)], (x, y, 0)))
    return join('desk', p)


def cutting_mat():
    w, d = 13.4, 6.7
    p = [slab('mat', w, d, 0.07, 0.3, (0, 0, 0), 0.02)]
    for i in range(-6, 7):
        p.append(box('matline', (0.018 if i % 2 else 0.034, d - 0.6, 0.004), (i, 0, 0.069), 0))
    for j in range(-3, 4):
        p.append(box('matline', (w - 0.6, 0.018 if j % 2 else 0.034, 0.004), (0, j, 0.069), 0))
    for i in range(-60, 61, 2):
        p.append(box('matline', (0.014, 0.10 if i % 10 else 0.2, 0.004), (i / 10, -d / 2 + 0.2, 0.069), 0))
    return join('mat', p, (0, -0.55, 0))


# ---------------------------------------------------------------- the things on it

def laptop(at, turn):
    """The base, and the lid as its own object hinged at the back edge: unturned, the lid lies flat behind the
    base. The keys are drawn by the site, which turns them into the projects."""
    w, d = 3.7, 2.5
    p = [slab('alu', w, d, 0.13, 0.17, (0, 0, 0.03), 0.03)]
    p.append(slab('graphite', w - 0.5, 1.12, 0.012, 0.05, (0, 0.42, 0.155), 0))
    p.append(slab('steel', 1.3, 0.78, 0.008, 0.07, (0, -0.74, 0.158), 0))
    y0, z0, h = d / 2 - 0.02, 0.14, 2.45
    p.append(cyl('graphite', 0.06, 2.6, (-1.3, y0, 0.13), (0, math.radians(90), 0)))
    o = join('laptop', p, at, turn)
    lid = join('lid', [slab('alu', w, h, 0.07, 0.17, (0, h / 2, -0.07), 0.02), slab('black', w - 0.08, h - 0.08, 0.012, 0.14, (0, h / 2, -0.001), 0)], (0, y0, z0))
    lid.rotation_euler = (math.radians(LID), 0, 0)
    s = plane('screen_laptop', w - 0.26, h - 0.3, (0, h / 2 + 0.02, 0.016))
    return [o, child(lid, o), child(s, lid)]


def printer(at, turn):
    w, d, h = 3.1, 3.0, 3.35
    p = [slab('graphite', w, d, 0.34, 0.18, (0, 0, 0.06), 0.04)]
    for x in (-1, 1):
        for y in (-1, 1):
            p.append(cyl('black', 0.13, 0.07, (x * 1.3, y * 1.25, 0)))
    for x in (-1, 1):
        p.append(box('soft', (0.2, 0.26, h), (x * (w / 2 - 0.12), 0.35, 0.3), 0.04))
        p.append(cyl('steel', 0.035, h - 0.3, (x * (w / 2 - 0.36), 0.35, 0.4)))
    p.append(box('soft', (w + 0.02, 0.3, 0.24), (0, 0.35, h + 0.25), 0.05))
    p.append(box('orange', (0.12, 0.31, 0.06), (1.1, 0.34, h + 0.34), 0.015))
    # Filament reel on top
    r = math.radians(90)
    p.append(cyl('black', 0.62, 0.05, (-0.62, 0.5, h + 1.13), (0, r, 0)))
    p.append(cyl('black', 0.62, 0.05, (-0.1, 0.5, h + 1.13), (0, r, 0)))
    p.append(cyl('orange', 0.5, 0.48, (-0.58, 0.5, h + 1.13), (0, r, 0)))
    p.append(cyl('steel', 0.05, 0.9, (-0.75, 0.5, h + 1.13), (0, r, 0)))
    for x in (-0.76, 0.12):
        p.append(box('graphite', (0.05, 0.22, 0.75), (x, 0.5, h + 0.46), 0.015))
    # Bed
    p.append(slab('steel', 2.2, 2.2, 0.07, 0.08, (0, -0.15, 0.62), 0.02))
    p.append(slab('graphite', 2.1, 2.1, 0.03, 0.06, (0, -0.15, 0.69), 0.008))
    p.append(box('steel', (0.5, 2.5, 0.09), (0, -0.05, 0.42), 0.02))
    # Front dial and its little display
    p.append(cyl('orange', 0.13, 0.09, (1.12, -d / 2, 0.23), (r, 0, 0)))
    o = join('printer', p, at, turn)
    s = plane('screen_printer', 0.8, 0.2, (0.45, -d / 2 - 0.004, 0.23), (r, 0, 0))
    # The gantry and head move on the site, so they are their own objects
    g = [box('steel', (w - 0.3, 0.12, 0.14), (0, 0.2, 0), 0.02)]
    for x in (-1, 1):
        g.append(box('graphite', (0.32, 0.42, 0.36), (x * (w / 2 - 0.3), 0.3, -0.1), 0.04))
    gantry = join('gantry', g, (0, 0, 2.55))
    hd = [box('graphite', (0.5, 0.36, 0.56), (0, 0, -0.2), 0.05), box('orange', (0.5, 0.03, 0.16), (0, -0.18, 0.1), 0.01),
          cyl('black', 0.15, 0.04, (0, -0.18, -0.03), (r, 0, 0)), lathe('brass', [(0, -0.4), (0.025, -0.4), (0.09, -0.27), (0.09, -0.2), (0, -0.2)])]
    head = join('head', hd, (0, -0.1, 0))
    child(gantry, o)
    child(head, gantry)
    return [o, child(s, o), gantry, head]


def centiseed(parent):
    """The sunlight-seeking robot, being printed: a body on many legs with a plant on its back."""
    p = [slab('orange', 1.05, 0.5, 0.2, 0.12, (0, 0, 0.34), 0.05)]
    for i in range(4):
        x = -0.39 + i * 0.26
        for s in (-1, 1):
            sw = 0.07 * (1 if (i + (s > 0)) % 2 else -1)
            p.append(tube('orange', [(x, s * 0.22, 0.42), (x + sw * 0.4, s * 0.43, 0.46), (x + sw, s * 0.53, 0.0)], 0.035, sides=2))
    p.append(ball('orange', 0.13, (0.55, 0, 0.5)))
    p.append(cyl('black', 0.06, 0.03, (0.655, 0, 0.51), (0, math.radians(90), 0)))
    p.append(lathe('orange', [(0, 0.5), (0.17, 0.5), (0.24, 0.82), (0.2, 0.82), (0.18, 0.76), (0, 0.76)], (-0.12, 0, 0)))
    body = join('robot', p, (0, -0.15, 0.72), 20)
    q = [cyl('soil', 0.19, 0.03, (-0.12, 0, 0.755))]
    for a, l, t in ((20, 0.5, 0.5), (140, 0.46, 0.6), (260, 0.42, 0.7), (80, 0.62, 0.18), (200, 0.58, 0.25)):
        q.append(leaf('leaf', (-0.12, 0, 0.77), a, l, t))
    plant = join('sprout', q)
    child(body, parent)
    child(plant, body)
    return [body, plant]


def aeroplane(at):
    """A light aircraft, the print for the Boeing project."""
    r = math.radians(90)
    hull = [(0, -0.95), (0.05, -0.93), (0.09, -0.6), (0.15, -0.1), (0.17, 0.3), (0.14, 0.62), (0.08, 0.74), (0, 0.76)]
    p = [lathe('orange', hull, (0, 0, 0.36), (0, r, 0), 24)]
    wing = [(-0.2, -1.05), (0.04, -1.05), (0.2, -0.1), (0.2, 0.1), (0.04, 1.05), (-0.2, 1.05), (-0.12, 0)]
    p.append(extrude('orange', wing, 0.05, (0.14, 0, 0.42), 0.015))
    p.append(extrude('orange', [(-0.12, -0.38), (0.02, -0.38), (0.12, 0), (0.02, 0.38), (-0.12, 0.38)], 0.04, (-0.78, 0, 0.38), 0.012))
    p.append(extrude('orange', [(0, 0), (0.3, 0), (0.08, 0.36), (-0.06, 0.36)], 0.04, (-0.92, 0.02, 0.4), 0.012, (r, 0, 0)))
    p.append(ball('orange', 0.13, (0.22, 0, 0.5), (1.5, 0.8, 0.8)))
    p.append(cyl('orange', 0.05, 0.06, (0.75, 0, 0.36), (0, r, 0)))
    p.append(slab('orange', 0.07, 0.62, 0.025, 0.03, (0.8, 0, 0.36), 0.006, (0, 0, 0)))
    for y in (-0.26, 0.26):
        p.append(tube('orange', [(0.24, y * 0.4, 0.28), (0.28, y, 0.1)], 0.025, poly=True))
        p.append(cyl('orange', 0.09, 0.06, (0.28, y + 0.03, 0.09), (r, 0, 0)))
    p.append(cyl('orange', 0.05, 0.36, (-0.05, 0, 0)))
    return [join('aeroplane', p, at, 20)]


def furnace(at):
    """A small crystal-growth furnace on its frame, the print for the materials lab project."""
    p = [slab('orange', 1.25, 1.0, 0.07, 0.08, (0, 0, 0), 0.02)]
    for x in (-0.5, 0.5):
        p.append(cyl('orange', 0.05, 1.18, (x, 0.3, 0.05)))
        p.append(box('orange', (0.14, 0.42, 0.07), (x * 0.9, 0.14, 0.62), 0.015))
    p.append(box('orange', (1.14, 0.12, 0.09), (0, 0.3, 1.2), 0.02))
    p.append(lathe('orange', [(0, 0.22), (0.2, 0.22), (0.32, 0.28), (0.34, 0.34), (0.34, 0.98), (0.3, 1.05), (0.16, 1.07), (0.16, 1.16), (0, 1.16)], (0, 0, 0), n=32))
    for i in range(6):
        p.append(torus('orange', 0.345, 0.028, (0, 0, 0.4 + i * 0.1), n=32))
    p.append(cyl('orange', 0.1, 0.2, (0, 0, 0.05)))
    return [join('furnace', p, at, 20)]


def leaf(m, at, turn, length, lean, width=0.24):
    """A folded leaf on its stem, leaning away from `at`."""
    bm = bmesh.new()
    n, rows = 8, []
    for i in range(n + 1):
        t = i / n
        half = width * length * 1.25 * math.sin(math.pi * min(1, max(0, (t - 0.22) / 0.78)) ** 0.8) + 0.012
        x = length * t * math.sin(lean * (0.5 + t))
        z = length * t * math.cos(lean * (0.5 + t))
        rows.append([bm.verts.new((x, s * half, z + abs(s) * half * 0.35)) for s in (-1, 0, 1)])
    for a, b in zip(rows, rows[1:]):
        for k in (0, 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    me = bpy.data.meshes.new('leaf')
    bm.to_mesh(me)
    bm.free()
    o = finish(link('leaf', me), m)
    s = o.modifiers.new('s', 'SOLIDIFY')
    s.thickness = 0.014
    o.location, o.rotation_euler = at, (0, 0, math.radians(turn))
    return o


def electronics(at, turn):
    """A microcontroller, a breadboard with a distance sensor and lamps, and a small display that the site lifts
    off the desk. The wires to the display, and the light of the lamps, are drawn by the site (stages/Signals.jsx)."""
    up = (math.radians(90), 0, 0)
    p = []
    # Breadboard along the back
    bx, by = 0.1, 0.62
    p.append(slab('white', 2.9, 0.98, 0.15, 0.05, (bx, by, 0), 0.02))
    for i in range(35):
        for y in (-0.33, -0.25, -0.17, -0.09, 0.09, 0.17, 0.25, 0.33):
            p.append(box('graphite', (0.03, 0.03, 0.004), (bx - 1.36 + i * 0.08, by + y, 0.149), 0))
    p.append(box('red', (2.7, 0.014, 0.004), (bx, by + 0.42, 0.149), 0))
    p.append(box('graphite', (2.7, 0.014, 0.004), (bx, by - 0.42, 0.149), 0))
    # Distance sensor: a board on edge with two round eyes
    x = bx - 0.85
    p.append(box('pcb', (0.92, 0.04, 0.42), (x, by + 0.1, 0.2), 0.01))
    for e in (-0.24, 0.24):
        p.append(cyl('steel', 0.17, 0.2, (x + e, by + 0.08, 0.41), up, 0.015))
        p.append(cyl('black', 0.13, 0.012, (x + e, by - 0.118, 0.41), up, 0.003))
    # Three lamps, a knob and two buttons
    for i in range(3):
        p.append(lathe('white', [(0, 0.15), (0.055, 0.15), (0.055, 0.3), (0.04, 0.345), (0, 0.36)], (bx + 0.1 + i * 0.22, by + 0.13, 0.03), n=16))
    p.append(box('blue', (0.3, 0.3, 0.12), (bx + 0.95, by + 0.1, 0.15), 0.015))
    p.append(cyl('white', 0.1, 0.1, (bx + 0.95, by + 0.1, 0.27), bevel=0.01))
    p.append(box('graphite', (0.02, 0.09, 0.01), (bx + 0.95, by + 0.14, 0.365), 0))
    for i in range(2):
        p.append(box('steel', (0.15, 0.15, 0.06), (bx + 0.12 + i * 0.3, by - 0.24, 0.15), 0.01))
        p.append(cyl('orange', 0.045, 0.05, (bx + 0.12 + i * 0.3, by - 0.24, 0.2), bevel=0.01, n=20))
    # The microcontroller board, with its two rows of headers, chip and sockets
    cx, cy = -0.78, -0.62
    p.append(slab('pcb', 1.62, 1.12, 0.05, 0.06, (cx, cy, 0.08), 0.01))
    for q, r in ((-0.68, -0.44), (-0.68, 0.44), (0.7, -0.44), (0.7, 0.44)):
        p.append(cyl('brass', 0.05, 0.1, (cx + q, cy + r, 0)))
    p.append(box('steel', (0.36, 0.34, 0.24), (cx - 0.72, cy + 0.2, 0.13), 0.015))
    p.append(box('black', (0.34, 0.24, 0.2), (cx - 0.7, cy - 0.27, 0.13), 0.02))
    p.append(box('black', (0.78, 0.2, 0.07), (cx + 0.2, cy - 0.16, 0.13), 0.01))
    for i in range(14):
        for y in (-0.105, 0.105):
            p.append(box('steel', (0.02, 0.03, 0.05), (cx - 0.14 + i * 0.052, cy - 0.16 + y, 0.125), 0))
    p.append(box('steel', (0.16, 0.08, 0.05), (cx - 0.15, cy + 0.08, 0.13), 0.02))
    p.append(cyl('alu', 0.07, 0.15, (cx - 0.38, cy - 0.05, 0.13)))
    p.append(cyl('red', 0.045, 0.05, (cx + 0.62, cy + 0.12, 0.13), bevel=0.01, n=20))
    for y, n in ((0.48, 15), (-0.48, 12)):
        p.append(box('black', (n * 0.08, 0.075, 0.17), (cx + 0.74 - n * 0.04, cy + y, 0.13), 0.004))
        for i in range(n):
            p.append(box('brass', (0.034, 0.034, 0.004), (cx + 0.7 - i * 0.08, cy + y, 0.299), 0))
    # Wires from the board to the breadboard
    for c, x0, x1, h in (('red', -0.95, -1.15, 0.62), ('graphite', -0.79, -0.95, 0.74), ('yellow', -0.55, -0.68, 0.6), ('white', -0.31, 0.2, 0.72), ('orange', -0.15, 0.42, 0.58)):
        p.append(tube(c, [(x0, cy + 0.48, 0.28), (x0, cy + 0.5, h * 0.85), ((x0 + x1) / 2, cy + 0.68, h), (x1, by - 0.36, h * 0.7), (x1, by - 0.33, 0.15)], 0.022, sides=2))
    o = join('electronics', p, at, turn)
    # The display, face up, its pins towards the visitor
    d = [slab('graphite', 1.36, 1.0, 0.06, 0.06, (0, 0, 0.02), 0.01), slab('black', 1.3, 0.8, 0.03, 0.03, (0, 0.05, 0.08), 0.006)]
    for i in range(6):
        d.append(box('brass', (0.05, 0.05, 0.05), (-0.25 + i * 0.1, -0.43, 0.07), 0.006))
    t = join('display', d, (0.92, -0.62, 0))
    return [o, child(t, o), child(plane('screen_display', 1.2, 0.72, (0, 0.05, 0.114)), t)]


def tablet(at, turn):
    """A drawing tablet and its pen. The site stands it up, and the pen paints each picture on."""
    w, d = 3.0, 2.06
    p = [slab('graphite', w, d, 0.09, 0.14, (0, 0, 0.01), 0.025), slab('black', w - 0.1, d - 0.1, 0.012, 0.1, (0, 0, 0.098), 0)]
    for i in range(4):
        p.append(slab('steel', 0.05, 0.16, 0.012, 0.02, (-w / 2 + 0.13, 0.36 - i * 0.24, 0.108), 0))
    o = join('tablet', p, at, turn)
    # The pen lies along y with its tip at its origin
    r = math.radians(-90)
    pen = join('pen', [lathe('white', [(0.026, 0.16), (0.062, 0.36), (0.066, 0.5), (0.062, 1.5), (0.05, 1.66), (0, 1.68)], (0, 0, 0), (r, 0, 0)),
                       lathe('graphite', [(0, 0), (0.01, 0), (0.027, 0.16), (0, 0.16)], (0, 0, 0), (r, 0, 0)), box('orange', (0.05, 0.34, 0.03), (0, 0.66, 0.055), 0.01)],
               (at[0] + 1.78, at[1] - 0.86, at[2] + 0.066), turn - 6)
    return [o, child(plane('screen_tablet', w - 0.42, 1.68, (0.08, 0, 0.114)), o), pen]


def robotaxi(at, turn):
    """A toy of the robotaxi: the same at both ends, big wheels at the corners, doors that meet in the middle."""
    L, W = 3.5, 1.75
    side = [(-1.66, 0.45), (-1.70, 0.95), (-1.52, 1.72), (-1.30, 1.95), (1.30, 1.95), (1.52, 1.72), (1.70, 0.95), (1.66, 0.45)]
    r = math.radians(90)
    up = (r, 0, 0)
    p = [extrude('mint', side, W, (0, W / 2, 0), 0.13, up)]
    # Dark glass: a band around the doors and one at each end, set just proud of the body
    pane = [(-1.18, 0.62), (-1.22, 1.70), (-1.12, 1.80), (1.12, 1.80), (1.22, 1.70), (1.18, 0.62)]
    p.append(extrude('glass', pane, W + 0.03, (0, W / 2 + 0.015, 0), 0.012, up))
    for s in (-1, 1):
        # Door panels in the body colour, the gap between the doors, the grab rails
        y = s * (W / 2 + 0.018)
        for x in (-0.6, 0.6):
            p.append(box('mint', (1.0, 0.03, 0.34), (x, y, 0.64), 0.012))
            p.append(box('mint', (0.1, 0.03, 0.95), (x + (0.48 if x > 0 else -0.48), y, 0.8), 0.012))
        p.append(box('black', (0.025, 0.05, 1.16), (0, y, 0.62), 0.004))
        end = [(-0.7, 0), (0.7, 0), (0.62, 0.66), (-0.62, 0.66)]
        e = extrude('glass', end, 0.03, (0, 0, 0), 0.01)
        e.location, e.rotation_euler = (s * 1.665, 0, 1.03), (r - 0.0, 0, s * r)
        e.rotation_euler = (r - math.radians(13.4), 0, s * r)
        p.append(e)
        p.append(box(glow('strip', (1, 0.93, 0.8), 2), (0.05, 1.3, 0.07), (s * 1.70, 0, 0.83), 0.02))
        p.append(box('graphite', (0.12, 1.45, 0.2), (s * 1.62, 0, 0.42), 0.04))
    p.append(box('graphite', (2.3, W - 0.1, 0.2), (0, 0, 0.34), 0.05))
    p.append(slab('white', 2.5, W - 0.35, 0.05, 0.2, (0, 0, 1.94), 0.02))
    for x in (-1, 1):
        for y in (-1, 1):
            t = (x * 1.42, y * (W / 2 - 0.05), 1.78)
            p.append(box('graphite', (0.24, 0.2, 0.1), t, 0.03))
            p.append(cyl('black', 0.1, 0.15, (t[0], t[1], t[2] + 0.1)))
            p.append(cyl('blue', 0.104, 0.03, (t[0], t[1], t[2] + 0.16)))
            p.append(cyl('graphite', 0.105, 0.04, (t[0], t[1], t[2] + 0.24)))
    from mathutils import Matrix
    small = Matrix.Scale(0.86, 4)
    o = join('car', p, at, turn)
    o.data.transform(small)
    out = [o]
    for i, (x, y) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
        # Wheels with four spokes, each its own object so that it can roll
        q = [cyl('black', 0.46, 0.3, (0, 0.15, 0), up, 0.08), cyl('graphite', 0.33, 0.03, (0, y * 0.15 + 0.015, 0), up, 0.01)]
        for k in range(4):
            a = math.radians(45 + 90 * k)
            q.append(slab('soft', 0.22, 0.17, 0.03, 0.07, (0.17 * math.cos(a), y * 0.168 + 0.015, 0.17 * math.sin(a)), 0.008, (r, -a, 0)))
        wheel = join(f'wheel{i}', q)
        wheel.data.transform(small)
        wheel.location = (x * 1.28 * 0.86, y * (W / 2 - 0.08) * 0.86, 0.46 * 0.86)
        out.append(child(wheel, o))
    return out


def axle(name, x, half, r, wide, parent, scale):
    """Both wheels of one axle, as one object that can roll."""
    q, up = [], (math.radians(90), 0, 0)
    for s in (-1, 1):
        y = s * half
        q += [cyl('black', r, wide, (0, y + wide / 2, 0), up, 0.05), cyl('alu', r * 0.6, 0.02, (0, y + s * wide / 2 + 0.01, 0), up, 0.005)]
        q.append(cyl('graphite', r * 0.2, 0.03, (0, y + s * (wide / 2 + 0.012) + 0.015, 0), up, 0.005))
        for k in range(6):
            a = math.radians(60 * k)
            q.append(cyl('graphite', r * 0.09, 0.02, (r * 0.4 * math.cos(a), y + s * (wide / 2 + 0.014) + 0.01, r * 0.4 * math.sin(a)), up, 0.002, 10))
    from mathutils import Matrix
    o = join(name, q)
    o.data.transform(Matrix.Scale(scale, 4))
    o.location = (x * scale, 0, r * scale)
    return child(o, parent)


def taper(o, x0, x1, k):
    """Draw the sides in towards the nose, from x0 to x1, by up to k."""
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.transform(o.matrix_world)
    bm = bmesh.new()
    bm.from_mesh(me)
    for i in range(12):
        x = x0 + (x1 - x0) * i / 12
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    for v in bm.verts:
        t = max(0, (v.co.x - x0) / (x1 - x0))
        v.co.y *= 1 - k * t * t
    bm.to_mesh(me)
    bm.free()
    m = o.data.materials[0]
    bpy.data.objects.remove(o)
    return finish(link('taper', me), m)


def semi(at):
    """The electric lorry of the Tesla charging trip: a bullet-nosed tractor and a short trailer, nose to +x."""
    from mathutils import Matrix
    k, W, up = 0.8, 1.5, (math.radians(90), 0, 0)
    # The nose is one curve from the bumper to the roof: (x, z), bottom to top
    nose = [(1.72, 0.44), (1.86, 0.62), (1.90, 0.82), (1.86, 1.02), (1.76, 1.24), (1.62, 1.46), (1.45, 1.68), (1.25, 1.88), (1.02, 2.05), (0.76, 2.17), (0.46, 2.24)]
    p = [taper(extrude('white', [(-0.42, 0.42), *nose, (0.1, 2.27), (-0.42, 2.27)], W, (0.8, W / 2, 0), 0.05, up), 1.5, 2.75, 0.5)]
    # One dark band of glass from door to door, round the nose
    glass = [(x + 0.018, z + 0.01) for x, z in nose[3:9]]
    p.append(taper(extrude('glass', [(0.78, 1.2), (glass[0][0], 1.2), *glass[1:], (0.78, 2.0)], W + 0.03, (0.8, W / 2 + 0.015, 0), 0.02, up), 1.5, 2.75, 0.5))
    p.append(taper(box('graphite', (2.2, W - 0.04, 0.24), (1.43, 0, 0.24), 0.05), 1.5, 2.75, 0.5))
    for s in (-1, 1):
        y = s * (W / 2 + 0.008)
        for x in (1.28, 0.62):
            p.append(box('graphite', (0.014, 0.02, 1.5), (x, y, 0.5), 0))
        p.append(box('graphite', (0.2, 0.03, 0.035), (0.8, y, 1.1), 0.008))
        p.append(taper(box(glow('strip', (1, 0.93, 0.8), 2), (0.42, 0.05, 0.05), (2.42, s * (W / 2 + 0.002), 0.98), 0.012), 1.5, 2.75, 0.5))
        p.append(box('graphite', (3.0, 0.03, 0.3), (-1.35, s * (W / 2 - 0.05), 0.3), 0.01))
    # Trailer
    p.append(box('soft', (3.45, W + 0.04, 1.72), (-1.42, 0, 0.56), 0.05))
    for x in (-3.0, -2.35, -1.7, -1.05, -0.4):
        p.append(box('white', (0.03, W + 0.06, 1.6), (x, 0, 0.62), 0.004))
    p.append(box('red', (3.3, W + 0.062, 0.04), (-1.42, 0, 0.62), 0.004))
    p.append(box('graphite', (3.4, W - 0.2, 0.14), (-1.42, 0, 0.44), 0.02))
    o = join('semi', p, at)
    o.data.transform(Matrix.Scale(k, 4))
    return [o] + [axle(f'semiaxle{i}', x, W / 2 - 0.13, 0.33, 0.24, o, k) for i, x in enumerate((2.0, 0.55, -0.12, -2.05, -2.75))]


def shelter(at):
    """A hard-wall shelter on its road wheels, with its door, steps, window and cooling unit."""
    from mathutils import Matrix
    k, W = 0.86, 1.6
    p = [box('sand', (3.1, W, 1.55), (0, 0, 0.62), 0.05), slab('soft', 3.2, W + 0.1, 0.07, 0.06, (0, 0, 2.16), 0.02), box('graphite', (3.3, W - 0.2, 0.16), (0, 0, 0.46), 0.03)]
    for s in (-1, 1):
        y = s * (W / 2 + 0.012)
        for x in (-1.5, 1.5):
            p.append(box('alu', (0.1, 0.05, 1.5), (x, y, 0.64), 0.01))
        for x in (-1.12, -0.5, 0.1, 0.25):
            p.append(box('sandline', (0.05, 0.035, 1.35), (x, y, 0.72), 0.008))
        p.append(box('alu', (0.72, 0.03, 1.26), (0.78, y, 0.68), 0.015))
        p.append(box('sand', (0.64, 0.045, 1.18), (0.78, y, 0.72), 0.02))
        p.append(box('glass', (0.3, 0.06, 0.3), (0.78, y, 1.4), 0.02))
        p.append(box('steel', (0.04, 0.09, 0.16), (1.02, y, 1.2), 0.01))
        for i in range(3):
            p.append(box('steel', (0.6, 0.12, 0.03), (0.78, y + s * (0.06 + 0.08 * (2 - i)), 0.2 + i * 0.17), 0.008))
        p.append(box('glass', (0.42, 0.05, 0.32), (-0.81, y, 1.42), 0.02))
        p.append(box(glow('strip', (1, 0.93, 0.8), 2), (0.3, 0.05, 0.05), (0.78, y, 2.02), 0.01))
    # Cooling unit at one end, tow bar at the other, both ends' jacks
    p.append(box('soft', (0.26, 0.9, 0.62), (-1.67, 0, 1.2), 0.03))
    p.append(cyl('graphite', 0.24, 0.02, (-1.81, 0, 1.51), (0, math.radians(-90), 0)))
    for y in (-0.4, 0.4):
        p.append(tube('graphite', [(1.6, y, 0.54), (2.3, 0, 0.5)], 0.045, poly=True))
    p.append(torus('steel', 0.08, 0.025, (2.38, 0, 0.5), (0, 0, 0), 24))
    o = join('shelter', p, at)
    o.data.transform(Matrix.Scale(k, 4))
    return [o] + [axle(f'shelteraxle{i}', x, W / 2 - 0.08, 0.36, 0.26, o, k) for i, x in enumerate((-0.95, -0.17))]


def cloud(at):
    """One soft cloud, which carries a university's logo."""
    p = [ball('white', r, c) for r, c in ((0.55, (-0.1, 0, 0.5)), (0.44, (-0.72, 0.03, 0.4)), (0.47, (0.55, 0.05, 0.44)), (0.32, (-1.22, 0, 0.3)), (0.33, (1.08, 0, 0.32)), (0.36, (0.2, -0.3, 0.33)), (0.34, (-0.5, -0.28, 0.3)), (0.3, (0.75, -0.24, 0.28)))]
    o = join('cloud', p)
    for kind, set_ in (('REMESH', {'mode': 'VOXEL', 'voxel_size': 0.045}), ('SMOOTH', {'iterations': 14, 'factor': 0.6}), ('DECIMATE', {'ratio': 0.3})):
        m = o.modifiers.new(kind, kind)
        for a, b in set_.items():
            setattr(m, a, b)
    o = join('cloud', [o], at)
    finish(o, 'cloud')
    return [o]


def notebook(at, turn):
    """A pad bound along its top edge. The site draws the page on top and turns it over the binding."""
    p = [slab('blue', 2.0, 2.8, 0.05, 0.12, (0, 0, 0), 0.015), slab('paper', 1.88, 2.55, 0.2, 0.06, (0, -0.07, 0.05), 0.01)]
    for i in range(15):
        p.append(torus('steel', 0.13, 0.016, (-0.84 + i * 0.12, 1.27, 0.15), (0, math.radians(90), 0), 20))
    # Pen
    r = math.radians(90)
    pen = [lathe('graphite', [(0, 0), (0.012, 0), (0.05, 0.2), (0.06, 0.24), (0.06, 1.55), (0.045, 1.6), (0, 1.6)]), box('brass', (0.03, 0.02, 0.5), (0, 0.07, 1.05), 0.006)]
    for q in pen:
        q.rotation_euler = (r, 0, math.radians(8))
        q.location = (1.2, 0.95, 0.07)
    o = join('notebook', p + pen, at, turn)
    return [o, child(plane('screen_paper', 1.84, 2.4, (0, -0.1, 0.256)), o)]


def headphones(at, turn):
    """The stand, and the headphones in parts that the site can pull apart."""
    r = math.radians(90)
    o = join('headphones', [cyl('graphite', 0.75, 0.1, bevel=0.04), cyl('steel', 0.06, 2.55, (0, 0, 0.08)), slab('graphite', 0.36, 0.6, 0.12, 0.1, (0, 0, 2.6), 0.04)], at, turn)
    arc = [(0.92 * math.cos(a), 0, 1.98 + 0.86 * math.sin(a)) for a in [math.radians(180 * i / 8) for i in range(9)]]
    band = tube('white', arc, 0.075, res=8)
    band.scale = (1, 2.0, 1)
    p = [band, tube('violet', [(x * 0.9, y, z - 0.09 if 0.2 < i < 7.8 else z) for i, (x, y, z) in enumerate(arc)][1:-1], 0.07, res=8)]
    out = [o]
    for s, side in ((-1, 'L'), (1, 'R')):
        p.append(cyl('steel', 0.035, 0.5, (s * 0.92, 0, 1.6)))
        turned = (0, s * r, 0)
        shell = [cyl('white', 0.5, 0.2, (s * 0.02, 0, 0), turned, 0.07), cyl('steel', 0.3, 0.012, (s * 0.215, 0, 0), turned, 0.003)]
        driver = [cyl('graphite', 0.36, 0.05, (0, 0, 0), turned, 0.01), lathe('brass', [(0, 0.075), (0.1, 0.075), (0.27, 0.052), (0.27, 0.045), (0, 0.045)], (0, 0, 0), (0, -s * r, 0)), torus('steel', 0.3, 0.02, (-s * 0.005, 0, 0), (0, r, 0), 32)]
        cushion = [torus('violet', 0.36, 0.13, (0, 0, 0), (0, r, 0))]
        for name, q, x in (('shell', shell, 0.92), ('driver', driver, 0.9), ('cushion', cushion, 0.85)):
            out.append(child(join(name + side, q, (s * x, 0, 1.4)), o))
    out.append(child(join('band', p), o))
    return out


def microphone(at, turn):
    r = math.radians(90)
    p = [cyl('graphite', 0.62, 0.12, bevel=0.05), cyl('steel', 0.05, 0.8, (0, 0, 0.1))]
    for x in (-1, 1):
        p.append(tube('steel', [(0, 0, 0.85), (x * 0.46, 0, 0.95), (x * 0.52, 0, 1.45)], 0.045, res=8))
        p.append(cyl('graphite', 0.1, 0.1, (x * 0.52 - 0.05, 0, 1.45), (0, r, 0)))
    p.append(lathe('white', [(0, 0.95), (0.3, 0.95), (0.38, 1.02), (0.4, 1.1), (0.4, 1.62), (0, 1.62)]))
    p.append(lathe('green', [(0.41, 1.6), (0.41, 1.68), (0.0, 1.68)]))
    p.append(lathe('steel', [(0.385, 1.68), (0.385, 2.05), (0.33, 2.22), (0.2, 2.33), (0, 2.37)]))
    for i in range(9):
        p.append(torus('graphite', 0.386, 0.008, (0, 0, 1.72 + i * 0.04), n=32))
    p.append(cyl('graphite', 0.07, 0.03, (0, -0.39, 1.35), (r, 0, 0)))
    return [join('microphone', p, at, turn)]


def trophy(at, turn):
    p = [slab('graphite', 1.0, 1.0, 0.36, 0.08, (0, 0, 0), 0.03), slab('brass', 0.6, 0.02, 0.16, 0.005, (0, -0.505, 0.1), 0)]
    p.append(lathe('brass', [(0, 0.36), (0.33, 0.36), (0.33, 0.42), (0.13, 0.52), (0.08, 0.72), (0.12, 0.84), (0.3, 0.95), (0.47, 1.2), (0.54, 1.55), (0.56, 1.76), (0.52, 1.76), (0.49, 1.55), (0.4, 1.2), (0.2, 1.02), (0, 1.0)]))
    for s in (-1, 1):
        p.append(tube('brass', [(s * 0.5, 0, 1.62), (s * 0.78, 0, 1.62), (s * 0.8, 0, 1.32), (s * 0.42, 0, 1.12)], 0.04))
    return [join('trophy', p, at, turn)]


def photo(at, turn):
    lean = math.radians(78)
    p = [slab('white', 1.9, 1.5, 0.1, 0.05, (0, 0, 0), 0.02), slab('paper', 1.62, 1.22, 0.012, 0.01, (0, 0, 0.098), 0)]
    from mathutils import Matrix
    m = Matrix.Translation((0, 0, 0.01)) @ Matrix.Rotation(lean, 4, 'X') @ Matrix.Translation((0, 0.75, 0))
    for q in p:
        bpy.context.view_layer.update()
        q.matrix_world = m @ q.matrix_world
    p.append(box('graphite', (0.3, 0.05, 1.2), (0, 0.62, 0.02), 0.01, (math.radians(20), 0, 0)))
    o = join('photo', p, at, turn)
    s = plane('screen_photo', 1.44, 1.04, (0, 0, 0))
    s.matrix_world = m @ Matrix.Translation((0, 0, 0.114))
    return [o, child(s, o)]


def lamp(at, turn):
    """An arm lamp whose head hangs over the mat. The head points at LAMP_HEAD, in desk coordinates."""
    a, b, c = Vector((0, 0, 0.3)), Vector((-0.55, 0.1, 2.9)), Vector((1.75, -0.75, 4.35))
    p = [cyl('graphite', 0.72, 0.14, bevel=0.05), cyl('graphite', 0.12, 0.3, (0, 0, 0.1))]
    for d in (-0.07, 0.07):
        off = Vector((0, d, 0))
        p.append(tube('steel', [a + off, b + off], 0.03, poly=True))
        p.append(tube('steel', [b + off, c + off], 0.03, poly=True))
    for q in (a, b, c):
        p.append(cyl('graphite', 0.13, 0.26, (q.x, q.y + 0.13, q.z), (math.radians(90), 0, 0)))
    rot = (math.radians(-18), math.radians(-24), 0)
    p.append(lathe('red', [(0, 0.12), (0.2, 0.12), (0.26, 0.05), (0.3, -0.12), (0.66, -0.62), (0.69, -0.7), (0.66, -0.7), (0.27, -0.14), (0, -0.1)], tuple(c), rot))
    bulb = ball(glow('bulb', (1, 0.78, 0.5), 5), 0.21, tuple(c + Vector((0.13, -0.11, -0.4))))
    return [join('lamp', p + [bulb], at, turn)]


def mug(at, turn):
    p = [lathe('white', [(0, 0), (0.36, 0), (0.42, 0.05), (0.43, 0.9), (0.4, 0.92), (0.38, 0.9), (0.37, 0.1), (0, 0.1)]), lathe('soil', [(0.375, 0.74), (0, 0.74)])]
    p.append(tube('white', [(0.42, 0, 0.74), (0.72, 0, 0.7), (0.72, 0, 0.3), (0.41, 0, 0.2)], 0.05))
    return [join('mug', p, at, turn)]


def plant(at, turn):
    p = [lathe('clay', [(0, 0), (0.42, 0), (0.58, 0.9), (0.62, 0.9), (0.62, 1.02), (0.54, 1.02), (0.52, 0.88), (0, 0.88)]), cyl('soil', 0.53, 0.04, (0, 0, 0.87))]
    for i in range(13):
        p.append(leaf('leaf' if i % 3 else 'green', (0.12 * math.cos(i), 0.12 * math.sin(i), 0.88), i * 137.5, 1.25 + 0.55 * ((i * 7) % 5) / 5, 0.18 + 0.062 * i, 0.17))
    return [join('plant', p, at, turn)]


# Where everything stands. The site reads the same places from the exported file.
MAT_TOP = 0.07


def world():
    out = [desk(), cutting_mat()]
    out += laptop((0.0, 1.15, MAT_TOP), 0)
    pr = printer((6.15, 2.35, 0), -14)
    out += pr + centiseed(pr[0])
    out += electronics((4.85, -2.25, MAT_TOP), -7)
    out += tablet((-1.85, -2.45, MAT_TOP), 5)
    out += robotaxi((-5.4, -5.0, 0), 0)
    out += notebook((1.45, -2.4, MAT_TOP), 6)
    out += headphones((-7.35, 2.35, 0), 24)
    out += microphone((-5.3, -1.6, MAT_TOP), 24)
    out += trophy((3.15, 4.0, 0), -8)
    out += photo((-3.2, 3.85, 0), 8)
    out += lamp((-5.2, 3.8, 0), 0)
    out += mug((-3.35, 0.1, MAT_TOP), 205)
    out += plant((8.3, 4.25, 0), 0)
    # Prints for the other projects: baked at the side, then stood on the printer's bed by the site
    out += aeroplane((8.0, -0.6, 0)) + furnace((8.0, -2.9, 0))
    # Rides for the other employers: baked along the road, then driven by the site
    out += semi((0.4, -5.0, 0)) + shelter((5.4, -5.0, 0)) + cloud((7.6, -5.0, 2.9))
    return out
