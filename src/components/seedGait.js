// How Centi-seed walks in its Selected work card. Every joint follows from where the body is, so a foot on the ground
// stays exactly where it landed, whichever way the robot goes. Units are the drawing's own (320 wide).
export const SIZE = 1.2; // the robot is drawn a little larger than its own units
export const LEG = 36; // from hip to the sole of the foot, in the robot's units
const REACH = 21; // how far a planted foot sweeps, front to back, in the robot's units
export const STRIDE = REACH * SIZE; // and so how far the body travels over it
const LIFT = 7;
const TOP_SPEED = 52; // units a second
const HOME = 160; // the middle; it rests only a whole number of strides from here, where every foot is down

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// The sun crosses in a shallow arc
export const sunHeight = (x) => -4 + ((x - 160) / 120) ** 2 * 12;

// Where it stops to stand under the sun
export const restingSpot = (sun) =>
  HOME + clamp(Math.round((sun - HOME) / STRIDE), -4, 4) * STRIDE;

// One leg at a point in its cycle: planted for the first half, then lifted and swung forward for the second
const legAt = (cycle) => {
  const t = cycle - Math.floor(cycle);
  const planted = t < 0.5;
  const reach = planted ? 0.5 - t * 2 : (t - 0.5) * 2 - 0.5; // of a stride, ahead of the hip
  return {
    angle: (-Math.asin((reach * REACH) / LEG) * 180) / Math.PI,
    lift: planted ? 0 : Math.sin((t - 0.5) * 2 * Math.PI) * LIFT,
  };
};

// The two pairs of legs, half a cycle apart, and how far the body sinks as its planted legs spread
export const robotPose = (x) => {
  const cycle = (x - HOME) / (STRIDE * 2);
  const early = legAt(cycle);
  const late = legAt(cycle + 0.5);
  const spread = (early.lift === 0 ? early : late).angle;
  return {
    early,
    late,
    drop: LEG * (1 - Math.cos((spread * Math.PI) / 180)),
  };
};

// Moves the sun towards its goal and the robot after it, over `dt` seconds
export const settle = (w, dt) => {
  w.sun += (w.goal - w.sun) * (1 - Math.exp(-dt * 2.2));
  const to = restingSpot(w.sun);
  const left = to - w.x;
  const want = clamp(left * 2.4, -TOP_SPEED, TOP_SPEED);
  w.v += (want - w.v) * (1 - Math.exp(-dt * 7));
  if (Math.abs(left) < 0.25 && Math.abs(w.v) < 2) {
    w.x = to;
    w.v = 0;
  } else w.x += w.v * dt;
};
