import { useEffect } from 'react';

// The pointer as it is right now, in the window's CSS pixels, read by scenes inside useFrame. It is a plain
// object updated by listeners rather than React state, so moving the mouse re-renders nothing. Unlike the
// viewportPosition prop it ignores the beam's lock: a character that watches you should keep watching.
//   x, y:   last position (starts at the window's centre)
//   seen:   a mouse or finger has been seen at all
//   touch:  the last input was a finger
//   at:     performance.now() of the last move, to tell when the visitor has gone still
//   downAt: performance.now() of the last press or tap
export const pointer = {
  x: typeof window !== 'undefined' ? window.innerWidth / 2 : 0,
  y: typeof window !== 'undefined' ? window.innerHeight / 2 : 0,
  seen: false,
  touch: false,
  at: 0,
  downAt: 0,
};

const move = (x, y, touch) => {
  pointer.x = x;
  pointer.y = y;
  pointer.seen = true;
  pointer.touch = touch;
  pointer.at = performance.now();
};
const onPointer = (e) => move(e.clientX, e.clientY, e.pointerType !== 'mouse');
const onDown = (e) => {
  onPointer(e);
  pointer.downAt = performance.now();
};
// a scrolling finger cancels its pointer events; touch events still say where it is
const onTouch = (e) => {
  const t = e.touches[0] || e.changedTouches[0];
  if (t) move(t.clientX, t.clientY, true);
};

let users = 0;
const listen = (on) => {
  const f = on ? 'addEventListener' : 'removeEventListener';
  const opts = { passive: true };
  window[f]('pointermove', onPointer, opts);
  window[f]('pointerdown', onDown, opts);
  window[f]('touchstart', onTouch, opts);
  window[f]('touchmove', onTouch, opts);
};

/** Keeps `pointer` up to date while any scene using it is mounted. */
export const usePointer = () => {
  useEffect(() => {
    if (users === 0) listen(true);
    users += 1;
    return () => {
      users -= 1;
      if (users === 0) listen(false);
    };
  }, []);
  return pointer;
};
