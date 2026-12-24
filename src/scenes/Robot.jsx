import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { usePointer } from './pointer';
import {
  approach,
  blinkOpen,
  clamp,
  IDLE_AFTER,
  idleGaze,
  layout,
  lookAt,
  MODEL,
  nextBlink,
  PITCH,
  toScene,
  YAW,
} from './robotMotion';

// A humanoid robot that watches the visitor: its head, chest and eyes turn to the pointer, it breathes, blinks,
// waves hello, and when nobody moves for a while it looks about. In the page it stands behind the text from the
// chest up; the playground steps back to show all of it, and a tap there makes it hop and wave.
//
// The model is "NEXBOT - robot character concept" by aximoris, from the Spline Community, under CC BY 4.0. The
// licence asks for a visible credit: the registry's `credit` puts one on the page, so keep it with the model.
// scripts/robot/README.md says how the file was made. The materials, eyes, chest mark and movement are ours.
// The site's spectrum stays in the picture: a rainbow is reflected in the visor and the prism is on its chest.

export const MODEL_URL = '/gltf/nexbot.glb';
const withMeshopt = (loader) => loader.setMeshoptDecoder(MeshoptDecoder);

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

// The eyes: two shapes lit up in a grid of small lamps, drawn straight onto the visor's curve. Head units.
const EYES = `
  uniform float uOpen; uniform float uHappy; uniform vec2 uGaze; uniform vec3 uEye; varying vec3 vAt;
  float eyeShape(vec2 p) {
    // open: a tall rounded bar; happy: an arch
    vec2 q = vec2(p.x, p.y / max(uOpen, 0.08));
    q.y -= clamp(q.y, -3.6, 3.6);
    float bar = length(q) - 5.4;
    float arch = max(abs(length(p + vec2(0.0, 4.0)) - 7.6) - 2.0, -p.y - 3.0);
    return mix(bar, arch, uHappy);
  }
  float eyeLight() {
    if (vAt.z < 0.0) return 0.0;
    vec2 p = vAt.xy - vec2(0.0, 56.0) - uGaze;
    p.x = abs(p.x) - 15.5;
    float pitch = 2.5;
    vec2 cell = (floor(p / pitch) + 0.5) * pitch;
    float lamp = 1.0 - smoothstep(0.75, 1.1, length(p - cell));
    float lit = 1.0 - smoothstep(-0.9, 0.9, eyeShape(cell));
    // too small on screen to draw lamp by lamp (a phone, or the figure far off): one even glow, no moire
    float px = length(fwidth(vAt.xy));
    float far = smoothstep(0.45, 1.0, px);
    float solid = 0.6 * (1.0 - smoothstep(-0.8, 0.8, eyeShape(p)));
    return mix(lamp * lit, solid, far);
  }`;

// The chest mark: a prism outline, a thin white ray in, and a fan of spectrum out
const MARK = `${SPECTRUM}
  uniform float uTime; uniform float uLight; varying vec3 vAt;
  float tri(vec2 p, float r) {
    const float k = 1.7320508;
    p.x = abs(p.x) - r; p.y = p.y + r / k;
    if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
    p.x -= clamp(p.x, -2.0 * r, 0.0);
    return -length(p) * sign(p.y);
  }
  // rgb: its light; a: where the shell under it goes dark, as ink on the white shell
  vec4 markAt() {
    if (vAt.z < 0.0) return vec4(0.0);
    vec2 p = (vAt.xy - vec2(0.0, 118.0)) / 62.0;
    if (abs(p.x) > 0.5 || abs(p.y) > 0.3) return vec4(0.0);
    vec2 c = vec2(-0.03, 0.01);
    float d = tri(p - c, 0.15);
    float outline = 1.0 - smoothstep(0.008, 0.02, abs(d));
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
    vec3 col = vec3(outline + ray) * (1.0 - uLight) + spectrum(1.0 - tt) * fan * shimmer;
    col = pow(max(col, 0.0), vec3(2.2)) * mix(1.8, 0.9, uLight);
    return vec4(col, clamp(outline + ray + fan, 0.0, 1.0) * uLight);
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

const WAVE = 2.4; // seconds of waving hello
const TURN = Math.PI / 2;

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

// A standard material that also draws its own light on the surface: `head` declares it, `light` is a vec4:
// rgb is added to the emission, a darkens the surface. `vAt` is the point on the part, in the part's units.
const lit = (material, uniforms, head, light) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAt = position;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${head}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec4 drawn = ${light};
        totalEmissiveRadiance += drawn.rgb;
        diffuseColor.rgb *= 1.0 - 0.96 * drawn.a;`
      );
  };
  material.customProgramCacheKey = () => light;
  return material;
};

// What the robot's shell reflects: a dark studio with soft lamps, and the site's spectrum as a tall strip.
// Drawn once into a small environment map; nothing is downloaded.
const studio = (gl) => {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0.012, 0.013, 0.017);
  const made = [];
  const lamp = (color, power, [x, y, z], w, h) => {
    const g = new THREE.PlaneGeometry(w, h);
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(power),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    made.push(g, m);
  };
  lamp('#ffffff', 5, [-7, 6, 5], 4, 6); // key, upper left
  lamp('#cfdcff', 3.5, [9, 3, -1], 2, 10); // cool edge, right
  lamp('#cfdcff', 3.5, [-9, 1, -3], 2, 10); // and left
  lamp('#ffffff', 2.2, [0, 10, -1], 9, 3); // from above
  lamp('#8fa3c8', 0.5, [0, -9, 4], 12, 4); // off the floor
  const n = 14;
  for (let i = 0; i < n; i += 1) {
    const a = 0.52 + (i / n) * 0.42; // round to the right of the visitor
    lamp(
      new THREE.Color().setHSL((i / (n - 1)) * 0.78, 1, 0.5),
      3.4,
      [Math.sin(a) * 9, 2.2, Math.cos(a) * 9],
      0.3,
      5.5
    );
  }
  const pmrem = new THREE.PMREMGenerator(gl);
  const target = pmrem.fromScene(room, 0.015);
  pmrem.dispose();
  made.forEach((x) => x.dispose());
  return target;
};

// The file's parts are packed as small integers under a scaling node. Unpack each into its joint's own units, so
// the shaders above can place the eyes and the mark by the part's real measurements.
const unpack = (scene) => {
  const parts = {};
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    // a part with two materials arrives as a group of meshes, so go up to the joint, which has the plain name
    let joint = o.parent;
    const toJoint = o.matrix.clone();
    while (joint && !(joint.name in MODEL.joints)) {
      toJoint.premultiply(joint.matrix);
      joint = joint.parent;
    }
    if (!joint) return;
    const g = new THREE.BufferGeometry();
    ['position', 'normal'].forEach((name) => {
      const from = o.geometry.attributes[name];
      const to = new Float32Array(from.count * 3);
      for (let i = 0; i < from.count; i += 1) {
        to[i * 3] = from.getX(i);
        to[i * 3 + 1] = from.getY(i);
        to[i * 3 + 2] = from.getZ(i);
      }
      g.setAttribute(name, new THREE.BufferAttribute(to, 3));
    });
    g.setIndex(o.geometry.index.clone());
    g.applyMatrix4(toJoint);
    (parts[joint.name] ??= []).push({ geometry: g, kind: o.material.name });
  });
  return parts;
};

const Joint = ({ name, joints, parts, mat, children }) => {
  const { at, turn, flip } = MODEL.joints[name];
  return (
    <group
      ref={(g) => {
        joints.current[name] = g;
      }}
      position={at}
      rotation={turn}
      scale={[flip ? -1 : 1, 1, 1]}
    >
      {(parts[name] ?? []).map(({ geometry, kind }) => (
        <mesh
          key={kind}
          geometry={geometry}
          material={name === 'torso' && kind === 'Body' ? mat.chest : mat[kind]}
        />
      ))}
      {children}
    </group>
  );
};

const Robot = ({ lightMode, isPlayMode = false, focusHue = null }) => {
  const pointer = usePointer();
  const { size, gl } = useThree();
  const still = useMemo(reduceMotion, []);
  const file = useLoader(GLTFLoader, MODEL_URL, withMeshopt);
  const parts = useMemo(() => unpack(file.scene), [file]);

  const root = useRef(null);
  const pool = useRef(null);
  const stage = useRef(null);
  const joints = useRef({});
  const lights = useRef({});

  const geo = useMemo(
    () => ({
      pool: new THREE.PlaneGeometry(420, 90),
      stage: new THREE.PlaneGeometry(1, 1),
    }),
    []
  );

  const mat = useMemo(() => {
    const env = studio(gl);
    const uLight = { value: lightMode ? 1 : 0 };
    const uTime = { value: 0 };
    const eye = {
      uOpen: { value: 1 },
      uHappy: { value: 0 },
      uGaze: { value: new THREE.Vector2() },
      uEye: { value: new THREE.Color() },
    };
    const shell = () =>
      new THREE.MeshPhysicalMaterial({
        roughness: 0.42,
        metalness: 0.35,
        clearcoat: 0.6,
        clearcoatRoughness: 0.25,
        envMap: env.texture,
        side: THREE.DoubleSide, // hides pinholes along the simplified seams
      });
    return {
      env,
      uLight,
      uTime,
      eye,
      Body: shell(),
      chest: lit(shell(), { uTime, uLight }, MARK, 'markAt()'),
      Parts: new THREE.MeshStandardMaterial({
        roughness: 0.3,
        metalness: 0.9,
        envMap: env.texture,
      }),
      Head: lit(
        new THREE.MeshPhysicalMaterial({
          color: '#050608',
          roughness: 0.08,
          metalness: 0.4,
          clearcoat: 1,
          clearcoatRoughness: 0.03,
          envMap: env.texture,
        }),
        eye,
        EYES,
        'vec4(uEye * eyeLight(), 0.0)'
      ),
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
  useEffect(
    () => () =>
      Object.values(parts)
        .flat()
        .forEach((p) => p.geometry.dispose()),
    [parts]
  );

  // Everything that moves, kept between frames
  const state = useRef({
    t: 0,
    mode: lightMode ? 1 : 0,
    play: isPlayMode ? 1 : 0,
    yaw: 0,
    pitch: 0,
    blinkIn: 1.6,
    blinkT: -1,
    downSeen: pointer.downAt,
    hopT: -1,
    waveAt: still ? -1 : 0.9, // a hello, shortly after it appears
    appear: still ? 1 : 0,
  });

  const tint = useMemo(
    () => ({
      eyeDark: new THREE.Color(1.7, 2.6, 3.0),
      eyeLight: new THREE.Color(0.75, 1.15, 1.35),
      shellDark: new THREE.Color('#23262d'),
      shellLight: new THREE.Color('#f1f2f5'),
      partsDark: new THREE.Color('#6d727d'),
      partsLight: new THREE.Color('#8d929c'),
    }),
    []
  );
  const hue = useMemo(
    () => (focusHue ? new THREE.Color(focusHue).multiplyScalar(2.4) : null),
    [focusHue]
  );

  useFrame((_, rawDelta) => {
    const s = state.current;
    const J = joints.current;
    const dt = Math.min(rawDelta, 0.1);
    s.t += dt;
    const now = performance.now();

    // the page's mode, and stepping back for the playground, ease in
    s.mode += ((lightMode ? 1 : 0) - s.mode) * approach(7, dt);
    s.play += ((isPlayMode ? 1 : 0) - s.play) * (still ? 1 : approach(3.2, dt));
    mat.uLight.value = s.mode;
    mat.uTime.value = still ? 0 : s.t;
    const { scale, x, headY, floorY } = layout(size.width, size.height, s.play);

    // appearing: rises into place
    s.appear = Math.min(1, s.appear + dt / 0.9);
    const rise = (1 - s.appear) ** 3;

    // in the playground, a hop and a wave on each tap or click
    if (pointer.downAt !== s.downSeen) {
      s.downSeen = pointer.downAt;
      if (isPlayMode && !still && s.hopT < 0) {
        s.hopT = 0;
        if (s.t - s.waveAt > WAVE) s.waveAt = s.t + 0.25;
      }
    }
    let hop = 0; // height, 0 to 1
    let crouch = 0; // knees bent, before and after
    if (s.hopT >= 0) {
      s.hopT += dt;
      const h = s.hopT / 0.85;
      if (h >= 1) s.hopT = -1;
      else {
        hop = h > 0.2 && h < 0.75 ? Math.sin((Math.PI * (h - 0.2)) / 0.55) : 0;
        crouch =
          h <= 0.2
            ? Math.sin((Math.PI * h) / 0.2)
            : h >= 0.75
              ? Math.sin((Math.PI * (h - 0.75)) / 0.25)
              : 0;
      }
    }
    const breath = still ? 0 : Math.sin(s.t * 1.5);
    const sway = still ? 0 : Math.sin(s.t * 0.55);

    // legs: feet stay on the floor while the knees bend, so the hips come down by what the legs shorten
    const bend = crouch * 0.5 + hop * 0.12;
    const drop = 126 * (1 - Math.cos(bend)) * 2 * (crouch > 0 ? 1 : 0);
    if (root.current) {
      root.current.position.set(
        x,
        headY + (hop * 46 - drop - rise * 160 - MODEL.eyeLevel) * scale,
        0
      );
      root.current.scale.setScalar(scale);
    }
    if (stage.current) {
      stage.current.position.set(x, headY - 1.4, -40);
      stage.current.scale.setScalar(Math.max(size.width, size.height) / 60);
    }
    if (pool.current) {
      pool.current.position.set(x, floorY, -10);
      pool.current.scale.setScalar(scale * (1 - hop * 0.25));
      mat.pool.uniforms.uLift.value = clamp(1 - hop * 0.6, 0.3, 1) * (1 - rise);
    }

    // where to look: the pointer, or, once it has been still a while, a slow look about
    const headPos = { x, y: headY };
    const quiet = (now - pointer.at) / 1000;
    const idle =
      !pointer.seen || quiet > IDLE_AFTER[pointer.touch ? 'touch' : 'mouse'];
    const target = idle
      ? still
        ? headPos
        : idleGaze(s.t, headPos)
      : toScene(pointer.x, pointer.y, size.width, size.height);
    const look = lookAt(headPos, target);
    const rate = idle ? 1.6 : still ? 3 : 6;
    s.yaw += (look.yaw - s.yaw) * approach(rate, dt);
    s.pitch += (look.pitch - s.pitch) * approach(rate, dt);

    // the turn is shared down the spine: hips a little, chest more, the head the rest
    J.pelvis?.rotation.set(0, s.yaw * 0.08, sway * 0.012);
    J.torso?.rotation.set(
      s.pitch * 0.1 + breath * 0.008 + crouch * 0.12,
      s.yaw * 0.26,
      -s.yaw * 0.03 + sway * 0.012
    );
    J.neck?.rotation.set(s.pitch * 0.3, s.yaw * 0.25, 0);
    J.head?.rotation.set(
      s.pitch * 0.85 + breath * 0.006,
      s.yaw * 0.74,
      still ? 0 : -s.yaw * 0.07 + sway * 0.02
    );

    // eyes: lead the head a little, blink, and smile in the playground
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
    const eye = mat.eye;
    const waved = s.waveAt >= 0 ? s.t - s.waveAt : -1;
    const waving = waved > 0 && waved < WAVE;
    eye.uOpen.value = open;
    eye.uHappy.value +=
      ((waving || s.hopT >= 0 ? 1 : 0) - eye.uHappy.value) * approach(12, dt);
    eye.uGaze.value.set(
      (s.yaw / YAW) * 5 + (look.yaw - s.yaw) * 5,
      (-s.pitch / PITCH) * 3
    );
    eye.uEye.value.copy(tint.eyeDark).lerp(tint.eyeLight, s.mode);
    if (hue) eye.uEye.value.lerp(hue, 0.55);

    // arms: loose at the sides, out with a hop, and one up to wave. The left ones are mirrored in the model, so
    // the same angles work for both.
    const raise = waving ? Math.min(1, waved / 0.45, (WAVE - waved) / 0.45) : 0;
    const up = raise * raise * (3 - 2 * raise);
    ['L', 'R'].forEach((side) => {
      const w = side === 'R' ? up : 0;
      const arm = J[`arm${side}`];
      const elbow = J[`elbow${side}`];
      if (!arm || !elbow) return;
      const out = 0.16 + breath * 0.012 + hop * 0.55 + crouch * 0.1;
      arm.rotation.set(-0.06 * (1 - w), 0, out * (1 - w) + 0.4 * w);
      elbow.rotation.order = 'ZXY';
      elbow.rotation.set(
        (-0.32 - hop * 0.3 - crouch * 0.4) * (1 - w),
        -0.14 - TURN * w,
        (2.6 + Math.sin(s.t * 9) * 0.26) * w
      );
      const hip = J[`hip${side}`];
      const knee = J[`knee${side}`];
      const foot = J[`foot${side}`];
      if (hip) hip.rotation.x = 0.13 - bend;
      if (knee) knee.rotation.x = -0.14 + bend * 2;
      if (foot) foot.rotation.x = -bend + hop * 0.5;
    });

    // graphite in the dark, white in the light, so the page's words read over it either way
    const m = s.mode;
    mat.Body.color.copy(tint.shellDark).lerp(tint.shellLight, m);
    mat.Body.metalness = 0.35 - m * 0.3;
    mat.Body.envMapIntensity = 1 - m * 0.45; // white shows a lamp far more than graphite does
    mat.chest.envMapIntensity = mat.Body.envMapIntensity;
    mat.chest.color.copy(mat.Body.color);
    mat.chest.metalness = mat.Body.metalness;
    mat.Parts.color.copy(tint.partsDark).lerp(tint.partsLight, m);
    const L = lights.current;
    if (L.hemi) L.hemi.intensity = 0.5 + m * 0.75;
    if (L.key) L.key.intensity = 1.6 - m * 0.3;
    if (L.rim) L.rim.intensity = 3 - m * 2.2;
  });

  const joint = { joints, parts, mat };
  const limbs = (upper, middle, lower) => (side) => (
    <Joint key={side} name={upper + side} {...joint}>
      <Joint name={middle + side} {...joint}>
        {lower ? <Joint name={lower + side} {...joint} /> : null}
      </Joint>
    </Joint>
  );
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
      />
      <directionalLight
        ref={(l) => {
          lights.current.rim = l;
        }}
        position={[8, 5, -5]}
        color="#bcd2ff"
      />
      <mesh
        ref={stage}
        geometry={geo.stage}
        material={mat.stage}
        renderOrder={-1}
      />
      {/* the light it stands in */}
      <mesh ref={pool} geometry={geo.pool} material={mat.pool} />
      <group ref={root}>
        <Joint name="torso" {...joint}>
          <Joint name="neck" {...joint} />
          <Joint name="head" {...joint} />
          {['L', 'R'].map(limbs('arm', 'elbow'))}
        </Joint>
        <Joint name="pelvis" {...joint}>
          {['L', 'R'].map(limbs('hip', 'knee', 'foot'))}
        </Joint>
      </group>
    </>
  );
};

// Fetched with the scene's code, so the model isn't a second wait
useLoader.preload(GLTFLoader, MODEL_URL, withMeshopt);

export default Robot;
