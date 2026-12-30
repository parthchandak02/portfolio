"""The liquid chrome signs on the cards: each section icon bent from one rod, like the logo (which has its own script), and a ring for the link button. Each is a strip of frames in which the reflections go round once.

    python chrome.py lines.json src/desk/chrome/ [size] [frames] [id ...]

`lines.json` comes from lines.mjs. Needs bpy, numpy and Pillow.
"""
import json, math, os, sys
import bpy  # first: it brings the next one
import addon_utils
import numpy as np
from PIL import Image

# Reflections from below to above, as in the logo ("deep"), and its variations: all of them blue and violet
FINISH = {
    "deep": [(0, "#0a0d3c"), (.2, "#2236c8"), (.34, "#7a74ff"), (.44, "#e2dcff"), (.49, "#0f0b48"), (.6, "#2f1aa8"), (.72, "#8444f5"), (.82, "#dcc4ff"), (.9, "#4630cc"), (1, "#9c8cff")],
    "lilac": [(0, "#3b2a8c"), (.2, "#8a7dff"), (.34, "#e9e2ff"), (.46, "#ffffff"), (.5, "#2a2350"), (.57, "#6a55dd"), (.68, "#cdbfff"), (.8, "#fbf6ff"), (.9, "#b79cff"), (1, "#efe8ff")],
    "ice": [(0, "#0d1a78"), (.2, "#3560ff"), (.35, "#a9c2ff"), (.46, "#ffffff"), (.5, "#121050"), (.58, "#3a3fe0"), (.7, "#9fb6ff"), (.82, "#f4f2ff"), (.92, "#6d7bff"), (1, "#dcdcff")],
    "orchid": [(0, "#2a0f5c"), (.2, "#8a3cf0"), (.34, "#e3b0ff"), (.45, "#fff2ff"), (.5, "#240a4e"), (.58, "#7a2fd8"), (.7, "#e08cf0"), (.82, "#ffe4fb"), (.92, "#9a55ff"), (1, "#f0ccff")],
}
WEAR = {
    "work": "deep", "talks": "lilac", "press": "lilac", "invention": "orchid", "impact": "orchid", "code": "ice",
    "honors": "lilac", "build": "orchid", "signals": "ice", "research": "deep", "lab": "orchid", "ring": "deep",
}
ROD = {"press": 1.22, "research": 1.25, "signals": 1.22, "build": 1.4, "work": 1.45, "impact": 1.45, "ring": 1.5}  # thinner where there is more to tell apart
K = 1 / 6

lines_file, out = sys.argv[1:3]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 120
frames = int(sys.argv[4]) if len(sys.argv) > 4 else 16
lines = json.load(open(lines_file))
lines["ring"] = [[[12 + 10.2 * math.cos(a), 12 + 10.2 * math.sin(a)] for a in np.linspace(0, 2 * math.pi, 180)]]


def linear(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


# A ball of points; a rod is a row of them, melted together
ring = [(math.sin(math.pi * i / 10) * math.cos(math.tau * j / 18), math.sin(math.pi * i / 10) * math.sin(math.tau * j / 18), math.cos(math.pi * i / 10)) for i in range(1, 10) for j in range(18)]
BALL = np.array(ring + [(0, 0, 1), (0, 0, -1)])
SIDES = [(i * 18 + j, (i + 1) * 18 + j, (i + 1) * 18 + (j + 1) % 18, i * 18 + (j + 1) % 18) for i in range(8) for j in range(18)]
SIDES += [(162, j, (j + 1) % 18) for j in range(18)] + [(163, 144 + (j + 1) % 18, 144 + j) for j in range(18)]


def rod(rows, r):
    verts, faces = [], []
    for row in rows:
        closed = math.dist(row[0], row[-1]) < .5
        waves = max(1, round(len(row) * .09 / math.tau)) if closed else len(row) * .09 / math.tau
        for i, (x, y) in enumerate(row):
            swell = 1 + .12 * math.sin(math.tau * waves * i / len(row) + len(row))  # poured, not extruded
            faces += [tuple(v + len(verts) * len(BALL) for v in f) for f in SIDES]
            # A gentle bow toward the viewer, so that flat strokes catch the light differently along their way
            bow = -.35 * math.cos((x - 12) / 12 * 1.2) + .012 * (y - 12)
            verts.append(BALL * r * swell * K + np.array([(x - 12) * K, bow, (12 - y) * K]))
    mesh = bpy.data.meshes.new("rod")
    mesh.from_pydata(np.concatenate(verts).tolist(), [], faces)
    o = bpy.data.objects.new("rod", mesh)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new("melt", "REMESH")
    m.mode, m.voxel_size, m.use_smooth_shade = "VOXEL", .02, True
    s = o.modifiers.new("smooth", "SMOOTH")
    s.iterations, s.factor = 40, .5
    return o


def make(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable("cycles")
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 64, False, 5
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.view_settings.view_transform = "Standard"
    chrome = bpy.data.materials.new("chrome")
    chrome.use_nodes = True
    b = chrome.node_tree.nodes["Principled BSDF"].inputs
    b["Base Color"].default_value = linear("#f2f3f8")
    b["Roughness"].default_value, b["Metallic"].default_value = 0, 1
    rod(lines[name], ROD.get(name, 1.7)).data.materials.append(chrome)

    # The room: bands of colour from below to above, leaning a little, that turn about the line of sight
    world = sc.world = bpy.data.worlds.new("room")
    world.use_nodes = True
    n, link = world.node_tree.nodes, world.node_tree.links.new
    coord, turn, split = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeVectorRotate"), n.new("ShaderNodeSeparateXYZ")
    turn.rotation_type = "Y_AXIS"
    up, lean, ramp = n.new("ShaderNodeMath"), n.new("ShaderNodeMath"), n.new("ShaderNodeValToRGB")
    up.operation = lean.operation = "MULTIPLY_ADD"
    up.inputs[1].default_value, up.inputs[2].default_value, lean.inputs[1].default_value = .5, .5, .22
    stops, bands = FINISH[WEAR[name]], ramp.color_ramp.elements
    bands[0].color, bands[1].color = linear(stops[0][1]), linear(stops[-1][1])
    for at, c in stops[1:-1]:
        bands.new(at).color = linear(c)
    link(coord.outputs["Generated"], turn.inputs["Vector"])
    link(turn.outputs[0], split.inputs[0])
    link(split.outputs["Z"], up.inputs[0])
    link(split.outputs["X"], lean.inputs[0])
    link(up.outputs[0], lean.inputs[2])
    link(lean.outputs[0], ramp.inputs[0])
    link(ramp.outputs[0], n["Background"].inputs[0])

    cam = bpy.data.cameras.new("cam")
    cam.type, cam.ortho_scale = "ORTHO", 4.1
    eye = sc.camera = bpy.data.objects.new("cam", cam)
    eye.location, eye.rotation_euler = (0, -20, 0), (math.pi / 2, 0, 0)
    sc.collection.objects.link(eye)

    strip = Image.new("RGBA", (size * frames, size))
    for i in range(frames):
        turn.inputs["Angle"].default_value = math.tau * i / frames
        sc.render.filepath = f"/tmp/chrome-{name}.png"
        bpy.ops.render.render(write_still=True)
        strip.paste(Image.open(sc.render.filepath), (i * size, 0))
    strip.save(os.path.join(out, name + ".webp"), quality=80, method=6)


os.makedirs(out, exist_ok=True)
for name in sys.argv[5:] or lines:
    make(name)
