// Two stages with a run of things that flows as the index moves: event passes round the microphone, and medals
// on the wall over the trophy, each with its name.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { daylight } from '../baked';
import {
  eventPass,
  medalBack,
  medalFront,
  medalName,
  trophyPlate,
} from '../screens';
import {
  Slides,
  near,
  roomLight,
  smooth,
  still,
  useLinger,
  usePress,
  useTexture,
} from './shared';

const MIC = [-5.3, 0.07, 1.6];

export function Passes(props) {
  const { on, hue } = props;
  return (
    <>
      <Slides
        {...props}
        size={[1.32, 1.76]}
        paint={(item) => eventPass(item, hue)}
        layout={(d, g, t) => {
          // Round the microphone: the current one in front, the others off to the sides and behind
          const a = Math.sign(d) * Math.min(Math.abs(d) * 0.78, 2.6);
          const sway = still() ? 0 : Math.sin(t * 1.1 + d * 1.7) * 0.05;
          g.position.set(
            MIC[0] + 0.25 + Math.sin(a) * 1.95,
            1.16 + 0.1 * Math.abs(Math.sin(a)) + sway * 0.4,
            MIC[2] + Math.cos(a) * 1.75
          );
          g.rotation.set(0, a * 0.62 + 0.12, sway);
          g.scale.setScalar(1 - 0.12 * Math.min(2, Math.abs(d)));
        }}
      />
    </>
  );
}

const TROPHY = [3.15, 0, -4.0];
// Turned so that the pictures on its faces stand upright
const COIN = new THREE.CylinderGeometry(1, 1, 0.13, 48).rotateY(Math.PI / 2);

// The medals hang in rows of three, each over its name. A phone has room at the sides, so its names are larger,
// and the wall sits left of the printer (`shift`).
const COLUMNS = 3;
const WIDE = {
  across: 1.06,
  down: 0.85,
  lowest: 2.84,
  coin: 0.225,
  words: 1,
  shift: 0,
};
const TALL = {
  across: 1.5,
  down: 1,
  lowest: 3.16,
  coin: 0.25,
  words: 1.42,
  shift: -0.44,
};
const PAPER = new THREE.Color('#e9e7e1');
const INK = new THREE.Color('#1c202c');

function Medal({ item, i, n, index, on, onIndex, hue }) {
  const front = useTexture(() => medalFront(item), [item]);
  const back = useTexture(() => medalBack(item, hue), [item, hue]);
  const words = useTexture(() => medalName(item), [item]);
  const g = useRef();
  const coin = useRef();
  const name = useRef();
  const s = useRef({ k: 0, up: 0, spin: 0, over: 0 }).current;
  const press = usePress(
    () => onIndex(i),
    (e) => {
      s.over = e ? 1 : 0;
    }
  );
  const materials = useMemo(
    () => [
      new THREE.MeshStandardMaterial({
        color: '#c99a3e',
        emissive: '#6a4a14',
        metalness: 1,
        roughness: 0.3,
      }),
      new THREE.MeshBasicMaterial({ map: front, toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: back, toneMapped: false }),
    ],
    [front, back]
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  const row = Math.floor(i / COLUMNS);
  const wall = useThree(({ size }) =>
    size.width / size.height < 0.8 ? TALL : WIDE
  );
  const x = ((i % COLUMNS) - (COLUMNS - 1) / 2) * wall.across + wall.shift;
  const y = wall.lowest + (Math.ceil(n / COLUMNS) - 1 - row) * wall.down;
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    s.k = near(s.k, on ? 1 : 0, on ? 3.2 + (n - i) * 0.35 : 8, dt);
    s.up = near(s.up, on && i === index ? 1 : 0, 6, dt);
    s.spin = near(s.spin, i === index && on ? 1 : 0, 3.4, dt);
    const u = smooth(s.up);
    // Out of the cup and up on to the wall; the current one comes to the front of the cup
    const bob = still() ? 0 : Math.sin(t * 1.2 + i * 1.3) * 0.03 * u;
    g.current.position.set(
      TROPHY[0] + THREE.MathUtils.lerp(x * s.k, 0, u),
      THREE.MathUtils.lerp(1.5 + (y - 1.5) * s.k, 1.5, u) + bob,
      TROPHY[2] + 0.05 + 1.15 * u
    );
    g.current.scale.setScalar(
      Math.max(0.0001, s.k) *
        (wall.coin + 0.025 * s.over + (0.735 - wall.coin) * u)
    );
    g.current.rotation.y =
      s.spin * Math.PI * 4 + (still() ? 0 : Math.sin(t * 0.8 + i) * 0.14);
    const lit = roomLight();
    materials[1].color.setScalar(lit * (0.86 + 0.14 * u));
    materials[2].color.setScalar(lit);
    // The name stays on the wall, a little brighter while its medal is away at the front
    name.current.material.opacity =
      s.k * s.k * (0.78 + 0.22 * Math.max(s.over, u));
    name.current.material.color.lerpColors(PAPER, INK, daylight.value);
  });
  return (
    <>
      <mesh
        ref={name}
        position={[
          TROPHY[0] + x,
          y - wall.coin - 0.02 - wall.words / 6,
          TROPHY[2] + 0.05,
        ]}
        {...press}
      >
        <planeGeometry args={[wall.words, wall.words / 3]} />
        <meshBasicMaterial
          map={words}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={g}>
        <mesh
          ref={coin}
          rotation={[Math.PI / 2, 0, 0]}
          material={materials}
          {...press}
        >
          <primitive object={COIN} attach="geometry" />
        </mesh>
      </group>
    </>
  );
}

/** The plate on the trophy's foot: it names the award whose medal is at the front. */
function Plate({ item }) {
  const map = useTexture(() => trophyPlate(item), [item]);
  const face = useRef();
  useFrame(() => face.current.color.setScalar(roomLight()));
  return (
    <group position={TROPHY} rotation={[0, (-8 * Math.PI) / 180, 0]}>
      <mesh position={[0, 0.18, 0.53]}>
        <planeGeometry args={[0.92, 0.26]} />
        <meshBasicMaterial
          ref={face}
          map={map}
          transparent
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function Medals(props) {
  const here = useLinger(props.on);
  return (
    <>
      <Plate item={props.items[props.on ? props.index : 0]} />
      {(here ? props.items : []).map((item, i) => (
        <Medal
          key={item.slug}
          {...props}
          item={item}
          i={i}
          n={props.items.length}
        />
      ))}
    </>
  );
}
