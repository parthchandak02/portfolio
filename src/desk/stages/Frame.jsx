// The photo frame spins round to each picture, and the prints it has to choose from lie fanned out below it.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { framePicture, photoPrint } from '../screens';
import { blobMaterial } from '../light';
import {
  clamp,
  near,
  roomLight,
  smooth,
  still,
  useLinger,
  usePress,
  useTexture,
} from './shared';

const AT = [-3.2, 0, -3.55];
const SIZE = [0.98, 1.15];

function Print({ item, i, n, index, on, onIndex }) {
  const map = useTexture(() => photoPrint(item), [item]);
  const g = useRef();
  const face = useRef();
  const k = useRef(0);
  const up = useRef(0);
  const over = useRef(0);
  const shadow = useMemo(blobMaterial, []);
  const under = useRef();
  const press = usePress(
    () => onIndex(i),
    (e) => {
      over.current = e ? 1 : 0;
    }
  );
  const from = i - (n - 1) / 2;
  useFrame(({ clock }, dt) => {
    const time = clock.elapsedTime;
    k.current = still()
      ? on
        ? 2
        : 0
      : clamp(k.current + (on ? dt / 0.8 : -dt / 0.35), 0, 1 + i * 0.12);
    const t = smooth(clamp(k.current - i * 0.12 * (on ? 1 : 0), 0, 1));
    up.current = near(up.current, i === index ? 1 : over.current * 0.5, 8, dt);
    const u = up.current * t;
    const bob = still() ? 0 : Math.sin(time * 1.6 + i) * 0.02 * u;
    // Dealt out from under the frame into a shallow fan
    const x = (from * 0.6 - 0.3) * t;
    const z = THREE.MathUtils.lerp(-3.4, -1.95 + from * from * 0.045, t);
    g.current.position.set(
      AT[0] + x,
      0.085 + i * 0.012 + u * 0.42 + bob,
      z + u * 0.1
    );
    g.current.rotation.set(
      -Math.PI / 2 + u * 0.62,
      0,
      -from * 0.075 * t * (1 - u)
    );
    g.current.scale.setScalar(Math.max(0.0001, t) * (1 + u * 0.12));
    face.current.color.setScalar(roomLight() * (0.86 + 0.18 * u));
    under.current.position.set(AT[0] + x + u * 0.1, 0.08, z + 0.06 + u * 0.12);
    under.current.scale.setScalar(Math.max(0.0001, t) * (1 + u * 0.25));
    shadow.uniforms.uOn.value = t * (1 - u * 0.45);
  });
  return (
    <>
      <mesh
        ref={under}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shadow}
        renderOrder={1}
      >
        <planeGeometry args={[1.35, 1.5]} />
      </mesh>
      <mesh ref={g} renderOrder={2} {...press}>
        <planeGeometry args={SIZE} />
        <meshBasicMaterial
          ref={face}
          map={map}
          transparent
          alphaTest={0.4}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </>
  );
}

export function Frame({ on, items, index, onIndex, model }) {
  const here = useLinger(on);
  const frame = useMemo(() => model.pivot('photo'), [model]);
  const screen = useMemo(framePicture, []);
  const spin = useRef({ from: 0, to: 0, t: 1, next: 0, shown: 0, dir: 1 });

  useLayoutEffect(() => {
    model.live.screen_photo.map = screen;
    model.live.screen_photo.needsUpdate = true;
    screen.show(items[0]);
  }, [model, screen, items]);

  useEffect(() => {
    const s = spin.current;
    const next = on ? index : 0;
    if (next === s.next) return;
    s.dir = next > s.next ? 1 : -1;
    s.next = next;
    if (still()) {
      s.shown = next;
      screen.show(items[next]);
    } else if (s.t >= 0.25) s.t = 0;
  }, [on, index, items, screen]);

  useFrame((_, dt) => {
    const s = spin.current;
    model.live.screen_photo.color.setScalar(roomLight());
    if (s.t >= 1) return;
    s.t = Math.min(1, s.t + dt / 0.9);
    // Once its back is to us, the picture changes
    if (s.t > 0.3 && s.shown !== s.next) {
      s.shown = s.next;
      screen.show(items[s.next]);
    }
    const k = 1 - (1 - s.t) ** 3;
    frame.rotation.y = frame.userData.rest.rotation.y + s.dir * k * Math.PI * 2;
    frame.position.y =
      frame.userData.rest.position.y + Math.sin(Math.PI * s.t) * 0.3;
  });

  if (!here) return null;
  return items.map((item, i) => (
    <Print
      key={item.slug}
      {...{ item, i, index, on, onIndex }}
      n={items.length}
    />
  ));
}
