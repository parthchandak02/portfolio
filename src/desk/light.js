// The light drawn live on the desk: the torch's beam, the rainbow, the trail between stations and the pool
// of colour under each. All additive and flat on the mat. Shaders follow docs/3d-debugging.md: no reversed
// smoothstep, no pow of a negative, no atan at the origin.
import * as THREE from 'three';

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const additive = (uniforms, fragmentShader, defines = {}) =>
  new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

/** The rainbow: one band per station, fanning out from the prism along +x of a 10 x 7 plane. */
export const fanMaterial = (colors) =>
  additive(
    {
      uColors: { value: colors.map((c) => new THREE.Color(c)) },
      uBand: { value: 0 },
      uFocus: { value: 0 },
      uTime: { value: 0 },
      uDay: { value: 0 },
    },
    `
    varying vec2 vUv;
    uniform vec3 uColors[BANDS];
    uniform float uBand, uFocus, uTime, uDay;
    vec3 band(float t) {
      float x = clamp(t, 0.0, 1.0) * float(BANDS - 1);
      vec3 c = uColors[0];
      for (int i = 1; i < BANDS; i++) c = mix(c, uColors[i], smoothstep(0.0, 1.0, clamp(x - float(i - 1), 0.0, 1.0)));
      return c;
    }
    void main() {
      vec2 p = vec2(vUv.x * 10.0 + 0.0001, (vUv.y - 0.5) * 7.0);
      float r = length(p);
      // From just above straight ahead (red) down towards the visitor (violet)
      float a = atan(p.y, p.x);
      float t = (0.10 - a) / 0.40;
      float soft = 0.05 + 0.02 * r;
      float inside = smoothstep(-soft, soft, t) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, t));
      float reach = smoothstep(0.25, 0.7, r) * (1.0 - smoothstep(4.0, 9.6, r));
      float shimmer = 0.93 + 0.07 * sin(t * 26.0 + uTime * 0.7) * sin(r * 1.7 - uTime * 0.5);
      float near = 1.0 / (0.55 + 0.32 * r);
      float d = t * float(BANDS - 1) - uBand;
      float mine = exp(-d * d * 1.4);
      float level = mix(0.85, 0.22 + 1.5 * mine, uFocus);
      vec3 c = band(t);
      gl_FragColor = vec4(c * c * inside * reach * shimmer * near * level * mix(1.0, 0.62, uDay), 1.0);
      #include <colorspace_fragment>
    }`,
    { BANDS: colors.length }
  );

/** The white beam from the torch, along x. */
export const beamMaterial = () =>
  additive(
    { uDay: { value: 0 } },
    `
    varying vec2 vUv;
    uniform float uDay;
    void main() {
      float y = abs(vUv.y - 0.5) * 2.0;
      float core = 1.0 - smoothstep(0.0, 0.34, y);
      float halo = 1.0 - smoothstep(0.0, 1.0, y);
      float ends = smoothstep(0.0, 0.03, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
      gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * ends * (core * 0.8 + halo * 0.16) * mix(1.0, 0.6, uDay), 1.0);
      #include <colorspace_fragment>
    }`
  );

export const trailMaterial = () =>
  additive(
    {
      uFrom: { value: new THREE.Color() },
      uTo: { value: new THREE.Color() },
      uHead: { value: 0 },
      uFade: { value: 0 },
    },
    `
    varying vec2 vUv;
    uniform vec3 uFrom, uTo;
    uniform float uHead, uFade;
    void main() {
      float y = abs(vUv.y - 0.5) * 2.0;
      float line = 1.0 - smoothstep(0.08, 0.3, y);
      float halo = 1.0 - smoothstep(0.0, 1.0, y);
      float behind = uHead - vUv.x;
      float drawn = smoothstep(0.0, 0.04, behind);
      float head = drawn * exp(-max(behind, 0.0) * 7.0);
      vec3 c = mix(uFrom, uTo, smoothstep(0.0, 0.7, vUv.x));
      gl_FragColor = vec4(c * (line * 0.55 + halo * 0.12) * (drawn * 0.6 + head * 1.6) * uFade, 1.0);
      #include <colorspace_fragment>
    }`
  );

export const padMaterial = (color) =>
  additive(
    {
      uColor: { value: new THREE.Color(color) },
      uOn: { value: 0 },
      uRings: { value: 0 },
      uTime: { value: 0 },
      uDay: { value: 0 },
    },
    `
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform float uOn, uRings, uTime, uDay;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float pool = 1.0 - smoothstep(0.0, 1.0, r);
      float wave = fract(r * 1.6 - uTime * 0.22);
      float ring = smoothstep(0.0, 0.06, wave) * (1.0 - smoothstep(0.06, 0.16, wave));
      float v = pool * pool * mix(0.42, 0.16, uRings) + ring * pool * 0.26 * uRings;
      gl_FragColor = vec4(uColor * v * uOn * mix(1.0, 0.55, uDay), 1.0);
      #include <colorspace_fragment>
    }`
  );

/** The prism's glass: clear face on, bright at a glance, with a little of the spectrum in between. */
export const glassMaterial = () => {
  const m = additive(
    { uDay: { value: 0 }, uTime: { value: 0 } },
    `
    varying vec3 vNormalAt, vToEye;
    varying float vHigh;
    uniform float uDay, uTime;
    void main() {
      float facing = abs(dot(normalize(vNormalAt), normalize(vToEye)));
      float edge = 1.0 - facing;
      vec3 hue = 0.5 + 0.5 * cos(6.2832 * (edge * 1.3 + vHigh * 0.45 + uTime * 0.03 + vec3(0.0, 0.33, 0.67)));
      vec3 c = vec3(0.75, 0.85, 1.0) * (0.045 + 0.42 * edge * edge * edge) + hue * 0.13 * edge * (0.35 + vHigh);
      gl_FragColor = vec4(c * 0.2 * mix(1.0, 0.8, uDay), 1.0);
      #include <colorspace_fragment>
    }`
  );
  m.vertexShader = `
    varying vec3 vNormalAt, vToEye;
    varying float vHigh;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      vNormalAt = normalMatrix * normal;
      vToEye = -at.xyz;
      vHigh = position.y + 0.5;
      gl_Position = projectionMatrix * at;
    }
  `;
  return m;
};

/** A soft dark pool under something that moves, since the baked light can't follow it. */
export const blobMaterial = () => {
  const m = additive(
    { uOn: { value: 1 } },
    `
    varying vec2 vUv;
    uniform float uOn;
    void main() {
      vec2 p = abs(vUv - 0.5) * 2.0;
      float v = (1.0 - smoothstep(0.45, 1.0, p.x)) * (1.0 - smoothstep(0.35, 1.0, p.y));
      gl_FragColor = vec4(0.0, 0.0, 0.0, v * 0.62 * uOn);
    }`
  );
  m.blending = THREE.NormalBlending;
  return m;
};

/** The road along the front of the desk: it darkens the wood, and its line lights up behind the car. */
export const roadMaterial = (color) => {
  const m = additive(
    {
      uColor: { value: new THREE.Color(color) },
      uOn: { value: 0 },
      uCar: { value: 0 },
    },
    `
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform float uOn, uCar;
    void main() {
      float x = (vUv.x - 0.5) * 18.4;
      float y = abs(vUv.y - 0.5) * 2.0;
      float ends = smoothstep(0.0, 0.03, vUv.x) * (1.0 - smoothstep(0.97, 1.0, vUv.x));
      float edge = smoothstep(0.86, 0.885, y) * (1.0 - smoothstep(0.915, 0.94, y));
      float dash = smoothstep(0.0, 0.04, fract(x * 1.25)) * (1.0 - smoothstep(0.52, 0.56, fract(x * 1.25)));
      float line = (1.0 - smoothstep(0.03, 0.055, y)) * dash;
      float behind = 1.0 - smoothstep(uCar - 0.4, uCar + 0.2, x);
      vec3 paint = mix(vec3(0.55), uColor * 1.15, behind * uOn);
      float marks = max(edge * 0.5, line * (0.55 + 0.45 * uOn));
      float a = mix(0.46, 0.62, uOn) * (1.0 - smoothstep(0.95, 1.0, y));
      gl_FragColor = vec4(mix(vec3(0.008, 0.009, 0.014), paint, marks), max(a, marks) * ends);
      #include <colorspace_fragment>
    }`
  );
  m.blending = THREE.NormalBlending;
  return m;
};

/** What the car's lights throw on the road ahead, along +x. */
export const headlightMaterial = () =>
  additive(
    { uOn: { value: 0 } },
    `
    varying vec2 vUv;
    uniform float uOn;
    void main() {
      float y = abs(vUv.y - 0.5) * 2.0;
      float wide = 0.45 + 0.5 * vUv.x;
      float v = (1.0 - smoothstep(wide * 0.35, wide, y)) * (1.0 - smoothstep(0.05, 1.0, vUv.x));
      gl_FragColor = vec4(vec3(1.0, 0.9, 0.72) * v * 0.34 * uOn, 1.0);
      #include <colorspace_fragment>
    }`
  );

/** Rings of sound, spreading from the middle of a square. */
export const ringMaterial = (color) =>
  additive(
    {
      uColor: { value: new THREE.Color(color) },
      uOn: { value: 0 },
      uTime: { value: 0 },
    },
    `
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform float uOn, uTime;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float wave = fract(r * 2.6 - uTime * 0.45);
      float ring = smoothstep(0.0, 0.08, wave) * (1.0 - smoothstep(0.1, 0.5, wave));
      float v = ring * smoothstep(0.22, 0.4, r) * (1.0 - smoothstep(0.45, 1.0, r));
      gl_FragColor = vec4(uColor * v * 0.4 * uOn, 1.0);
      #include <colorspace_fragment>
    }`
  );
