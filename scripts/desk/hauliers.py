"""The two long rides, in metres and then shrunk: the electric lorry and the shelter on its trailer, noses to +x.

The lorry's tractor is Oleksii Rozumnyi's model of the 2017 prototype (source/README.md); its trailer is ours. The
shelter follows the maker's photos and measurements of its 20 ft expandable one: a steel frame with corner castings,
a door in a rounded frame at the end, and side walls that fold out under a thin lid held up by gas struts.
"""
import math
import os
import bpy
from mathutils import Matrix
from models import axle, box, child, cyl, extrude, finish, glow, join, link, mat, slab, tube

K = 0.46
UP = (math.radians(90), 0, 0)
SOURCE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'source', 'tesla-semi.glb')


def shrink(o):
    o.data.transform(Matrix.Scale(K, 4))
    return o


def rolling(name, parts, x, r, parent):
    """Parts made round their own axle, as one object that rolls."""
    o = shrink(join(name, parts))
    o.location = (x * K, 0, r * K)
    return child(o, parent)


def tractor():
    """The parts of the tractor by name, with its nose at x = 0.1 and the road at z = 0."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=SOURCE)
    new = [o for o in bpy.data.objects if o not in before]
    parts = {}
    for o in [o for o in new if o.type == 'MESH']:
        me = o.data.copy()
        me.transform(o.matrix_world)
        name = o.name.split('.')[0]
        parts[name] = link(name, me)
    for o in new:
        bpy.data.objects.remove(o)
    return parts


def semi(at):
    NOSE = 4.95
    r = 0.43
    parts = tractor()
    look = {'body': 'white', 'window': 'glass', 'light': glow('headlamp', (0.93, 0.96, 1), 3), 'wiper': 'black', 'badge': 'alu', 'frame': 'graphite', 'hitch': 'steel', 'bumper': 'graphite'}
    wheels = {0: [], 1: [], 2: []}
    p = []
    for name, o in parts.items():
        kind = name.rstrip('012')
        m = look.get(kind) or ('tyre' if kind in ('tyre', 'dual') else 'fascia')
        o.data.materials.clear()
        o.data.materials.append(mat(m) if isinstance(m, str) else m)
        o.data.transform(Matrix.Translation((NOSE, 0, 0)))
        if name[-1] in '012':
            wheels[int(name[-1])].append(o)
        else:
            p.append(o)
    # Our trailer: plain white sides between thin rails, a dark skirt, doors and lights at the back
    back, front, W, low, top = -4.95, 1.42, 2.44, 1.12, 3.5
    mid, long = (back + front) / 2, front - back
    p.append(slab('white', long, W, top - low, 0.07, (mid, 0, low), 0.025))
    for s in (-1, 1):
        y = s * (W / 2 + 0.006)
        p.append(box('alu', (long - 0.1, 0.03, 0.1), (mid, y, low - 0.02), 0.008))
        p.append(box('alu', (long - 0.1, 0.03, 0.07), (mid, y, top - 0.09), 0.008))
        # The skirt, cut away for the wheels
        p.append(extrude('graphite', [(-0.72, 1.1), (-0.72, 0.42), (-0.8, 0.34), (-2.95, 0.34), (-2.82, 0.66), (-2.66, 1.1)], 0.05, (0, y - s * 0.02 + 0.025, 0), 0.012, UP))
        p.append(extrude('graphite', [(-2.6, 1.1), (-2.7, 0.98), (back + 0.12, 0.98), (back + 0.04, 1.1)], 0.05, (0, y - s * 0.02 + 0.025, 0), 0.012, UP))
        for x in (front - 0.35, mid + 0.55, back + 0.5):
            p.append(box(glow('marker', (1, 0.45, 0.08), 2.5), (0.09, 0.02, 0.035), (x, y + s * 0.016, low + 0.01), 0.004))
        p.append(box(glow('tail', (1, 0.04, 0.03), 3), (0.03, 0.34, 0.09), (back - 0.012, s * 0.95, low - 0.1), 0.01))
        for d in (0.3, 0.62):
            p.append(cyl('alu', 0.018, top - low - 0.2, (back - 0.03, s * d, low + 0.1), n=10))
    p.append(box('graphite', (long - 0.4, 1.1, 0.16), (mid, 0, low - 0.17), 0.02))
    p.append(box('graphite', (0.08, W - 0.1, 0.16), (back + 0.05, 0, low - 0.17), 0.015))
    p.append(box('graphite', (0.02, 0.025, top - low - 0.12), (back - 0.002, 0, low + 0.06), 0))
    p.append(box('graphite', (0.1, 1.7, 0.12), (back + 0.06, 0, 0.5), 0.015))
    for y in (-0.6, 0.6):
        p.append(box('graphite', (0.07, 0.07, 0.5), (back + 0.06, y, 0.52), 0.01))
        p.append(box('graphite', (0.12, 0.1, 0.62), (-0.95, y, 0.36), 0.01))
    o = shrink(join('semi', p, at))
    out = [o]
    # The trailer rolls on the same wheels as the tractor's back axles
    spare = [[link(q.name, q.data.copy()) for q in wheels[1]] for _ in range(2)]
    for q in sum(spare, []):
        q.data.transform(Matrix.Translation((-(NOSE - 3.74), 0, -r)))
    for i, x in enumerate((-0.68, -3.74, -4.67)):
        for q in wheels[i]:
            q.data.transform(Matrix.Translation((-(NOSE + x), 0, -r)))
        out.append(rolling(f'semiaxle{i}', wheels[i], NOSE + x, r, o))
    for i, x in enumerate((-3.32, -4.24)):
        out.append(rolling(f'semiaxle{i + 3}', spare[i], x, r, o))
    return out


def lettering(text, size, at, rot, m='graphite'):
    """Stencilled words, as thin as paint."""
    c = bpy.data.curves.new('words', 'FONT')
    c.body, c.size, c.extrude, c.resolution_u = text, size, 0.003, 2
    c.align_x, c.align_y = 'CENTER', 'CENTER'
    o = link('words', c)
    o.location, o.rotation_euler = at, rot
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.transform(o.matrix_world)
    bpy.data.objects.remove(o)
    return finish(link('words', me), m)


# How far the shelter's walls stand out, and the length of the lids over them. The site shuts them for the road.
OUT, LID = 1.0, 1.2


def shelter(at):
    """The shelter with both sides out: `sideL` and `sideR` slide in, then `lidL` and `lidR` drop in front."""
    L, W, H, deck = 6.06, 2.44, 2.44, 1.02
    x1, y1, top = L / 2, W / 2, deck + H
    r = 0.46
    p = []
    # The steel frame: posts, rails and the castings that a crane or a lorry locks into
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.append(box('sand', (0.17, 0.17, H - 0.02), (sx * (x1 - 0.085), sy * (y1 - 0.085), deck + 0.01), 0.018))
            for z in (deck, top - 0.13):
                c = (sx * (x1 - 0.085), sy * (y1 - 0.085))
                p.append(box('sandline', (0.2, 0.2, 0.14), (*c, z), 0.018))
                p.append(slab('black', 0.1, 0.055, 0.012, 0.027, (c[0], sy * (y1 + 0.013), z + 0.07), 0, UP))
                p.append(box('black', (0.012, 0.055, 0.075), (sx * (x1 + 0.013), c[1], z + 0.033), 0.004))
    for s in (-1, 1):
        p.append(box('sand', (L - 0.3, 0.14, 0.17), (0, s * (y1 - 0.09), deck + 0.01), 0.015))
        p.append(box('sand', (L - 0.3, 0.14, 0.12), (0, s * (y1 - 0.09), top - 0.14), 0.015))
        for x in (-1.02, 1.02):
            p.append(box('black', (0.36, 0.02, 0.1), (x, s * (y1 - 0.018), deck + 0.045), 0.004))
    # Floor, roof and the two end walls; the long sides are the parts that fold out
    p += [box('sandline', (L - 0.3, W - 0.3, 0.1), (0, 0, deck + 0.05), 0.01), box('sand', (L - 0.34, W - 0.02, 0.05), (0, 0, top - 0.035), 0.012)]
    p.append(box('soft', (L - 0.36, 0.04, H - 0.3), (0, 0, deck + 0.16), 0))
    for s in (-1, 1):
        p.append(box('sand', (0.08, W - 0.3, H - 0.12), (s * (x1 - 0.1), 0, deck + 0.06), 0.01))
    # The door end, at the back: a rounded frame round a door on four strap hinges, and the covered vents
    e = -x1
    ring = [(-0.93, 0.2), (0.93, 0.2), (0.99, 0.3), (0.99, 1.75), (0.8, 2.14), (0.62, 2.22), (-0.62, 2.22), (-0.8, 2.14), (-0.99, 1.75), (-0.99, 0.3)]
    p.append(tube('sand', [(e + 0.03, y, deck + z) for y, z in [*ring, ring[0]]], 0.045, res=4, poly=True))
    p.append(box('black', (0.03, 1.0, 1.94), (e + 0.055, -0.1, deck + 0.2), 0.01))
    p.append(box('sand', (0.05, 0.94, 1.88), (e + 0.045, -0.1, deck + 0.23), 0.012))
    for z in (0.45, 0.9, 1.4, 1.85):
        p.append(box('sandline', (0.035, 0.34, 0.06), (e + 0.012, 0.36, deck + z), 0.01))
    p.append(cyl('steel', 0.04, 0.05, (e + 0.02, -0.46, deck + 1.1), (0, math.radians(-90), 0), 0.005, 14))
    p.append(box('steel', (0.02, 0.14, 0.03), (e - 0.035, -0.42, deck + 1.085), 0.006))
    for y in (-0.77, 0.77):
        p.append(box('black', (0.1, 0.3, 0.46), (e + 0.02, y, deck + 1.5), 0.03))
    p.append(lettering('BERG', 0.17, (e - 0.012, 1.12, deck + 1.45), (math.radians(90), math.radians(-90), math.radians(-90))))
    # The cooling unit at the front, behind its grille
    f = x1
    p.append(box('sand', (0.42, 1.25, 1.0), (f + 0.13, 0, deck + 1.05), 0.05))
    p.append(box('black', (0.02, 1.05, 0.8), (f + 0.34, 0, deck + 1.15), 0.01))
    for i in range(9):
        p.append(box('sandline', (0.02, 1.05, 0.022), (f + 0.352, 0, deck + 1.17 + i * 0.092), 0))
    for i in range(12):
        p.append(box('sandline', (0.02, 0.018, 0.8), (f + 0.352, -0.5 + i * 0.091, deck + 1.15), 0))
    # The trailer: two long beams, cross members, a drawbar, landing legs, guards and lights
    for s in (-1, 1):
        y = s * 0.55
        p += [box('graphite', (L + 0.1, 0.12, 0.05), (0, y, deck - 0.05), 0.006), box('graphite', (L + 0.1, 0.05, 0.2), (0, y, deck - 0.24), 0.006), box('graphite', (L + 0.1, 0.12, 0.05), (0, y, deck - 0.27), 0.006)]
        p.append(box('graphite', (L + 0.1, 0.08, 0.13), (0, s * (y1 - 0.04), deck - 0.14), 0.01))
        p.append(tube('graphite', [(x1, y, deck - 0.16), (x1 + 0.95, s * 0.08, deck - 0.3)], 0.055, poly=True))
        p.append(box('graphite', (0.11, 0.11, 0.72), (x1 - 0.35, s * 0.85, 0.2), 0.012))
        p.append(box('graphite', (0.26, 0.26, 0.04), (x1 - 0.35, s * 0.85, 0.17), 0.01))
        # One guard over both wheels
        g = [(-2.33, 0.62), (-2.24, 0.93), (-2.05, 1.0), (0.05, 1.0), (0.24, 0.93), (0.33, 0.62)]
        guard = [(x - 0.3, z - 0.02) for x, z in g] + [(x * 0.97 - 0.33, z - 0.05) for x, z in reversed(g)]
        p.append(extrude('graphite', guard, 0.42, (0, s * (y1 - 0.2) + 0.21, 0), 0.008, UP))
        for x in (-2.4, 0.9, 2.6):
            p.append(box(glow('marker', (1, 0.45, 0.08), 2.5), (0.1, 0.02, 0.035), (x, s * (y1 + 0.004), deck - 0.09), 0.004))
        p.append(box(glow('tail', (1, 0.04, 0.03), 3), (0.03, 0.24, 0.09), (-x1 - 0.06, s * 0.95, deck - 0.14), 0.01))
    for i in range(9):
        p.append(box('graphite', (0.08, W - 0.12, 0.1), (-x1 + 0.1 + i * (L - 0.2) / 8, 0, deck - 0.15), 0.006))
    p.append(cyl('steel', 0.09, 0.1, (x1 + 1.02, 0, deck - 0.36), n=20))
    p.append(cyl('graphite', 0.05, 0.62, (x1 + 0.62, 0, 0.36), n=14))
    p.append(cyl('tyre', 0.17, 0.1, (x1 + 0.62, 0.05, 0.17), UP, 0.03, 20))
    # Two steps up to the back door
    for i in range(2):
        p.append(box('steel', (0.24, 0.62, 0.03), (-x1 - 0.18, -0.1, 0.34 + 0.32 * i), 0.006))
    for y in (-0.42, 0.22):
        p.append(box('steel', (0.04, 0.03, 0.62), (-x1 - 0.1, y, 0.32), 0.005))
    o = shrink(join('shelter', p, at))
    out = [o]
    ow, oh, z0 = L - 0.36, H - 0.33, deck + 0.19
    for s, side in ((-1, 'L'), (1, 'R')):
        y = s * (y1 - 0.1 + OUT)
        face = y + s * 0.036
        # A wall, with the ends, floor and ceiling that come out with it
        q = [box('sand', (ow, 0.07, oh), (0, y, z0), 0.012)]
        for x in (-1, 1):
            q.append(box('sand', (0.05, OUT, oh - 0.02), (x * (ow / 2 - 0.035), y - s * OUT / 2, z0 + 0.01), 0.004))
            q.append(box('sandline', (0.05, 0.02, oh - 0.04), (x * (ow / 2 - 0.05), face, z0 + 0.02), 0.004))
        q += [box('sand', (ow - 0.06, OUT, 0.05), (0, y - s * OUT / 2, z), 0.004) for z in (z0 + 0.005, z0 + oh - 0.055)]
        q += [box('sandline', (ow - 0.1, 0.02, 0.05), (0, face, z), 0.004) for z in (z0 + 0.02, z0 + oh - 0.07)]
        # The side door, in its dark seal, on four strap hinges
        dx = 0.55
        q += [box('black', (0.98, 0.02, 1.86), (dx, face, z0 + 0.1), 0.006), box('sand', (0.92, 0.05, 1.8), (dx, face, z0 + 0.13), 0.01)]
        for z in (0.3, 0.72, 1.2, 1.64):
            q.append(box('sandline', (0.36, 0.035, 0.055), (dx + 0.37, face + s * 0.03, z0 + z), 0.01))
            q.append(cyl('sandline', 0.026, 0.12, (dx + 0.5, face + s * 0.035, z0 + z - 0.03), n=10))
        q.append(cyl('steel', 0.05, 0.04, (dx - 0.36, face + s * 0.02 + 0.02, z0 + 0.98), UP, 0.005, 16))
        q.append(box('steel', (0.17, 0.025, 0.035), (dx - 0.3, face + s * 0.055, z0 + 0.965), 0.006))
        # Two small screened windows, the maker's name, and a row of rivets
        for x in (-1.75, 2.1):
            q += [box('sandline', (0.66, 0.03, 0.3), (x, face, z0 + 1.42), 0.01), box('glass', (0.56, 0.036, 0.2), (x, face + s * 0.003, z0 + 1.47), 0.005)]
        q.append(lettering('BERG', 0.32, (-1.0, face + s * 0.003, z0 + 0.62), (UP[0], 0, 0 if s < 0 else math.radians(180))))
        for i in range(22):
            q.append(cyl('sandline', 0.014, 0.012, (-ow / 2 + 0.2 + i * (ow - 0.4) / 21, face + s * 0.004 + 0.006, z0 + 0.13), UP, 0, 8))
        out.append(child(shrink(join(f'side{side}', q)), o))
        # The lid, hinged along the roof's edge, on its two gas struts
        lid = [box('sand', (L - 0.36, LID, 0.045), (0, s * LID / 2, -0.03), 0.01), box('sandline', (L - 0.34, 0.03, 0.07), (0, s * LID, -0.045), 0.006)]
        for x in (-1, 1):
            lid.append(tube('black', [(x * (x1 - 0.2), 0, -0.95), (x * (x1 - 0.2), s * LID * 0.42, -0.42)], 0.028, poly=True))
            lid.append(tube('steel', [(x * (x1 - 0.2), s * LID * 0.42, -0.42), (x * (x1 - 0.2), s * LID * 0.76, -0.02)], 0.014, poly=True))
        n = shrink(join(f'lid{side}', lid))
        n.location = (0, s * (y1 - 0.02) * K, top * K)
        n.rotation_euler = (s * math.radians(-3), 0, 0)
        out.append(child(n, o))
    out += [axle(f'shelteraxle{i}', x, y1 - 0.24, r, 0.34, o, K) for i, x in enumerate((-1.85, -0.83))]
    return out
