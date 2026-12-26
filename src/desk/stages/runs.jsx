// Two stages with a run of things: event passes that go round the microphone, and medals that lie in the
// trophy's cup, from which the one you are reading comes up.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { eventPass, medalBack, medalFront, trophyPlate } from '../screens';
import {
  Slides,
  clamp,
  roomLight,
  smooth,
  still,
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

// The cup (scripts/desk/models.py): its axis, its rim, and how high and how large a medal is held over it
const TROPHY = [3.15, 0, -4.0];
const RIM = 1.76;
const HIGH = 2.92;
const [SMALL, LARGE] = [0.27, 0.68];
// Turned so that the pictures on its faces stand upright
const COIN = new THREE.CylinderGeometry(1, 1, 0.13, 48)
  .rotateY(Math.PI / 2)
  .rotateX(Math.PI / 2);
const UPRIGHT = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const TOSS = { wait: 0.4, apart: 0.08, fall: 0.5 };

/** How medal `i` lies in the heap in the cup. */
const lying = (i, n) => {
  const a = i * 2.4 + 0.6;
  const out = i % 4 === 3 ? 0.05 : 0.2;
  return {
    x: Math.sin(a) * out,
    y: 1.36 + (0.36 * i) / n,
    z: Math.cos(a) * out,
    turned: new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        -0.75 - 0.35 * Math.sin(i * 5.1),
        a,
        0.4 * Math.sin(i * 3.3)
      )
    ),
  };
};

function Medal({ item, i, n, index, on, onIndex, hue }) {
  const front = useTexture(() => medalFront(item), [item]);
  const back = useTexture(() => medalBack(item, hue), [item, hue]);
  const g = useRef();
  const now = on && i === index;
  const s = useRef({ in: 0, t: 1, up: false, h: 0, over: 0 }).current;
  const spin = useMemo(() => new THREE.Quaternion(), []);
  const rest = useMemo(() => lying(i, n), [i, n]);
  // The one you are reading gives way to the next; any other comes up
  const press = usePress(
    () => onIndex(now ? (i + 1) % n : i),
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

  useFrame(({ clock }, dt) => {
    // The first time, they are all tossed into the cup, one after another
    s.in = still() ? 9 : s.in + Math.min(dt, 0.05);
    const fell = clamp((s.in - TOSS.wait - i * TOSS.apart) / TOSS.fall, 0, 1);
    const all = s.in > TOSS.wait + (n - 1) * TOSS.apart + TOSS.fall;
    // Up with a flick that slows, down as things fall; a change of mind carries on from the same height
    const up = now && all;
    if (up !== s.up) {
      s.up = up;
      s.t = up ? 1 - Math.cbrt(1 - s.h) : Math.sqrt(1 - s.h);
    }
    s.t = still()
      ? 1
      : Math.min(1, s.t + Math.min(dt, 0.05) / (up ? 1.1 : 0.6));
    s.h = up ? 1 - (1 - s.t) ** 3 : 1 - s.t * s.t;
    const time = clock.elapsedTime;
    const y = THREE.MathUtils.lerp(rest.y, HIGH, s.h) + 3 * (1 - fell * fell);
    // Through the mouth of the cup first, and only then forward and large
    const clear = smooth(clamp((y - RIM) / (HIGH - RIM), 0, 1)) * +(fell >= 1);
    const inside = 1 - smooth(clamp((y - rest.y) / (RIM - rest.y), 0, 1));
    const bob = still() ? 0 : Math.sin(time * 1.2) * 0.025 * clear;
    g.current.visible = fell > 0;
    g.current.position.set(
      TROPHY[0] + rest.x * Math.max(inside, fell < 1 ? 0.5 : 0),
      y + bob,
      TROPHY[2] + rest.z * inside + 0.3 * clear
    );
    g.current.scale.setScalar(
      THREE.MathUtils.lerp(SMALL, LARGE, clear) * (1 + 0.05 * s.over)
    );
    const angle = s.h * Math.PI * 4 + (1 - fell) * 7;
    const sway = still() ? 0 : Math.sin(time * 0.8) * 0.16 * clear;
    g.current.quaternion
      .slerpQuaternions(rest.turned, UPRIGHT, smooth(s.h))
      .premultiply(spin.setFromAxisAngle(UP, angle + sway));
    const lit = roomLight();
    materials[1].color.setScalar(lit * (0.8 + 0.2 * clear + 0.15 * s.over));
    materials[2].color.setScalar(lit);
  });
  return (
    <mesh
      ref={g}
      geometry={COIN}
      material={materials}
      visible={false}
      {...press}
    />
  );
}

/** The plate on the trophy's foot: it names the award whose medal is up. */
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
  const { on, items, index } = props;
  // Once tossed in, they stay in the cup
  const seen = useRef(false);
  seen.current ||= on;
  return (
    <>
      <Plate item={items[on ? index : 0]} />
      {(seen.current ? items : []).map((item, i) => (
        <Medal key={item.slug} {...props} item={item} i={i} n={items.length} />
      ))}
    </>
  );
}
