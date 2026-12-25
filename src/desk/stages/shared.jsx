// What the stages have in common. A stage is one object's behaviour while the visitor is with it: it gets
//   on       whether its station is open
//   items    the station's items, `index` the current one, `onIndex(i)` to change it
//   model    the loaded desk (see model.js)
//   hue      the station's colour
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { daylight } from '../baked';

export const damp = THREE.MathUtils.damp;
export const clamp = THREE.MathUtils.clamp;
export const smooth = (t) => t * t * (3 - 2 * t);
export const still = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Moves toward `to`, or arrives at once when the visitor prefers less motion. */
export const near = (from, to, speed, dt) =>
  still() ? to : damp(from, to, speed, Math.min(dt, 0.05));

/** How bright a printed thing looks in the room's light. */
export const roomLight = () => 0.74 + 0.24 * daylight.value;

/** True while `on`, and for a moment after, so that things can leave before they are taken down. */
export const useLinger = (on, ms = 900) => {
  const [here, setHere] = useState(on);
  useEffect(() => {
    if (on) {
      setHere(true);
      return undefined;
    }
    const t = setTimeout(() => setHere(false), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return on || here;
};

/** Props for something you can press: a pointer cursor, and a press that a drag doesn't trigger. */
export const usePress = (onPress, onOver) => {
  const gl = useThree((s) => s.gl);
  useEffect(
    () => () => {
      gl.domElement.style.cursor = '';
    },
    [gl]
  );
  return {
    onPointerOver: (e) => {
      e.stopPropagation();
      gl.domElement.style.cursor = 'pointer';
      onOver?.(e);
    },
    onPointerOut: (e) => {
      gl.domElement.style.cursor = '';
      onOver?.(null, e);
    },
    onClick: (e) => {
      e.stopPropagation();
      if (e.delta <= 6) onPress(e);
    },
  };
};

/** A texture that is made once for its item and let go with it. */
export const useTexture = (make, deps) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(make, deps);
  useEffect(() => () => t.dispose(), [t]);
  return t;
};

function Slide({ item, i, at, shown, size, paint, layout, onIndex }) {
  const group = useRef();
  const over = useRef(0);
  const lift = useRef(0);
  const map = useTexture(() => paint(item), [item]);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [map]
  );
  useEffect(() => () => material.dispose(), [material]);
  const press = usePress(
    () => onIndex(i),
    (e) => {
      over.current = e ? 1 : 0;
    }
  );
  useFrame(({ clock }, dt) => {
    lift.current = near(lift.current, over.current, 10, dt);
    const g = group.current;
    layout(i - at.current, g, clock.elapsedTime, i);
    g.scale.multiplyScalar(
      Math.max(0.0001, smooth(shown.current) * (1 + 0.06 * lift.current))
    );
    material.color.setScalar(roomLight() * (1 + 0.12 * lift.current));
  });
  return (
    <group ref={group}>
      <mesh material={material} {...press}>
        <planeGeometry args={size} />
      </mesh>
    </group>
  );
}

/**
 * A run of cards standing in the world. `layout(d, group, time, i)` places the one that is `d` places from the
 * current; d changes smoothly, so the run flows as the index does. Only the ones within `reach` exist.
 */
export function Slides({ on, items, index, reach = 3, ...rest }) {
  const here = useLinger(on);
  const at = useRef(index);
  const shown = useRef(0);
  useFrame((_, dt) => {
    at.current = near(at.current, index, 6, dt);
    shown.current = near(shown.current, on ? 1 : 0, on ? 4 : 9, dt);
  });
  if (!here) return null;
  return items.map((item, i) =>
    Math.abs(i - index) <= reach ? (
      <Slide key={item.slug} {...{ item, i, at, shown }} {...rest} />
    ) : null
  );
}
