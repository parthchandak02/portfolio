"""Second step of outline.mjs: find the edges in its pictures and write them as lines in space.

Each picture says for every pixel which point of the desk it shows, so a line found in the picture is a line in the
scene. The loading screen projects those points with the site's own camera, and the drawing lies exactly where the desk
will stand, in any window. Writes src/desk/outline/{wide,tall}.json: per object, a list of lines, each a list of
x, y, z in hundredths, the first point as it is and the others as steps from the one before.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from skimage.measure import approximate_polygon
from skimage.morphology import skeletonize

WORK = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'src' / 'desk' / 'outline'
CREASE = np.cos(np.radians(34))
GAP = 0.05  # scene units between two surfaces that make an edge
SHORT = 30  # pixels; anything shorter is clutter
STEPS = [(-1, 0), (0, 1), (1, 0), (0, -1), (-1, -1), (-1, 1), (1, 1), (1, -1)]


def edges(at, normal, thing, eye):
    """The pixels on the near side of every outline and crease."""
    h, w = thing.shape
    mask = np.zeros((h, w), bool)
    far = np.where(thing > 0, np.linalg.norm(at - eye, axis=2), 1e9)
    for dy, dx in ((0, 1), (1, 0)):
        a = (slice(0, h - dy), slice(0, w - dx))
        b = (slice(dy, h), slice(dx, w))
        other = thing[a] != thing[b]
        step = at[b] - at[a]
        apart = np.minimum(
            abs((step * normal[a]).sum(2)), abs((step * normal[b]).sum(2))
        ) > GAP
        bent = abs((normal[a] * normal[b]).sum(2)) < CREASE
        hit = (other | apart | bent) & ((thing[a] > 0) | (thing[b] > 0))
        near_a = far[a] <= far[b]
        mask[a] |= hit & near_a
        mask[b] |= hit & ~near_a
    return mask


def lines(mask):
    """Walk the thinned edges into lines, from their ends first and then round what is closed."""
    left = {tuple(p) for p in np.argwhere(mask)}

    def around(p):
        return [q for dy, dx in STEPS if (q := (p[0] + dy, p[1] + dx)) in left]

    starts = sorted(p for p in left if len(around(p)) == 1) + sorted(left)
    for start in starts:
        if start not in left:
            continue
        line = [start]
        left.discard(start)
        while True:
            to = around(line[-1])
            if not to:
                break
            # Straight on where there is a choice
            if len(line) > 4:
                run = np.subtract(line[-1], line[-5])
                to.sort(key=lambda q: -np.dot(run, np.subtract(q, line[-1])))
            line.append(to[0])
            left.discard(to[0])
        yield np.array(line)


for name in ('wide', 'tall'):
    info = json.loads((WORK / f'{name}.json').read_text())
    shape = (info['h'], info['w'], 4)
    at4 = np.fromfile(WORK / f'{name}-at.f32', '<f4').reshape(shape)[::-1]
    normal = np.fromfile(WORK / f'{name}-normal.f32', '<f4').reshape(shape)[::-1, :, :3]
    at, thing = at4[..., :3], np.rint(at4[..., 3]).astype(int)
    found = edges(at, normal, thing, np.array(info['eye']))
    things = []
    for i, what in enumerate(info['order'], 1):
        out = []
        for line in lines(skeletonize(found & (thing == i))):
            if len(line) < SHORT:
                continue
            # The steps of the pixels smoothed out, in the picture and in space alike
            soft = gaussian_filter1d(line.astype(float), 2.5, axis=0, mode='nearest')
            space = gaussian_filter1d(at[line[:, 0], line[:, 1]], 2.5, axis=0, mode='nearest')
            kept = {tuple(p) for p in approximate_polygon(soft, 1.0)}
            keep = [k for k, p in enumerate(soft) if tuple(p) in kept]
            points = np.rint(space[keep] * 100).astype(int)
            steps = np.vstack([points[:1], np.diff(points, axis=0)])
            out.append(steps.ravel().tolist())
        out.sort(key=len, reverse=True)
        things.append([what, out])
    file = OUT / f'{name}.json'
    file.write_text(json.dumps(things, separators=(',', ':')))
    print(name, file.stat().st_size, [(w, len(o), sum(map(len, o)) // 3) for w, o in things])
