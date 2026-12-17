// The motion of details opening under a row or a tile (see Disclosure.jsx): plain height and opacity, no shape.
// Kept apart from the component so the frames can be checked without a browser.

export const DISCLOSE_MS = 320;
export const DISCLOSE_EASE = 'cubic-bezier(0.2, 0, 0, 1)';

/**
 * Frames for the details' box from one height to another: growing from nothing it fades in, shrinking to nothing
 * it fades out, and between two open heights (new content) it stays opaque.
 */
export const disclosureFrames = (from, to) => {
  const f = Math.max(0, from);
  const t = Math.max(0, to);
  return [
    { height: `${f}px`, opacity: f === 0 ? 0 : 1 },
    { height: `${t}px`, opacity: t === 0 ? 0 : 1 },
  ];
};
