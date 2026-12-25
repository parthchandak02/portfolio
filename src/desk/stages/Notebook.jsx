// The notebook: each paper has a page, and going to the next one turns the page over the binding.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { paperPage } from '../screens';
import { daylight } from '../baked';
import { still } from './shared';

const W = 1.84;
const H = 2.4;
const TURN = (9 * Math.PI) / 180;
const ROWS = 24;

export function Notebook({ on, items, index, model }) {
  const live = model.live.screen_paper;
  const flap = useRef();
  const page = useMemo(() => {
    const kept = new Map();
    return {
      get: (i) => {
        if (!kept.has(i)) kept.set(i, paperPage(items[i], items)); // -1 is the list
        // Keep the pages near this one, and let the others go
        for (const [k, t] of kept)
          if (k >= 0 && Math.abs(k - i) > 3) {
            t.dispose();
            kept.delete(k);
          }
        return kept.get(i);
      },
      all: () => kept,
    };
  }, [items]);
  useEffect(
    () => () => {
      page.all().forEach((t) => t.dispose());
      page.all().clear();
    },
    [page]
  );

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, H, 6, ROWS);
    // The model's pages hang their pictures from the top
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    return g;
  }, []);
  const at = useRef(-1);
  const turn = useRef({ t: 1, dir: 1, to: -1 });

  const show = (material, i) => {
    material.map = page.get(i);
    material.needsUpdate = true;
  };

  useLayoutEffect(() => {
    show(live, -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, page]);

  useEffect(() => {
    const to = on ? index : -1;
    const from = at.current;
    if (to === from) return;
    at.current = to;
    const r = turn.current;
    r.dir = to > from ? 1 : -1;
    r.to = to;
    if (still()) {
      show(live, to);
      return;
    }
    // Forward: the old page lifts off the new one. Back: the new page comes down over the old.
    const flapPage = flap.current.material;
    if (r.dir > 0) {
      show(flapPage, from);
      show(live, to);
    } else {
      show(live, from);
      show(flapPage, to);
    }
    r.t = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, index, live, page]);

  useFrame((_, dt) => {
    const lit = 0.72 + 0.22 * daylight.value;
    live.color.setRGB(lit, lit * 0.96, lit * 0.9);
    const r = turn.current;
    const m = flap.current;
    m.visible = r.t < 1;
    if (r.t >= 1) return;
    r.t = Math.min(1, r.t + dt / 0.75);
    const e = r.t < 0.5 ? 2 * r.t * r.t : 1 - (-2 * r.t + 2) ** 2 / 2;
    const k = r.dir > 0 ? e : 1 - e;
    // The free edge leads and the paper bends after it, all hinged at the top
    const p = geometry.attributes.position;
    const step = H / ROWS;
    for (let row = 0, y = 0, z = 0; row <= ROWS; row++) {
      const far = row / ROWS;
      const angle = k * Math.PI * (0.72 + 0.5 * far * (1 - k * 0.6));
      if (row) {
        y -= step * Math.cos(angle);
        z += step * Math.sin(angle);
      }
      for (let c = 0; c <= 6; c++)
        p.setXYZ(row * 7 + c, (c / 6 - 0.5) * W, y, z);
    }
    p.needsUpdate = true;
    m.material.color
      .copy(live.color)
      .multiplyScalar(1 - 0.25 * Math.sin(k * 3));
    m.material.opacity = 1 - THREE.MathUtils.smoothstep(k, 0.72, 1);
    if (r.t >= 1 && r.dir < 0) show(live, r.to);
  });

  // Where the page's top edge sits on the pad (scripts/desk/models.py)
  return (
    <group position={[1.45, 0.07 + 0.262, 2.45]} rotation={[0, TURN, 0]}>
      <group position={[0, 0, 0.1 - H / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh
          ref={flap}
          geometry={geometry}
          visible={false}
          frustumCulled={false}
        >
          <meshBasicMaterial
            transparent
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
