// The desk's light is baked in Blender (scripts/desk) into pictures already in screen colours: one set for
// night, one for day. This material shows a blend of the two and adds only what a picture can't hold, the
// shine that moves with the camera. It costs one texture-lit pass and no live shadows.
import * as THREE from 'three';

// Shared by every baked material, so one write per frame turns the whole desk from night to day
export const daylight = { value: 0 };
// Light spreads out from the lamp: how far it has got, in scene units, when the desk is first switched on. A
// change between night and day runs the same way.
export const reach = { value: 0 };
export const LAMP = new THREE.Vector3(-3.4, 3.8, -3);
export const FAR = 24;

const FINISH = {
  matte: { color: '#000', roughness: 0.85, metalness: 0 },
  gloss: { color: '#000', roughness: 0.22, metalness: 0 },
  metal: { color: '#8d9096', roughness: 0.34, metalness: 1 },
  brass: { color: '#b98a3a', roughness: 0.26, metalness: 1 },
};
const SHINE = { matte: 0.35, gloss: 1, metal: 0.55, brass: 0.8 };

const NONE = { value: new THREE.Vector2(0, 0) };

/** `day` is a uniform, because the light of day arrives later than the rest. `soft` lets a thing with a clipping plane fade out in fine grain before the cut: x is how wide the fade is, and
 *  y is 1 on the side that must fill exactly the grains the other side leaves open. */
export function bakedMaterial(finish, night, day, glow, soft = NONE) {
  const m = new THREE.MeshStandardMaterial({
    ...FINISH[finish],
    emissive: '#fff',
    emissiveMap: night,
    envMapIntensity: SHINE[finish],
    toneMapped: false,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dayMap = day;
    shader.uniforms.uDay = daylight;
    shader.uniforms.uReach = reach;
    shader.uniforms.uLamp = { value: LAMP };
    shader.uniforms.uGlow = glow;
    shader.uniforms.uSoft = soft;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStands;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvStands = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D dayMap;\nuniform float uDay;\nuniform float uReach;\nuniform vec3 uLamp;\nvarying vec3 vStands;\nuniform float uGlow;\nuniform vec2 uSoft;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 atNight = texture2D(emissiveMap, vEmissiveMapUv).rgb;
        vec3 atDay = texture2D(dayMap, vEmissiveMapUv).rgb;
        float away = distance(vStands, uLamp);
        float dayHere = smoothstep(0.0, 1.0, uDay * 1.8 - 0.8 * min(away / ${FAR.toFixed(1)}, 1.0));
        float lit = mix(0.07, 1.0, smoothstep(0.0, 5.0, uReach - away));
        totalEmissiveRadiance *= mix(atNight, atDay, dayHere) * lit * (1.0 + uGlow * 0.45);
        #if NUM_CLIPPING_PLANES > 0
          float past = max(clippingPlanes[0].w - dot(vClipPosition, clippingPlanes[0].xyz), 0.0);
          float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (past < uSoft.x * mix(grain, 1.0 - grain, uSoft.y)) discard;
        #endif`
      );
  };
  // One program for them all: they differ only in uniforms
  m.customProgramCacheKey = () => 'baked';
  return m;
}

/** Dark see-through glass, for windows. */
export const glassMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: '#06090b',
    roughness: 0.04,
    metalness: 0,
    envMapIntensity: 2.2,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    toneMapped: false,
  });
