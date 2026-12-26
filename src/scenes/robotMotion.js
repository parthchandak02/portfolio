// The robot's arithmetic, kept apart from three.js so it can be tested in node (test/robotMotion.test.js).

export const ZOOM = 60; // the canvas camera's: CSS px per scene unit
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** A window point (CSS px) in scene units, for a canvas `w` by `h` px whose top-left is the window's. */
export const toScene = (x, y, w, h, zoom = ZOOM) => ({
  x: (x - w / 2) / zoom,
  y: (h / 2 - y) / zoom,
});

// How far in front of the face the pointer is taken to be: nearer turns the head more for the same distance
export const DEPTH = 5.5;
export const YAW = 0.75; // radians, either way
export const PITCH = 0.42;

/** Head turn (yaw) and nod (pitch) to look from `head` at `target`, both in scene units. */
export const lookAt = (head, target, depth = DEPTH) => ({
  yaw: clamp(Math.atan2(target.x - head.x, depth), -YAW, YAW),
  // three.js: a positive x rotation tips the face down, so looking up is negative
  pitch: clamp(-Math.atan2(target.y - head.y, depth), -PITCH, PITCH),
});

/** Frame-rate independent easing towards a goal: the share of the gap to close in `dt` seconds at `rate`. */
export const approach = (rate, dt) => 1 - Math.exp(-rate * Math.max(0, dt));

/**
 * The model's joints: where each sits in the one above it, in the model's units, and how it rests. The left limbs
 * are the right ones mirrored (`flip`), so one set of angles moves both.
 */
export const MODEL = {
  eyeLevel: 298.5, // the eyes' height above the model's origin
  top: 347,
  floor: -339,
  joints: {
    torso: { at: [-0.2, 58.9, 2], turn: [0, 0, 0] },
    neck: { at: [0.2, 189.8, 5.3], turn: [0, 0, 0] },
    head: { at: [0.2, 183.6, 18.6], turn: [0, 0, 0] },
    armR: { at: [72.1, 124.5, -1.8], turn: [0, 0, 0.09] },
    elbowR: { at: [45.4, -78.2, 4.9], turn: [0, -0.14, 0] },
    armL: { at: [-72.2, 124.5, -1.8], turn: [0, 0, -0.09], flip: true },
    elbowL: { at: [45.4, -78.2, 4.9], turn: [0, -0.14, 0] },
    pelvis: { at: [1.4, 24.2, 4.7], turn: [0, 0, 0] },
    hipR: { at: [51.7, -63.3, 14.9], turn: [0.13, 0.31, 0] },
    kneeR: { at: [-2.6, -114.5, -2.9], turn: [-0.14, 0, 0] },
    footR: { at: [0, -160.4, -18.7], turn: [0, 0, 0] },
    hipL: { at: [-51.7, -63.3, 14.9], turn: [0.13, -0.33, 0], flip: true },
    kneeL: { at: [-2.6, -114.5, -2.9], turn: [-0.14, 0, 0] },
    footL: { at: [0, -160.4, -18.7], turn: [0, 0, 0] },
  },
};

const mix = (a, b, t) => a + (b - a) * t;

/**
 * Where and how big the robot stands for a canvas `w` by `h` px. The page's name and title sit at the top
 * (top-centre on a desktop, the top third on a phone), so in the page it stands below them, close up, and runs
 * off the bottom edge. `play` (0 to 1) steps back to the whole figure, alone in the playground.
 */
export const layout = (w, h, play = 0) => {
  const phone = w < 600;
  const halfH = h / 2 / ZOOM;
  // CSS px per model unit
  const near = phone ? clamp(w / 330, 0.95, 1.4) : clamp(h / 600, 1.2, 1.9);
  const far = Math.min((h * 0.82) / (MODEL.top - MODEL.floor), w / 330);
  // the eyes' height, as a share of the way down the screen
  const nearAt = phone ? 0.58 : 0.61;
  const farAt =
    0.5 - ((MODEL.eyeLevel - (MODEL.top + MODEL.floor) / 2) * far) / h;
  const scale = mix(near, far, play) / ZOOM;
  const headY = halfH - mix(nearAt, farAt, play) * 2 * halfH;
  return {
    scale,
    x: 0,
    headY,
    floorY: headY - (MODEL.eyeLevel - MODEL.floor) * scale,
    phone,
  };
};

/** Eye openness (1 open, 0 shut) `t` seconds into a blink lasting `dur` seconds. */
export const blinkOpen = (t, dur = 0.16) => {
  if (t <= 0 || t >= dur) return 1;
  const s = Math.sin((Math.PI * t) / dur);
  return Math.max(0.06, 1 - s);
};

/** Seconds until the next blink: mostly every two to five, sometimes a quick second one. */
export const nextBlink = (rand = Math.random) =>
  rand() < 0.18 ? 0.22 + rand() * 0.1 : 2 + rand() * 3;

/** Where an idle robot looks, `t` seconds in: a slow wander round a point a little below its eyes. */
export const idleGaze = (t, head) => ({
  x: head.x + Math.sin(t * 0.31) * 2.6 + Math.sin(t * 0.83 + 1.3) * 0.9,
  y: head.y - 0.6 + Math.sin(t * 0.47 + 0.6) * 1.1,
});

export const IDLE_AFTER = { mouse: 4.5, touch: 2.5 }; // seconds without a move before it looks about
