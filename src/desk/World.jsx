// The 3D side of the desk: the baked model, what each object does (stages/), the prism's light, and the
// camera's travel.
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FOV, STATIONS, fit, overview, stationOf, towards } from './stations';
import { itemsOf } from './items';
import { daylight } from './baked';
import { picturesOf, prepare } from './model';
import {
  beamMaterial,
  fanMaterial,
  glassMaterial,
  padMaterial,
  trailMaterial,
} from './light';
import { damp, near, still } from './stages/shared';
import { Laptop } from './stages/Laptop';
import { Road } from './stages/Road';
import { Headphones } from './stages/Headphones';
import { Frame } from './stages/Frame';
import { Notebook } from './stages/Notebook';
import { Printer } from './stages/Printer';
import { LabSlides, Medals, PRISM as PRISM_AT, Passes } from './stages/runs';
import { isPhone } from '../hooks/quality';

const PRISM = new THREE.Vector3(...PRISM_AT);
const TORCH = new THREE.Vector3(-4.5, 0.075, -0.18);
const NIGHT = new THREE.Color('#0e1020');
const DAY = new THREE.Color('#c9ced6');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const withMeshopt = (loader) => loader.setMeshoptDecoder(MeshoptDecoder);
const WALL = [...itemsOf('code'), ...itemsOf('lab')].map((x) => x.card);

const STAGES = {
  work: Road,
  talks: Passes,
  invention: Headphones,
  impact: Frame,
  code: Laptop,
  honors: Medals,
  build: Printer,
  research: Notebook,
  lab: LabSlides,
};

// Boxes to point at, so a pointer move tests a dozen boxes and not a hundred thousand triangles:
// [station, middle, size]. The lamp's arm hangs over the photo frame, so only its head and foot count.
const BOXES = [
  ['work', [-5.4, 0.95, 5], [3.4, 1.9, 1.9]],
  ['talks', [-5.4, 1.25, 1.85], [1.5, 2.5, 1.5]],
  ['invention', [-7.35, 1.5, -2.35], [2.4, 3, 1.6]],
  ['impact', [-3.2, 0.8, -3.85], [2.1, 1.7, 1]],
  ['code', [0, 1.2, -1.5], [3.9, 2.4, 2.9]],
  ['honors', [3.15, 0.95, -4], [1.7, 1.9, 1.1]],
  ['build', [6.15, 2.4, -2.35], [3.7, 4.8, 3.6]],
  ['build', [5.2, 0.35, 2.8], [2.9, 0.7, 2.1]],
  ['research', [1.5, 0.25, 2.45], [2.5, 0.5, 3.2]],
  ['lab', [PRISM.x, 0.6, PRISM.z], [1.45, 1.35, 1.45]],
  ['lamp', [-3.4, 4.1, -3], [1.5, 1.3, 1.5]],
  ['lamp', [-5.2, 1, -3.8], [1.4, 2, 1.4]],
];

function Desk({
  active,
  index,
  onIndex,
  hovered,
  onHover,
  onPick,
  onDay,
  day,
  follow,
}) {
  const gltf = useLoader(GLTFLoader, '/desk/desk.glb', withMeshopt);
  const nights = useLoader(THREE.TextureLoader, picturesOf('night', isPhone));
  const days = useLoader(THREE.TextureLoader, picturesOf('day', isPhone));
  const gl = useThree((s) => s.gl);
  const model = useMemo(
    () => prepare(gltf, nights, days, isPhone ? 4 : 8),
    [gltf, nights, days]
  );

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  useFrame((_, dt) => {
    daylight.value = damp(daylight.value, day ? 1 : 0, 3.2, dt);
    for (const s of STATIONS)
      if (model.glow[s.id])
        model.glow[s.id].value = damp(
          model.glow[s.id].value,
          hovered === s.id && active !== s.id ? 1 : 0,
          9,
          dt
        );
  });

  return (
    <>
      <primitive object={model.root} />
      {STATIONS.map((s) => {
        const Stage = STAGES[s.id];
        return (
          <Stage
            key={s.id}
            on={active === s.id}
            items={itemsOf(s.id)}
            index={active === s.id ? index : 0}
            onIndex={onIndex}
            model={model}
            hue={s.color}
            wall={WALL}
            follow={follow}
            away={active === 'talks'}
          />
        );
      })}
      {BOXES.map(([id, at, size], i) =>
        id === active ? null : (
          <mesh
            key={i}
            position={at}
            visible={false}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(id);
            }}
            onPointerOut={() => onHover(null)}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta > 6) return; // the end of a drag
              if (id === 'lamp') onDay();
              else onPick(id);
            }}
          >
            <boxGeometry args={size} />
          </mesh>
        )
      )}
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

// Where each object stands on the desk
const baseOf = (id) => {
  const box = id !== 'lab' && BOXES.find((b) => b[0] === id);
  return box ? new THREE.Vector3(box[1][0], 0.09, box[1][2]) : PRISM;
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

/**
 * Moves the camera between stations, sways it with the pointer, and frames the station's box in what the panel
 * leaves free. A drag at a station pulls at its items: past a little way it steps to the next (`onStep`).
 */
function Rig({ active, inset, labels, follow, onStep }) {
  const { camera, size, scene, gl } = useThree();
  const go = useRef(null);
  const now = useRef(null);
  const shift = useRef({ x: 0, y: 0 });
  const look = useRef({ x: 0, y: 0, drag: 0, pull: 0, from: null });
  const step = useRef(onStep);
  step.current = onStep;

  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pm.dispose();
    return () => env.dispose();
  }, [gl, scene]);

  const was = useRef();
  useEffect(() => {
    const view = active
      ? stationOf(active).view
      : overview(size.width / size.height);
    const target = new THREE.Vector3(...view.box[0]);
    const eye = new THREE.Vector3(...towards(view))
      .multiplyScalar(fit(view, size.width, size.height, inset))
      .add(target);
    const same = was.current === active;
    was.current = active;
    if (!same) look.current.drag = 0;
    if (!now.current || still()) {
      now.current = { eye, target };
      go.current = null;
      return;
    }
    const from = {
      eye: now.current.eye.clone(),
      target: now.current.target.clone(),
    };
    const far = from.eye.distanceTo(eye);
    if (far < 0.01) return;
    go.current = {
      from,
      to: { eye, target },
      t: 0,
      // A change of the panel's size is a small correction; a change of station is a flight
      time: same ? 0.6 : THREE.MathUtils.clamp(0.75 + far * 0.055, 1, 1.9),
      lift: same ? 0 : Math.min(far * 0.12, 2),
    };
  }, [active, size.width, size.height, inset]);

  useEffect(() => {
    const l = look.current;
    const move = (e) => {
      if (e.pointerType === 'mouse') {
        l.x = (e.clientX / window.innerWidth) * 2 - 1;
        l.y = (e.clientY / window.innerHeight) * 2 - 1;
      }
      if (l.from === null) return;
      if (was.current) {
        l.pull = e.clientX - l.from;
        // Each stretch of the drag is one item, so a long drag runs through several
        const reach = l.took ? 90 : 46;
        if (Math.abs(l.pull) > reach) {
          step.current(l.pull < 0 ? 1 : -1, true);
          l.from = e.clientX;
          l.pull = 0;
          l.took = true;
        }
      } else
        l.drag = THREE.MathUtils.clamp(
          l.start + (l.from - e.clientX) * 0.004,
          -0.6,
          0.6
        );
    };
    const down = (e) => {
      l.from = e.clientX;
      l.start = l.drag;
      l.took = false;
    };
    const up = () => {
      l.from = null;
      l.pull = 0;
    };
    let rolled = 0;
    let rest = 0;
    const wheel = (e) => {
      if (!was.current) return;
      const now = performance.now();
      if (now - rest > 260) rolled = 0;
      rest = now;
      rolled += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(rolled) < 60) return;
      step.current(rolled > 0 ? 1 : -1, true);
      rolled = 0;
    };
    const el = gl.domElement;
    el.addEventListener('pointerdown', down);
    el.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [gl]);

  const v = useMemo(() => new THREE.Vector3(), []);
  const at = useMemo(() => new THREE.Vector3(), []);
  const sway = useRef({ a: 0, b: 0, ride: 0 });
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
    const w = sway.current;
    w.a = damp(w.a, l.drag - l.pull * 0.0016 + l.x * 0.05 * calm, 6, dt);
    w.b = damp(w.b, -l.y * 0.03 * calm, 5, dt);
    w.ride = still()
      ? follow.current
      : damp(w.ride, active === 'work' ? follow.current : 0, 5, dt);
    v.copy(n.eye).sub(n.target);
    // On a tall window the whole desk doesn't fit, so a drag slides along it; elsewhere it turns the view
    const slides = !active && size.width / size.height < 0.8;
    if (!slides) v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, w.a);
    v.y += v.length() * w.b;
    at.copy(n.target);
    at.x += w.ride + (slides ? w.a * 9 : 0);
    camera.position.copy(at).add(v);
    camera.lookAt(at);

    // Slide the picture so the subject sits in the middle of what the panel leaves free
    const s = shift.current;
    s.x = near(s.x, (inset.right - inset.left) / 2, 4.5, dt);
    s.y = near(s.y, (inset.bottom - inset.top) / 2, 4.5, dt);
    camera.setViewOffset(
      size.width,
      size.height,
      s.x,
      s.y,
      size.width,
      size.height
    );

    scene.environmentIntensity = 0.16 + 0.3 * daylight.value;
    scene.background?.copy(NIGHT).lerp(DAY, daylight.value);

    camera.updateMatrixWorld();
    for (const [id, el] of Object.entries(labels.current)) {
      if (!el || !LABEL_AT[id]) continue;
      v.set(...LABEL_AT[id]).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
    }
  });
  return null;
}

// Where each name floats, just over its object
const LABEL_AT = {
  work: [-5.4, 1.95, 5],
  talks: [-5.4, 2.6, 1.85],
  invention: [-7.35, 3.25, -2.35],
  impact: [-3.2, 1.8, -3.85],
  code: [0, 2.85, -2.9],
  honors: [3.15, 2.15, -4.0],
  build: [6.3, 5.55, -2.6],
  research: [1.45, 0.5, 2.45],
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
  const { active, hovered, inset, labels, onReady, onStep } = props;
  const follow = useRef(0); // how far along its road the car has gone
  return (
    <Canvas
      flat
      dpr={[1, isPhone ? 1.75 : 2]}
      camera={{ fov: FOV, near: 0.5, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ scene }) => {
        scene.background = NIGHT.clone();
      }}
    >
      <Desk {...props} follow={follow} />
      <PrismLight active={active} hovered={hovered} />
      <Pads active={active} hovered={hovered} />
      <Trail active={active} hovered={hovered} />
      <Rig {...{ active, inset, labels, follow, onStep }} />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
