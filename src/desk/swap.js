// A screen that changes from one picture to the next in its own way: the tablet's is painted on in strokes, the
// little display's changes block by block. `t` runs from 0 to 1. The model's screens hang their pictures from
// the top (glTF), so v runs downwards.
import * as THREE from 'three';

export const STROKES = 5;

const REVEAL = {
  strokes: `
    float row = min(floor(vUv.y * ${STROKES}.0), ${STROKES - 1}.0);
    float along = mix(vUv.x, 1.0 - vUv.x, mod(row, 2.0));
    float bristle = 0.035 * sin(vUv.y * 190.0) + 0.02 * sin(vUv.y * 77.0 + row);
    float k = 1.0 - smoothstep(-0.02, 0.0, (row + along + bristle) / ${STROKES}.0 - uT * 1.05);`,
  blocks: `
    vec2 cell = floor(vUv * vec2(30.0, 18.0));
    float when = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453) * 0.55 + cell.x / 30.0 * 0.4;
    float k = step(when, uT * 1.02);`,
};

export function swapMaterial(kind) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uOld: { value: null },
      uNew: { value: null },
      uT: { value: 1 },
      uLight: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uOld, uNew;
      uniform float uT, uLight;
      void main() {
        ${REVEAL[kind]}
        vec3 c = mix(texture2D(uOld, vUv).rgb, texture2D(uNew, vUv).rgb, k);
        gl_FragColor = vec4(c * uLight, 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  /** Start changing to `texture`. */
  m.show = (texture, atOnce) => {
    const { uOld, uNew, uT } = m.uniforms;
    if (uNew.value === texture) return;
    uOld.value = uNew.value || texture;
    uNew.value = texture;
    uT.value = atOnce ? 1 : 0;
  };
  return m;
}

/** Pictures made as they are needed. The last few are kept, and the rest let go. */
export function keep(make, most = 6) {
  const kept = new Map();
  const get = (item) => {
    const t = kept.get(item) || make(item);
    kept.delete(item);
    kept.set(item, t);
    if (kept.size > most) {
      const [oldest, old] = kept.entries().next().value;
      old.dispose();
      kept.delete(oldest);
    }
    return t;
  };
  get.clear = () => {
    kept.forEach((t) => t.dispose());
    kept.clear();
  };
  return get;
}
