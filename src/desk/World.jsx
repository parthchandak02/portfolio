// The 3D side of the desk: the baked model, what each object does (stages/), and the camera's travel.
import { use, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  FOV,
  STATIONS,
  fit,
  glanceOf,
  overview,
  stationOf,
  towards,
  viewOf,
} from './stations';
import { itemsOf } from './items';
import { FAR, daylight, reach } from './baked';
import { lightMap, prepare } from './model';
import * as boot from './boot';
import { damp, near, still } from './stages/shared';
import { Laptop } from './stages/Laptop';
import { Road } from './stages/Road';
import { Headphones } from './stages/Headphones';
import { Frame } from './stages/Frame';
import { Newspaper } from './stages/Newspaper';
import { Notebook } from './stages/Notebook';
import { Printer } from './stages/Printer';
import { Signals } from './stages/Signals';
import { Tablet } from './stages/Tablet';
import { Medals, Passes } from './stages/runs';
import { isPhone } from '../hooks/quality';

const NIGHT = new THREE.Color('#0e1020');
const DAY = new THREE.Color('#c9ced6');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const SHARP = isPhone ? 4 : 8;

// Everything the desk is made of. The downloads began long ago, in boot.js.
const opened = (async () => {
  const [file, pictures] = await Promise.all([boot.model, boot.night]);
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(file, '');
  boot.step('opened');
  return prepare(
    gltf,
    pictures.map((p) => lightMap(p, SHARP))
  );
})();

const STAGES = {
  work: Road,
  talks: Passes,
  press: Newspaper,
  invention: Headphones,
  impact: Frame,
  code: Laptop,
  honors: Medals,
  build: Printer,
  signals: Signals,
  research: Notebook,
  lab: Tablet,
};

// Boxes to point at, so a pointer move tests a dozen boxes and not a hundred thousand triangles:
// [station, middle, size]. The lamp's arm hangs over the photo frame, so only its head and foot count.
const BOXES = [
  ['work', [-5.4, 0.95, 5], [3.4, 1.9, 1.9]],
  ['talks', [-5.3, 1.25, 1.6], [1.5, 2.5, 1.5]],
  ['press', [-8, 0.15, 1.35], [2.3, 0.3, 3]],
  ['invention', [-7.35, 1.5, -2.35], [2.4, 3, 1.6]],
  ['impact', [-3.2, 0.8, -3.85], [2.1, 1.7, 1]],
  ['code', [0, 1.2, -1.5], [3.9, 2.4, 2.9]],
  ['honors', [3.15, 0.95, -4], [1.7, 1.9, 1.1]],
  ['build', [6.15, 2.4, -2.35], [3.7, 4.8, 3.6]],
  ['signals', [4.9, 0.35, 2.25], [3.2, 0.7, 2.5]],
  ['research', [1.6, 0.25, 2.4], [2.5, 0.5, 3.1]],
  ['lab', [-1.75, 0.2, 2.45], [3.5, 0.4, 2.3]],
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
  lamp,
  follow,
  pull,
}) {
  const model = use(opened);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    boot.step('placed');
  }, []);

  // The light of day follows once the desk is there, one picture a frame so that nothing stutters
  const dawn = useRef(false);
  useEffect(() => {
    if (!lamp && !boot.startsByDay) return undefined;
    let here = true;
    (async () => {
      const pictures = await boot.day();
      const maps = pictures.map((p) => lightMap(p, SHARP));
      for (const m of maps) {
        if (lamp) await new Promise(requestAnimationFrame);
        gl.initTexture(m);
      }
      if (!here) return;
      model.days.forEach((d, i) => {
        d.value = maps[i];
      });
      dawn.current = true;
    })().catch(() => {}); // then it stays night
    return () => {
      here = false;
    };
  }, [lamp, gl, model]);

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  // The lamp clicks on, once, when the desk is first seen
  const since = useRef(0);
  useFrame((_, delta) => {
    if (!lamp) return;
    since.current += Math.min(delta, 0.05);
    const t = since.current - 0.25;
    reach.value = still() ? 2 * FAR : t < 0 ? 0 : 6 + 22 * t * t + 6 * t;
    boot.light(reach.value);
  });

  useFrame((_, dt) => {
    daylight.value = damp(daylight.value, day && dawn.current ? 1 : 0, 3.2, dt);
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
            follow={follow}
            pull={pull}
            away={active === 'talks' || active === 'invention'}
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

/**
 * Moves the camera between stations, sways it with the pointer, and frames the station's box in what the panel
 * leaves free. A drag at a station pulls at its items: past a little way it steps to the next (`onStep`).
 */
function Rig({ active, glance, inset, labels, follow, pull, onStep }) {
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
    const aspect = size.width / size.height;
    const place = active || (glance && `glance ${glance}`);
    let view = overview(aspect);
    if (active) view = viewOf(stationOf(active), aspect);
    else if (glance) view = glanceOf(stationOf(glance), aspect);
    const target = new THREE.Vector3(...view.box[0]);
    const eye = new THREE.Vector3(...towards(view))
      .multiplyScalar(fit(view, size.width, size.height, inset))
      .add(target);
    const same = was.current === place;
    was.current = place;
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
      time: same
        ? 0.6
        : THREE.MathUtils.clamp(0.75 + far * 0.055, glance ? 0.7 : 1, 1.9),
      lift: same || glance ? 0 : Math.min(far * 0.12, 2),
    };
  }, [active, glance, size.width, size.height, inset]);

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
        pull.current = l.pull / reach;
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
      pull.current = 0;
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
  }, [gl, pull]);

  // Tilting a phone looks round the object, where the browser gives the tilt without asking (Android)
  useEffect(() => {
    const ask = window.DeviceOrientationEvent?.requestPermission;
    if (!isPhone || !window.DeviceOrientationEvent || ask) return undefined;
    let rest = null;
    const tilt = ({ beta, gamma }) => {
      if (beta === null || gamma === null) return;
      rest ||= { beta, gamma };
      // Whatever way it is held becomes level again after a while
      rest.beta += (beta - rest.beta) * 0.01;
      rest.gamma += (gamma - rest.gamma) * 0.01;
      const l = look.current;
      l.x = THREE.MathUtils.clamp((gamma - rest.gamma) / 14, -1.6, 1.6);
      l.y = THREE.MathUtils.clamp((beta - rest.beta) / 14, -1.6, 1.6);
    };
    window.addEventListener('deviceorientation', tilt);
    return () => window.removeEventListener('deviceorientation', tilt);
  }, []);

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
    v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, w.a);
    v.y += v.length() * w.b;
    at.copy(n.target);
    at.x += w.ride;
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

    scene.environmentIntensity =
      (0.16 + 0.3 * daylight.value) *
      THREE.MathUtils.clamp(reach.value / FAR, 0.1, 1);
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
  talks: [-5.3, 2.6, 1.6],
  press: [-8.1, 0.3, 0.2],
  invention: [-7.35, 3.25, -2.35],
  impact: [-3.2, 1.8, -3.85],
  code: [0, 2.85, -2.9],
  honors: [3.15, 2.15, -4.0],
  build: [6.3, 5.55, -2.6],
  signals: [4.9, 0.8, 1.7],
  research: [1.45, 0.45, 0.95],
  lab: [-1.85, 0.3, 1.25],
};

function Ready({ onReady }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current !== 3) return;
    boot.step('seen');
    boot.counted().then(onReady);
  });
  return null;
}

export default function World(props) {
  const { active, glance, inset, labels, onReady, onStep } = props;
  const follow = useRef(0); // how far along its road the car has gone
  const pull = useRef(0); // how far a drag has got towards the next item, -1 to 1
  return (
    <Canvas
      flat
      dpr={[1, isPhone ? 1.75 : 2]}
      onPointerMissed={props.onMiss}
      camera={{ fov: FOV, near: 0.5, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ scene }) => {
        scene.background = NIGHT.clone();
      }}
    >
      <Desk {...props} {...{ follow, pull }} />
      <Rig {...{ active, glance, inset, labels, follow, pull, onStep }} />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
