// The headphones come apart into their pieces, and go back together, at a tap. Apart, the speakers still beat.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { clamp, smooth, still, usePress } from './shared';

const AT = [-7.35, 0, -2.35];
const TURN = (24 * Math.PI) / 180;
// How far each part travels, sideways and up
const PARTS = {
  band: [0, 0.95],
  shellL: [-1.32, 0],
  driverL: [-0.82, 0],
  cushionL: [-0.28, 0],
  cushionR: [0.28, 0],
  driverR: [0.82, 0],
  shellR: [1.32, 0],
};
// How far the sound pushes each: the cone most, the cushion with it, the shell barely
const PUSH = {
  band: 0,
  shellL: 0.02,
  driverL: -0.13,
  cushionL: -0.07,
  cushionR: -0.07,
  driverR: -0.13,
  shellR: 0.02,
};

export function Headphones({ on, model }) {
  const [apart, setApart] = useState(true);
  // On a phone the parts stay closer together, so that they can be larger
  const spread = useThree(({ size }) =>
    size.width / size.height < 0.8 ? 0.72 : 1
  );
  const t = useRef(0);
  const parts = useMemo(() => {
    const stand = model.pivot('headphones', { at: AT, turn: TURN });
    return Object.entries(PARTS).map(([n, [x, y]], i) => ({
      n,
      g: model.pivot(n, { parent: stand, turn: TURN }),
      x,
      y,
      i,
    }));
  }, [model]);
  useEffect(() => {
    if (on) setApart(true);
  }, [on]);
  const press = usePress(() => setApart((v) => !v));

  useFrame(({ clock }, dt) => {
    const go = on && apart;
    t.current = still()
      ? go
        ? 1
        : 0
      : clamp(t.current + (go ? dt / 1.5 : -dt / 0.8), 0, 1);
    const time = clock.elapsedTime;
    // Two beats and a rest, as a speaker moves
    const bar = (time * 0.9) % 1;
    const hit = (at) => Math.exp(-((bar - at) ** 2) * 420);
    const beat = still() ? 0 : hit(0.15) + 0.6 * hit(0.42);
    parts.forEach(({ n, g, x, y, i }) => {
      const k = smooth(clamp(t.current * 1.5 - Math.abs(3 - i) * 0.12, 0, 1));
      const { position } = g.userData.rest;
      const float = still() ? 0 : Math.sin(time * 1.3 + i * 0.9) * 0.035 * k;
      g.position.set(
        position.x + x * spread * k + Math.sign(x) * PUSH[n] * beat * k,
        position.y + y * k + float,
        position.z
      );
      g.rotation.x = still() ? 0 : Math.sin(time * 0.6 + i) * 0.12 * k;
    });
  });

  return (
    <>
      <group position={AT} rotation={[0, TURN, 0]}>
        {on ? (
          <mesh position={[0, 1.9, 0]} visible={false} {...press}>
            <boxGeometry args={[5, 3.6, 1.6]} />
          </mesh>
        ) : null}
      </group>
    </>
  );
}
