// The microcontroller: its display lifts off the desk on its wires and shows one project at a time, changing
// block by block, while the lamps on the breadboard blink as the data comes in.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { screenPicture } from '../screens';
import { keep, swapMaterial } from '../swap';
import { near, roomLight, smooth, still, usePress } from './shared';

// As modelled (scripts/desk/models.py)
const AT = new THREE.Vector3(4.85, 0.07, 2.25);
const TURN = (-7 * Math.PI) / 180;
const place = (x, y, z) =>
  new THREE.Vector3(x, y, z)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), TURN)
    .add(AT);
const FLAT = place(0.92, 0, 0.62);
const RAISED = place(0.1, 1.62, -0.35);
const UP = (66 * Math.PI) / 180;
const BIG = 1.85;
const CHANGING = 0.9; // seconds

const LAMPS = [0, 1, 2].map((i) => place(0.2 + i * 0.22, 0.29, -0.75));
const WIRES = ['#b3261c', '#23252c', '#d99a1c', '#d8d6cf', '#d2591a'].map(
  (color, i) => ({
    color,
    from: place(-0.08 - (4 - i) * 0.08, 0.3, 1.1),
    pin: new THREE.Vector3(-0.2 + i * 0.1, 0.1, 0.46),
  })
);

/** A wire that hangs between two points that move: a tube bent along a curve on the graphics card. */
const wireMaterial = (color) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uLight: { value: 1 },
      uP: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
    },
    vertexShader: `
      uniform vec3 uP[4];
      varying vec3 vOut;
      void main() {
        float t = position.y + 0.5;
        float s = 1.0 - t;
        vec3 c = s*s*s*uP[0] + 3.0*s*s*t*uP[1] + 3.0*s*t*t*uP[2] + t*t*t*uP[3];
        vec3 d = s*s*(uP[1]-uP[0]) + 2.0*s*t*(uP[2]-uP[1]) + t*t*(uP[3]-uP[2]);
        vec3 along = normalize(d + vec3(0.0, 0.0001, 0.0));
        vec3 side = normalize(cross(along, vec3(1.0, 0.0, 0.13)));
        vec3 other = cross(along, side);
        vOut = side * position.x + other * position.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(c + vOut * 0.024, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uLight;
      varying vec3 vOut;
      void main() {
        float lit = 0.55 + 0.45 * dot(normalize(vOut), vec3(-0.4, 0.82, 0.41));
        gl_FragColor = vec4(uColor * lit * uLight, 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });

export function Signals({ on, items, index, onIndex, model }) {
  const { display, screen, picture, wires } = useMemo(() => {
    const display = model.pivot('display', { at: FLAT.toArray(), turn: TURN });
    display.rotation.order = 'YXZ';
    return {
      display,
      screen: swapMaterial('blocks'),
      picture: keep(screenPicture),
      wires: WIRES.map((w) => ({ ...w, material: wireMaterial(w.color) })),
    };
  }, [model]);
  useLayoutEffect(() => {
    model.node('screen_display').traverse((o) => {
      if (o.isMesh) o.material = screen;
    });
  }, [model, screen]);
  useEffect(() => picture.clear, [picture]);
  useEffect(() => {
    screen.show(picture(items[on ? index : 0]), still());
  }, [on, index, items, screen, picture]);

  const k = useRef(0);
  const lamps = useRef([]);
  const pin = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const now = still() ? 0 : clock.elapsedTime;
    const { uT } = screen.uniforms;
    uT.value = Math.min(1, uT.value + Math.min(dt, 0.05) / CHANGING);
    k.current = near(k.current, on ? 1 : 0, 3.2, dt);
    const u = smooth(Math.min(1, k.current));
    display.position.lerpVectors(FLAT, RAISED, u);
    display.position.y += Math.sin(now * 1.1) * 0.035 * u;
    display.rotation.set(
      UP * u + Math.sin(now * 0.8) * 0.02 * u,
      TURN * (1 - u),
      0
    );
    display.scale.setScalar(1 + (BIG - 1) * u);
    display.updateWorldMatrix(true, false);

    wires.forEach(({ from, pin: at, material }) => {
      const [a, b, c, d] = material.uniforms.uP.value;
      a.copy(from);
      d.copy(display.localToWorld(pin.copy(at)));
      const far = a.distanceTo(d);
      b.copy(a);
      b.y += 0.25 + far * 0.3;
      c.copy(d);
      c.z += 0.1 + 0.25 * u;
      c.y += 0.22 * (1 - u) - 0.3 * u;
      material.uniforms.uLight.value = roomLight();
    });

    // One lamp says it is running; the other two flicker while a picture comes in
    lamps.current.forEach((m, i) => {
      const busy = uT.value < 1;
      const lit =
        i === 0
          ? Math.sin(now * 3) > -0.4
          : busy && Math.sin(now * (31 + i * 17)) > 0;
      m?.color.set(lit ? '#ffb54a' : '#6b5531');
    });
  });

  const press = usePress(() => onIndex((index + 1) % items.length));
  return (
    <>
      {wires.map(({ color, material }) => (
        <mesh key={color} material={material} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 8, 28, true]} />
        </mesh>
      ))}
      {LAMPS.map((at, i) => (
        <mesh key={i} position={at}>
          <capsuleGeometry args={[0.058, 0.11, 4, 14]} />
          <meshBasicMaterial
            ref={(m) => {
              lamps.current[i] = m;
            }}
            toneMapped={false}
          />
        </mesh>
      ))}
      {on ? (
        <mesh
          position={RAISED}
          rotation={[UP - Math.PI / 2, 0, 0]}
          visible={false}
          {...press}
        >
          <planeGeometry args={[2.5, 1.85]} />
        </mesh>
      ) : null}
    </>
  );
}
