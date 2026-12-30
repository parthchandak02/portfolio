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

/** `day` is a uniform, because the light of day arrives later than the rest. `violet` is how much of the room's
 *  violet light the surface takes, 0 to 1: least by the lamp, whose own light stays warm. */
export function bakedMaterial(finish, night, day, glow, violet = 0) {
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
    shader.uniforms.uViolet = { value: violet };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStands;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvStands = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D dayMap;\nuniform float uDay;\nuniform float uReach;\nuniform vec3 uLamp;\nvarying vec3 vStands;\nuniform float uGlow;\nuniform float uViolet;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 atNight = texture2D(emissiveMap, vEmissiveMapUv).rgb;
        vec3 atDay = texture2D(dayMap, vEmissiveMapUv).rgb;
        float away = distance(vStands, uLamp);
        float dayHere = smoothstep(0.0, 1.0, uDay * 1.8 - 0.8 * min(away / ${FAR.toFixed(1)}, 1.0));
        float lit = mix(0.07, 1.0, smoothstep(0.0, 5.0, uReach - away));
        vec3 seen = mix(atNight, atDay, dayHere);
        vec3 cool = dot(seen, vec3(0.2126, 0.7152, 0.0722)) * mix(vec3(1.02, 0.82, 2.55), vec3(1.0, 0.94, 1.6), dayHere);
        seen = mix(seen, cool, uViolet * mix(smoothstep(0.5, 6.0, away), 1.0, dayHere));
        totalEmissiveRadiance *= seen * lit * (1.0 + uGlow * 0.45);`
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
