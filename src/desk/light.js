// What the road needs drawn live: its paint, the shadow under a ride and its headlights. Shaders follow
// docs/3d-debugging.md: no reversed smoothstep, no pow of a negative, no atan at the origin.
import * as THREE from 'three';

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const additive = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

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
