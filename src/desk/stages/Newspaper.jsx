// The newspaper: it comes up off the desk and opens, and each piece has a spread, its picture on the left and its
// headline on the right. Going to the next one turns a leaf over the fold, printed on both sides.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { frontPage, newsPage } from '../screens';
import { blobMaterial } from '../light';
import { clamp, roomLight, smooth, still, useLinger, usePress } from './shared';

// Where it lies, and its size (scripts/desk/models.py)
const AT = [-8, 0, 1.35];
const TURN = (7 * Math.PI) / 180;
const [W, H] = [2.1, 2.9];
const TOP = 0.0955;
// Held up to be read: its fold in the middle of the view, leaning back to face the camera
const HELD = [-8, 1.9, 1.7];
const LEAN = 0.72;
const COLUMNS = 28;

/** Shape a leaf: `k` runs from 0, flat on the right, to 1, flat on the left. The free edge leads and the paper
 *  bends after it. An open page rises a little beside the fold (`bow`). */
const shape = (positions, k, bow, over = 0) => {
  const step = W / COLUMNS;
  for (let c = 0, x = 0, z = over; c <= COLUMNS; c++) {
    const far = Math.max(0, c - 0.5) / COLUMNS; // the middle of the strip before this edge
    const turned = smooth(clamp(k * 1.45 - 0.45 * (1 - far), 0, 1));
    const rise = bow * 0.3 * (1 - 4 * far + 3 * far * far);
    const angle = Math.PI * turned + rise * (1 - 2 * turned);
    if (c) {
      x += step * Math.cos(angle);
      z += step * Math.sin(angle);
    }
    positions.setXYZ(c, x, H / 2, z);
    positions.setXYZ(c + COLUMNS + 1, x, -H / 2, z);
  }
  positions.needsUpdate = true;
};

/** The two sides of one leaf share its shape; the picture on the back runs the other way. */
const leaf = () => {
  const front = new THREE.PlaneGeometry(W, H, COLUMNS, 1);
  const back = front.clone();
  back.setAttribute('position', front.attributes.position);
  const uv = back.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  return { front, back, positions: front.attributes.position };
};

export function Newspaper({ on, items, index, onIndex, model }) {
  const here = useLinger(on, 2600);
  const paper = useMemo(
    () => model.pivot('newspaper', { at: AT, turn: TURN }),
    [model]
  );
  const shadow = useMemo(blobMaterial, []);
  const under = useRef();
  const lift = useRef(0);

  useLayoutEffect(() => {
    const cover = frontPage(items, { model: true });
    model.live.screen_news.map = cover;
    model.live.screen_news.needsUpdate = true;
    return () => cover.dispose();
  }, [model, items]);

  useFrame((_, dt) => {
    model.live.screen_news.color.setScalar(roomLight() * 0.94);
    // It closes before it goes down
    const up = on || paper.userData.open;
    lift.current = still()
      ? +on
      : clamp(lift.current + (up ? dt / 1.1 : -dt / 0.9), 0, 1);
    const k = smooth(lift.current);
    paper.position.set(
      THREE.MathUtils.lerp(AT[0], HELD[0] + W / 2, k),
      THREE.MathUtils.lerp(AT[1], HELD[1], k),
      THREE.MathUtils.lerp(AT[2], HELD[2], k)
    );
    paper.rotation.set(LEAN * k, TURN * (1 - k), 0);
    under.current.position.set(paper.position.x + 0.1 * k, 0.012, AT[2] + 0.06);
    under.current.rotation.z = TURN * (1 - k);
    under.current.scale.setScalar(1 + 0.35 * k);
    shadow.uniforms.uOn.value = 1 - 0.55 * k;
  });

  return (
    <>
      <mesh
        ref={under}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shadow}
        renderOrder={1}
      >
        <planeGeometry args={[W * 1.32, H * 1.24]} />
      </mesh>
      {here ? <Pages {...{ on, items, index, onIndex, paper, lift }} /> : null}
    </>
  );
}

function Pages({ on, items, index, onIndex, paper, lift }) {
  const group = useRef();
  const mesh = useRef({}).current; // right, left, and the leaf's front and back
  const [right, left, flap] = useMemo(() => [leaf(), leaf(), leaf()], []);
  const page = useMemo(() => {
    const kept = new Map();
    return {
      /** The page on the 'left' or the 'right' of spread `i`; -1 is the closed paper. */
      get: (side, i) => {
        const id = `${side} ${i}`;
        if (!kept.has(id))
          kept.set(id, {
            i,
            map: i < 0 ? frontPage(items) : newsPage(items[i], side),
          });
        // Keep the spreads near this one, and let the others go
        for (const [key, p] of kept)
          if (p.i >= 0 && Math.abs(p.i - i) > 2) {
            p.map.dispose();
            kept.delete(key);
          }
        return kept.get(id).map;
      },
      clear: () => {
        kept.forEach((p) => p.map.dispose());
        kept.clear();
      },
    };
  }, [items]);
  useEffect(
    () => () => {
      paper.userData.open = false;
      page.clear();
      [right, left, flap].forEach((l) => {
        l.front.dispose();
        l.back.dispose();
      });
    },
    [page, paper, right, left, flap]
  );

  const show = (m, side, i) => {
    m.visible = i >= 0 || side === 'right';
    if (!m.visible) return;
    m.material.map = page.get(side, i);
    m.material.needsUpdate = true;
  };
  const turn = useRef({ at: -1, from: -1, t: 1, dir: 1 }).current;
  useLayoutEffect(() => {
    show(mesh.right, 'right', turn.at);
    show(mesh.left, 'left', turn.at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const begin = (to) => {
    const from = turn.at;
    Object.assign(turn, { at: to, from, dir: to > from ? 1 : -1, t: 0 });
    // The leaf carries the right page of the earlier spread, and on its back the left page of the later one
    const [low, high] = to > from ? [from, to] : [to, from];
    show(mesh.right, 'right', high);
    show(mesh.left, 'left', low);
    show(mesh.front, 'right', low);
    show(mesh.back, 'left', high);
  };

  useFrame((_, dt) => {
    group.current.position.copy(paper.position);
    group.current.quaternion.copy(paper.quaternion);
    const lit = roomLight() * 0.98;
    // It opens once it is on its way up, and a turn under way is hurried along by the next
    const to = on ? index : -1;
    const hurry = to === turn.at ? 1 : 3;
    if (turn.t >= 1 && to !== turn.at && (!on || lift.current > 0.45))
      begin(to);
    if (turn.t < 1)
      turn.t = still() ? 1 : Math.min(1, turn.t + (dt / 0.95) * hurry);
    const done = turn.t >= 1;
    const e = smooth(turn.t);
    const k = turn.dir > 0 ? e : 1 - e;
    mesh.front.visible = mesh.back.visible = !done;
    if (done) {
      show(mesh.right, 'right', turn.at);
      show(mesh.left, 'left', turn.at);
    }
    paper.userData.open = turn.at >= 0 || !done;
    const bow = lift.current;
    shape(right.positions, 0, bow, 0.008);
    shape(left.positions, 1, bow, 0.008);
    if (!done) shape(flap.positions, k, bow, 0.018);
    // Paper standing up catches less of the light, and shades what it leans over
    const stood = done ? 0 : Math.sin(k * Math.PI);
    mesh.right.material.color.setScalar(lit * (1 - 0.16 * stood * (1 - k)));
    mesh.left.material.color.setScalar(lit * (1 - 0.16 * stood * k));
    mesh.front.material.color.setScalar(lit * (1 - 0.2 * stood));
    mesh.back.material.color.setScalar(lit * (1 - 0.12 * stood));
  });

  const next = usePress(() => onIndex(index + 1));
  const last = usePress(() => onIndex(index - 1));
  const side = (name, geometry, which, press) => (
    <mesh
      ref={(m) => {
        if (m) mesh[name] = m;
      }}
      geometry={geometry}
      frustumCulled={false}
      {...press}
    >
      <meshBasicMaterial toneMapped={false} side={which} />
    </mesh>
  );
  return (
    <group ref={group}>
      <group position={[-W / 2, TOP, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {side('right', right.front, THREE.FrontSide, next)}
        {side('left', left.back, THREE.BackSide, last)}
        {side('front', flap.front, THREE.FrontSide)}
        {side('back', flap.back, THREE.BackSide)}
      </group>
    </group>
  );
}
