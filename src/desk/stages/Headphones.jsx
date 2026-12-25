// The headphones come apart into their pieces, and go back together, at a tap.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { clamp, smooth, still, usePress } from './shared';
import { ringMaterial } from '../light';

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

export function Headphones({ on, model, hue }) {
  const [apart, setApart] = useState(true);
  const t = useRef(0);
  const parts = useMemo(() => {
    const stand = model.pivot('headphones', { at: AT, turn: TURN });
    return Object.entries(PARTS).map(([n, [x, y]], i) => ({
      g: model.pivot(n, { parent: stand, turn: TURN }),
      x,
      y,
      i,
    }));
  }, [model]);
  const rings = useMemo(() => [ringMaterial(hue), ringMaterial(hue)], [hue]);
  const waves = useRef();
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
    parts.forEach(({ g, x, y, i }) => {
      const k = smooth(clamp(t.current * 1.5 - Math.abs(3 - i) * 0.12, 0, 1));
      const { position } = g.userData.rest;
      const float = still() ? 0 : Math.sin(time * 1.3 + i * 0.9) * 0.035 * k;
      g.position.set(
        position.x + x * k,
        position.y + y * k + float,
        position.z
      );
      g.rotation.x = still() ? 0 : Math.sin(time * 0.6 + i) * 0.12 * k;
    });
    rings.forEach((m) => {
      m.uniforms.uTime.value = still() ? 0.6 : time;
      m.uniforms.uOn.value = smooth(clamp(t.current * 1.6 - 0.6, 0, 1));
    });
    waves.current.visible = t.current > 0.3;
  });

  return (
    <>
      <group position={AT} rotation={[0, TURN, 0]}>
        <group ref={waves}>
          {[-1, 1].map((s, i) => (
            <mesh
              key={s}
              position={[s * 1.18, 1.4, 0]}
              rotation={[0, s * 1.05, 0]}
              material={rings[i]}
              renderOrder={3}
            >
              <planeGeometry args={[2.1, 2.1]} />
            </mesh>
          ))}
        </group>
        {on ? (
          <mesh position={[0, 1.9, 0]} visible={false} {...press}>
            <boxGeometry args={[5, 3.6, 1.6]} />
          </mesh>
        ) : null}
      </group>
    </>
  );
}
