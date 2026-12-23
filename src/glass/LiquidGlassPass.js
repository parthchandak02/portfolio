import * as THREE from 'three';
import { KawaseBlurPass, KernelSize, Pass } from 'postprocessing';
import { MAX_LENSES } from './lenses';

// The liquid glass, drawn by the 3D canvas under the page's cards (see docs/liquid-glass.md).
//
// Each lens is a rounded rectangle of glass lying on the scene. Its rim (the bezel) is curved like a squircle, so
// light passing down through it is refracted by Snell's law and the scene under the rim is drawn in towards the
// middle, a little differently for red, green and blue, which fringes the edge with colour the way real glass
// does. The middle is flat and frosted. A thin specular line runs round the rim, brightest where the rim faces the
// light, with a fainter reflection on the far side; the light swings gently with the pointer. The tint adapts to
// what is behind: bright light is pressed down in dark mode and the glass whitens in light mode, so the card's
// words always read.
//
// The shader follows docs/3d-debugging.md: no reversed smoothstep edges, no pow() of a value that can go below
// zero, no atan at the origin.

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const fragmentShader = /* glsl */ `
#define MAX_LENSES ${MAX_LENSES}
uniform sampler2D inputBuffer;
uniform sampler2D blurBuffer;
uniform vec2 uView;      // the canvas in CSS pixels
uniform float uDpr;      // device pixels per CSS pixel
uniform int uCount;
uniform vec4 uBox[MAX_LENSES];   // left, top, right, bottom (CSS px, y down)
uniform vec4 uClip[MAX_LENSES];  // the box each lens is cut to
uniform vec4 uShape[MAX_LENSES]; // corner radius, bezel width, thickness, visible amount
uniform vec4 uFade[MAX_LENSES];  // a fade under the band bar: clear above .x, solid below .y (CSS px)
uniform vec2 uLight;     // unit vector, in screen space, pointing towards the light
uniform vec3 uPointer;   // pointer position (CSS px) and how lit it makes the glass
uniform float uDark;     // 1 in dark mode, 0 in light
uniform float uFrost;    // 0 clear, 1 fully frosted
uniform float uRimFrost; // the same on the rim, where the bent scene shows
uniform float uDispersion;
uniform vec4 uTint;      // solid fill, dimming (dark), whiteness (light), pointer glow
uniform vec2 uLightAmt;  // rim highlight, inner sheen
uniform float uDebug;     // 1 draws a grid in place of the scene, to see the bending (?glass=grid)
varying vec2 vUv;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// The direction out of a rounded box from a point inside it: towards the nearest edge, or radially in the corners
vec2 outwardOf(vec2 p, vec2 b, float r) {
  vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  vec2 q = abs(p) - b + r;
  vec2 g;
  if (q.x > 0.0 && q.y > 0.0) g = normalize(q);
  else g = q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  return s * g;
}

vec2 toUv(vec2 p) {
  return vec2(p.x / uView.x, 1.0 - p.y / uView.y);
}

vec3 grid(vec2 p) {
  vec2 cell = floor(p / 24.0);
  float check = mod(cell.x + cell.y, 2.0);
  vec2 line = abs(fract(p / 24.0) - 0.5);
  float ink = 1.0 - smoothstep(0.44, 0.48, max(line.x, line.y));
  return mix(vec3(0.02, 0.03, 0.05) + check * 0.03, vec3(0.9, 0.35, 0.1), ink);
}

vec3 sampleAt(vec2 p, float frost) {
  if (uDebug > 0.5) return grid(p);
  vec2 uv = clamp(toUv(p), vec2(0.0), vec2(1.0));
  vec3 sharp = texture2D(inputBuffer, uv).rgb;
  vec3 soft = texture2D(blurBuffer, uv).rgb;
  return mix(sharp, soft, frost);
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uView;
  vec4 base = uDebug > 0.5 ? vec4(grid(p), 1.0) : texture2D(inputBuffer, vUv);

  // The topmost lens under this pixel (later ones are drawn over earlier ones, as the page stacks them)
  int hit = -1;
  vec4 box = vec4(0.0);
  vec4 shape = vec4(0.0);
  vec4 fade = vec4(0.0);
  for (int i = 0; i < MAX_LENSES; i++) {
    if (i >= uCount) break;
    vec4 c = uClip[i];
    if (p.x < c.x || p.y < c.y || p.x > c.z || p.y > c.w) continue;
    vec4 b = uBox[i];
    vec2 half_ = (b.zw - b.xy) * 0.5;
    if (sdRoundBox(p - (b.xy + b.zw) * 0.5, half_, uShape[i].x) < 1.0) {
      hit = i;
      box = b;
      shape = uShape[i];
      fade = uFade[i];
    }
  }
  if (hit < 0 || (fade.x > 0.0 && p.y < fade.x)) {
    gl_FragColor = base;
    return;
  }

  vec2 centre = (box.xy + box.zw) * 0.5;
  vec2 halfSize = (box.zw - box.xy) * 0.5;
  vec2 q = p - centre;
  float radius = shape.x;
  float bezel = max(shape.y, 1.0);
  float thickness = shape.z;
  float amount = shape.w;
  // under the band bar the glass fades out with the card's own mask
  float shown = fade.y > fade.x ? clamp((p.y - fade.x) / (fade.y - fade.x), 0.0, 1.0) : 1.0;

  float d = sdRoundBox(q, halfSize, radius);
  // The bending follows a rounder outline than the card's corners, so it turns smoothly round them
  float soft = min(max(radius, bezel), min(halfSize.x, halfSize.y));
  float dSoft = sdRoundBox(q, halfSize, soft);
  vec2 outward = outwardOf(q, halfSize, soft);

  // t runs from 0 at the edge to 1 where the bezel meets the flat middle. The rim is a squircle,
  // h(t) = (1 - (1 - t)^4)^(1/4): it rises steeply at the edge and flattens smoothly into the face.
  float t = clamp(-dSoft / bezel, 0.0, 1.0);
  float s = 1.0 - t;
  float s2 = s * s;
  float k = max(1.0 - s2 * s2, 1e-3);
  float slope = s2 * s * pow(k, -0.75) * (thickness / bezel) * amount;
  vec3 normal = normalize(vec3(outward * slope, 1.0));

  // A ray from the eye straight down into the glass, bent once at the surface (Snell), travels to the scene
  // through the glass's depth. Red, green and blue bend by slightly different amounts.
  vec3 ray = vec3(0.0, 0.0, -1.0);
  float depth = thickness * 0.7;
  vec3 rR = refract(ray, normal, 1.0 / (1.5 - uDispersion));
  vec3 rG = refract(ray, normal, 1.0 / 1.5);
  vec3 rB = refract(ray, normal, 1.0 / (1.5 + uDispersion));
  vec2 oR = rR.xy / max(-rR.z, 0.25) * depth;
  vec2 oG = rG.xy / max(-rG.z, 0.25) * depth;
  vec2 oB = rB.xy / max(-rB.z, 0.25) * depth;

  // Frosted in the middle; a little clearer on the rim, so the bent scene shows there
  float frost = mix(uRimFrost, uFrost, smoothstep(0.15, 1.0, t)) * amount;
  vec3 col = vec3(
    sampleAt(p + oR, frost).r,
    sampleAt(p + oG, frost).g,
    sampleAt(p + oB, frost).b
  );

  // Adaptive tint: keep the words on the card readable whatever is behind
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 darkGlass = col * 0.72 / (1.0 + uTint.y * lum) + vec3(0.0030, 0.0032, 0.0042);
  vec3 lightGlass = mix(col, vec3(0.96, 0.965, 0.975), clamp(uTint.z + 0.2 * (1.0 - lum), 0.0, 1.0));
  col = mix(lightGlass, darkGlass, uDark);
  // a solid fill over the glass, up to the plain card surface
  col = mix(col, mix(vec3(0.95, 0.95, 0.97), vec3(0.0044, 0.0048, 0.0074), uDark), uTint.x);

  // Light on the rim: a hairline round the edge and a soft sheen inside the bezel, both strongest where the rim
  // faces the light, with a fainter reflection on the far side
  float inside = max(-d, 0.0);
  float facing = dot(outward, uLight);
  float near = max(facing, 0.0);
  float far = max(-facing, 0.0);
  float spec = near * near + 0.5 * far * far;
  float hairline = exp(-inside * uDpr / 1.3);
  float sheen = exp(-inside / (bezel * 0.3));
  float rimLight = mix(0.5, 0.42, uDark);
  col += vec3(1.0) * (hairline * (0.08 + 0.92 * spec) * rimLight * uLightAmt.x + sheen * spec * mix(0.08, 0.035, uDark) * uLightAmt.y) * amount;
  // and a slight shade on the rim facing away, which gives the glass its edge on a light page
  col *= 1.0 - (1.0 - uDark) * 0.08 * hairline * (1.0 - spec) * amount;

  // The glass lights up from within where the pointer is, and glows more while pressed
  vec2 dp = p - uPointer.xy;
  float glow = uPointer.z * exp(-dot(dp, dp) / (2.0 * 140.0 * 140.0));
  col += vec3(1.0) * glow * mix(0.06, 0.012, uDark) * uTint.w * amount;

  // Antialiased edge, one device pixel wide
  float mask = clamp(0.5 - d * uDpr, 0.0, 1.0) * clamp(amount * 4.0, 0.0, 1.0) * shown;
  gl_FragColor = vec4(mix(base.rgb, col, mask), base.a);
}
`;

export class LiquidGlassPass extends Pass {
  constructor() {
    super('LiquidGlassPass');
    const lens = () =>
      Array.from({ length: MAX_LENSES }, () => new THREE.Vector4());
    this.fullscreenMaterial = new THREE.ShaderMaterial({
      name: 'LiquidGlass',
      vertexShader,
      fragmentShader,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        inputBuffer: { value: null },
        blurBuffer: { value: null },
        uView: { value: new THREE.Vector2(1, 1) },
        uDpr: { value: 1 },
        uCount: { value: 0 },
        uBox: { value: lens() },
        uClip: { value: lens() },
        uShape: { value: lens() },
        uFade: { value: lens() },
        uLight: { value: new THREE.Vector2(-0.5, -0.86) },
        uPointer: { value: new THREE.Vector3(-1e4, -1e4, 0) },
        uDark: { value: 1 },
        uFrost: { value: 0.9 },
        uRimFrost: { value: 0.2 },
        uDispersion: { value: 0.035 },
        uDebug: { value: 0 },
        uTint: { value: new THREE.Vector4(0, 5.5, 0.5, 1) },
        uLightAmt: { value: new THREE.Vector2(1, 1) },
      },
    });
    // The frost: the scene blurred at half size. Only drawn while a lens is on screen.
    this.blur = new KawaseBlurPass({
      kernelSize: KernelSize.LARGE,
      resolutionScale: 0.5,
    });
    this.blurTarget = new THREE.WebGLRenderTarget(1, 1, {
      depthBuffer: false,
      type: THREE.HalfFloatType,
    });
    this.blurTarget.texture.name = 'LiquidGlass.Frost';
    this.drawn = 0;
  }

  get uniforms() {
    return this.fullscreenMaterial.uniforms;
  }

  initialize(renderer, alpha, frameBufferType) {
    this.blur.initialize(renderer, alpha, frameBufferType);
    if (frameBufferType !== undefined) {
      this.blurTarget.texture.type = frameBufferType;
    }
  }

  render(renderer, inputBuffer, outputBuffer) {
    const u = this.uniforms;
    // the first frame draws the frost too, so its shaders are built up front rather than when a card first shows
    if (u.uCount.value > 0 || this.drawn === 0)
      this.blur.render(renderer, inputBuffer, this.blurTarget);
    u.inputBuffer.value = inputBuffer.texture;
    u.blurBuffer.value = this.blurTarget.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
    renderer.render(this.scene, this.camera);
    this.drawn += 1;
  }

  setSize(width, height) {
    this.blur.setSize(width, height);
    this.blurTarget.setSize(
      Math.max(1, Math.round(width / 2)),
      Math.max(1, Math.round(height / 2))
    );
  }

  dispose() {
    this.blur.dispose();
    this.blurTarget.dispose();
    this.fullscreenMaterial.dispose();
    super.dispose();
  }
}
