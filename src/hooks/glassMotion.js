// The motion of the contact button's glass panel: no spring and no overshoot, a long, soft ease-out to open and a
// quicker close. Cards' details use the plainer motion in components/disclosure.js.

export const GLASS_EASE_ARRAY = [0.32, 0.72, 0, 1]; // for motion's animate()
export const OPEN_MS = 640;
export const CLOSE_MS = 380;

export const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
