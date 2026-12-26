// The laptop types each project's name on its own keys, and the project opens on its screen. Left alone on the
// desk it goes through them by itself.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { codeScreen, keySheet, letterCell } from '../screens';
import { TYPED } from '../captions';
import { clamp, near, still, usePress } from './shared';
import { daylight } from '../baked';

const LID = (72 * Math.PI) / 180; // as modelled (scripts/desk/models.py)
const HINGE = [0.21, -2.38];
const [SCREEN_W, SCREEN_H] = [3.44, 2.15];
const AT = [0, -1.15]; // the middle of the base, on the desk's plane
const DECK = 0.232;

// Seconds: a letter, the pause on Enter, the project coming up, and how long each stays on while nobody is here
const LETTER = 0.075;
const ENTER = 0.2;
const OPEN = 0.9;
const STAY = 4.5;

// The keyboard: [letters, distance from the middle], row by row
const ROWS_OF = [
  ['`1234567890-=⌫', 0.84],
  ['⇥qwertyuiop[]\\', 0.605],
  ['⇪asdfghjkl;\'"⏎', 0.37],
  ['⇧zxcvbnm,./⇧', 0.135],
];
const KEYS = [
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
  ].map(([x, w]) => ({ letter: w > 1 ? ' ' : '', x, z: 0.1, w })),
];
const keyOf = (letter) =>
  KEYS.findIndex((k) => k.letter === letter.toLowerCase());
const COLS = 8;
const ROWS = Math.ceil(KEYS.length / COLS);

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

const lettersGeometry = () => {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const cells = new Float32Array(KEYS.length * 2);
  KEYS.forEach((_, i) => {
    cells[i * 2] = i % COLS;
    cells[i * 2 + 1] = ROWS - 1 - Math.floor(i / COLS);
  });
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
  return g;
};

export function Laptop({ on, items, index, onIndex, model, hue }) {
  const caps = useRef();
  const letters = useRef();
  const under = useRef();
  const down = useRef(KEYS.map(() => 0)).current;
  const s = useRef({ index: 0, was: null, t: 99, at: 0 }).current;

  // On a phone the screen is small, so it leaves out the list and sets the project larger
  const list = useThree(({ size }) => size.width / size.height > 0.8);
  const names = useMemo(
    () => items.map(({ card }) => TYPED[card.title] || card.title),
    [items]
  );
  const screen = useMemo(
    () => codeScreen(items, names, list),
    [items, names, list]
  );
  const kit = useMemo(
    () => ({
      cap: new RoundedBoxGeometry(1, 1, 1, 3, 0.12),
      top: lettersGeometry(),
      letters: sheetMaterial(
        keySheet(
          KEYS.map((k) => k.letter),
          COLS,
          ROWS,
          letterCell
        ),
        COLS,
        ROWS
      ),
    }),
    []
  );

  useLayoutEffect(() => {
    model.live.screen_laptop.map = screen;
    model.live.screen_laptop.needsUpdate = true;
    caps.current.frustumCulled = letters.current.frustumCulled = false;
    return () => screen.dispose();
  }, [model, screen]);

  const tmp = useMemo(
    () => ({
      m: new THREE.Matrix4(),
      face: new THREE.Matrix4(),
      c: new THREE.Color(),
    }),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    s.t += dt;
    const word = names[s.index];
    const typing = word.length * LETTER;
    let to = on ? index : s.index;
    if (!on && !still() && s.t > typing + ENTER + OPEN + STAY)
      to = (s.index + 1) % items.length;
    if (to !== s.index) {
      s.was = s.index;
      s.index = to;
      s.t = 0;
    }
    if (still()) s.t = 99;
    s.at = near(s.at, s.index, 9, dt);
    if (Math.abs(s.at - s.index) < 0.002) s.at = s.index;

    const name = names[s.index];
    const all = name.length * LETTER;
    const count = Math.min(name.length, Math.floor(s.t / LETTER) + 1);
    screen.show({
      index: s.index,
      was: s.was,
      typed: name.slice(0, count),
      open: clamp((s.t - all - ENTER) / OPEN, 0, 1),
      at: s.at,
    });
    // The key that is down now: a letter, and then Enter
    let key = -1;
    if (s.t < all) key = keyOf(name[count - 1]);
    else if (s.t < all + 0.14) key = keyOf('⏎');

    const { m, face, c } = tmp;
    KEYS.forEach((k, i) => {
      down[i] = near(down[i], i === key ? 1 : 0, i === key ? 60 : 13, dt);
      m.makeScale(k.w, 0.05, 0.2).setPosition(
        AT[0] + k.x,
        DECK + 0.014 - down[i] * 0.026,
        AT[1] + k.z
      );
      caps.current.setMatrixAt(i, m);
      caps.current.setColorAt(i, c.setScalar(1 + down[i] * 5));
      face.makeTranslation(0, 0.506, 0).premultiply(m);
      letters.current.setMatrixAt(i, face);
      letters.current.setColorAt(i, c.setScalar(0.72 + down[i] * 0.28));
    });
    for (const r of [caps, letters]) {
      r.current.instanceMatrix.needsUpdate = true;
      r.current.instanceColor.needsUpdate = true;
    }
    under.current.material.opacity = 0.1 * (1 - 0.7 * daylight.value);
  });

  const press = usePress((e) => {
    const row = screen.rowAt(e.uv.x, 1 - e.uv.y);
    onIndex(row ?? (index + 1) % items.length);
  });

  return (
    <>
      <mesh
        ref={under}
        position={[AT[0], DECK + 0.004, AT[1] - 0.42]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[3.2, 1.12]} />
        <meshBasicMaterial color={hue} transparent toneMapped={false} />
      </mesh>
      <instancedMesh ref={caps} args={[kit.cap, undefined, KEYS.length]}>
        <meshStandardMaterial
          color="#16181f"
          emissive="#16181f"
          emissiveIntensity={0.5}
          roughness={0.5}
          envMapIntensity={2}
        />
      </instancedMesh>
      <instancedMesh ref={letters} args={[kit.top, kit.letters, KEYS.length]} />
      {on ? (
        <mesh
          position={[
            0,
            HINGE[0] + 1.245 * Math.sin(LID) + 0.03,
            HINGE[1] - 1.245 * Math.cos(LID) + 0.03,
          ]}
          rotation={[LID - Math.PI / 2, 0, 0]}
          {...press}
        >
          <planeGeometry args={[SCREEN_W, SCREEN_H]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ) : null}
    </>
  );
}
