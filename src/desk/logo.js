// A logo as a solid thing: its picture's outline, given thickness. Its edges are real edges, so they stay calm
// when it moves.
import * as THREE from 'three';
import { simpler, trace } from './trace';
import { canvas, contain, picture, texture } from './screens';

const SIZE = 512;
const SPECK = 12; // a loop smaller than this many square pixels is dirt

/** Fills `geometry` with the logo when its picture is there, no larger than `wide` by `high` and `deep` thick, its
 *  face at z = 0 (group 0; the sides are group 1). `upTo` leaves out what is lower in the picture. A `seal` is a
 *  round plate in `color` with the mark printed on it, which is what `map` is for. */
export function solidLogo(
  src,
  { upTo = 1, seal, color },
  { wide, high, deep }
) {
  const c = canvas(SIZE, SIZE);
  const g = c.getContext('2d', { willReadFrequently: true });
  const logo = {
    geometry: new THREE.BufferGeometry(),
    map: seal ? texture(c) : null,
    ready: false,
    gone: false,
  };
  picture(src).then((img) => {
    if (!img || logo.gone) return;
    contain(g, img, 0, 0, SIZE, SIZE);
    g.clearRect(0, SIZE * upTo, SIZE, SIZE);
    const { data } = g.getImageData(0, 0, SIZE, SIZE);
    const solid = new Uint8Array(SIZE * SIZE).map((_, i) => data[i * 4 + 3]);
    const loops = trace(solid, SIZE, SIZE, 127).filter(
      (loop) =>
        Math.abs(
          THREE.ShapeUtils.area(loop.map(([x, y]) => new THREE.Vector2(x, y)))
        ) > SPECK
    );
    if (!loops.length) return;
    const all = new THREE.Box2().setFromPoints(
      loops.flat().map(([x, y]) => new THREE.Vector2(x, y))
    );
    const middle = all.getCenter(new THREE.Vector2());
    const size = all.getSize(new THREE.Vector2());
    // In the picture's own measure, 0 to 1 from the bottom left, which is also where its paint is looked up
    let shapes;
    if (seal) {
      const r = size.x / 2 - 1;
      shapes = new THREE.Shape().absarc(
        (middle.x + 0.5) / SIZE,
        1 - (middle.y + 0.5) / SIZE,
        r / SIZE,
        0,
        Math.PI * 2
      );
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, SIZE, SIZE);
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = color;
      g.fillRect(0, 0, SIZE, SIZE);
      logo.map.needsUpdate = true;
    } else {
      const path = new THREE.ShapePath();
      for (const loop of loops) {
        const line = simpler(loop, 0.3).map(
          ([x, y]) => new THREE.Vector2((x + 0.5) / SIZE, 1 - (y + 0.5) / SIZE)
        );
        path.subPaths.push(new THREE.Path(line));
      }
      shapes = path.toShapes(false);
    }
    const made = new THREE.ExtrudeGeometry(shapes, {
      depth: 1,
      bevelEnabled: false,
      curveSegments: 96,
    });
    const k = Math.min(high / size.y, wide / size.x) * SIZE;
    made
      .translate(-(middle.x + 0.5) / SIZE, (middle.y + 0.5) / SIZE - 1, -1)
      .scale(k, k, deep);
    logo.geometry.copy(made);
    made.dispose();
    logo.ready = true;
  });
  logo.dispose = () => {
    logo.gone = true;
    logo.geometry.dispose();
    logo.map?.dispose();
  };
  return logo;
}
