// A road along the front of the desk, back through the jobs: one sign per stop, and a ride for each employer
// (RIDES in captions.js), which turns into the next on the way. The camera rides along, because the stage
// writes where the ride is into `follow`.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RIDES } from '../captions';
import { logoCut, roadSign } from '../screens';
import { daylight } from '../baked';
import { blobMaterial, headlightMaterial, roadMaterial } from '../light';
import {
  clamp,
  near,
  roomLight,
  smooth,
  still,
  usePress,
  useTexture,
} from './shared';

export const START = -5.4;
export const ROAD_Z = 5;

// How each ride behaves: half its length, its wheels and their radius, whether it throws light ahead, and how
// high it floats
const axles = (name, n) => Array.from({ length: n }, (_, i) => `${name}${i}`);
const LOOK = {
  car: {
    half: 1.6,
    wheels: axles('wheel', 4),
    wheel: 0.325,
    beam: 1,
    doors: ['doorL', 'doorR'],
  },
  semi: { half: 2.3, wheels: axles('semiaxle', 5), wheel: 0.264, beam: 1 },
  shelter: { half: 1.8, wheels: axles('shelteraxle', 2), wheel: 0.31, beam: 0 },
  cloud: { half: 1.6, wheels: [], beam: 0, floats: 0.5 },
};

// The floating logo is a stack of cut-outs, this many and this deep
const LAYERS = 12;
const DEEP = 0.16;

// How the doors open: first out from the body, then apart along it
const DOOR_OUT = 0.075;
const DOOR_ALONG = 0.42;

const stopAt = (i, n) => START + (i * 11.4) / Math.max(1, n - 1);

function Sign({ item, x, i, index, on, low, onIndex }) {
  const map = useTexture(() => roadSign(item), [item]);
  const board = useRef();
  const post = useRef();
  const k = useRef(0);
  const face = useRef();
  const over = useRef(0);
  const press = usePress(
    () => onIndex(i),
    (e) => {
      over.current = e ? 1 : 0;
    }
  );
  useFrame((_, dt) => {
    // The sign at this stop stands tall; the rest wait low, and lie down when the visitor is elsewhere
    // (all of them wait while a school's own logo floats there instead)
    const want = !on ? 0 : i === index && !low ? 1 : 0.34 + 0.06 * over.current;
    k.current = near(k.current, want, 6, dt);
    const v = Math.max(0.0001, k.current);
    board.current.scale.setScalar(v);
    board.current.position.y = 0.1 + 2.45 * v;
    board.current.rotation.y = (1 - Math.min(1, v)) * 0.5;
    post.current.scale.set(1, 0.1 + 2.45 * v, 1);
    post.current.visible = v > 0.01;
    face.current.color.setScalar(
      roomLight() * (i === index ? 1 : 0.62 + 0.25 * over.current)
    );
  });
  return (
    <group position={[x, 0, ROAD_Z - 1.05]}>
      <mesh ref={post}>
        <cylinderGeometry args={[0.028, 0.028, 1, 10]} />
        <meshStandardMaterial
          color="#3a3d47"
          emissive="#20222a"
          roughness={0.4}
          metalness={0.6}
        />
      </mesh>
      <mesh ref={board} {...press}>
        <planeGeometry args={[1.92, 1.26]} />
        <meshBasicMaterial
          ref={face}
          map={map}
          transparent
          alphaTest={0.4}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

/** A school's logo as a thick shape hanging in the air over its cloud. It spins round to change. */
function FloatingLogo({ item, on, at }) {
  const src = item?.card.companyLogo;
  const [shown, setShown] = useState(src);
  const { color = '#5b6bd6', upTo } = RIDES[item?.card.company] || {};
  const map = useTexture(() => logoCut(shown, upTo), [shown]);
  const group = useRef();
  const layers = useRef();
  const k = useRef(0);
  const { front, side, tint } = useMemo(() => {
    const make = () =>
      new THREE.MeshBasicMaterial({
        map,
        alphaTest: 0.35,
        alphaToCoverage: true,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
    return { front: make(), side: make(), tint: new THREE.Color(color) };
    // The colour belongs to the logo that is up, so it changes with the picture
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  useEffect(
    () => () => {
      front.dispose();
      side.dispose();
    },
    [front, side]
  );
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < LAYERS; i++)
      layers.current.setMatrixAt(
        i,
        m.makeTranslation(0, 0, DEEP * ((i + 0.5) / LAYERS - 0.5))
      );
    layers.current.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(({ clock }, dt) => {
    const same = shown === src;
    k.current = near(k.current, on && same && map.ready ? 1 : 0, 7, dt);
    if (!same && k.current < 0.03) setShown(src);
    const g = group.current;
    const v = Math.max(0.0001, k.current);
    const t = still() ? 0 : clock.elapsedTime;
    g.visible = v > 0.01;
    g.position.set(
      at.current.x,
      at.current.y + 1.92 + Math.sin(t * 1.1) * 0.05,
      ROAD_Z
    );
    g.rotation.y = (1 - v) * Math.PI + Math.sin(t * 0.7) * 0.22;
    // As large as fits 2.3 by 1.45, whatever the logo's shape
    const h = Math.min(1.45, 2.3 / map.shape);
    g.scale.set(h * map.shape * v, h * v, v);
    front.color
      .set('#fff')
      .lerp(tint, daylight.value)
      .multiplyScalar(roomLight());
    side.color.copy(tint).multiplyScalar(0.72 - 0.3 * daylight.value);
  });
  return (
    <group ref={group} visible={false}>
      <mesh material={front} position={[0, 0, DEEP / 2]}>
        <planeGeometry />
      </mesh>
      <instancedMesh
        ref={layers}
        args={[undefined, side, LAYERS]}
        frustumCulled={false}
      >
        <planeGeometry />
      </instancedMesh>
    </group>
  );
}

const rideOf = (item) => RIDES[item?.card.company]?.model || 'cloud';

export function Road({ on, items, index, onIndex, model, hue, follow, away }) {
  const { rides, shadow, lamp, road, hot } = useMemo(() => {
    const rides = Object.fromEntries(
      Object.entries(LOOK).map(([name, look]) => {
        const body = model.pivot(
          name,
          name === 'car' ? { at: [START, 0, ROAD_Z] } : { low: true }
        );
        const wheels = look.wheels.map((w) => model.pivot(w, { parent: body }));
        const doors = (look.doors || []).map((d) =>
          model.pivot(d, { parent: body })
        );
        body.visible = name === 'car';
        return [name, { ...look, ...model.rides[name], body, wheels, doors }];
      })
    );
    return {
      rides,
      shadow: blobMaterial(),
      lamp: headlightMaterial(),
      road: roadMaterial(hue),
      hot: new THREE.Color(hue).lerp(new THREE.Color('#fff'), 0.45),
    };
  }, [model, hue]);
  const under = useRef();
  const beam = useRef();
  const lit = useRef(0);
  const speed = useRef(0);
  const at = useRef({ x: START, y: 0 });
  // The ride on the road, the one it came from, and how far the change has got
  const change = useRef({ now: 'car', was: null, t: 1, way: 1 });
  const cloudy = on && rideOf(items[index]) === 'cloud';
  const school = useRef(items[index]);
  // The doors open when the ride has stopped somewhere new, and a tap opens or shuts them
  const door = useRef({ k: 0, shut: false });
  useEffect(() => {
    door.current.shut = false;
  }, [index, on]);
  const drives = on && rideOf(items[index]) === 'car';
  const press = usePress(() => {
    door.current.shut = !door.current.shut;
  });
  const box = useRef();
  if (cloudy) school.current = items[index];

  useFrame(({ clock }, dt) => {
    // It moves along when the visitor is at the microphone behind it
    const to = on ? stopAt(index, items.length) : away ? 3.2 : START;
    const before = at.current.x;
    const x = near(before, to, 2.6, dt);
    const moved = x - before;
    at.current.x = x;
    speed.current = near(speed.current, moved / Math.max(dt, 0.001), 8, dt);

    // One ride turns into the next through a line of light that runs along it, from the end that leads
    const c = change.current;
    const want = on ? rideOf(items[index]) : 'car';
    if (c.t >= 1 && want !== c.now) {
      c.was = c.now;
      c.now = want;
      c.t = 0;
      c.way = to < x ? -1 : 1;
    }
    if (c.t < 1)
      c.t = still() ? 1 : Math.min(1, c.t + Math.min(dt, 0.05) / 0.85);
    const half =
      Math.max(rides[c.now].half, c.was ? rides[c.was].half : 0) + 0.15;
    const cut = x + c.way * half * (1 - 2 * smooth(c.t));
    const heat = c.t < 1 ? Math.min(1, 8 * c.t, 8 * (1 - c.t)) : 0;

    for (const [name, r] of Object.entries(rides)) {
      const here = name === c.now;
      const leaving = c.t < 1 && name === c.was;
      r.body.visible = here || leaving;
      if (!r.body.visible) continue;
      const side = here ? c.way : -c.way;
      r.clip.normal.set(side, 0, 0);
      r.clip.constant = c.t < 1 ? -side * cut : 100;
      r.edge.value.copy(hot).multiplyScalar(2.2 * heat);
      const t = still() ? 0 : clock.elapsedTime;
      const jolt =
        Math.abs(speed.current) > 0.05 ? Math.abs(Math.sin(t * 22)) * 0.012 : 0;
      r.body.position.set(
        x,
        r.floats ? r.floats + Math.sin(t * 1.3) * 0.06 : jolt,
        ROAD_Z
      );
      // It leans back as it pulls away and settles as it stops
      r.body.rotation.z = clamp(speed.current * 0.006, -0.05, 0.05);
      r.wheels.forEach((w) => {
        w.rotation.z -= moved / r.wheel;
      });
    }
    at.current.y = rides.cloud.floats;
    const d = door.current;
    const parked = drives && c.t >= 1 && Math.abs(to - x) < 0.04;
    d.k = near(d.k, parked && !d.shut ? 1 : 0, 3.6, dt);
    rides.car.doors.forEach((g, i) => {
      const { position } = g.userData.rest;
      g.position.z = position.z + DOOR_OUT * smooth(clamp(d.k * 4, 0, 1));
      g.position.x =
        position.x +
        (i ? 1 : -1) * DOOR_ALONG * smooth(clamp((d.k - 0.12) / 0.86, 0, 1));
    });
    if (box.current) box.current.position.x = x;

    follow.current = on ? x - START : 0;
    lit.current = near(lit.current, on ? 1 : 0, 4, dt);
    const { half: long, beam: ahead, floats } = rides[c.now];
    const s = under.current;
    s.position.x = x;
    s.scale.x = near(s.scale.x, long / LOOK.car.half, 6, dt);
    shadow.uniforms.uOn.value = near(
      shadow.uniforms.uOn.value,
      floats ? 0.45 : 1,
      6,
      dt
    );
    beam.current.position.x = x + long + 1.25;
    lamp.uniforms.uOn.value = near(
      lamp.uniforms.uOn.value,
      ahead * (0.35 + 0.65 * lit.current) * (1 - 0.85 * daylight.value),
      9,
      dt
    );
    road.uniforms.uOn.value = lit.current;
    road.uniforms.uCar.value = x;
  });

  return (
    <>
      <mesh
        position={[0, 0.006, ROAD_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={road}
      >
        <planeGeometry args={[18.4, 1.72]} />
      </mesh>
      <mesh
        ref={under}
        position={[START, 0.01, ROAD_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shadow}
        renderOrder={1}
      >
        <planeGeometry args={[4, 2.5]} />
      </mesh>
      <mesh
        ref={beam}
        position={[START, 0.014, ROAD_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={lamp}
        renderOrder={2}
      >
        <planeGeometry args={[3.4, 2.2]} />
      </mesh>
      {drives && (
        <mesh
          ref={box}
          position={[START, 0.8, ROAD_Z]}
          visible={false}
          {...press}
        >
          <boxGeometry args={[3.2, 1.6, 1.8]} />
        </mesh>
      )}
      <FloatingLogo item={school.current} on={cloudy} at={at} />
      {items.map((item, i) => (
        <Sign
          key={item.slug}
          {...{ item, i, index, on, onIndex }}
          low={cloudy}
          x={stopAt(i, items.length)}
        />
      ))}
    </>
  );
}
