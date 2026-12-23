// The liquid inside each card's glass: it has weight, so when the card moves it lags behind and then springs back.
//
// Scroll the page and the liquid trails each card, piling up on its trailing edge before it settles; open a card
// and its glass stretches with it, then sloshes into the new size; press it and it dents. The shader shifts and
// thickens the glass by this offset (see LiquidGlassPass.js), so all the motion comes from what the card does.
//
// One damped spring per card, kept between frames by the card's element. In CSS px and seconds.

// The furthest the liquid strays from the middle, in px
export const MAX_SLOSH = 36;

// Spring settings from the panel's 0..1 sliders. `jelly` is the bounce (0 settles without overshoot, 1 wobbles
// a good while); `viscosity` slows it down (honey) from a quick snap (water).
export const springOf = ({ jelly = 0.4, viscosity = 0.3 } = {}) => {
  const omega = 18 - 12 * Math.min(1, Math.max(0, viscosity)); // rad/s
  const zeta = 1 - 0.85 * Math.min(1, Math.max(0, jelly)); // damping ratio
  return { omega, zeta };
};

const clampLen = (x, y, max) => {
  const len = Math.hypot(x, y);
  return len > max ? [(x / len) * max, (y / len) * max] : [x, y];
};

// A new body at rest for a card at `box` ([left, top, right, bottom])
export const newBody = (box) => ({
  cx: (box[0] + box[2]) / 2,
  cy: (box[1] + box[3]) / 2,
  w: box[2] - box[0],
  h: box[3] - box[1],
  ox: 0,
  oy: 0,
  vx: 0,
  vy: 0,
});

// Moves the body on by `dt` seconds for the card's box this frame. `slosh` scales how far the liquid lags
// (0 holds it still); the spring comes from springOf. Returns the body, changed in place.
export const stepBody = (body, box, dt, slosh, spring) => {
  const cx = (box[0] + box[2]) / 2;
  const cy = (box[1] + box[3]) / 2;
  const w = box[2] - box[0];
  const h = box[3] - box[1];
  const dx = cx - body.cx;
  const dy = cy - body.cy;
  body.cx = cx;
  body.cy = cy;
  body.w = w;
  body.h = h;
  // a long gap (a hidden tab, the first frame after a jump) moves nothing
  if (!(dt > 0) || dt > 0.1 || Math.abs(dx) + Math.abs(dy) > 400) {
    return body;
  }
  // The liquid stays where it was as the glass moves under it: it shifts against the motion
  body.ox -= dx * slosh * 0.5;
  body.oy -= dy * slosh * 0.5;
  // then springs back to the middle, in small steps so a long frame can't throw it
  const { omega, zeta } = spring;
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h1 = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    const ax = -omega * omega * body.ox - 2 * zeta * omega * body.vx;
    const ay = -omega * omega * body.oy - 2 * zeta * omega * body.vy;
    body.vx += ax * h1;
    body.vy += ay * h1;
    body.ox += body.vx * h1;
    body.oy += body.vy * h1;
  }
  [body.ox, body.oy] = clampLen(body.ox, body.oy, MAX_SLOSH);
  return body;
};
