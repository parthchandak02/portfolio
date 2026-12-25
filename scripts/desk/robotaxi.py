"""The robotaxi, measured from side, front and top photographs of the real one and built as curved panels.

Shapes are drawn the way they look from the side, in the pixels of the picture they were measured from (`X`, `Z`
turn them into units), and `Panel` wraps them round the body. The windows are open here, so the cabin is lit by
the bake; the site hangs real see-through glass (`glass_*`) in them.
"""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from models import box, cyl, child, finish, glow, join, link, mat, slab, tube

S = 3.1 / 1415
MID, GROUND = 730, 745


def X(px):
    return (px - MID) * S


def Z(px):
    return (GROUND - px) * S


def curve(pts, n):
    """A smooth line through the points, n steps from each to the next."""
    p = np.array(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.arange(n) / n:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [p[-2]])


# Half the body seen from the end, sill to the middle of the roof: (half width, height in pixels)
HALF = curve([(0.70, 684), (0.745, 640), (0.772, 560), (0.785, 470), (0.78, 380), (0.758, 270), (0.722, 180), (0.668, 118), (0.58, 78), (0.44, 59), (0.22, 50), (0.0, 48)], 14)
HALF[:, 1] = Z(HALF[:, 1])
TOP = Z(48)
# How far the roof falls towards the ends: (pixels from the middle, pixels down)
FALL = np.array([(0, 0), (120, 1), (220, 4), (300, 9), (380, 18), (440, 30), (480, 42), (510, 54), (620, 90)], float)
LOW = Z(330)
# Distance along the half section, in pixels, so that a panel can be cut evenly where the roof edge curves
ALONG = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(HALF, axis=0).T))]) / S


def section(x):
    """The half section at x, as (y, z) from the sill to the roof."""
    d = abs(x) / S
    fall = np.interp(d, *FALL.T) * S
    u = np.clip((HALF[:, 1] - LOW) / (TOP - LOW), 0, 1)
    return np.column_stack([HALF[:, 0] * (1 - 0.045 * (d / 550) ** 3), HALF[:, 1] - fall * u ** 2])


def along(x, z):
    """How far up the section the body reaches height z at x, in pixels."""
    return float(np.interp(z, section(x)[:, 1], ALONG))


def wrap(x, a, side, out=0.0):
    """The point of the body at x, `a` pixels up the section on `side`, and `out` units proud of it."""
    s = section(x)
    y, z = (float(np.interp(a, ALONG, s[:, k])) for k in (0, 1))
    i = int(np.clip(np.searchsorted(ALONG, a), 1, len(s) - 1))
    p, q = s[max(0, i - 5)], s[min(len(s) - 1, i + 4)]
    n = np.array([q[1] - p[1], p[0] - q[0]])
    n /= np.hypot(*n)
    return Vector((x, side * (y + n[0] * out), z + n[1] * out))


def skin(x, z, side, out=0.0):
    """The same for a height z, as seen from the side."""
    return wrap(x, along(x, z), side, out)


def mirror(pts):
    """Close a left-half outline by reflecting it: its first and last points lie on the middle line."""
    return pts + [(2 * MID - x, y) for x, y in reversed(pts)]


def rounded(pts, r, n=6):
    """Round every corner of a polygon by about r."""
    out = []
    for i, p in enumerate(pts):
        a, b, c = np.array(pts[i - 1], float), np.array(p, float), np.array(pts[(i + 1) % len(pts)], float)
        u, v = a - b, c - b
        k = min(r, np.hypot(*u) * 0.49, np.hypot(*v) * 0.49)
        a, c = b + u / np.hypot(*u) * k, b + v / np.hypot(*v) * k
        out += [tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c) for t in np.arange(n + 1) / n]
    return out


def inside(p, poly):
    hit = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > p[1]) != (y1 > p[1]) and p[0] < (x1 - x0) * (p[1] - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def panel(m, outline, side, out=0.0, thick=0.03, holes=(), step=32, bevel=0.007, inner=None, flat=None):
    """A piece of the body's skin with this side-view outline, with its edges rounded."""
    loops = [outline, *holes]
    fine = []
    for lo in loops:
        q = []
        for a, b in zip(lo, lo[1:] + lo[:1]):
            k = max(1, int(np.hypot(b[0] - a[0], b[1] - a[1]) // step))
            q += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
        q = [(x, along(X(x), Z(y))) for x, y in q]
        q = [p for i, p in enumerate(q) if np.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > 0.8]
        fine.append(q)
    edge = np.array([p for q in fine for p in q])
    xs, ys = [p[0] for p in fine[0]], [p[1] for p in fine[0]]
    # The roof edge curves hard, so it gets finer rows
    rows, y = [], min(ys)
    while y < max(ys):
        rows.append(y)
        y += step * (1 if y < 430 else 0.55)
    grid = [(x, y) for y in rows for x in np.arange(min(xs), max(xs), step)
            if inside((x, y), fine[0]) and not any(inside((x, y), h) for h in fine[1:])
            and np.hypot(*(edge - (x, y)).T).min() > step * 0.5]
    pts, edges, faces = [Vector(p) for q in fine for p in q], [], []
    n = 0
    for q in fine:
        edges += [(n + i, n + (i + 1) % len(q)) for i in range(len(q))]
        n += len(q)
    v, _, f, *_ = delaunay_2d_cdt(pts + [Vector(p) for p in grid], edges, [], 0, 1e-4)
    bm = bmesh.new()
    vs = [bm.verts.new((X(p.x), p.y, 0)) for p in v]
    for t in f:
        c = sum((v[i] for i in t), Vector((0, 0))) / 3
        if inside(c, fine[0]) and not any(inside(c, h) for h in fine[1:]):
            bm.faces.new([vs[i] for i in t])
    bmesh.ops.delete(bm, geom=[w for w in bm.verts if not w.link_faces], context='VERTS')
    for w in bm.verts:
        w.co = wrap(w.co.x, w.co.y, side, out)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(g.normal.y * side * g.calc_area() for g in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new('panel')
    bm.to_mesh(me)
    bm.free()
    o = link('panel', me)
    me.materials.append(mat(m))
    if thick:
        me.materials.append(mat(inner or m))
        t = o.modifiers.new('s', 'SOLIDIFY')
        t.thickness, t.offset, t.use_even_offset, t.material_offset = thick, -1, False, 1
        if bevel:
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments, b.limit_method, b.angle_limit, b.harden_normals = bevel, 2, 'ANGLE', math.radians(50), False
    w = o.modifiers.new('n', 'WEIGHTED_NORMAL')
    w.keep_sharp = True
    for p in me.polygons:
        p.use_smooth = True
    return o


def sheet(m, rows, flip=False):
    """A smooth surface through rows of points."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b in zip(vs, vs[1:]):
        for i in range(len(a) - 1):
            q = [a[i], a[i + 1], b[i + 1], b[i]]
            bm.faces.new(q[::-1] if flip else q)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    me = bpy.data.meshes.new('sheet')
    bm.to_mesh(me)
    bm.free()
    return finish(link('sheet', me), m)


# ---------------------------------------------------------------- the outlines, left half, seen from the side

SIDE = [(222, 124), (214, 170), (198, 270), (180, 395)]
SIDE += [tuple(p) for p in curve([(180, 395), (238, 399), (290, 415), (330, 441), (357, 478), (373, 530), (379, 600), (380, 670)], 5)[1:]] + [(390, 684), (MID, 684)]
BAND = [(MID, 73), (520, 74), (462, 77), (424, 86), (396, 106), (381, 134), (376, 170), (371, 240), (366, 310), (367, 350), (378, 383), (398, 404), (430, 416)]
BAND += [(480, 424), (503, 434), (517, 456), (521, 490), (523, 570), (529, 603), (546, 623), (578, 632), (MID, 632)]


def end_x(z):
    """Where the painted side stops, going up the end of the body."""
    px = GROUND - z / S
    return X(np.interp(px, [48, 100, 124, 170, 270, 395, 700], [214, 219, 222, 214, 198, 180, 172]))


def ends(m, z0, z1, wide, bow, rows=26, cols=30, lift=0.0, top=False):
    """The bowed face of one end (at -x), between two heights in pixels; `wide(z, x)` gives its half width."""
    out = []
    for i in range(rows + 1):
        t = i / rows
        t = math.sin(t * math.pi / 2) if top else t
        px = z0 + (z1 - z0) * t
        z = Z(px)
        w = wide(px)
        b = bow(px)
        out.append([(end_x(z) - S * b * (1 - (abs(u) ** 2.6)) - lift, u * w, z) for u in np.sin(np.linspace(-1, 1, cols + 1) * math.pi / 2 * 0.9) / math.sin(math.pi / 2 * 0.9)])
    return out


def width_at_end(px):
    """The half width of the body where its end glass meets it."""
    s = section(end_x(Z(px)))
    return max(0.0, float(np.interp(Z(px), s[:, 1], s[:, 0])))


def turned(o):
    """The same thing at the other end: turned half way round."""
    c = o.copy()
    c.data = o.data.copy()
    bpy.context.scene.collection.objects.link(c)
    from mathutils import Matrix
    bpy.context.view_layer.update()
    c.matrix_world = Matrix.Rotation(math.pi, 4, 'Z') @ o.matrix_world
    return c


def letters(at, side, h):
    """The small mark on the glass."""
    x, z = at
    w, g, r = h * 0.42, h * 0.16, h * 0.028
    p = []
    for i, c in enumerate('ZOOX'):
        x0, z0 = x + (i % 2) * (w + g), z - (i // 2) * (w + g)
        lines = {
            'Z': [[(0, 1), (1, 1), (0, 0), (1, 0)]],
            'O': [[(0.25, 0), (0.75, 0), (1, 0.25), (1, 0.75), (0.75, 1), (0.25, 1), (0, 0.75), (0, 0.25), (0.25, 0)]],
            'X': [[(0, 1), (1, 0)], [(0, 0), (1, 1)]],
        }[c]
        for ln in lines:
            pts = [skin((x0 + u * w) * 1.0, z0 - w + v * w, side, 0.006) for u, v in ([(1 - a, b) for a, b in ln] if side > 0 else ln)]
            p.append(tube('white', [tuple(q) for q in pts], r, sides=1, poly=True))
    return p


def seat():
    """One bench at the -x end of the cabin, facing the middle."""
    p = []
    p.append(box('soft', (0.52, 1.24, 0.24), (X(500), 0, Z(612)), 0.03))
    for y in (-0.31, 0.31):
        p.append(box('seat', (0.42, 0.56, 0.15), (X(535), y, Z(500)), 0.055, (0, math.radians(-5), 0), 4))
        p.append(box('seat', (0.14, 0.55, 0.5), (X(462), y, Z(478)), 0.055, (0, math.radians(-9), 0), 4))
        p.append(box('seat', (0.1, 0.3, 0.15), (X(428), y, Z(232)), 0.045, (0, math.radians(-9), 0), 4))
        for s in (-1, 1):
            p.append(box('graphite', (0.3, 0.035, 0.05), (X(530), y + s * 0.285, Z(424)), 0.015))
    return p


def wheel(name, side):
    up = (math.radians(90), 0, 0)
    R = 148 * S
    y = side * 0.095
    q = []
    # The tyre: a round-shouldered ring, open in the middle
    prof = [(112, -0.085), (128, -0.10), (141, -0.095), (147, -0.075), (148.5, -0.04), (148.5, 0.04), (147, 0.075), (141, 0.095), (128, 0.10), (112, 0.085)]
    def ring(m, pr, n=44):
        rows = [[(r * S * math.cos(2 * math.pi * i / n), w, r * S * math.sin(2 * math.pi * i / n)) for i in range(n + 1)] for r, w in pr]
        return sheet(m, rows)
    q.append(ring('tyre', prof))
    q.append(ring('graphite', [(114, side * 0.088), (119, side * 0.094), (113, side * 0.098), (108, side * 0.088), (105, side * 0.05), (105, side * -0.085)][::side]))
    q.append(cyl('tyre', 108 * S, 0.02, (0, side * -0.06 + 0.01, 0), up, 0.004))
    q.append(cyl('alu', 74 * S, 0.018, (0, side * 0.02 + 0.009, 0), up, 0.004))
    q.append(cyl('tyre', 40 * S, 0.02, (0, side * 0.03 + 0.01, 0), up, 0.004))
    for k in range(4):
        a = math.radians(45 + 90 * k)
        c, s = math.cos(a), math.sin(a)
        q.append(slab('graphite', 112 * S, 26 * S, 0.03, 8 * S, (60 * S * c, y - side * 0.025 + 0.015, 60 * S * s), 0.006, (up[0], -a, 0), 4))
        q.append(slab('white', 86 * S, 44 * S, 0.02, 21 * S, (74 * S * c, y + 0.01, 74 * S * s), 0.007, (up[0], -a, 0), 8))
    q.append(cyl('graphite', 34 * S, 0.03, (0, y + side * -0.004 + 0.015, 0), up, 0.01))
    q.append(cyl('black', 25 * S, 0.02, (0, y + side * 0.014 + 0.01, 0), up, 0.008))
    return join(name, q), R


def robotaxi(at, turn):
    p, back = [], []
    band = mirror(BAND)
    for s in (-1, 1):
        # The painted side, with an opening for the glass, and the roof's edge above it
        hole = [(MID + (x - MID) * 1.004, y if y < 200 else y + 2) for x, y in band]
        crest = [(MID - d, 49.7 + float(np.interp(d, *FALL.T))) for d in (0, 120, 220, 300, 380, 440, 480, 508)]
        p.append(panel('zoox', mirror([*crest, *SIDE]), s, 0, 0.03, [hole], inner='soft'))
        # The fixed quarter windows, one at each end of the doors
        q = [(x, y) for x, y in BAND if x < 517]
        quarter = [(517, 74), *q, (517, 459)]
        pane = rounded([(415, 100), (489, 96), (489, 381), (408, 379)], 22)
        for flip in (False, True):
            f = (lambda pts: [(2 * MID - x, y) for x, y in reversed(pts)]) if flip else (lambda pts: list(pts))
            p.append(panel('black', f(quarter), s, 0.002, 0.03, [f(pane)], inner='graphite'))
            # Marker light and vent
            p.append(panel('black', f(rounded([(221, 270), (270, 270), (270, 301), (221, 301)], 6, 3)), s, 0.005, 0.02, step=40, bevel=0.003))
            colour = glow('amber', (1, 0.32, 0.02), 1.4) if flip else glow('redlamp', (1, 0.06, 0.02), 1.4)
            for k in range(3):
                q0 = f([(238 + k * 10, 276), (245 + k * 10, 276), (245 + k * 10, 295), (238 + k * 10, 295)])
                b = panel('black', q0, s, 0.009, 0.01, step=40, bevel=0)
                b.data.materials.clear()
                b.data.materials.append(colour)
                p.append(b)
            p.append(panel('graphite', f(rounded([(317, 190), (343, 190), (343, 200), (317, 200)], 4, 3)), s, 0.004, 0.01, step=40, bevel=0))
        p += letters((X(988), Z(294)), s, 0.092) if s < 0 else letters((X(440), Z(294)), s, 0.092)
        # The posts behind the gaps between the door leaves and the quarter windows
        for x in (519, 2 * MID - 519):
            p.append(sheet('black', [[skin(X(x + a), Z(y), s, -0.02) for a in (-12, 12)] for y in range(78, 630, 12)], s > 0))
    # The roof between the two edges, with its dark panel and the two long sensor pods
    xs = np.linspace(X(221), -X(221), 40)
    ys = np.linspace(-1, 1, 23)
    def roof(x, y, out=0.0):
        c = section(x)
        k = np.interp(abs(y), c[::-1, 0], c[::-1, 1])
        return (x, y, float(k) + out)
    lim = 0.27
    p.append(sheet('zoox', [[roof(x, u * lim, -0.004) for u in ys] for x in xs], True))
    dark = rounded([(-0.92, -0.42), (0.92, -0.42), (0.92, 0.42), (-0.92, 0.42)], 0.16, 8)
    bm = bmesh.new()
    pts = [Vector(q) for q in dark]
    grid = [Vector((x, y)) for x in np.arange(-0.88, 0.9, 0.055) for y in np.arange(-0.385, 0.4, 0.055)]
    v, _, f, *_ = delaunay_2d_cdt(pts + grid, [(i, (i + 1) % len(pts)) for i in range(len(pts))], [], 1, 1e-4)
    vs = [bm.verts.new(roof(q.x, q.y, 0.012)) for q in v]
    for t in f:
        bm.faces.new([vs[i] for i in t])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(g.normal.z for g in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new('sun')
    bm.to_mesh(me)
    bm.free()
    p.append(finish(link('sun', me), 'black'))
    # Everything that is the same at both ends
    e = []
    e.append(sheet('black', ends('black', 394, 100.5, lambda px: width_at_end(px) * 0.985, lambda px: 8 + 50 * ((px - 100) / 294) ** 1.3, top=True), True))
    lamp = []
    for i, u in enumerate(np.linspace(-0.47, 0.47, 25)):
        w = width_at_end(150)
        x = end_x(Z(150)) - S * (8 + 50 * (50 / 294) ** 1.3) * (1 - abs(u / w) ** 2.6) - 0.004
        lamp.append((x, u, Z(150)))
    e.append(tube(glow('strip', (1, 0.95, 0.86), 3), lamp, 0.011, sides=2, poly=True))
    # Below the glass: a grey face between the wheels, its slot, and the lamps
    fx = lambda px: np.interp(px, [396, 420, 460, 560, 640, 668], [122, 104, 97, 100, 118, 150])
    half = lambda px: np.interp(px, [396, 440, 520, 668], [0.70, 0.56, 0.5, 0.47])
    rows = []
    for px in np.linspace(396, 668, 22):
        w = half(px)
        rows.append([(X(fx(px)) + 0.10 * abs(u) ** 7 - 0.035 * (1 - u * u), u * w, Z(px)) for u in np.linspace(-1, 1, 29)])
    e.append(sheet('fascia', rows))
    rows = [[(r[i][0] + d, r[i][1] * 0.999, r[i][2]) for r in rows for d in (0,)] for i in (0, -1)]
    for r, fl in zip(rows, (False, True)):
        e.append(sheet('graphite', [r, [(X(330), y, z) for _, y, z in r]], fl))
    e.append(slab('black', 0.72, 0.1, 0.02, 0.035, (X(97) - 0.016, 0, Z(478)), 0.006, (math.radians(90), 0, math.radians(-90))))
    e.append(box('graphite', (0.016, 0.62, 0.022), (X(97) - 0.044, 0, Z(483)), 0.005))
    for y in (-0.46, 0.46):
        r = (math.radians(90), 0, math.radians(-90))
        e.append(slab('black', 0.125, 0.125, 0.03, 0.035, (X(97) + 0.02, y, Z(462)), 0.006, r))
        o = slab(glow('strip', (1, 0.95, 0.86), 3), 0.105, 0.105, 0.012, 0.03, (X(97) - 0.012, y, Z(462)), 0.003, r)
        e.append(o)
        e.append(slab('black', 0.062, 0.062, 0.012, 0.016, (X(97) - 0.02, y, Z(462)), 0.003, r))
        e.append(cyl(glow('strip', (1, 0.95, 0.86), 3), 0.017, 0.008, (X(97) - 0.03, y, Z(462)), (0, math.radians(-90), 0), 0.002, 16))
    # Arches: the dark lining above each wheel, and the mudguard that hugs the tyre
    C = (183, 600)
    arc = lambda r, a: (C[0] + r * math.cos(math.radians(a)), C[1] - r * math.sin(math.radians(a)))
    lining = [(150, 440), (158, 402), (180, 390), (238, 393), (292, 409), (334, 435), (362, 474), (379, 528), (386, 600), (386, 668)] + [(352, 668)] + [arc(167, a) for a in range(0, 100, 9)]
    for y in (-1, 1):
        o = panel_flat('graphite', lining, y * 0.735, y * 0.45)
        e.append(o)
        prof = [(151, 0.60), (160, 0.60), (163, 0.63), (164, 0.72), (163, 0.80), (159, 0.83), (151, 0.835), (151, 0.60)]
        rows = [[(X(arc(r, a)[0]), y * w, Z(arc(r, a)[1])) for r, w in prof] for a in np.linspace(12, 203, 40)]
        e.append(sheet('graphite', rows, y < 0))
        for r in (rows[0], rows[-1]):
            bm = bmesh.new()
            bm.faces.new([bm.verts.new(q) for q in r[:-1]])
            me = bpy.data.meshes.new('cap')
            bm.to_mesh(me)
            bm.free()
            e.append(finish(link('cap', me), 'graphite', smooth=False))
        # The corner sensors: an arm, the spinning can on it, and a camera looking down
        cx, cy = X(212), y * 0.66
        out = math.radians(180 - y * 38)
        e.append(slab('graphite', 0.27, 0.13, 0.06, 0.06, (cx, cy, Z(118)), 0.022, (0, math.radians(4), out)))
        hx, hy = X(192), y * 0.70
        e.append(cyl('steel', 0.052, 0.035, (hx, hy, Z(90)), bevel=0.006, n=28))
        e.append(cyl('black', 0.049, 0.045, (hx, hy, Z(75)), bevel=0.002, n=28))
        e.append(cyl('steel', 0.052, 0.035, (hx, hy, Z(55)), bevel=0.012, n=28))
        e.append(cyl('black', 0.034, 0.1, (hx - 0.05, hy + y * 0.03, Z(152)), (math.radians(y * 25), math.radians(28), 0), 0.01, 20))
    pod = slab('graphite', 90 * S, 0.07, 0.03, 0.034, (X(475), 0, Z(56)), 0.012, (0, math.radians(-1.5), 0))
    e.append(pod)
    # Cabin: benches that face each other, with a wall behind each
    e += seat()
    px = [*range(610, 100, -20), 96]
    wall = [[(X(392), y * (float(np.interp(Z(q), *section(X(392))[:, ::-1].T)) - 0.045), Z(q)) for y in np.linspace(-1, 1, 5)] for q in px]
    e.append(sheet('soft', wall, True))
    e.append(box('graphite', (X(395) - X(200), 1.0, 0.32), ((X(395) + X(200)) / 2, 0, Z(610)), 0.02))
    p += e + [turned(o) for o in e]
    p.append(box('graphite', (X(1085) - X(375), 1.36, 0.11), (0, 0, Z(690)), 0.03))
    p.append(box('soft', (X(1070) - X(390), 1.38, 0.02), (0, 0, Z(637)), 0.004))
    for y in (-0.36, 0.36):
        p.append(box(glow('cabin', (1, 0.86, 0.68), 16), (1.1, 0.05, 0.012), (0, y, Z(86)), 0.003))
    # Doors: two leaves a side that meet in the middle. The visitor's pair opens, so each is its own object
    leaf = [(MID - 0.8, 74), (520.5, 74), (520.5, 470), (522, 520), (524, 572), (530, 604), (547, 624), (579, 632), (MID - 0.8, 632)]
    pane = rounded([(552, 95), (695, 95), (695, 530), (575, 530), (553, 498)], 9)
    kick = [rounded([(568, 540), (692, 540), (692, 588), (580, 588)], 10), rounded([(570.5, 542.5), (689.5, 542.5), (689.5, 585.5), (582, 585.5)], 9)]
    doors = []
    for s in (-1, 1):
        for flip in (False, True):
            f = (lambda pts: [(2 * MID - x, y) for x, y in reversed(pts)]) if flip else (lambda pts: list(pts))
            d = [panel('black', f(leaf), s, 0.003, 0.03, [f(pane)], inner='graphite'), panel('graphite', f(kick[0]), s, 0.0045, 0, [f(kick[1])], step=30)]
            if flip == (s < 0):
                # The call panel beside the handle
                d.append(panel('graphite', f([(MID - 2, 182), (712, 186), (698, 206), (695, 240), (695, 288), (703, 310), (718, 322), (MID - 2, 326)]), s, 0.007, 0.012, step=40, bevel=0.003))
                d.append(panel('steel', f(rounded([(706, 248), (720, 248), (720, 284), (706, 284)], 5, 3)), s, 0.0085, 0, step=40))
            if s < 0:
                doors.append(join('doorR' if flip else 'doorL', d))
            else:
                p += d
    car = join('car', p)
    car.location, car.rotation_euler = at, (0, 0, math.radians(turn))
    # See-through glass, hung a hair behind the frames
    def glasses(name, shapes):
        o = join(name, [panel('black', q, s, -0.012, 0, step=30) for q, s in shapes])
        o['live'] = True
        o.hide_render = True
        return o
    F = lambda pts: [(2 * MID - x, y) for x, y in reversed(pts)]
    grow = lambda pts, k=4: [(x + (k if x > np.mean([a for a, _ in pts]) else -k), y + (k if y > np.mean([b for _, b in pts]) else -k)) for x, y in pts]
    qp = grow(rounded([(415, 100), (489, 96), (489, 381), (408, 379)], 22))
    dp = grow(pane)
    out = [car, child(glasses('glass_car', [(qp, -1), (F(qp), -1), (qp, 1), (F(qp), 1), (dp, 1), (F(dp), 1)]), car)]
    for d, q in zip(doors, (dp, F(dp))):
        g = glasses('glass_' + d.name, [(q, -1)])
        child(g, d)
        out += [child(d, car), g]
    for i, (x, y) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
        w, R = wheel(f'wheel{i}', y)
        w.location = (x * (MID - 183) * S, y * 0.715, R)
        out.append(child(w, car))
    return out


def panel_flat(m, outline, y0, y1):
    """A plain slab with this side-view outline, from y0 (the outside) to y1."""
    from models import extrude
    a, b = min(y0, y1), max(y0, y1)
    pts = [(X(x), Z(y)) for x, y in outline]
    return extrude(m, pts, b - a, (0, b, 0), 0.0, (math.radians(90), 0, 0))
