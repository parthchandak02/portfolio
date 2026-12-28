// The loaded desk model: its baked materials, its live screens, and `pivot`, which gives a part a point to
// turn around. Packing the model shifts and scales its nodes, so parts are never turned directly.
import * as THREE from 'three';
import { STATIONS } from './stations';
import { bakedMaterial, glassMaterial } from './baked';
import { RIDE_MODELS } from './captions';

const ATLASES = ['desk', 'mat', 'car', 'rides', 'left', 'right']; // the order in which boot.js loads them

export const PRINT_MODELS = ['robot', 'aeroplane', 'furnace'];

/** One of the baked pictures as a texture. */
export const lightMap = (picture, anisotropy) => {
  const t = new THREE.Texture(picture);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
};

/** `nights` are textures. The light of day comes later, through `days`: until then night stands in for it. */
export function prepare(gltf, nights) {
  const days = nights.map((value) => ({ value }));
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const glow = {};
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
  const live = {};
  // Each ride has its own cut, so that one can turn into the next along the road
  const rides = Object.fromEntries(
    RIDE_MODELS.map((n) => [
      n,
      {
        clip: new THREE.Plane(new THREE.Vector3(1, 0, 0), 100),
        soft: { value: new THREE.Vector2(0, 0) },
      },
    ])
  );
  root.traverse((o) => {
    if (!o.isMesh) return;
    const names = [o.name];
    o.traverseAncestors((a) => names.push(a.name));
    const screen = names.find((n) => n.startsWith('screen_'));
    if (screen) {
      live[screen] ||= new THREE.MeshBasicMaterial({ toneMapped: false });
      o.material = live[screen];
      return;
    }
    const station = STATIONS.find((s) => names.includes(s.object));
    const ride = rides[RIDE_MODELS.find((n) => names.includes(n))];
    const key = station?.id || (ride ? 'work' : 'rest');
    glow[key] ||= { value: 0 };
    // Windows you can see through: the picture holds the cabin behind them, and this adds only the shine
    if (names.some((n) => n.startsWith('glass_'))) {
      o.material = glassMaterial();
      o.renderOrder = 3;
      if (ride) o.material.clippingPlanes = [ride.clip];
      return;
    }
    // The export names each material "<atlas>_<finish>"
    const [atlas, finish] = o.material.name.split('_');
    const i = ATLASES.indexOf(atlas);
    o.material = bakedMaterial(
      finish,
      nights[i],
      days[i],
      glow[key],
      ride?.soft
    );
    if (ride) {
      o.material.clippingPlanes = [ride.clip];
      o.material.side = THREE.DoubleSide;
    }
    if (PRINT_MODELS.some((n) => names.includes(n))) {
      o.material.clippingPlanes = [clip];
      o.material.side = THREE.DoubleSide;
    }
  });
  const node = (n) => root.getObjectByName(n);
  const pivots = {};
  /** Hang node `n` on a new group at `at` (its middle, if not given, or a point found from its box), turned by
   *  `turn` around y. */
  const pivot = (n, { at, turn = 0, parent = root, low = false } = {}) => {
    if (pivots[n]) return pivots[n];
    const box = new THREE.Box3().setFromObject(node(n));
    const middle = box.getCenter(new THREE.Vector3());
    if (low) middle.y = box.min.y;
    const g = new THREE.Group();
    const spot = typeof at === 'function' ? at(box) : at;
    g.position.copy(spot ? new THREE.Vector3(...spot) : middle);
    g.rotation.y = turn;
    root.add(g);
    g.updateMatrixWorld(true);
    parent.attach(g);
    g.attach(node(n));
    g.userData.rest = {
      position: g.position.clone(),
      rotation: g.rotation.clone(),
    };
    pivots[n] = g;
    return g;
  };
  return { root, days, glow, clip, rides, live, node, pivot };
}
