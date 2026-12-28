// The loading screen. It starts every download at once, before React or the 3D code have arrived, counts the bytes as
// they come in, and draws the desk in lines as far as the count has got. The lines are the real desk's own edges
// (scripts/desk/outline.mjs) under the site's own camera, so the desk appears exactly where it was drawn.
//
// The count is honest: 92 of the 100 are bytes received, and the last 8 are steps that have really happened (`step`).
import files from './files.json';
import tallLines from './outline/tall.json';
import wideLines from './outline/wide.json';
import { FOV, STATIONS, fit, homeInset, overview, towards } from './stations';

const small =
  window.matchMedia('(pointer: coarse)').matches &&
  Math.min(window.screen.width, window.screen.height) < 820;
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const startsByDay =
  new URLSearchParams(window.location.search).get('look') === 'day';

document.documentElement.classList.toggle('desk-day', startsByDay);

const canDraw = () => {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(gl);
};
/** True where there is no 3D: the menu and the reader work alone, and nothing is downloaded. */
export const flat = !canDraw();

const addressOf = (name) => `/desk/${name}?v=${files[name][1]}`;

// ---- The count

const BYTES = 92;
const STEPS = { opened: 3, placed: 2, seen: 3 };
const CODE = 460e3; // the site's own scripts, as they are sent; close enough, and full as soon as they run
const parts = { code: { size: CODE, got: 0 } };
const steps = new Set();
const began = performance.now();
let lastByte = began;
const tryAgain = []; // one for every file that has failed for good

const sizes = () => {
  const all = Object.values(parts);
  return {
    got: all.reduce((n, p) => n + p.got, 0),
    size: all.reduce((n, p) => n + p.size, 0),
  };
};
const percent = () => {
  const { got, size } = sizes();
  return [...steps].reduce((n, s) => n + STEPS[s], (BYTES * got) / size);
};

/** One of the last steps is done: the files are `opened`, the objects `placed`, the first picture `seen`. */
export const step = (name) => steps.add(name);

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Download a file, counting. It tries three times by itself, and after that whenever the visitor asks. */
const get = async (name, counted = true) => {
  const part = { size: files[name][0], got: 0 };
  if (counted) parts[name] = part;
  for (let tries = 1; ; tries++) {
    const stop = new AbortController();
    let quiet;
    const listen = () => {
      clearTimeout(quiet);
      quiet = setTimeout(() => stop.abort(), 20000);
    };
    try {
      listen();
      const answer = await fetch(addressOf(name), {
        signal: stop.signal,
        priority: 'low', // the page itself goes first
      });
      if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
      const reader = answer.body.getReader();
      const chunks = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        listen();
        lastByte = performance.now();
        chunks.push(value);
        got += value.length;
        part.got = Math.min(part.size, Math.max(part.got, got));
      }
      part.got = part.size;
      return new Blob(chunks);
    } catch (e) {
      if (tries % 3) await pause(600 * tries);
      else if (counted)
        await new Promise((again) => {
          tryAgain.push(again);
        });
      else throw e;
    } finally {
      clearTimeout(quiet);
    }
  }
};

const unzips = 'DecompressionStream' in window;
const getModel = async () => {
  const blob = await get(unzips ? 'desk.glb.gz' : 'desk.glb');
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  // A host or a proxy may have unpacked it on the way
  if (head[0] !== 0x1f || head[1] !== 0x8b) return blob.arrayBuffer();
  const open = blob.stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(open).arrayBuffer();
};

const ATLASES = ['desk', 'mat', 'car', 'rides', 'left', 'right'];
/** The baked light by `night` or by `day`, decoded off the main thread. */
const getLight = (look, counted) =>
  Promise.all(
    ATLASES.map(async (a) => {
      const name = `${look}-${a}${small ? '-1k' : ''}.webp`;
      const blob = await get(name, counted);
      return createImageBitmap(blob, {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      });
    })
  );

const never = new Promise(() => {});
export const model = flat ? never : getModel();
export const night = flat ? never : getLight('night', true);
/** Only wanted once someone turns on the day, so it comes after everything else. */
let dawn;
export const day = () => (dawn ||= getLight('day', startsByDay));
if (!flat && startsByDay) day();

export const world = () => import('./World');
if (!flat) {
  const count = (list) => {
    for (const { name, encodedBodySize } of list.getEntries())
      if (name.includes('/_astro/')) {
        // The last report can come after the code has run and the part is full
        const got = Math.min(CODE * 0.97, parts.code.got + encodedBodySize);
        parts.code.got = Math.max(parts.code.got, got);
        lastByte = performance.now();
      }
  };
  new PerformanceObserver(count).observe({ type: 'resource', buffered: true });
  world().then(
    () => {
      parts.code.got = CODE;
    },
    () => {} // React meets the same error, and shows the page without 3D
  );
}

// ---- The drawing

const box = document.getElementById('boot');
const paper = box?.querySelector('canvas');
const pen = paper?.getContext('2d');
const count = box?.querySelector('b');
const note = box?.querySelector('.boot-words p');
const more = box?.querySelector('small');
const again = box?.querySelector('button');

const LAMP = [-3.4, 3.8, -3]; // as in baked.js
let W;
let H;
let inset;
let things = [];
let shown = 0; // how much is drawn and said: follows the count, never ahead of it
let lit = null; // how far the lamp's light has got, once it is on
let over = false;
let first = null; // the station to open when the desk is here
let finger = null;

const tall = () => W / H < 0.8;

/** Where the camera puts every point of the drawing in this window. */
const lay = () => {
  W = window.innerWidth;
  H = window.innerHeight;
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  paper.width = W * sharp;
  paper.height = H * sharp;
  pen.scale(sharp, sharp);
  pen.lineCap = pen.lineJoin = 'round';
  inset ||= homeInset(W, H);
  const view = overview(W / H);
  const back = fit(view, W, H, inset);
  const out = towards(view);
  const up = [0, out[2], -out[1]]; // the desk is seen from straight in front
  const k = H / 2 / Math.tan((FOV * Math.PI) / 360);
  const [cx, cy, cz] = view.box[0];
  const mx = W / 2 - (inset.right - inset.left) / 2;
  const my = H / 2 - (inset.bottom - inset.top) / 2;
  let sum = 0;
  things = (tall() ? tallLines : wideLines).map(([name, raw]) => {
    const t = { name, lines: [], long: 0, hop: 0, speed: 0 };
    t.box = [1e9, 1e9, -1e9, -1e9];
    const middle = [0, 0, 0];
    let n = 0;
    t.lines = raw.map((l) => {
      const p = [0, 0, 0];
      const line = { at: [], to: [0] };
      for (let i = 0; i < l.length; i += 3) {
        for (const a of [0, 1, 2]) {
          p[a] += l[i + a] / 100;
          middle[a] += p[a];
        }
        n += 1;
        const [x, y, z] = [p[0] - cx, p[1] - cy, p[2] - cz];
        const s = k / (back - y * out[1] - z * out[2]);
        const sx = mx + x * s;
        const sy = my - (y * up[1] + z * up[2]) * s;
        if (i) {
          const j = line.at.length;
          const run = Math.hypot(sx - line.at[j - 2], sy - line.at[j - 1]);
          line.to.push(line.to.at(-1) + run);
        }
        line.at.push(sx, sy);
        t.box = [
          Math.min(t.box[0], sx),
          Math.min(t.box[1], sy),
          Math.max(t.box[2], sx),
          Math.max(t.box[3], sy),
        ];
      }
      t.long += line.to.at(-1);
      return line;
    });
    t.away = Math.hypot(...middle.map((v, a) => v / n - LAMP[a]));
    t.station = STATIONS.find((s) => s.object === name);
    // Large things take longer to draw, but not in proportion
    t.from = sum;
    sum += Math.sqrt(t.long);
    return t;
  });
  for (const t of things) {
    t.share = Math.sqrt(t.long) / sum;
    t.from /= sum;
  }
};

const smooth = (v) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};

const drawThing = (t, part, ink) => {
  // Where the light has arrived there is a real thing in place of its lines
  const alpha = lit === null ? 1 : 1 - smooth((lit - t.away + 1) / 5);
  if (alpha <= 0) return;
  let left = t.long * part;
  const chosen = t.station && t.station.id === first;
  pen.strokeStyle = chosen ? t.station.color : ink;
  pen.lineWidth = chosen ? 2 : 1.25;
  pen.globalAlpha = alpha * (chosen ? 1 : 0.5 + 0.3 * smooth(part * 4 - 3));
  pen.beginPath();
  const nudge = (x, y) => {
    let py = y - t.hop;
    let px = x;
    if (finger?.force > 0.01) {
      // Lines give way round the finger
      const [dx, dy] = [px - finger.x, py - finger.y];
      const d = Math.hypot(dx, dy) || 1;
      const push = finger.force * 16 * Math.exp(-((d / 58) ** 2));
      px += (dx / d) * push;
      py += (dy / d) * push;
    }
    return [px, py];
  };
  let tip = null;
  for (const { at, to } of t.lines) {
    if (left <= 0) break;
    pen.moveTo(...nudge(at[0], at[1]));
    for (let i = 1; i < to.length; i++) {
      const [x0, y0, x1, y1] = at.slice(2 * i - 2, 2 * i + 2);
      if (to[i] <= left) {
        pen.lineTo(...nudge(x1, y1));
        continue;
      }
      const f = (left - to[i - 1]) / (to[i] - to[i - 1]);
      tip = nudge(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
      pen.lineTo(...tip);
      break;
    }
    left -= to.at(-1);
  }
  pen.stroke();
  if (tip && part < 1) {
    pen.globalAlpha = 1;
    pen.fillStyle = ink;
    pen.beginPath();
    pen.arc(...tip, 2.4, 0, 7);
    pen.fill();
  }
};

const mb = (n) => (n / 1e6).toFixed(1);

/** What is going on, in words. */
const say = (now) => {
  const { got, size } = sizes();
  const waited = (now - began) / 1000;
  const speed = got / waited;
  const left = Math.ceil((size - got) / speed / 5) * 5;
  const stalled = got < size && now - lastByte > 5000;
  let words;
  if (tryAgain.length) words = 'The connection dropped';
  else if (got < size) {
    words = `${mb(got)} of ${mb(size)} MB`;
    if (!stalled && waited > 4 && left >= 5 && left < 600)
      words +=
        left > 90
          ? `, about ${Math.round(left / 60)} min left`
          : `, about ${left} s left`;
  } else
    words = steps.has('placed')
      ? 'Switching on the lamp'
      : 'Setting things in place';
  const place = STATIONS.find((s) => s.id === first);
  let hint = '';
  if (stalled && !tryAgain.length) hint = 'Waiting for your connection';
  else if (place) hint = `${place.name} opens first`;
  else if (waited > 2 && shown < 90) hint = 'Tap a thing to open it first';
  if (note.textContent !== words) note.textContent = words;
  if (more.textContent !== hint) more.textContent = hint;
  again.hidden = !tryAgain.length;
};

let before = began;
const frame = (now) => {
  if (over) return;
  const gone = Math.min(0.5, (now - before) / 1000);
  const dt = Math.min(0.05, gone);
  before = now;
  const real = percent();
  // Follow the count quickly, but let every step be seen, and never keep a slow phone waiting for the drawing
  const pace = Math.max(real > 99 ? 45 : 18, (real - shown) * 5);
  shown = still ? real : Math.min(real, shown + pace * gone);
  const whole = Math.floor(shown + 0.001);
  if (count.textContent !== `${whole}`) {
    count.textContent = whole;
    if (whole % 5 === 0) box.setAttribute('aria-valuenow', whole);
  }
  box.style.setProperty('--done', shown / 100);
  say(now);
  pen.clearRect(0, 0, W, H);
  if (finger)
    finger.force += ((finger.on ? 1 : 0) - finger.force) * Math.min(1, dt * 9);
  const { color } = getComputedStyle(box);
  for (const t of things) {
    if (!still && (t.hop || t.speed)) {
      t.speed -= (t.hop * 260 + t.speed * 9) * dt;
      t.hop += t.speed * dt;
      if (Math.abs(t.hop) + Math.abs(t.speed) < 0.2) t.hop = t.speed = 0;
    }
    const part = Math.min(1, (shown / 100 - t.from) / t.share);
    if (part > 0) {
      if (part === 1 && !t.whole && !still) t.speed = 60; // it settles as it is finished
      t.whole = part === 1;
      drawThing(t, part, color);
    }
  }
  requestAnimationFrame(frame);
};

const thingAt = (x, y) =>
  things
    .filter(
      ({ station, box: [l, t, r, b] }) =>
        station && x > l - 8 && x < r + 8 && y > t - 8 && y < b + 8
    )
    .sort((a, b) => a.long - b.long)[0];

/** The page changed what it leaves free for the desk. */
export const setRoom = (room, reading) => {
  if (over || !box) return;
  box.classList.toggle('is-reading', reading);
  box.style.setProperty('--right', `${room.right}px`);
  box.style.setProperty('--bottom', `${room.bottom}px`);
  // While someone reads, the count sits under a smaller drawing
  inset = reading ? { ...room, bottom: room.bottom + 64 } : room;
  lay();
};

/** The station the visitor picked in the drawing, if any. */
export const picked = () => first;

/** Resolves when the count has been seen to reach 100. */
export const counted = () =>
  new Promise((done) => {
    const look = () =>
      over || flat || shown >= 99.9 ? done() : setTimeout(look, 30);
    look();
  });

/** The lamp is on and its light has come this far: lines go where it falls. */
export const light = (reach) => {
  if (over) return;
  lit = reach;
  box?.classList.add('is-lit');
  if (reach > 26) end();
};

/** Take the loading screen away. */
export const end = () => {
  over = true;
  box?.remove();
  window.removeEventListener('resize', resized);
};

function resized() {
  inset = null;
  lay();
}

if (flat || !box) end();
else {
  lay();
  window.addEventListener('resize', resized);
  const move = (e) => {
    finger = { force: 0, ...finger, x: e.clientX, y: e.clientY, on: true };
  };
  const leave = () => {
    if (finger) finger.on = false;
  };
  paper.addEventListener('pointermove', move);
  paper.addEventListener('pointerdown', (e) => {
    move(e);
    const t = thingAt(e.clientX, e.clientY);
    if (!t) return;
    first = t.station.id === first ? null : t.station.id;
    t.speed = 190;
  });
  paper.addEventListener('pointerleave', leave);
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') leave();
  });
  again.addEventListener('click', () => {
    lastByte = performance.now();
    for (const go of tryAgain.splice(0)) go();
  });
  requestAnimationFrame(frame);
}
