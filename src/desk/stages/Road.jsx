// A road along the front of the desk, back through the jobs: a ride for each employer (RIDES in captions.js), which
// drives on as the next drives in. A school's logo floats there by itself. The camera rides along, because the stage writes where the ride is into `follow`.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RIDES } from '../captions';
import { solidLogo } from '../logo';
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

// How each ride behaves: half its length, its wheels and their radius, whether it throws light ahead, and the
// parts that open when it stops
const axles = (name, n) => Array.from({ length: n }, (_, i) => `${name}${i}`);
const LOOK = {
  car: {
    half: 1.6,
    wheels: axles('wheel', 4),
    wheel: 0.325,
    beam: 1,
    doors: ['doorL', 'doorR'],
  },
  semi: { half: 2.3, wheels: axles('semiaxle', 5), wheel: 0.198, beam: 1 },
  shelter: {
    half: 1.9,
    wheels: axles('shelteraxle', 2),
    wheel: 0.212,
    beam: 0,
    sides: ['sideL', 'sideR'],
    lids: ['lidL', 'lidR'],
  },
};
// The shadow under a floating logo is this long, against the robotaxi's
const LOGO_HALF = 1.1;

// A floating logo is no larger than this
const LOGO = { wide: 2.7, high: 1.75, deep: 0.16 };

// How the doors open: first out from the body, then apart along it
const DOOR_OUT = 0.075;
const DOOR_ALONG = 0.42;

// The shelter's sides come this far out, under lids that hang down over them on the road (hauliers.py)
const SIDE_OUT = 0.58;
const LID_LONG = 1.88;
// The feet of a lid's struts reach this far behind its hinge
const STRUT = 0.036;

// One ride drives on and is gone, then the next drives in from behind it: how many seconds that takes, the part of it
// that is the leaving, and how far each one drives
const PASS = 1.35;
const LEAVE = 0.42;
const RUN = 3;

const stopAt = (i, n) => START + (i * 11.4) / Math.max(1, n - 1);

/** A school's logo as a solid shape hanging in the air by itself. It always faces the visitor: it fades in as it
 *  rises into place, and fades out as it sinks a little. */
function FloatingLogo({ item, on, at, change }) {
  const src = item.card.companyLogo;
  const [shown, setShown] = useState(item);
  const look = RIDES[shown.card.company] || {};
  const { color = '#5b6bd6', seal } = look;
  const logo = useTexture(
    () => solidLogo(shown.card.companyLogo, { color, ...look }, LOGO),
    [shown.card.companyLogo]
  );
  const group = useRef();
  const k = useRef(0);
  const { materials, tint } = useMemo(
    () => ({
      materials: [logo.map, null].map(
        (map) =>
          new THREE.MeshBasicMaterial({
            map,
            toneMapped: false,
            transparent: true,
          })
      ),
      tint: new THREE.Color(color),
    }),
    // The colour belongs to the logo that is up, so it changes with the shape
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logo]
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const same = shown.card.companyLogo === src;
    // It waits until the ride has gone
    const { now, t: gone } = change.current;
    const up = on && same && logo.ready && !now && gone > LEAVE;
    const calm = still();
    k.current = calm
      ? Number(up)
      : clamp(k.current + (up ? dt / 0.75 : -dt / 0.32), 0, 1);
    if (!same && k.current === 0) setShown(item);
    const g = group.current;
    const v = k.current;
    g.visible = v > 0 && logo.ready;
    if (!g.visible) return;
    const sink = (1 - v) ** 3 * 0.28; // quick at first, then it settles
    const t = calm ? 0 : clock.elapsedTime;
    g.position.set(at.current.x, 1.5 - sink + Math.sin(t * 1.1) * 0.03, ROAD_Z);
    g.rotation.y = Math.sin(t * 0.7) * 0.16;
    const [face, side] = materials;
    face.opacity = smooth(v);
    side.opacity = face.opacity;
    face.color
      .set('#fff')
      .lerp(tint, seal ? 0 : daylight.value)
      .multiplyScalar(roomLight());
    side.color.copy(tint).multiplyScalar(0.72 - 0.3 * daylight.value);
  });
  return (
    <group ref={group} visible={false}>
      <mesh
        geometry={logo.geometry}
        material={materials}
        renderOrder={7}
        onBeforeRender={(gl, scene, camera, geometry, material) => {
          // Nothing stands before a logo, so it starts from a clear depth and no edge behind can prick through
          if (material !== materials[0]) return;
          gl.state.buffers.depth.setMask(true); // or the clear does nothing
          gl.clearDepth();
        }}
      />
    </group>
  );
}

const rideOf = (item) => RIDES[item?.card.company]?.model || null;

export function Road({ on, items, index, model, hue, follow, away }) {
  const { rides, shadow, lamp, road } = useMemo(() => {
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
        const sides = (look.sides || []).map((d) =>
          model.pivot(d, { parent: body })
        );
        // The lids turn on the edge of the roof, on either side
        const lids = (look.lids || []).map((d, i) =>
          model.pivot(d, {
            parent: body,
            at: (box) => [
              0,
              box.max.y - 0.026,
              i ? box.max.z - STRUT : box.min.z + STRUT,
            ],
          })
        );
        body.visible = name === 'car';
        return [
          name,
          { ...look, ...model.rides[name], body, wheels, doors, sides, lids },
        ];
      })
    );
    return {
      rides,
      shadow: blobMaterial(),
      lamp: headlightMaterial(),
      road: roadMaterial(hue),
    };
  }, [model, hue]);
  const under = useRef();
  const beam = useRef();
  const lit = useRef(0);
  const logoShade = useRef(0);
  const speed = useRef(0);
  const at = useRef({ x: START });
  // The ride on the road, the one it came from, and how far the change has got
  const change = useRef({ now: 'car', was: null, t: 1, way: 1 });
  // Doors and sides open when the ride has stopped somewhere new, and a tap opens or shuts them
  const door = useRef({ k: 0, shut: false });
  useEffect(() => {
    door.current.shut = false;
  }, [index, on]);
  const opens = on && ['car', 'shelter'].includes(rideOf(items[index]));
  const press = usePress(() => {
    door.current.shut = !door.current.shut;
  });
  const box = useRef();
  const floating = on && !rideOf(items[index]);
  const school = useRef(items.find((item) => !rideOf(item)));
  if (floating) school.current = items[index];

  useFrame(({ clock }, dt) => {
    // It moves along when the visitor is at the microphone behind it
    const to = on ? stopAt(index, items.length) : away ? 3.2 : START;
    const x = near(at.current.x, to, 2.6, dt);
    at.current.x = x;

    // One ride leaves the way the visitor is going, and the next comes in behind it
    const c = change.current;
    const want = on ? rideOf(items[index]) : 'car';
    if (c.t >= 1 && want !== c.now) {
      c.was = c.now;
      c.t = c.was ? 0 : LEAVE; // a logo sees itself out
      c.way = to < x ? -1 : 1;
    }
    if (c.t <= LEAVE) c.now = want; // still time to change which one comes
    if (c.t < 1)
      c.t = still() ? 1 : Math.min(1, c.t + Math.min(dt, 0.05) / PASS);
    const leaving = c.t < LEAVE;
    const part = leaving ? c.t / LEAVE : (c.t - LEAVE) / (1 - LEAVE);
    const seen = leaving
      ? 1 - smooth(clamp((part - 0.3) / 0.7, 0, 1))
      : smooth(clamp(part / 0.55, 0, 1));
    const off = c.way * RUN * (leaving ? part ** 2 : -((1 - part) ** 3));
    const active = leaving ? c.was : c.now;
    const spot = x + off;

    for (const [name, r] of Object.entries(rides)) {
      const here = name === active && seen > 0;
      const rolled = r.body.visible ? spot - r.body.position.x : 0;
      r.body.visible = here;
      if (!here) continue;
      r.fade(seen);
      const pace = rolled / Math.max(dt, 0.001);
      speed.current = near(speed.current, pace, 8, dt);
      const t = still() ? 0 : clock.elapsedTime;
      const jolt =
        Math.abs(speed.current) > 0.05 ? Math.abs(Math.sin(t * 22)) * 0.012 : 0;
      r.body.position.set(spot, jolt, ROAD_Z);
      // It leans back as it pulls away and settles as it stops
      r.body.rotation.z = clamp(speed.current * 0.006, -0.05, 0.05);
      r.wheels.forEach((w) => {
        w.rotation.z -= rolled / r.wheel;
      });
    }
    const d = door.current;
    const parked = opens && c.t >= 1 && Math.abs(to - x) < 0.04;
    d.k = near(
      d.k,
      parked && !d.shut ? 1 : 0,
      !opens ? 9 : c.now === 'car' ? 3.6 : 2.2,
      dt
    );
    rides.car.doors.forEach((g, i) => {
      const { position } = g.userData.rest;
      g.position.z = position.z + DOOR_OUT * smooth(clamp(d.k * 4, 0, 1));
      g.position.x =
        position.x +
        (i ? 1 : -1) * DOOR_ALONG * smooth(clamp((d.k - 0.12) / 0.86, 0, 1));
    });
    // The shelter lifts its lids first, then its sides come out beneath them; shut, a lid is a plain wall
    const lift = smooth(clamp(d.k / 0.6, 0, 1));
    const out = smooth(clamp((d.k - 0.4) / 0.58, 0, 1));
    rides.shelter.sides.forEach((g, i) => {
      g.position.z =
        g.userData.rest.position.z + (i ? 1 : -1) * SIDE_OUT * (1 - out);
    });
    rides.shelter.lids.forEach((g, i) => {
      g.rotation.x = (i ? -1 : 1) * (1 - lift) * (Math.PI / 2);
      g.scale.z = 1 + (LID_LONG - 1) * (1 - lift);
    });
    if (box.current) box.current.position.x = x;

    follow.current = on ? x - START : 0;
    lit.current = near(lit.current, on ? 1 : 0, 4, dt);
    const { half: long, beam: ahead } = rides[active] || {
      half: LOGO_HALF,
      beam: 0,
    };
    // The shadow and the light on the road come and go with the ride; under a logo there is only a faint shadow
    const s = under.current;
    s.position.x = active ? spot : x;
    s.scale.x = long / LOOK.car.half;
    const floats = !c.now && !leaving;
    logoShade.current = near(logoShade.current, floats ? 0.4 : 0, 6, dt);
    shadow.uniforms.uOn.value = active ? seen : logoShade.current;
    beam.current.position.x = spot + long + 1.25;
    lamp.uniforms.uOn.value =
      ahead * seen * (0.35 + 0.65 * lit.current) * (1 - 0.85 * daylight.value);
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
      {opens && (
        <mesh
          ref={box}
          position={[START, 0.8, ROAD_Z]}
          visible={false}
          {...press}
        >
          <boxGeometry args={[3.2, 1.6, 1.8]} />
        </mesh>
      )}
      <FloatingLogo item={school.current} on={floating} {...{ at, change }} />
    </>
  );
}
