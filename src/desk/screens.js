// Everything on the desk that carries a card's picture or words, painted on canvases: the laptop's screen and
// key caps, photos, the newspaper, notebook pages, passes, medals, road signs, slides and the printer's display.
// Words are set as large as fits their space and never run out of it (`fitted`).
import * as THREE from 'three';
import { FOCUS, MEDALS } from './captions';
import { iconOf } from './icons';
import { yearsOf } from './items';

const FONT = '"Instrument Sans", system-ui, sans-serif';
const SERIF = '"Instrument Serif", Georgia, "Times New Roman", serif'; // the newspaper's
const INK = '#14161f';
const PLATE = '#1d2130'; // the site's logos are white, so they sit on a dark plate

// Keys and tiles share a few paper tones, neighbours never the same
const TONES = ['#e9d9b8', '#b9cfc0', '#e8b99a', '#b7c6d8', '#d9d5cb'];
export const keyColor = (i) =>
  TONES[(i * 2 + Math.floor(i / 6)) % TONES.length];

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// The model's own surfaces hang their pictures from the top (glTF); shapes made here don't
const texture = (c, { model = false } = {}) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.flipY = !model;
  return t;
};

const pictures = new Map();
export const picture = (src) => {
  if (!src) return Promise.resolve(null);
  if (!pictures.has(src)) {
    pictures.set(
      src,
      new Promise((done) => {
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = () => done(null); // a missing picture leaves its plain tile
        img.src = src;
      })
    );
  }
  return pictures.get(src);
};

const place = (g, img, x, y, w, h, grow) => {
  const k = grow(w / img.width, h / img.height);
  const [iw, ih] = [img.width * k, img.height * k];
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  g.restore();
};
const cover = (...a) => place(...a, Math.max);
const contain = (...a) => place(...a, Math.min);

/** All of a screenshot, over a dimmed enlargement of itself where its shape leaves room. */
const whole = (g, img, x, y, w, h) => {
  cover(g, img, x, y, w, h);
  g.fillStyle = 'rgb(11 12 18 / 0.8)';
  g.fillRect(x, y, w, h);
  contain(g, img, x, y, w, h);
};

const linesOf = (g, text, width) => {
  const lines = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && g.measureText(next).width > width) {
      lines.push(row);
      row = word;
    } else row = next;
  }
  return [...lines, row];
};

/** Set text in a box, from `size` down to whatever fits. Returns the y under the last line. */
const fitted = (
  g,
  text,
  x,
  y,
  w,
  h,
  size,
  weight = 600,
  lead = 1.16,
  font = FONT
) => {
  let px = size;
  let lines;
  for (; px > 11; px -= 2) {
    g.font = `${weight} ${px}px ${font}`;
    lines = linesOf(g, text, w);
    const wide = lines.some((l) => g.measureText(l).width > w);
    if (!wide && lines.length * px * lead <= h) break;
  }
  g.textBaseline = 'top';
  lines.forEach((l, i) => g.fillText(l, x, y + i * px * lead));
  return y + lines.length * px * lead;
};

const round = (g, x, y, w, h, r, fill) => {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

// Only canvases use the serif, so the page has to be told to fetch it
const fonts = () =>
  Promise.all([
    document.fonts?.ready,
    document.fonts?.load(`400 40px ${SERIF}`).catch(() => null),
  ]);

/** A picture that repaints when its image, or the page's fonts, arrive. `paint` gets (g, image, w, h). */
const painted = (w, h, src, paint, options) => {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const t = texture(c, options);
  let gone = false;
  t.addEventListener('dispose', () => {
    gone = true;
  });
  const draw = (img) => {
    if (gone) return;
    g.clearRect(0, 0, w, h);
    g.textAlign = 'left';
    paint(g, img, w, h);
    t.needsUpdate = true;
  };
  draw(null);
  Promise.all([picture(src), fonts()]).then(([img]) => draw(img));
  return t;
};

/** A tall wall of the tools, which the laptop scrolls through, looping: a picture each, or an icon and a name. */
export function projectWall(items) {
  const W = 1024;
  const cols = 3;
  const gap = 20;
  const tw = (W - gap * (cols + 1)) / cols;
  const th = tw * 0.62;
  const rows = Math.ceil(items.length / cols);
  const c = canvas(W, Math.round(rows * (th + gap)));
  const g = c.getContext('2d');
  const t = texture(c, { model: true });
  t.wrapT = THREE.RepeatWrapping;
  const draw = (pictures = []) => {
    g.fillStyle = '#0b0c12';
    g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < rows * cols; i++) {
      const n = i % items.length;
      const { card } = items[n];
      const x = gap + (i % cols) * (tw + gap);
      const y = gap / 2 + Math.floor(i / cols) * (th + gap);
      const [img, mark] = pictures[n] || [];
      round(g, x, y, tw, th, 12, img ? '#171923' : keyColor(n));
      g.save();
      g.beginPath();
      g.roundRect(x, y, tw, th, 12);
      g.clip();
      if (img) cover(g, img, x, y, tw, th);
      else {
        if (mark) g.drawImage(mark, x + 22, y + 22, 62, 62);
        g.fillStyle = INK;
        fitted(g, card.title, x + 22, y + 100, tw - 44, th - 112, 34);
      }
      g.restore();
    }
    t.needsUpdate = true;
  };
  draw();
  Promise.all([
    document.fonts?.ready,
    ...items.map(({ card }) =>
      Promise.all([
        picture(card.projectImage),
        picture(iconOf(card.title, INK)),
      ])
    ),
  ]).then(([, ...pictures]) => draw(pictures));
  return t;
}

/** One project filling a screen: its picture, or its icon and name in ink on e-paper where it has none. */
export const screenPicture = ({ card }) => {
  const W = 1040;
  const H = 660;
  const focus = card.title in FOCUS ? FOCUS[card.title] : 0.5;
  const src = focus === null ? null : card.projectImage;
  return painted(
    W,
    H,
    src || iconOf(card.title, INK, 512),
    (g, img) => {
      if (src) {
        g.fillStyle = PLATE;
        g.fillRect(0, 0, W, H);
        if (!img) return;
        const k = Math.max(W / img.width, H / img.height);
        const [w, h] = [img.width * k, img.height * k];
        g.drawImage(img, (W - w) / 2, (H - h) * focus, w, h);
        return;
      }
      g.fillStyle = '#dcdbd3';
      g.fillRect(0, 0, W, H);
      if (img) g.drawImage(img, 80, 90, 230, 230);
      g.fillStyle = INK;
      fitted(g, card.title, 80, 370, W - 160, 220, 110);
    },
    { model: true }
  );
};

/** The laptop's screen with one tool open: its picture, or its key's icon grown large where it has none. */
export function toolScreen() {
  const [w, h] = [1280, 800];
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const t = texture(c, { model: true });
  let turn = 0;
  t.show = ({ card }, hue) => {
    const mine = ++turn;
    const icon = iconOf(card.title, '#0b0c12', 512);
    Promise.all([picture(card.projectImage), picture(icon)]).then(
      ([img, mark]) => {
        if (mine !== turn) return;
        if (img) {
          whole(g, img, 0, 0, w, h);
        } else {
          g.fillStyle = hue;
          g.fillRect(0, 0, w, h);
          if (mark) g.drawImage(mark, w * 0.08, h * 0.12, h * 0.36, h * 0.36);
          g.fillStyle = '#0b0c12';
          fitted(g, card.title, w * 0.08, h * 0.56, w * 0.84, h * 0.34, 120);
        }
        t.needsUpdate = true;
      }
    );
  };
  return t;
}

/** One picture sheet for the keys: letters for the typing side, or an icon tile per tool. */
export function keySheet(cells, cols, rows, paint) {
  const S = 160;
  const c = canvas(cols * S, rows * S);
  const g = c.getContext('2d');
  const t = texture(c);
  const draw = () => {
    cells.forEach((cell, i) => {
      const x = (i % cols) * S;
      const y = Math.floor(i / cols) * S;
      g.save();
      g.translate(x, y);
      paint(g, cell, S, () => {
        t.needsUpdate = true;
      });
      g.restore();
    });
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  return t;
}

export const letterCell = (g, letter, S) => {
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#dfe3f2';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `500 ${S * 0.42}px ${FONT}`;
  g.fillText(letter, S / 2, S / 2);
};

export const iconCell = (g, { title, color }, S, done) => {
  round(g, 0, 0, S, S, S * 0.16, color);
  const at = g.getTransform();
  picture(iconOf(title, '#0b0c12')).then((img) => {
    if (!img) return;
    g.save();
    g.setTransform(at);
    round(g, 0, 0, S, S, S * 0.16, color);
    g.drawImage(img, S * 0.21, S * 0.21, S * 0.58, S * 0.58);
    g.restore();
    done();
  });
};

/** What the photo frame shows: all its photos in a row, of which `show(at)` brings one into the frame. */
export function photoStrip(items) {
  const [w, h] = [1024, 740];
  const step = w + 56; // the mat shows between two photos
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const t = texture(c, { model: true });
  let now = 0;
  const draw = () => {
    g.fillStyle = '#efeadd';
    g.fillRect(0, 0, w, h);
    photos.forEach((p, i) => {
      const x = Math.round((i - now) * step);
      if (Math.abs(x) < step) g.drawImage(p, x, 0);
    });
    t.needsUpdate = true;
  };
  // Each is cut to the frame once, so that sliding them is cheap
  const photos = items.map(({ card }) => {
    const photo = canvas(w, h);
    const p = photo.getContext('2d');
    p.fillStyle = PLATE;
    p.fillRect(0, 0, w, h);
    picture(card.projectImage || card.companyLogo).then((img) => {
      if (!img) return;
      if (card.projectImage) cover(p, img, 0, 0, w, h);
      else contain(p, img, 160, 140, w - 320, h - 280);
      draw();
    });
    return photo;
  });
  draw();
  t.show = (at) => {
    if (at === now) return;
    now = at;
    draw();
  };
  return t;
}

// ---- The newspaper

const NEWS = [840, 1160];
const NEWSPRINT = '#e9e4d6';
const NEWS_INK = '#211f1c';

const rule = (g, x, y, w, thick = 2) => {
  g.fillStyle = NEWS_INK;
  g.fillRect(x, y, w, thick);
};

/** Ink on newsprint: the paper shows through the picture. */
const printed = (g, img, x, y, w, h) => {
  if (!img) return;
  g.save();
  g.globalCompositeOperation = 'multiply';
  cover(g, img, x, y, w, h);
  g.restore();
};

/** The shade in the fold of an open paper, down one side of the page. */
const gutter = (g, w, h, side) => {
  const [from, to] = side === 'left' ? [w, w - 150] : [0, 150];
  const shade = g.createLinearGradient(from, 0, to, 0);
  shade.addColorStop(0, 'rgb(40 34 26 / 0.42)');
  shade.addColorStop(0.35, 'rgb(40 34 26 / 0.12)');
  shade.addColorStop(1, 'rgb(40 34 26 / 0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
};

/** The closed paper: every headline, under the first one's picture. */
export const frontPage = (items, options) =>
  painted(
    ...NEWS,
    items[0].card.projectImage,
    (g, img, w, h) => {
      const x = 48;
      const wide = w - 2 * x;
      g.fillStyle = NEWSPRINT;
      g.fillRect(0, 0, w, h);
      g.textAlign = 'center';
      g.fillStyle = NEWS_INK;
      fitted(g, 'In the press', w / 2, 34, wide, 170, 150, 400, 1, SERIF);
      rule(g, x, 196, wide, 5);
      g.font = `500 27px ${FONT}`;
      g.textAlign = 'left';
      g.fillText('Parth Chandak', x, 214);
      g.textAlign = 'right';
      const years = items.map(({ card }) => yearsOf(card.date)).sort();
      g.fillText(`${years[0]} to ${years.at(-1)}`, w - x, 214);
      g.textAlign = 'left';
      rule(g, x, 256, wide);
      printed(g, img, x, 278, wide, 400);
      g.fillStyle = NEWS_INK;
      const [first, ...rest] = items;
      fitted(g, first.card.title, x, 696, wide, 130, 62, 400, 1.02, SERIF);
      rule(g, x, 840, wide);
      const col = (wide - 40) / 2;
      rest.slice(0, 4).forEach(({ card }, i) => {
        const cx = x + (i % 2) * (col + 40);
        const cy = 860 + Math.floor(i / 2) * 142;
        g.fillStyle = NEWS_INK;
        fitted(g, card.title, cx, cy, col, 122, 34, 400, 1.08, SERIF);
        if (i === 1) rule(g, x, 986, wide, 1);
      });
      g.fillStyle = 'rgb(40 34 26 / 0.1)'; // folded once across
      g.fillRect(0, h / 2 - 2, w, 3);
    },
    options
  );

/** One side of a spread: the picture and what the piece is about on the left; on the right who printed it, when, and the headline. */
export const newsPage = ({ card }, side) =>
  painted(
    ...NEWS,
    side === 'left' ? card.projectImage || card.companyLogo : null,
    (g, img, w, h) => {
      const x = 52;
      const wide = w - 2 * x;
      g.fillStyle = NEWSPRINT;
      g.fillRect(0, 0, w, h);
      if (side === 'left') {
        printed(g, img, x, 52, wide, wide);
        g.fillStyle = NEWS_INK;
        fitted(g, card.description, x, 818, wide, 290, 50, 400, 1.26);
      } else {
        g.fillStyle = NEWS_INK;
        g.textAlign = 'center';
        fitted(g, card.location, w / 2, 48, wide, 112, 92, 400, 1.05, SERIF);
        g.textAlign = 'left';
        rule(g, x, 168, wide, 5);
        g.fillStyle = NEWS_INK;
        g.textAlign = 'center';
        fitted(g, yearsOf(card.date), w / 2, 186, wide, 44, 34, 500);
        g.textAlign = 'left';
        rule(g, x, 236, wide);
        g.fillStyle = NEWS_INK;
        fitted(g, card.title, x, 276, wide, 760, 148, 400, 1.0, SERIF);
      }
      gutter(g, w, h, side);
    }
  );

/** A page of the notebook: a paper's title page, or the whole list. */
export const paperPage = (item, all) =>
  painted(
    768,
    1002,
    null,
    (g, _, W, H) => {
      g.fillStyle = '#f4efe4';
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgb(92 99 160 / 0.13)';
      for (let y = 60; y < H; y += 44) g.fillRect(0, y, W, 2);
      g.fillStyle = '#1c2140';
      if (!item) {
        let y = fitted(g, 'Papers', 60, 56, W - 120, 110, 92, 700) + 18;
        for (const { card } of all) {
          if (y > H - 60) break;
          g.fillStyle = '#5c63a0';
          fitted(g, yearsOf(card.date), 60, y, 90, 30, 25);
          g.fillStyle = '#1c2140';
          y = fitted(g, card.title, 146, y, W - 206, 66, 28, 500) + 14;
        }
        return;
      }
      const { card } = item;
      g.fillStyle = '#5c63a0';
      fitted(g, yearsOf(card.date), 60, 64, 400, 60, 50);
      g.fillStyle = '#1c2140';
      fitted(g, card.title, 60, 158, W - 120, 610, 112, 700, 1.08);
      g.fillStyle = '#5c63a0';
      fitted(g, card.volume || '', 60, H - 176, W - 120, 120, 42, 500);
    },
    { model: true }
  );

/** A pass on a lanyard: the event's picture and its name. */
export const eventPass = ({ card }, hue) =>
  painted(480, 640, card.projectImage || card.companyLogo, (g, img, w, h) => {
    round(g, 0, 0, w, h, 34, '#f6f5f1');
    g.save();
    g.beginPath();
    g.roundRect(0, 0, w, h, 34);
    g.clip();
    g.fillStyle = hue;
    g.fillRect(0, 0, w, 64);
    g.fillStyle = PLATE;
    g.fillRect(0, 64, w, 300);
    if (img && card.projectImage) cover(g, img, 0, 64, w, 300);
    else if (img) contain(g, img, 90, 104, w - 180, 220);
    g.restore();
    round(g, w / 2 - 46, 22, 92, 20, 10, '#2a2320');
    g.fillStyle = INK;
    fitted(g, card.title, 30, 386, w - 60, 168, 48, 700, 1.1);
    g.fillStyle = '#5b5f70';
    const where = [card.location, yearsOf(card.date)].filter(Boolean);
    fitted(g, where.join(', '), 30, 578, w - 60, 40, 30, 500);
  });

/** A slide of the Lab: the project's picture over its name. */
export const labSlide = ({ card }) =>
  painted(720, 520, card.projectImage, (g, img, w, h) => {
    round(g, 0, 0, w, h, 26, '#f4f2ec');
    g.save();
    g.beginPath();
    g.roundRect(22, 22, w - 44, h - 122, 14);
    g.clip();
    g.fillStyle = '#1b1d2b';
    g.fillRect(22, 22, w - 44, h - 122);
    if (img) whole(g, img, 22, 22, w - 44, h - 122);
    g.restore();
    g.fillStyle = INK;
    fitted(g, card.title, 30, h - 78, w - 60, 58, 46);
  });

/** A road sign: who, and when. */
export const roadSign = ({ card }) =>
  painted(640, 420, card.companyLogo, (g, img, w, h) => {
    round(g, 0, 0, w, h, 40, '#f6f5f1');
    round(g, 14, 14, w - 28, h - 28, 28, PLATE);
    if (img) contain(g, img, 70, 34, w - 140, 224);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    fitted(g, yearsOf(card.date), w / 2, 284, w - 80, 100, 84, 700);
  });

/** A logo cut out of the air: only the mark itself, trimmed to its edges, or on a round plate if it is a `seal`.
 *  `t.shape` is its width over height. */
export function logoCut(src, { upTo = 1, seal, color } = {}) {
  const S = 512;
  const c = canvas(S, S);
  const g = c.getContext('2d', { willReadFrequently: true });
  const t = texture(c);
  t.shape = 1;
  t.ready = false;
  picture(src).then((img) => {
    if (!img) return;
    contain(g, img, 0, 0, S, S);
    g.clearRect(0, S * upTo, S, S);
    const { data } = g.getImageData(0, 0, S, S);
    let [x0, y0, x1, y1] = [S, S, 0, 0];
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++)
        if (data[(y * S + x) * 4 + 3] > 40) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x + 1);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y + 1);
        }
    if (x1 <= x0) return;
    // White all over: the layers bring the colour
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, S, S);
    if (seal) {
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = color;
      g.beginPath();
      g.arc((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - 1, 0, 7);
      g.fill();
    }
    t.repeat.set((x1 - x0) / S, (y1 - y0) / S);
    t.offset.set(x0 / S, 1 - y1 / S);
    t.shape = (x1 - x0) / (y1 - y0);
    t.ready = true;
    t.needsUpdate = true;
  });
  return t;
}

/** The plate on the trophy, engraved with the award that stands before it. */
export const trophyPlate = ({ card }) =>
  painted(512, 144, null, (g, _, w, h) => {
    round(g, 0, 0, w, h, 14, '#c9a24f');
    g.textAlign = 'center';
    g.fillStyle = '#2a1d06';
    const words = MEDALS[card.title];
    const size = 50;
    g.font = `600 ${size}px ${FONT}`;
    // As narrow as keeps the number of lines, so that no word stands alone on the last
    const { length } = linesOf(g, words, w - 40);
    let wide = w - 40;
    while (linesOf(g, words, wide - 8).length === length && wide > 60)
      wide -= 8;
    const top = (h - length * size * 1.16) / 2 + 2;
    fitted(g, words, w / 2, top, wide, h, size);
  });

/** The two faces of a medal: the logo of who gave it, and the year. */
export const medalFront = ({ card }) =>
  painted(360, 360, card.companyLogo, (g, img, w) => {
    g.fillStyle = '#caa04a';
    g.fillRect(0, 0, w, w);
    g.fillStyle = PLATE;
    g.beginPath();
    g.arc(w / 2, w / 2, w * 0.42, 0, 7);
    g.fill();
    if (img) contain(g, img, w * 0.18, w * 0.18, w * 0.64, w * 0.64);
  });
export const medalBack = ({ card }, hue) => {
  const t = painted(360, 360, null, (g, _, w) => {
    g.fillStyle = '#caa04a';
    g.fillRect(0, 0, w, w);
    g.fillStyle = hue;
    g.beginPath();
    g.arc(w / 2, w / 2, w * 0.42, 0, 7);
    g.fill();
    g.fillStyle = '#0b0c14';
    g.textAlign = 'center';
    fitted(g, yearsOf(card.date), w / 2, w * 0.36, w * 0.6, w * 0.32, 90, 700);
  });
  t.center.set(0.5, 0.5);
  t.rotation = Math.PI; // a cylinder's far face hangs upside down
  return t;
};

/** The printer's display: how far the print has got. */
export function printerDisplay() {
  const c = canvas(256, 64);
  const g = c.getContext('2d');
  const t = texture(c, { model: true });
  let last = null;
  t.show = (done, name) => {
    const n = Math.round(done * 100);
    if (`${n}${name}` === last) return;
    last = `${n}${name}`;
    g.fillStyle = '#05121c';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#3fb4ff';
    g.fillRect(12, 50, 232 * done, 6);
    fitted(g, n < 100 ? `Printing ${n}%` : name, 12, 12, 232, 32, 27);
    t.needsUpdate = true;
  };
  return t;
}
