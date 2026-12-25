// The desk's light is baked in Blender (scripts/desk) into pictures already in screen colours: one set for
// night, one for day. This material shows a blend of the two and adds only what a picture can't hold, the
// shine that moves with the camera. It costs one texture-lit pass and no live shadows.
import * as THREE from 'three';

// Shared by every baked material, so one write per frame turns the whole desk from night to day
export const daylight = { value: 0 };

const FINISH = {
  matte: { color: '#000', roughness: 0.85, metalness: 0 },
  gloss: { color: '#000', roughness: 0.22, metalness: 0 },
  metal: { color: '#8d9096', roughness: 0.34, metalness: 1 },
  brass: { color: '#b98a3a', roughness: 0.26, metalness: 1 },
};
const SHINE = { matte: 0.35, gloss: 1, metal: 0.55, brass: 0.8 };

const DARK = { value: new THREE.Color(0, 0, 0) };

/** `edge` is the light along the cut where a clipping plane slices the thing, if it has one. */
export function bakedMaterial(finish, night, day, glow, edge = DARK) {
  const m = new THREE.MeshStandardMaterial({
    ...FINISH[finish],
    emissive: '#fff',
    emissiveMap: night,
    envMapIntensity: SHINE[finish],
    toneMapped: false,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dayMap = { value: day };
    shader.uniforms.uDay = daylight;
    shader.uniforms.uGlow = glow;
    shader.uniforms.uEdge = edge;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D dayMap;\nuniform float uDay;\nuniform float uGlow;\nuniform vec3 uEdge;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 atNight = texture2D(emissiveMap, vEmissiveMapUv).rgb;
        vec3 atDay = texture2D(dayMap, vEmissiveMapUv).rgb;
        totalEmissiveRadiance *= mix(atNight, atDay, uDay) * (1.0 + uGlow * 0.45);
        #if NUM_CLIPPING_PLANES > 0
          float past = max(clippingPlanes[0].w - dot(vClipPosition, clippingPlanes[0].xyz), 0.0);
          totalEmissiveRadiance += uEdge * (exp(-past * 26.0) + 0.3 * exp(-past * 4.0));
        #endif`
      );
  };
  // One program for them all: they differ only in uniforms
  m.customProgramCacheKey = () => 'baked';
  return m;
}
