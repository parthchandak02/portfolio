// The laptop: it folds out flat, and its keys turn over and spread into one key per tool. Pressing a key
// puts that tool on the screen.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  iconCell,
  keySheet,
  letterCell,
  projectWall,
  toolScreen,
} from '../screens';
import { clamp, near, smooth, still, usePress } from './shared';
import { daylight } from '../baked';

const LID = (72 * Math.PI) / 180; // as modelled (scripts/desk/models.py)
const AT = [0, -1.15]; // the middle of the base, on the desk's plane
const DECK = 0.232;
const COLS = 6;
const ROWS = 4;

// The keyboard as it lies when the laptop is a laptop: [x, z, width], row by row
const ROWS_OF = [
  ['`1234567890-=⌫', 0.84],
  ['⇥qwertyuiop[]\\', 0.605],
  ['⇪asdfghjkl;\'"⏎', 0.37],
  ['⇧zxcvbnm,./⇧', 0.135],
];
const HOME = [
  ...ROWS_OF.flatMap(([letters, y]) => {
    const all = [...letters];
    const w = 3.1 / all.length;
    return all.map((letter, i) => ({
      letter,
      x: -1.55 + w * (i + 0.5),
      z: -y,
      w: w * 0.86,
    }));
  }),
  ...[
    [-1.33, 0.4],
    [-0.88, 0.4],
    [0, 1.25],
    [0.88, 0.4],
    [1.33, 0.4],
  ].map(([x, w]) => ({ letter: '', x, z: 0.1, w })),
];

// Neighbouring keys get colours far apart
const colorOf = (i) =>
  new THREE.Color().setHSL(((i * 0.618) % 1) * 0.98, 0.62, 0.7).getStyle();

/** Lets each instance show its own cell of a picture sheet. */
const sheetMaterial = (map, cols, rows) => {
  const m = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    toneMapped: false,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\nvMapUv = (uv + aCell) / vec2(${cols}.0, ${rows}.0);`
      );
  };
  m.customProgramCacheKey = () => `sheet-${cols}-${rows}`;
  return m;
};

const cellsOf = (n, cols, rows) => {
  const a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    a[i * 2] = i % cols;
    a[i * 2 + 1] = rows - 1 - Math.floor(i / cols);
  }
  return new THREE.InstancedBufferAttribute(a, 2);
};

const facingUp = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const FLIP = new THREE.Matrix4().makeRotationX(Math.PI);

export function Laptop({ on, items, index, onIndex, model, hue, wall }) {
  const caps = useRef();
  const letters = useRef();
  const icons = useRef();
  const under = useRef();
  const open = useRef(0);
  const press = useRef([]);
  const over = useRef(-1);
  const hit = useRef(-1);

  const lid = useMemo(
    () => model.pivot('lid', { at: [0, 0.21, -2.38] }),
    [model]
  );
  const screens = useMemo(
    () => ({ wall: projectWall(wall), one: toolScreen() }),
    [wall]
  );

  const kit = useMemo(() => {
    const cols = 8;
    const rows = Math.ceil(HOME.length / cols);
    const top = facingUp();
    top.setAttribute('aCell', cellsOf(HOME.length, cols, rows));
    const back = facingUp();
    back.setAttribute('aCell', cellsOf(items.length, COLS, ROWS));
    return {
      cap: new RoundedBoxGeometry(1, 1, 1, 3, 0.12),
      top,
      back,
      letters: sheetMaterial(
        keySheet(
          HOME.map((k) => k.letter),
          cols,
          rows,
          letterCell
        ),
        cols,
        rows
      ),
      icons: sheetMaterial(
        keySheet(
          items.map(({ card }, i) => ({
            title: card.title,
            color: colorOf(i),
          })),
          COLS,
          ROWS,
          iconCell
        ),
        COLS,
        ROWS
      ),
    };
  }, [items]);

  // Each project takes the nearest free key to its place, so that nothing flies across the board
  const plan = useMemo(() => {
    const free = new Set(HOME.map((_, i) => i).filter((i) => i < 53));
    const take = new Map();
    items.forEach((_, i) => {
      const x = ((i % COLS) - (COLS - 1) / 2) * 0.575;
      const z = (Math.floor(i / COLS) - (ROWS - 1) / 2) * 0.565;
      let best = null;
      for (const k of free) {
        const d = Math.hypot(HOME[k].x - x, (HOME[k].z - z) * 0.7);
        if (best === null || d < best.d) best = { k, d };
      }
      free.delete(best.k);
      take.set(best.k, { i, x, z });
    });
    return take;
  }, [items]);

  useEffect(() => {
    if (on) screens.one.show(items[index], colorOf(index));
  }, [on, index, items, screens]);

  useLayoutEffect(() => {
    model.live.screen_laptop.map = screens.wall;
    model.live.screen_laptop.needsUpdate = true;
    for (const r of [caps, letters, icons]) r.current.frustumCulled = false;
  }, [model, screens]);

  const tmp = useMemo(
    () => ({
      m: new THREE.Matrix4(),
      face: new THREE.Matrix4(),
      p: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      s: new THREE.Vector3(),
      x: new THREE.Vector3(1, 0, 0),
      c: new THREE.Color(),
    }),
    []
  );

  useFrame(({ clock }, dt) => {
    open.current = still()
      ? on
        ? 1
        : 0
      : clamp(open.current + (on ? dt / 1.7 : -dt / 0.9), -0.35, 1);
    const o = Math.max(0, open.current); // below 0 it waits for the camera to come near
    lid.rotation.x = -LID * smooth(clamp(o / 0.62, 0, 1));

    const map = on && o > 0.35 ? screens.one : screens.wall;
    model.live.screen_laptop.map = map;
    if (map === screens.wall) {
      if (!still()) map.offset.y = clock.elapsedTime * 0.012;
      map.repeat.y = (1024 * 0.625) / (map.image.height || 1300);
    }
    under.current.material.opacity =
      (0.05 + 0.09 * o) * (1 - 0.7 * daylight.value);

    const { m, face, p, q, s, x, c } = tmp;
    HOME.forEach((k, i) => {
      const to = plan.get(i);
      // A wave from the middle of the board outwards
      const wait = 0.28 + 0.09 * Math.hypot(k.x, k.z + 0.45);
      const t = smooth(clamp((o - wait) / 0.42, 0, 1));
      const mine = to && to.i === index && on;
      const want = to && hit.current === to.i ? 1 : mine ? 0.55 : 0;
      press.current[i] = near(press.current[i] || 0, want, 16, dt);
      const raise = to && over.current === to.i ? 0.03 : 0;
      if (to) {
        p.set(
          AT[0] + THREE.MathUtils.lerp(k.x, to.x, t),
          DECK +
            0.012 +
            t * 0.055 +
            Math.sin(Math.PI * t) * 0.55 -
            press.current[i] * 0.07 * t +
            raise * t,
          AT[1] + THREE.MathUtils.lerp(k.z, to.z, t)
        );
        s.set(
          THREE.MathUtils.lerp(k.w, 0.49, t),
          THREE.MathUtils.lerp(0.045, 0.13, t),
          THREE.MathUtils.lerp(0.2, 0.48, t)
        );
      } else {
        // The keys that aren't needed sink into the deck
        p.set(AT[0] + k.x, DECK + 0.012 - t * 0.06, AT[1] + k.z);
        s.set(k.w * (1 - t * 0.5), 0.045, 0.2 * (1 - t * 0.5));
        if (t >= 0.99) s.setScalar(0.0001);
      }
      q.setFromAxisAngle(x, to ? Math.PI * t : 0);
      m.compose(p, q, s);
      caps.current.setMatrixAt(i, m);
      face.makeTranslation(0, 0.506, 0);
      face.premultiply(m);
      if (t > 0.6) face.makeScale(0, 0, 0);
      letters.current.setMatrixAt(i, face);
      if (!to) return;
      face.makeTranslation(0, -0.51, 0).multiply(FLIP);
      face.scale(s.setScalar(0.9)).premultiply(m);
      if (t < 0.3) face.makeScale(0, 0, 0);
      icons.current.setMatrixAt(to.i, face);
      c.setScalar(mine ? 1.15 : over.current === to.i ? 1 : 0.74);
      icons.current.setColorAt(to.i, c);
    });
    for (const r of [caps, letters, icons])
      r.current.instanceMatrix.needsUpdate = true;
    icons.current.instanceColor.needsUpdate = true;
  });

  const at = (e) =>
    clamp(Math.floor((e.point.x - AT[0]) / 0.575 + COLS / 2), 0, COLS - 1) +
    COLS *
      clamp(Math.floor((e.point.z - AT[1]) / 0.565 + ROWS / 2), 0, ROWS - 1);
  const pressing = usePress((e) => {
    const i = at(e);
    if (i >= items.length) return;
    hit.current = i;
    setTimeout(() => {
      hit.current = -1;
    }, 140);
    onIndex(i);
  });

  return (
    <>
      <mesh
        ref={under}
        position={[AT[0], DECK + 0.004, AT[1]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[3.5, 2.32]} />
        <meshBasicMaterial color={hue} transparent toneMapped={false} />
      </mesh>
      <instancedMesh ref={caps} args={[kit.cap, undefined, HOME.length]}>
        <meshStandardMaterial
          color="#16181f"
          emissive="#16181f"
          emissiveIntensity={0.5}
          roughness={0.5}
          envMapIntensity={2}
        />
      </instancedMesh>
      <instancedMesh ref={letters} args={[kit.top, kit.letters, HOME.length]} />
      <instancedMesh ref={icons} args={[kit.back, kit.icons, items.length]} />
      {on ? (
        <mesh
          position={[AT[0], DECK + 0.14, AT[1]]}
          rotation={[-Math.PI / 2, 0, 0]}
          {...pressing}
          onPointerMove={(e) => {
            over.current = at(e);
          }}
          onPointerLeave={() => {
            over.current = -1;
          }}
        >
          <planeGeometry args={[3.45, 2.26]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ) : null}
    </>
  );
}
