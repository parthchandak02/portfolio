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
 * Where and how big the robot stands for a canvas `w` by `h` px. The page's name and title sit at the top
 * (top-centre on a desktop, the top third on a phone), so the robot stands below them, where the prism does.
 */
export const layout = (w, h) => {
  const phone = w < 600;
  const halfH = h / 2 / ZOOM;
  const scale = phone ? clamp(w / 460, 0.62, 0.86) : clamp(h / 820, 0.9, 1.25);
  // the head's centre, as a share of the height down the screen
  const headAt = phone ? 0.57 : 0.62;
  return { scale, x: 0, headY: halfH - headAt * 2 * halfH, phone };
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
