// The robotaxi drives a road along the front of the desk, back through the jobs: one sign per stop. The
// camera rides along, because the stage writes where the car is into `follow`.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { roadSign } from '../screens';
import { daylight } from '../baked';
import { blobMaterial, headlightMaterial, roadMaterial } from '../light';
import { near, roomLight, usePress, useTexture } from './shared';

export const START = -5.4;
export const ROAD_Z = 5;
const WHEEL = 0.396;

const stopAt = (i, n) => START + (i * 11.4) / Math.max(1, n - 1);

function Sign({ item, x, i, index, on, onIndex }) {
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
    const want = !on ? 0 : i === index ? 1 : 0.34 + 0.06 * over.current;
    k.current = near(k.current, want, 6, dt);
    const v = Math.max(0.0001, k.current);
    board.current.scale.setScalar(v);
    board.current.position.y = 0.1 + 2.2 * v;
    board.current.rotation.y = (1 - Math.min(1, v)) * 0.5;
    post.current.scale.set(1, 0.1 + 2.2 * v, 1);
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

export function Road({ on, items, index, onIndex, model, hue, follow, away }) {
  const { car, wheels, shadow, lamp, road } = useMemo(() => {
    const car = model.pivot('car', { at: [START, 0, ROAD_Z] });
    const wheels = [0, 1, 2, 3].map((i) =>
      model.pivot(`wheel${i}`, { parent: car })
    );
    return {
      car,
      wheels,
      shadow: blobMaterial(),
      lamp: headlightMaterial(),
      road: roadMaterial(hue),
    };
  }, [model, hue]);
  const under = useRef();
  const beam = useRef();
  const lit = useRef(0);
  const speed = useRef(0);

  useFrame(({ clock }, dt) => {
    // It moves along when the visitor is at the microphone behind it
    const to = on ? stopAt(index, items.length) : away ? 3.2 : START;
    const before = car.position.x;
    car.position.x = near(before, to, 2.6, dt);
    const moved = car.position.x - before;
    speed.current = near(speed.current, moved / Math.max(dt, 0.001), 8, dt);
    wheels.forEach((w) => {
      w.rotation.z -= moved / WHEEL;
    });
    // It leans back as it pulls away and settles as it stops
    car.rotation.z = THREE.MathUtils.clamp(speed.current * 0.006, -0.05, 0.05);
    car.position.y =
      Math.abs(speed.current) > 0.05
        ? Math.abs(Math.sin(clock.elapsedTime * 22)) * 0.012
        : 0;
    follow.current = on ? car.position.x - START : 0;
    lit.current = near(lit.current, on ? 1 : 0, 4, dt);
    under.current.position.x = car.position.x;
    beam.current.position.x = car.position.x + 3.1;
    lamp.uniforms.uOn.value =
      (0.35 + 0.65 * lit.current) * (1 - 0.85 * daylight.value);
    road.uniforms.uOn.value = lit.current;
    road.uniforms.uCar.value = car.position.x;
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
      {items.map((item, i) => (
        <Sign
          key={item.slug}
          {...{ item, i, index, on, onIndex }}
          x={stopAt(i, items.length)}
        />
      ))}
    </>
  );
}
