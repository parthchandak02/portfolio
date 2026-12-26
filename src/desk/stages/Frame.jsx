// The photo frame is picked up and held in front of the visitor, and the photos slide through it one by one.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { photoStrip } from '../screens';
import { blobMaterial } from '../light';
import { clamp, near, roomLight, smooth, still, usePress } from './shared';

// Where it stands (scripts/desk/models.py), and where it is held
const AT = [-3.2, 0, -3.85];
const TURN = (8 * Math.PI) / 180;
const HELD = [-3.2, 1.0, -2];

export function Frame({ on, items, index, onIndex, model, pull }) {
  const frame = useMemo(
    () => model.pivot('photo', { at: AT, turn: TURN }),
    [model]
  );
  const strip = useMemo(() => photoStrip(items), [items]);
  const shadow = useMemo(blobMaterial, []);
  const under = useRef();
  const s = useRef({ up: 0, at: 0, swing: 0 }).current;
  const press = usePress(() => onIndex((index + 1) % items.length));

  useLayoutEffect(() => {
    model.live.screen_photo.map = strip;
    model.live.screen_photo.needsUpdate = true;
    return () => strip.dispose();
  }, [model, strip]);

  useFrame(({ clock }, dt) => {
    model.live.screen_photo.color.setScalar(roomLight());
    s.up = still() ? +on : clamp(s.up + (on ? dt / 1.1 : -dt / 0.9), 0, 1);
    const k = smooth(s.up);
    // The photos follow a finger before they move on
    const last = items.length - 1;
    const to = on ? clamp(index - pull.current * 0.35, -0.12, last + 0.12) : 0;
    const was = s.at;
    s.at = near(s.at, to, 5.5, dt);
    if (Math.abs(s.at - to) < 0.0008) s.at = to;
    strip.show(s.at);
    // It leans into the move a little, as a thing held in the hand does
    const speed = still()
      ? 0
      : clamp((s.at - was) / Math.max(dt, 0.008), -3, 3);
    s.swing = near(s.swing, speed * 0.05, 7, dt);
    const time = clock.elapsedTime;
    const bob = still() ? 0 : k;
    frame.position.set(
      AT[0] + (HELD[0] - AT[0]) * k,
      HELD[1] * k + Math.sin(time * 1.1) * 0.018 * bob,
      AT[2] + (HELD[2] - AT[2]) * k
    );
    frame.rotation.set(
      Math.sin(time * 0.8) * 0.008 * bob,
      TURN * (1 - k) + s.swing * k,
      0
    );
    under.current.position.set(
      frame.position.x,
      0.012,
      frame.position.z - 0.12
    );
    under.current.scale.setScalar(1 + 0.3 * k);
    shadow.uniforms.uOn.value = 1 - 0.6 * k;
  });

  return (
    <>
      <mesh
        ref={under}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shadow}
        renderOrder={1}
      >
        <planeGeometry args={[2.5, 1.1]} />
      </mesh>
      {on ? (
        <mesh
          position={[HELD[0], HELD[1] + 0.76, HELD[2] - 0.1]}
          visible={false}
          {...press}
        >
          <boxGeometry args={[1.95, 1.55, 0.4]} />
        </mesh>
      ) : null}
    </>
  );
}
