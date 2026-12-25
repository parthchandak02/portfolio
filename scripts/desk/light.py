"""The two looks: night (the desk lamp) and day (a big soft window)."""
import math
import bpy
from mathutils import Vector


def aim(o, to):
    o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler()


def add(kind, at, to, energy, color, size=1.0, **kw):
    d = bpy.data.lights.new('L', kind)
    d.energy, d.color = energy, color
    if kind == 'AREA':
        d.shape, d.size, d.size_y = 'RECTANGLE', size, kw.get('size_y', size)
    elif kind == 'SPOT':
        d.shadow_soft_size, d.spot_size, d.spot_blend = size, math.radians(kw['cone']), kw.get('blend', 0.6)
    o = bpy.data.objects.new('L', d)
    o.location = at
    bpy.context.scene.collection.objects.link(o)
    aim(o, to)
    return o


def light(look):
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(o)
    w = bpy.context.scene.world or bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bulb = bpy.data.materials.get('bulb')
    beam = bpy.data.materials.get('beam')
    strip = bpy.data.materials.get('strip')
    if strip:
        strip.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 2.5 if look == 'night' else 0.4
    if look == 'night':
        bg.inputs[0].default_value = (0.16, 0.19, 0.42, 1)
        bg.inputs[1].default_value = 0.22
        add('SPOT', (-3.35, 2.9, 3.85), (-0.6, -0.4, 0), 5200, (1, 0.68, 0.40), 0.3, cone=128, blend=0.9)
        add('AREA', (12, 6, 9), (2, 0, 0), 900, (0.36, 0.42, 1), 6)
        add('AREA', (9, -12, 8), (3, 0, 0), 700, (1, 0.72, 0.6), 6)
        add('AREA', (-10, -11, 7), (-4, 0, 0), 460, (0.72, 0.78, 1), 6)
        strength = 9
    else:
        bg.inputs[0].default_value = (0.86, 0.92, 1, 1)
        bg.inputs[1].default_value = 0.55
        add('AREA', (-13, 7, 12), (0, 0, 0), 4600, (1, 0.93, 0.83), 6, size_y=9)
        add('AREA', (10, -10, 12), (0, 0, 0), 700, (0.85, 0.92, 1), 9)
        strength = 0.6
    for m in (bulb, beam):
        if m:
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = strength
