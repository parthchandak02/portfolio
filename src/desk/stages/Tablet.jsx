// The drawing tablet: it stands up, and its pen paints each picture on in strokes. A strip of the pictures on
// either side lies in front of it.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { labSlide, screenPicture } from '../screens';
import { STROKES, keep, swapMaterial } from '../swap';
import { clamp, near, smooth, still, Slides, usePress } from './shared';

// As modelled (scripts/desk/models.py)
const AT = [-1.85, 0.07, 2.45];
const TURN = (5 * Math.PI) / 180;
const PEN = [-0.07, 0.136, 3.31];
const PEN_TURN = (-1 * Math.PI) / 180;
const SCREEN = [2.58, 1.68];
const DEEP = 1.03; // from its middle to its front edge

const UP = (52 * Math.PI) / 180;
const PAINTING = 1.3; // seconds
const LYING = new THREE.Vector3(0, 0, -1);
const HELD = new THREE.Vector3(0.55, 0.75, 0.35).normalize();

export function Tablet(props) {
  const { on, items, index, onIndex, model } = props;
  const { body, pen, screen, picture } = useMemo(() => {
    const body = model.pivot('tablet', { at: AT, turn: TURN });
    body.rotation.order = 'YXZ';
    const pen = model.pivot('pen', { at: PEN, turn: PEN_TURN });
    const screen = swapMaterial('strokes');
    return { body, pen, screen, picture: keep(screenPicture) };
  }, [model]);
  useLayoutEffect(() => {
    model.node('screen_tablet').traverse((o) => {
      if (o.isMesh) o.material = screen;
    });
  }, [model, screen]);
  useEffect(() => picture.clear, [picture]);

  const up = useRef(0);
  const held = useRef(0);
  const idle = useRef({ i: 0, next: 0 });
  useEffect(() => {
    if (on) screen.show(picture(items[index]), still());
  }, [on, index, items, screen, picture]);

  const v = useMemo(
    () => ({
      tip: new THREE.Vector3(),
      way: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      hold: new THREE.Quaternion(),
      rest: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, PEN_TURN, 0)
      ),
    }),
    []
  );

  useFrame(({ clock }, dt) => {
    const now = clock.elapsedTime;
    // Nobody at it: it goes through a few by itself
    if (!on && now > idle.current.next) {
      const { i, next } = idle.current;
      screen.show(picture(items[2 + (i % 5)]), still() || !next);
      idle.current = { i: i + 1, next: still() ? Infinity : now + 7 };
    }
    const { uT } = screen.uniforms;
    uT.value = Math.min(1, uT.value + Math.min(dt, 0.05) / PAINTING);

    up.current = near(up.current, on ? 1 : 0, 3.6, dt);
    const k = up.current;
    body.rotation.x = UP * k;
    body.position.y = AT[1] + Math.sin(UP * k) * DEEP;
    body.updateWorldMatrix(true, false);

    // The pen: on the desk, then in the air beside the screen, or on its stroke
    held.current = near(held.current, on ? 1 : 0, 4, dt);
    const painting = on && uT.value < 1;
    const at = uT.value * STROKES;
    const row = Math.min(STROKES - 1, Math.floor(at));
    const x = clamp(at - row, 0, 1);
    const tx = painting ? (row % 2 ? 1 - x : x) : 1.03;
    const ty = painting ? (row + 0.5) / STROKES : 0.6;
    const bob = still() ? 0 : Math.sin(now * 1.4) * 0.03;
    v.way.set(
      (tx - 0.5) * SCREEN[0] + 0.08,
      painting ? 0.125 : 0.42 + bob,
      (ty - 0.5) * SCREEN[1]
    );
    v.tip.lerp(v.way, still() ? 1 : 1 - Math.exp(-dt * (painting ? 26 : 7)));
    v.way.copy(v.tip);
    body.localToWorld(v.way);
    const h = smooth(clamp(held.current, 0, 1));
    pen.position.set(...PEN).lerp(v.way, h);
    pen.position.y += Math.sin(Math.PI * h) * 0.5;
    body.getWorldQuaternion(v.q);
    v.hold.setFromUnitVectors(LYING, HELD).premultiply(v.q);
    pen.quaternion.slerpQuaternions(v.rest, v.hold, h);
  });

  const press = usePress(() => onIndex((index + 1) % items.length));
  return (
    <>
      {on ? (
        <mesh
          position={[AT[0], 1, AT[2]]}
          rotation={[UP - Math.PI / 2, 0, 0]}
          visible={false}
          {...press}
        >
          <planeGeometry args={[3, 2]} />
        </mesh>
      ) : null}
      <Slides
        {...props}
        reach={2}
        size={[0.96, 0.7]}
        paint={labSlide}
        layout={(d, g) => {
          const a = Math.abs(d);
          g.position.set(
            AT[0] + 0.12 + d * 1.06,
            0.24 + 0.08 * Math.max(0, 1 - a),
            3.82
          );
          g.rotation.set(-1.02, 0, 0);
          g.scale.setScalar(clamp(2 - a, 0.0001, 1));
        }}
      />
    </>
  );
}
