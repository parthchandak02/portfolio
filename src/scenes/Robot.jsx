import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { isPhone } from '../hooks/quality';
import { usePointer } from './pointer';
import {
  approach,
  blinkOpen,
  clamp,
  IDLE_AFTER,
  idleGaze,
  layout,
  lookAt,
  nextBlink,
  PITCH,
  toScene,
  YAW,
} from './robotMotion';

// A small hovering robot that watches the visitor: its head and eyes turn to the pointer, it blinks, bobs, and
// when nobody moves for a while it looks about. Built from three.js primitives, nothing downloaded. The site's
// spectrum stays in the picture: the robot smiles in a rainbow and wears the prism on its chest, white light in
// and a spectrum out. See docs/scenes.md for the props every scene receives.

const reduceMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// red (0) to violet (1), as plain HSV; every term is defined for any input (see docs/3d-debugging.md)
const SPECTRUM = `
  vec3 spectrum(float t) {
    float h = clamp(t, 0.0, 1.0) * 0.8;
    return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  }`;
const flatVert = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// The smile: a short arc whose colour runs through the spectrum. Bright enough to bloom on the dark page.
const smileFrag = `${SPECTRUM}
  uniform float uLight; uniform float uWide; uniform float uTime; varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(0.9, 0.36);
    float r = 0.55;
    float d = abs(length(p - vec2(0.0, 0.42)) - r);
    float band = 1.0 - smoothstep(0.034, 0.052, d);
    float ends = 1.0 - smoothstep(0.2 * uWide, 0.2 * uWide + 0.08, abs(p.x));
    vec3 c = spectrum(p.x / 0.6 + 0.5 + 0.04 * sin(uTime * 0.8));
    c = pow(max(c, 0.0), vec3(2.2)) * mix(2.6, 1.05, uLight);
    gl_FragColor = vec4(c, band * ends);
  }`;

// The chest badge: a prism outline, a thin white ray in, and a fan of spectrum out
const badgeFrag = `${SPECTRUM}
  uniform float uLight; uniform float uTime; varying vec2 vUv;
  float tri(vec2 p, float r) {
    const float k = 1.7320508;
    p.x = abs(p.x) - r; p.y = p.y + r / k;
    if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
    p.x -= clamp(p.x, -2.0 * r, 0.0);
    return -length(p) * sign(p.y);
  }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(0.94, 0.56);
    vec2 c = vec2(-0.12, 0.01);
    float d = tri(p - c, 0.15);
    float outline = 1.0 - smoothstep(0.008, 0.02, abs(d));
    float body = (1.0 - smoothstep(-0.004, 0.004, d)) * 0.14;
    // the ray in, rising from the lower left to the middle of the prism's left face
    float yl = c.y + 0.035 + (p.x - c.x + 0.07) * 0.32;
    float ray = (1.0 - smoothstep(0.006, 0.014, abs(p.y - yl))) * smoothstep(-0.44, -0.34, p.x)
              * step(0.0, d) * step(p.x, c.x);
    // the fan out of the middle of the right face, spreading downwards, red on top
    float q = p.x - c.x - 0.075;
    float s = (p.y - c.y - 0.04) / max(q, 0.001);
    float tt = (s + 0.95) / 0.85;
    float fan = smoothstep(0.0, 0.06, tt) * (1.0 - smoothstep(0.94, 1.0, tt)) * step(0.0, q) * smoothstep(0.0, 0.012, d)
              * (1.0 - smoothstep(0.22, 0.34, q));
    float shimmer = 0.85 + 0.15 * sin(uTime * 2.2 - q * 40.0);
    vec3 white = vec3(mix(1.0, 0.92, uLight));
    vec3 col = white * (outline + ray + body) + spectrum(1.0 - tt) * fan * shimmer;
    float a = clamp(outline + ray + body + fan, 0.0, 1.0);
    col = pow(max(col, 0.0), vec3(2.2)) * mix(2.4, 1.05, uLight);
    gl_FragColor = vec4(col, a);
  }`;

// The room it stands in: a soft pool of light behind it, which on the dark page lifts it off the black
const stageFrag = `uniform float uLight; varying vec2 vUv;
  void main() {
    float r = length((vUv - 0.5) * vec2(2.0, 2.0));
    float a = 1.0 - smoothstep(0.0, 1.0, r);
    vec3 c = vec3(0.016, 0.017, 0.022);
    // gone well before the page is light, so it never reads as a grey cloud on the way
    float dark = 1.0 - uLight;
    gl_FragColor = vec4(c, a * dark * dark * dark * dark);
  }`;

// The glow it hovers on: a soft pool of spectrum on the dark page, a soft shadow on the light one
const poolFrag = `${SPECTRUM}
  uniform float uLight; uniform float uLift; varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = 1.0 - smoothstep(0.0, 1.0, r);
    a = a * a;
    vec3 glow = mix(spectrum(vUv.x), vec3(1.0), 0.45);
    vec3 c = mix(pow(glow, vec3(2.2)) * 0.9, vec3(0.05, 0.06, 0.09), uLight);
    gl_FragColor = vec4(c, a * mix(0.55, 0.22, uLight) * uLift);
  }`;

const WAVE = 2.2; // seconds of waving hello

const flat = (fragmentShader, uniforms, extra = {}) =>
  new THREE.ShaderMaterial({
    vertexShader: flatVert,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    ...extra,
  });

const Robot = ({ lightMode, isPlayMode = false, focusHue = null }) => {
  const pointer = usePointer();
  const { size } = useThree();
  const still = useMemo(reduceMotion, []);

  const root = useRef(null);
  const body = useRef(null);
  const head = useRef(null);
  const eyes = useRef(null);
  const armL = useRef(null);
  const armR = useRef(null);
  const pool = useRef(null);
  const stage = useRef(null);
  const lights = useRef({});

  const seg = isPhone ? 3 : 5;
  const geo = useMemo(
    () => ({
      head: new RoundedBoxGeometry(2.4, 1.72, 1.7, seg, 0.52),
      face: new RoundedBoxGeometry(2.0, 1.24, 0.3, seg, 0.14),
      badge: new RoundedBoxGeometry(1.12, 0.68, 0.24, seg, 0.13),
      eye: new THREE.CapsuleGeometry(0.15, 0.16, 4, isPhone ? 10 : 16),
      sphere: new THREE.SphereGeometry(1, isPhone ? 28 : 48, isPhone ? 20 : 32),
      small: new THREE.SphereGeometry(1, 20, 14),
      ear: new THREE.CylinderGeometry(0.3, 0.3, 0.18, isPhone ? 20 : 32),
      stalk: new THREE.CylinderGeometry(0.035, 0.05, 0.5, 10),
      neck: new THREE.CylinderGeometry(0.26, 0.32, 0.4, 24),
      limb: new THREE.CapsuleGeometry(0.16, 0.62, 4, 12),
      smile: new THREE.PlaneGeometry(0.9, 0.36),
      badgeArt: new THREE.PlaneGeometry(0.94, 0.56),
      pool: new THREE.PlaneGeometry(3.4, 0.9),
      stage: new THREE.PlaneGeometry(1, 1),
    }),
    [seg]
  );

  const mat = useMemo(() => {
    const uLight = { value: lightMode ? 1 : 0 };
    const uTime = { value: 0 };
    return {
      uLight,
      uTime,
      shell: new THREE.MeshPhysicalMaterial({
        color: '#eeebe6',
        roughness: 0.38,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
      }),
      joint: new THREE.MeshStandardMaterial({
        color: '#3a3f4b',
        roughness: 0.55,
        metalness: 0.3,
      }),
      face: new THREE.MeshPhysicalMaterial({
        color: '#0b0d12',
        roughness: 0.18,
        metalness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      }),
      eye: new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.75, 1.6, 2.0),
        toneMapped: false,
      }),
      accent: new THREE.MeshStandardMaterial({
        color: '#ff6b35', // the site's orange
        roughness: 0.4,
        emissive: '#ff6b35',
        emissiveIntensity: 0.25,
      }),
      bulb: new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        toneMapped: false,
      }),
      smile: flat(smileFrag, { uLight, uTime, uWide: { value: 1 } }),
      badge: flat(badgeFrag, { uLight, uTime }),
      pool: flat(poolFrag, { uLight, uLift: { value: 1 } }),
      stage: flat(stageFrag, { uLight }),
    };
    // built once; the mode eases in through uniforms and colours each frame
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mat).forEach((m) => m.dispose?.());
    },
    [geo, mat]
  );

  // Everything that moves, kept between frames
  const state = useRef({
    t: 0,
    mode: lightMode ? 1 : 0,
    yaw: 0,
    pitch: 0,
    gaze: null,
    blinkIn: 1.2,
    blinkT: -1,
    downSeen: pointer.downAt,
    hopT: -1,
    waveAt: still ? -1 : 0.9, // a hello, shortly after it appears
    appear: still ? 1 : 0,
  });

  const scratch = useMemo(
    () => ({
      eyeDark: new THREE.Color(0.75, 1.6, 2.0),
      eyeLight: new THREE.Color('#1aa6c9'),
      hue: new THREE.Color(),
      tmp: new THREE.Color(),
    }),
    []
  );
  const hue = useMemo(
    () => (focusHue ? new THREE.Color(focusHue) : null),
    [focusHue]
  );

  useFrame((_, rawDelta) => {
    const s = state.current;
    const dt = Math.min(rawDelta, 0.1);
    s.t += dt;
    const now = performance.now();
    const { scale, x, headY } = layout(size.width, size.height);

    // the page's mode eases in over about half a second
    s.mode += ((lightMode ? 1 : 0) - s.mode) * approach(7, dt);
    mat.uLight.value = s.mode;
    mat.uTime.value = s.t;

    // appearing: a small pop
    s.appear = Math.min(1, s.appear + dt / 0.7);
    const a = s.appear;
    const pop = still ? 1 : 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2;

    // hover and, in the playground, a hop on each tap or click
    if (pointer.downAt !== s.downSeen) {
      s.downSeen = pointer.downAt;
      if (isPlayMode && !still) s.hopT = 0;
    }
    let hop = 0;
    if (s.hopT >= 0) {
      s.hopT += dt;
      hop = s.hopT < 0.55 ? Math.sin((Math.PI * s.hopT) / 0.55) : 0;
      if (s.hopT >= 0.55) s.hopT = -1;
    }
    const bob = still ? 0 : Math.sin(s.t * 1.7) * 0.07;
    const lift = bob + hop * 0.55;
    if (stage.current) {
      stage.current.position.set(x, headY - 1.4 * scale, -40);
      stage.current.scale.setScalar(Math.max(size.width, size.height) / 60);
    }
    if (root.current) {
      root.current.position.set(x, headY + lift * scale, 0);
      root.current.scale.setScalar(scale * pop);
    }

    // where to look: the pointer, or, once it has been still a while, a slow look about
    const headPos = { x, y: headY };
    const quiet = (now - pointer.at) / 1000;
    const idle =
      !pointer.seen || quiet > IDLE_AFTER[pointer.touch ? 'touch' : 'mouse'];
    const target = idle
      ? still
        ? { x, y: headY - 0.8 }
        : idleGaze(s.t, headPos)
      : toScene(pointer.x, pointer.y, size.width, size.height);
    const look = lookAt(headPos, target);
    const rate = idle ? 1.6 : still ? 3 : 6;
    s.yaw += (look.yaw - s.yaw) * approach(rate, dt);
    s.pitch += (look.pitch - s.pitch) * approach(rate, dt);
    if (head.current) {
      head.current.rotation.set(
        s.pitch,
        s.yaw,
        still ? 0 : -s.yaw * 0.08 + Math.sin(s.t * 0.9) * 0.015
      );
    }
    if (body.current) {
      body.current.rotation.set(s.pitch * 0.12, s.yaw * 0.28, -s.yaw * 0.05);
    }

    // eyes: lead the head a little, and blink
    s.blinkIn -= dt;
    if (s.blinkIn <= 0 && s.blinkT < 0) {
      s.blinkT = 0;
      s.blinkIn = nextBlink();
    }
    let open = 1;
    if (s.blinkT >= 0) {
      s.blinkT += dt;
      open = blinkOpen(s.blinkT);
      if (s.blinkT > 0.16) s.blinkT = -1;
    }
    // happy eyes in the playground: a touch squashed, like a smile reaching them
    const squint = isPlayMode ? 0.86 : 1;
    if (eyes.current) {
      eyes.current.position.x = (s.yaw / YAW) * 0.1;
      eyes.current.position.y = 0.1 - (s.pitch / PITCH) * 0.06;
      eyes.current.children.forEach((e) => {
        e.scale.y = open * squint;
      });
    }
    mat.smile.uniforms.uWide.value +=
      ((isPlayMode ? 1.25 : 1) - mat.smile.uniforms.uWide.value) *
      approach(4, dt);

    // eye and antenna colours: the band being read tints them, otherwise the bulb drifts through the spectrum
    mat.eye.color.copy(scratch.eyeDark).lerp(scratch.eyeLight, s.mode);
    if (hue) mat.eye.color.lerp(scratch.tmp.copy(hue), 0.35);
    if (hue) scratch.hue.copy(hue);
    else scratch.hue.setHSL((s.t * 0.05) % 1, 0.85, 0.6);
    mat.bulb.color
      .copy(scratch.hue)
      .multiplyScalar(1 + (1 - s.mode) * (1.2 + 0.4 * Math.sin(s.t * 3)));
    mat.accent.emissiveIntensity = 0.25 + (1 - s.mode) * 0.35;

    // arms: a gentle swing, a wave hello, and up with a hop
    const w = s.waveAt >= 0 ? s.t - s.waveAt : -1;
    const raise =
      w > 0 && w < WAVE ? Math.min(1, w / 0.3, (WAVE - w) / 0.3) : 0;
    const swing = still ? 0 : Math.sin(s.t * 1.7 - 0.6) * 0.05;
    if (armL.current) armL.current.rotation.z = -0.22 - swing - hop * 0.9;
    if (armR.current) {
      armR.current.rotation.z =
        0.22 + swing + hop * 0.9 + raise * (2.25 + Math.sin(s.t * 10) * 0.3);
    }

    // the pool below thins as it rises
    if (pool.current) {
      mat.pool.uniforms.uLift.value = clamp(1 - lift * 0.8, 0.3, 1);
      pool.current.scale.setScalar(1 - lift * 0.15);
    }

    // lights follow the mode: a darker room shows the shell's edges, a lighter one keeps it soft
    const L = lights.current;
    if (L.hemi) L.hemi.intensity = 0.75 + s.mode * 1.0;
    if (L.key) L.key.intensity = 2.4 - s.mode * 0.6;
    if (L.rim) L.rim.intensity = 1.8 - s.mode * 1.2;
  });

  return (
    <>
      <hemisphereLight
        ref={(l) => {
          lights.current.hemi = l;
        }}
        args={['#e8eefc', '#2a2530', 1]}
      />
      <directionalLight
        ref={(l) => {
          lights.current.key = l;
        }}
        position={[-5, 7, 10]}
        intensity={2.2}
      />
      <directionalLight
        ref={(l) => {
          lights.current.rim = l;
        }}
        position={[6, 2, 3]}
        intensity={1.2}
        color="#bcd2ff"
      />
      <mesh
        ref={stage}
        geometry={geo.stage}
        material={mat.stage}
        renderOrder={-1}
      />
      <group ref={root}>
        {/* the pool it hovers on, kept level while the body bobs above */}
        <mesh
          ref={pool}
          geometry={geo.pool}
          material={mat.pool}
          position={[0, -3.95, -1]}
        />
        <group ref={body}>
          <mesh
            geometry={geo.sphere}
            material={mat.shell}
            position={[0, -2.35, 0]}
            scale={[1.02, 1.08, 0.86]}
          />
          <mesh
            geometry={geo.badge}
            material={mat.face}
            position={[0, -2.2, 0.8]}
          />
          <mesh
            geometry={geo.badgeArt}
            material={mat.badge}
            position={[0, -2.2, 0.925]}
            renderOrder={2}
          />
          <group ref={armL} position={[-1.0, -1.72, 0]}>
            <mesh
              geometry={geo.limb}
              material={mat.shell}
              position={[0, -0.5, 0]}
            />
            <mesh
              geometry={geo.small}
              material={mat.joint}
              position={[0, -0.98, 0]}
              scale={0.2}
            />
          </group>
          <group ref={armR} position={[1.0, -1.72, 0]}>
            <mesh
              geometry={geo.limb}
              material={mat.shell}
              position={[0, -0.5, 0]}
            />
            <mesh
              geometry={geo.small}
              material={mat.joint}
              position={[0, -0.98, 0]}
              scale={0.2}
            />
          </group>
          <mesh
            geometry={geo.neck}
            material={mat.joint}
            position={[0, -1.08, 0]}
          />
        </group>
        <group ref={head}>
          <mesh geometry={geo.head} material={mat.shell} />
          <mesh
            geometry={geo.face}
            material={mat.face}
            position={[0, -0.02, 0.76]}
          />
          <group ref={eyes} position={[0, 0.1, 0.93]}>
            <mesh
              geometry={geo.eye}
              material={mat.eye}
              position={[-0.44, 0, 0]}
              scale={[1, 1, 0.3]}
            />
            <mesh
              geometry={geo.eye}
              material={mat.eye}
              position={[0.44, 0, 0]}
              scale={[1, 1, 0.3]}
            />
          </group>
          <mesh
            geometry={geo.smile}
            material={mat.smile}
            position={[0, -0.3, 0.925]}
            renderOrder={2}
          />
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 1.2, 0, 0]}>
              <mesh
                geometry={geo.ear}
                material={mat.joint}
                rotation={[0, 0, Math.PI / 2]}
              />
              <mesh
                geometry={geo.ear}
                material={mat.accent}
                rotation={[0, 0, Math.PI / 2]}
                position={[side * 0.06, 0, 0]}
                scale={[0.62, 1, 0.62]}
              />
            </group>
          ))}
          <mesh
            geometry={geo.stalk}
            material={mat.joint}
            position={[0, 1.1, 0]}
          />
          <mesh
            geometry={geo.small}
            material={mat.bulb}
            position={[0, 1.4, 0]}
            scale={0.13}
          />
        </group>
      </group>
    </>
  );
};

export default Robot;
