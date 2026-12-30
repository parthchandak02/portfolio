// The loaded desk model: its baked materials, its live screens, and `pivot`, which gives a part a point to
// turn around. Packing the model shifts and scales its nodes, so parts are never turned directly.
import * as THREE from 'three';
import { STATIONS } from './stations';
import { bakedMaterial, glassMaterial } from './baked';
import { RIDE_MODELS } from './captions';

const ATLASES = ['desk', 'mat', 'car', 'rides', 'left', 'right']; // the order in which boot.js loads them

// The room's light is violet, and most of it shows on the desk itself; things keep their own colours
const VIOLET = { desk: 0.6, mat: 0.75, left: 0.04, right: 0.04 };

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

/** Fades a ride made of many parts as if it were one picture. While it is part gone, its nearest surfaces are first
 *  written without any colour, so that only those are blended and nothing inside shows through. */
function fader({ bodies, panes }) {
  const first = new THREE.MeshBasicMaterial({
    colorWrite: false,
    transparent: true, // drawn with what is see-through: after the desk behind it
    side: THREE.DoubleSide,
    forceSinglePass: true,
    polygonOffset: true, // a hair behind, so that the same surface always passes
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
  });
  const shells = bodies.map((o) => {
    const shell = new THREE.Mesh(o.geometry, first);
    shell.renderOrder = 4;
    shell.visible = false;
    o.add(shell);
    return shell;
  });
  const glass = panes.map((o) => o.material.opacity);
  let last = 1;
  return (v) => {
    if (v === last) return;
    last = v;
    const part = v < 1;
    for (const shell of shells) shell.visible = part;
    for (const o of bodies) {
      const m = o.material;
      m.transparent = part;
      m.blending = part ? THREE.CustomBlending : THREE.NormalBlending;
      m.blendSrc = THREE.ConstantAlphaFactor;
      m.blendDst = THREE.OneMinusConstantAlphaFactor;
      m.blendAlpha = v;
      o.renderOrder = part ? 5 : 0;
    }
    panes.forEach((o, i) => {
      o.material.opacity = glass[i] * v;
      o.renderOrder = part ? 6 : 3;
    });
  };
}

/** `nights` are textures. The light of day comes later, through `days`: until then night stands in for it. */
export function prepare(gltf, nights) {
  const days = nights.map((value) => ({ value }));
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const glow = {};
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
  const live = {};
  // Each ride can fade as a whole (`fader`)
  const rides = Object.fromEntries(
    RIDE_MODELS.map((n) => [n, { bodies: [], panes: [] }])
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
      ride?.panes.push(o);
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
      VIOLET[atlas]
    );
    if (ride) {
      o.material.side = THREE.DoubleSide;
      o.material.forceSinglePass = true;
      ride.bodies.push(o);
    }
    if (PRINT_MODELS.some((n) => names.includes(n))) {
      o.material.clippingPlanes = [clip];
      o.material.side = THREE.DoubleSide;
    }
  });
  for (const ride of Object.values(rides)) ride.fade = fader(ride);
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
