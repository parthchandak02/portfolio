// The 3D side of the desk: the baked model, what moves on it, the prism's light and the camera's travel.
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATIONS, eyeOf, overview, stationOf } from './stations';
import { bakedMaterial, daylight } from './baked';
import {
  beamMaterial,
  fanMaterial,
  glassMaterial,
  padMaterial,
  trailMaterial,
} from './light';
import { onePicture, paperPage, printerDisplay, projectWall } from './screens';
import { isPhone } from '../hooks/quality';

const PRISM = new THREE.Vector3(-2.31, 0.075, 0.98);
const TORCH = new THREE.Vector3(-4.5, 0.075, -0.18);
const NIGHT = new THREE.Color('#0e1020');
const DAY = new THREE.Color('#c9ced6');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const damp = THREE.MathUtils.damp;

const still = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ATLASES = ['desk', 'mat', 'left', 'right'];
const picturesOf = (look) =>
  ATLASES.map((a) => `/desk/${look}-${a}${isPhone ? '-1k' : ''}.webp`);

const withMeshopt = (loader) => loader.setMeshoptDecoder(MeshoptDecoder);

function Desk({ cards, picked, active, hovered, onHover, onPick, day, onDay }) {
  const gltf = useLoader(GLTFLoader, '/desk/desk.glb', withMeshopt);
  const nights = useLoader(THREE.TextureLoader, picturesOf('night'));
  const days = useLoader(THREE.TextureLoader, picturesOf('day'));
  const gl = useThree((s) => s.gl);

  const parts = useMemo(() => {
    [...nights, ...days].forEach((t) => {
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = isPhone ? 4 : 8;
    });
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const glow = {};
    const screens = {
      wall: projectWall([...cards.tools, ...cards.lab]),
      one: onePicture(1024, 640),
      photo: onePicture(1024, 740),
      paper: paperPage(),
      printer: printerDisplay(),
    };
    const flat = (map) =>
      new THREE.MeshBasicMaterial({ map, toneMapped: false });
    const live = {
      screen_laptop: flat(screens.wall),
      screen_photo: flat(screens.photo),
      screen_paper: flat(screens.paper),
      screen_printer: flat(screens.printer),
    };
    const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
    root.traverse((o) => {
      if (!o.isMesh) return;
      const names = [];
      o.traverseAncestors((a) => names.push(a.name));
      const own = [o.name, ...names].find((n) => live[n]);
      if (own) {
        o.material = live[own];
        return;
      }
      const station = STATIONS.find(
        (s) => o.name === s.object || names.includes(s.object)
      );
      const key = station?.id || 'rest';
      glow[key] ||= { value: 0 };
      // The export names each material "<atlas>_<finish>"
      const [atlas, finish] = o.material.name.split('_');
      const i = ATLASES.indexOf(atlas);
      o.material = bakedMaterial(finish, nights[i], days[i], glow[key]);
      if (names.includes('robot') || o.name.startsWith('robot')) {
        o.material.clippingPlanes = [clip];
        o.material.side = THREE.DoubleSide;
      }
    });
    const node = (n) => root.getObjectByName(n);
    // Boxes to point at, so a pointer move tests a dozen boxes and not a hundred thousand triangles
    const boxes = STATIONS.map((s) => [s.id, s.object])
      .filter(([, n]) => node(n))
      .map(([id, n]) => {
        const b = new THREE.Box3().setFromObject(node(n));
        return {
          id,
          at: b.getCenter(new THREE.Vector3()),
          size: b.getSize(new THREE.Vector3()),
        };
      });
    const e = new THREE.Box3().setFromObject(node('electronics'));
    boxes.push({
      id: 'build',
      at: e.getCenter(new THREE.Vector3()),
      size: e.getSize(new THREE.Vector3()),
    });
    // The lamp's arm hangs in front of the photo frame, so only its head and foot take a click
    boxes.push({
      id: 'lamp',
      at: new THREE.Vector3(-3.05, 4.05, -2.9),
      size: new THREE.Vector3(1.5, 1.2, 1.5),
    });
    boxes.push({
      id: 'lamp',
      at: new THREE.Vector3(-5, 1, -3.7),
      size: new THREE.Vector3(1.4, 2, 1.4),
    });
    boxes.push({
      id: 'lab',
      at: PRISM.clone().setY(0.6),
      size: new THREE.Vector3(1.3, 1.2, 1.3),
    });
    // Packing the model moves and scales its nodes, so what moves does so from where it was found
    const rest = Object.fromEntries(
      ['gantry', 'head', 'sprout'].map((n) => [
        n,
        { at: node(n).position.clone(), scale: node(n).scale.clone() },
      ])
    );
    return { root, glow, screens, live, clip, boxes, node, rest };
  }, [gltf, nights, days, cards]);

  const { root, glow, screens, live, clip, boxes, node, rest } = parts;
  const move = useRef({ gantry: 0, head: 0, sprout: 1 });

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  // The page's fonts arrive after the first paint; the notebook is set in them
  useEffect(() => {
    const paint = () => screens.paper.list(cards.research);
    paint();
    screens.photo.show(cards.impact.find((d) => d.projectImage));
    document.fonts?.ready.then(paint);
  }, [screens, cards]);

  // The card picked in the panel shows on the object itself
  useEffect(() => {
    const laptop = live.screen_laptop;
    if (active === 'code' && picked) {
      screens.one.show(picked);
      laptop.map = screens.one;
    } else laptop.map = screens.wall;
    if (active === 'research' && picked) screens.paper.show(picked);
    else screens.paper.list(cards.research);
    if (active === 'impact' && picked) screens.photo.show(picked, '#d9e04a');
  }, [active, picked, live, screens, cards]);

  const print = useRef({ start: null });
  useEffect(() => {
    print.current.start = active === 'build' && !still() ? 'now' : null;
  }, [active]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    daylight.value = damp(daylight.value, day ? 1 : 0, 3.2, dt);
    for (const s of STATIONS) {
      if (glow[s.id])
        glow[s.id].value = damp(
          glow[s.id].value,
          hovered === s.id && active !== s.id ? 1 : 0,
          9,
          dt
        );
    }
    // Pages and prints are lit by the room; the laptop lights itself
    const lit = 0.62 + 0.3 * daylight.value;
    live.screen_paper.color.setRGB(lit, lit * 0.95, lit * 0.88);
    live.screen_photo.color.setScalar(0.72 + 0.24 * daylight.value);
    if (!still()) screens.wall.offset.y = t * 0.012;
    const wall = live.screen_laptop.map === screens.wall;
    if (wall)
      screens.wall.repeat.y =
        (1024 * 0.625) / (screens.wall.image.height || 1300);

    // Printing Centi-seed: it grows layer by layer under the head, then the head parks
    const p = print.current;
    if (p.start === 'now') p.start = t + 1.1;
    const k =
      p.start === null ? 1 : THREE.MathUtils.clamp((t - p.start) / 9, 0, 1);
    const bed = 0.72;
    const top = bed + 0.86 * k;
    const done = k >= 1;
    const m = move.current;
    clip.constant = done ? 10 : top;
    // The nozzle hangs 0.4 under the gantry, which parks at 2.55
    m.gantry = damp(m.gantry, done ? 0 : top + 0.42 - 2.55, 7, dt);
    m.head = damp(m.head, done ? 0 : Math.sin(t * 7) * 0.42, 12, dt);
    m.sprout = damp(m.sprout, done ? 1 : 0.001, done ? 5 : 20, dt);
    node('gantry').position.y = rest.gantry.at.y + m.gantry;
    node('head').position.x = rest.head.at.x + m.head;
    node('sprout').scale.copy(rest.sprout.scale).multiplyScalar(m.sprout);
    screens.printer.show(k);
  });

  return (
    <>
      <primitive object={root} />
      {boxes.map((b, i) => (
        <mesh
          key={i}
          position={b.at}
          visible={false}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(b.id);
          }}
          onPointerOut={() => onHover(null)}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta > 6) return; // the end of a drag
            if (b.id === 'lamp') onDay();
            else onPick(b.id);
          }}
        >
          <boxGeometry
            args={[b.size.x + 0.15, b.size.y + 0.15, b.size.z + 0.15]}
          />
        </mesh>
      ))}
    </>
  );
}

/** The torch's beam, the prism, and the rainbow whose bands are the stations' colours. */
function PrismLight({ active, hovered }) {
  const { fan, beam, glass, tri, edges } = useMemo(() => {
    const tri = new THREE.CylinderGeometry(0.72, 0.72, 1.05, 3).toNonIndexed();
    tri.computeVertexNormals(); // flat faces
    tri.rotateY(Math.PI); // a flat side to the visitor
    return {
      fan: fanMaterial(STATIONS.map((s) => s.color)),
      beam: beamMaterial(),
      glass: glassMaterial(),
      tri,
      edges: new THREE.EdgesGeometry(tri, 20),
    };
  }, []);
  const band = useRef(0);
  const group = useRef();

  useFrame(({ clock }, dt) => {
    const id = hovered && hovered !== 'lamp' ? hovered : active;
    const i = STATIONS.findIndex((s) => s.id === id);
    if (i >= 0) fan.uniforms.uBand.value = i;
    band.current = damp(band.current, i >= 0 ? 1 : 0, 6, dt);
    fan.uniforms.uFocus.value = band.current;
    fan.uniforms.uTime.value = clock.elapsedTime;
    fan.uniforms.uDay.value = daylight.value;
    beam.uniforms.uDay.value = daylight.value;
    glass.uniforms.uDay.value = daylight.value;
    glass.uniforms.uTime.value = still() ? 0 : clock.elapsedTime;
    if (group.current && active === 'lab' && !still())
      group.current.rotation.y = damp(
        group.current.rotation.y,
        Math.sin(clock.elapsedTime * 0.5) * 0.22,
        3,
        dt
      );
  });

  const length = PRISM.distanceTo(TORCH);
  const mid = PRISM.clone().add(TORCH).multiplyScalar(0.5);
  const turn = -Math.atan2(PRISM.z - TORCH.z, PRISM.x - TORCH.x);
  return (
    <>
      <mesh
        position={[mid.x, 0.086, mid.z]}
        rotation={[-Math.PI / 2, 0, turn]}
        material={beam}
      >
        <planeGeometry args={[length, 0.3]} />
      </mesh>
      <mesh
        position={[PRISM.x + 5, 0.084, PRISM.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={fan}
      >
        <planeGeometry args={[10, 7]} />
      </mesh>
      <group ref={group} position={[PRISM.x, 0.6, PRISM.z]}>
        <mesh geometry={tri} material={glass} renderOrder={2} />
        <lineSegments geometry={edges} renderOrder={4}>
          <lineBasicMaterial
            color="#e8efff"
            transparent
            opacity={0.8}
            toneMapped={false}
          />
        </lineSegments>
      </group>
    </>
  );
}

const baseOf = (id) => {
  const s = stationOf(id);
  if (!s) return PRISM;
  if (id === 'lab') return PRISM;
  return new THREE.Vector3(s.view.target[0], 0.09, s.view.target[2]);
};

/** A line of light along the desk: from the prism to what you point at, and from one station to the next. */
function Trail({ active, hovered }) {
  const N = 48;
  const mesh = useRef();
  const run = useRef({ t: 1, fade: 0, from: null, to: null, last: null });
  const material = useMemo(trailMaterial, []);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)
    );
    const uv = [];
    const index = [];
    for (let i = 0; i <= N; i++) {
      uv.push(i / N, 0, i / N, 1);
      if (i < N)
        index.push(
          i * 2,
          i * 2 + 1,
          i * 2 + 2,
          i * 2 + 1,
          i * 2 + 3,
          i * 2 + 2
        );
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
  }, []);

  const lay = (from, to, a, b) => {
    const p = geometry.attributes.position;
    const bend = new THREE.Vector3(
      (from.x + to.x) / 2,
      0,
      Math.max(from.z, to.z) + 0.6
    );
    const at = new THREE.Vector3();
    const side = new THREE.Vector3();
    const curve = new THREE.QuadraticBezierCurve3(from, bend, to);
    for (let i = 0; i <= N; i++) {
      curve.getPoint(i / N, at);
      curve.getTangent(i / N, side);
      side.set(-side.z, 0, side.x).normalize().multiplyScalar(0.16);
      p.setXYZ(i * 2, at.x + side.x, 0.092, at.z + side.z);
      p.setXYZ(i * 2 + 1, at.x - side.x, 0.092, at.z - side.z);
    }
    p.needsUpdate = true;
    material.uniforms.uFrom.value.set(a);
    material.uniforms.uTo.value.set(b);
  };

  useFrame((_, dt) => {
    const r = run.current;
    const target = active || (hovered !== 'lamp' && hovered) || null;
    if (target !== r.to) {
      const from = active && r.last ? r.last : 'prism';
      if (target && from !== target && target !== 'lab') {
        const s = stationOf(target);
        lay(
          baseOf(from),
          baseOf(target),
          from === 'prism' ? '#ffffff' : stationOf(from).color,
          s.color
        );
        r.t = 0;
        r.fade = 1;
      }
      r.to = target;
    }
    r.last = active;
    r.t = Math.min(1.35, r.t + dt * (active ? 0.9 : 2.2));
    // It stays while you point at something, and fades once you have arrived
    if (!target || (active && r.t >= 1.3)) r.fade = damp(r.fade, 0, 4, dt);
    material.uniforms.uHead.value = still() ? 1.35 : r.t;
    material.uniforms.uFade.value = r.fade * (1 - daylight.value * 0.35);
    mesh.current.visible = r.fade > 0.01;
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      frustumCulled={false}
    />
  );
}

/** A pool of the station's colour under what you point at, with rings spreading from where you are. */
function Pads({ active, hovered }) {
  const pads = useMemo(
    () =>
      STATIONS.map((s) => ({
        s,
        m: padMaterial(s.color),
        at: baseOf(s.id),
        size:
          { printer: 7, laptop: 7, car: 6, notebook: 5.4, prism: 3 }[
            s.object
          ] || 4.2,
      })),
    []
  );
  useFrame(({ clock }, dt) => {
    pads.forEach(({ s, m }) => {
      const on = active === s.id ? 1 : hovered === s.id ? 0.85 : 0;
      m.uniforms.uOn.value = damp(m.uniforms.uOn.value, on, 6, dt);
      m.uniforms.uRings.value = damp(
        m.uniforms.uRings.value,
        active === s.id && !still() ? 1 : 0,
        4,
        dt
      );
      m.uniforms.uTime.value = clock.elapsedTime;
      m.uniforms.uDay.value = daylight.value;
    });
  });
  return pads.map(({ s, m, at, size }) => (
    <mesh
      key={s.id}
      position={[at.x, 0.089, at.z]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={m}
    >
      <planeGeometry args={[size, size]} />
    </mesh>
  ));
}

/** Moves the camera between stations, sways it with the pointer, and keeps the subject clear of the panel. */
function Rig({ active, panel, labels }) {
  const { camera, size, scene, gl } = useThree();
  const go = useRef(null);
  const now = useRef(null);
  const shift = useRef({ x: 0, y: 0 });
  const look = useRef({ x: 0, y: 0, drag: 0, from: null });

  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pm.dispose();
    return () => env.dispose();
  }, [gl, scene]);

  useEffect(() => {
    const view = active
      ? stationOf(active).view
      : overview(size.width / size.height);
    // A narrow window sees less to each side, so stand further back
    const back = active
      ? Math.max(1, Math.min(1.5, 1.02 / (size.width / size.height)))
      : 1;
    const to = {
      eye: new THREE.Vector3(
        ...eyeOf({ ...view, distance: view.distance * back })
      ),
      target: new THREE.Vector3(...view.target),
    };
    look.current.drag = 0;
    if (!now.current || still()) {
      now.current = { eye: to.eye.clone(), target: to.target.clone() };
      go.current = null;
      return;
    }
    const from = {
      eye: now.current.eye.clone(),
      target: now.current.target.clone(),
    };
    const far = from.eye.distanceTo(to.eye);
    go.current = {
      from,
      to,
      t: 0,
      time: THREE.MathUtils.clamp(0.75 + far * 0.055, 1, 1.9),
      lift: Math.min(far * 0.12, 2),
    };
  }, [active, size.width, size.height]);

  useEffect(() => {
    const l = look.current;
    const move = (e) => {
      if (e.pointerType === 'mouse') {
        l.x = (e.clientX / window.innerWidth) * 2 - 1;
        l.y = (e.clientY / window.innerHeight) * 2 - 1;
      }
      if (l.from !== null)
        l.drag = THREE.MathUtils.clamp(
          l.start + (l.from - e.clientX) * 0.004,
          -0.6,
          0.6
        );
    };
    const down = (e) => {
      l.from = e.clientX;
      l.start = l.drag;
    };
    const up = () => {
      l.from = null;
    };
    const el = gl.domElement;
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [gl]);

  const v = useMemo(() => new THREE.Vector3(), []);
  const at = useMemo(() => new THREE.Vector3(), []);
  const sway = useRef({ a: 0, b: 0 });
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const g = go.current;
    const n = now.current;
    if (!n) return; // the first frame can come before the effect that places the camera
    if (g) {
      g.t = Math.min(1, g.t + dt / g.time);
      const k = ease(g.t);
      n.eye.lerpVectors(g.from.eye, g.to.eye, k);
      n.eye.y += Math.sin(Math.PI * k) * g.lift;
      n.target.lerpVectors(g.from.target, g.to.target, k);
      if (g.t >= 1) go.current = null;
    }
    const l = look.current;
    const calm = still() ? 0 : 1;
    sway.current.a = damp(sway.current.a, l.drag + l.x * 0.07 * calm, 5, dt);
    sway.current.b = damp(sway.current.b, -l.y * 0.035 * calm, 5, dt);
    v.copy(n.eye).sub(n.target);
    // On a tall window the whole desk doesn't fit, so a drag slides along it; elsewhere it turns the view
    const slides = !active && size.width / size.height < 0.8;
    if (!slides) v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, sway.current.a);
    v.y += v.length() * sway.current.b;
    at.copy(n.target);
    if (slides) at.x += sway.current.a * 9;
    camera.position.copy(at).add(v);
    camera.lookAt(at);

    // Slide the picture so the subject sits in the middle of what the panel leaves free
    const s = shift.current;
    s.x = damp(s.x, panel.x, 4.5, dt);
    s.y = damp(s.y, panel.y, 4.5, dt);
    camera.setViewOffset(
      size.width,
      size.height,
      s.x / 2,
      s.y / 2,
      size.width,
      size.height
    );

    scene.environmentIntensity = 0.16 + 0.3 * daylight.value;
    scene.background?.copy(NIGHT).lerp(DAY, daylight.value);

    camera.updateMatrixWorld();
    for (const [id, el] of Object.entries(labels.current)) {
      const st = stationOf(id);
      if (!el || !st) continue;
      v.set(...LABEL_AT[id]).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
    }
  });
  return null;
}

// Where each name floats, just over its object
const LABEL_AT = {
  work: [-5.0, 2.05, 2.85],
  talks: [-7.75, 2.75, 0.9],
  invention: [-7.35, 3.25, -2.35],
  impact: [-2.75, 1.85, -3.75],
  code: [0, 2.85, -2.9],
  honors: [3.15, 2.15, -4.0],
  build: [6.3, 5.55, -2.6],
  research: [1.5, 0.45, 2.35],
  lab: [-2.31, 1.5, 0.98],
};

function Ready({ onReady }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 3) onReady();
  });
  return null;
}

export default function World(props) {
  const { active, hovered, panel, labels, onReady } = props;
  return (
    <Canvas
      flat
      dpr={[1, isPhone ? 1.75 : 2]}
      camera={{ fov: 28, near: 0.5, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ scene }) => {
        scene.background = NIGHT.clone();
      }}
      onPointerMissed={props.onMiss}
    >
      <Desk {...props} />
      <PrismLight active={active} hovered={hovered} />
      <Pads active={active} hovered={hovered} />
      <Trail active={active} hovered={hovered} />
      <Rig active={active} panel={panel} labels={labels} />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
