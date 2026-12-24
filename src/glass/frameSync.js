// Layout changes that must land before the glass reads where the cards are.
//
// The glass is drawn by the canvas in its own animation-frame callback (LiquidGlass.jsx), from the cards' boxes as
// they are at that moment. Anything that moves the page later in the same frame, such as a ResizeObserver that
// corrects the scroll after layout, is painted by the page but not by the canvas: for that frame the glass sits
// where the card was, and the card's edge seems to jump. That is the flicker of a tile opening.
//
// So such work runs here instead: every frame, once from this module's own loop and once more just before the glass
// reads the cards, whichever comes first in the frame. A job must therefore be idempotent within a frame (work
// out where things should be from the time and the layout, and set them there; never step by a fixed amount).

const jobs = new Set();
let loop = 0;

const tick = (now) => {
  loop = 0;
  if (!jobs.size) return;
  runFrameJobs(now);
  loop = requestAnimationFrame(tick);
};

// Runs `job(now)` every frame until the returned function is called, or until the job returns false
export const everyFrame = (job) => {
  jobs.add(job);
  if (!loop && typeof requestAnimationFrame === 'function')
    loop = requestAnimationFrame(tick);
  return () => {
    jobs.delete(job);
  };
};

// Called by the glass before it reads the cards, and by the loop above
export const runFrameJobs = (now = performance.now()) => {
  jobs.forEach((job) => {
    if (job(now) === false) jobs.delete(job);
  });
};

// A scroll by `by` px eased over `ms`, run as a frame job so the glass moves with it in the same frame (the
// browser's own smooth scroll runs off the main thread, a frame ahead of the canvas). Wheel, touch or keys
// stop it, as they would a native smooth scroll.
export const glideScroll = (scroller, by, ms = 420) => {
  if (!scroller || Math.abs(by) < 1) return () => {};
  const start = performance.now();
  let done = 0; // px applied so far
  const stopKeys = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  let stop = () => {};
  const cancel = () => {
    stop();
    stopKeys.forEach((k) => scroller.removeEventListener(k, cancel));
  };
  stop = everyFrame((now) => {
    const t = Math.min(1, (now - start) / ms);
    const k = 1 - (1 - t) ** 3; // ease out
    const want = by * k;
    const step = want - done;
    if (Math.abs(step) >= 0.5 || t === 1) {
      // instant: the page's scroll-behavior: smooth would otherwise ease every step again
      scroller.scrollBy({ top: step, behavior: 'instant' });
      done = want;
    }
    if (t === 1) {
      stopKeys.forEach((key) => scroller.removeEventListener(key, cancel));
      return false;
    }
    return true;
  });
  stopKeys.forEach((k) =>
    scroller.addEventListener(k, cancel, { passive: true, once: true })
  );
  return cancel;
};
