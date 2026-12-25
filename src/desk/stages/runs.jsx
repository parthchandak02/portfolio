// Three stages made of the same thing, a run of cards that flows as the index moves (Slides): passes in a
// ring round the microphone, slides coming out of the prism, and medals over the trophy.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { eventPass, labSlide, medalBack, medalFront } from '../screens';
import { ringMaterial } from '../light';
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

const MIC = [-5.4, 0.07, 1.85];

export function Passes(props) {
  const { on, hue } = props;
  const wave = useMemo(() => ringMaterial(hue), [hue]);
  const k = useRef(0);
  useFrame(({ clock }, dt) => {
    k.current = near(k.current, on ? 1 : 0, 4, dt);
    wave.uniforms.uOn.value = k.current;
    wave.uniforms.uTime.value = still() ? 0.6 : clock.elapsedTime;
  });
  return (
    <>
      <mesh position={[MIC[0], 1.95, MIC[2] - 0.2]} material={wave}>
        <planeGeometry args={[4.2, 4.2]} />
      </mesh>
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

export const PRISM = [-2.31, 0.075, 0.98];

export function LabSlides(props) {
  return (
    <Slides
      {...props}
      size={[2.34, 1.69]}
      paint={labSlide}
      layout={(d, g, t) => {
        // Next ones grow out of the prism, past ones ride off along the rainbow
        const along = d > 0 ? 2.55 - 0.95 * d : 2.55 - 2.05 * d;
        const k = d > 0 ? Math.max(0, 1 - 0.42 * d) : 1 - 0.1 * Math.min(3, -d);
        const bob = still() ? 0 : Math.sin(t * 0.9 + d * 2) * 0.035;
        g.position.set(
          PRISM[0] + along,
          0.5 + 0.86 * k + bob,
          PRISM[2] + 0.35 * k - 0.16 * Math.max(0, -d)
        );
        g.rotation.set(0, 0.1 + 0.34 * Math.max(-1, Math.min(1, d)), 0);
        g.scale.setScalar(k);
      }}
    />
  );
}

const TROPHY = [3.15, 0, -4.0];
// Turned so that the pictures on its faces stand upright
const COIN = new THREE.CylinderGeometry(1, 1, 0.13, 48).rotateY(Math.PI / 2);

function Medal({ item, i, n, index, on, onIndex, hue }) {
  const front = useTexture(() => medalFront(item), [item]);
  const back = useTexture(() => medalBack(item, hue), [item, hue]);
  const g = useRef();
  const coin = useRef();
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
  const angle = ((i + 0.5) / n - 0.5) * 2.5;
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    s.k = near(s.k, on ? 1 : 0, on ? 3.2 + (n - i) * 0.35 : 8, dt);
    s.up = near(s.up, on && i === index ? 1 : 0, 6, dt);
    s.spin = near(s.spin, i === index && on ? 1 : 0, 3.4, dt);
    const u = smooth(s.up);
    // Out of the cup into an arc; the current one comes to the front of the cup
    const bob = still() ? 0 : Math.sin(t * 1.2 + i * 1.3) * 0.03;
    const x = Math.sin(angle) * 1.72;
    const y = 1.7 + Math.cos(angle) * 1.55;
    g.current.position.set(
      TROPHY[0] + THREE.MathUtils.lerp(x * s.k, 0, u),
      THREE.MathUtils.lerp(1.5 + (y - 1.5) * s.k, 1.5, u) + bob,
      TROPHY[2] + 0.05 + 1.15 * u
    );
    g.current.scale.setScalar(
      Math.max(0.0001, s.k) * (0.235 + 0.03 * s.over + 0.5 * u)
    );
    g.current.rotation.y =
      s.spin * Math.PI * 4 + (still() ? 0 : Math.sin(t * 0.8 + i) * 0.16);
    const lit = roomLight();
    materials[1].color.setScalar(lit * (0.86 + 0.14 * u));
    materials[2].color.setScalar(lit);
  });
  return (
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
  );
}

export function Medals(props) {
  const here = useLinger(props.on);
  if (!here) return null;
  return props.items.map((item, i) => (
    <Medal
      key={item.slug}
      {...props}
      item={item}
      i={i}
      n={props.items.length}
    />
  ));
}
