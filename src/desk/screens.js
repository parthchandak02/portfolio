// What the laptop, the notebook, the photo frame and the printer's little display show, painted on canvases
// from the site's own cards.
import * as THREE from 'three';

const FONT = '"Instrument Sans", system-ui, sans-serif';

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.flipY = false; // glTF's pictures hang from the top
  return t;
};

const pictures = new Map();
export const picture = (src) => {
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

const cover = (g, img, x, y, w, h) => {
  const k = Math.max(w / img.width, h / img.height);
  const sw = w / k;
  const sh = h / k;
  g.drawImage(
    img,
    (img.width - sw) / 2,
    (img.height - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h
  );
};

const wrap = (g, text, x, y, width, line, max = 6) => {
  const lines = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && g.measureText(next).width > width) {
      lines.push(row);
      row = word;
    } else row = next;
  }
  lines.push(row);
  lines.slice(0, max).forEach((l, i) => g.fillText(l, x, y + i * line));
  return y + Math.min(lines.length, max) * line;
};

/** A tall wall of project pictures that the laptop scrolls through, looping. */
export function projectWall(cards) {
  const W = 1024;
  const cols = 3;
  const gap = 20;
  const tw = (W - gap * (cols + 1)) / cols;
  const th = tw * 0.62;
  const rows = 6;
  const c = canvas(W, Math.round(rows * (th + gap)));
  const g = c.getContext('2d');
  g.fillStyle = '#0b0c12';
  g.fillRect(0, 0, c.width, c.height);
  const t = texture(c);
  t.wrapT = THREE.RepeatWrapping;
  const shown = cards.filter((d) => d.projectImage).slice(0, rows * cols);
  for (let i = 0; i < rows * cols; i++) {
    const d = shown[i % shown.length];
    const x = gap + (i % cols) * (tw + gap);
    const y = gap / 2 + Math.floor(i / cols) * (th + gap);
    g.fillStyle = '#171923';
    g.beginPath();
    g.roundRect(x, y, tw, th, 12);
    g.fill();
    picture(d.projectImage).then((img) => {
      if (!img) return;
      g.save();
      g.beginPath();
      g.roundRect(x, y, tw, th, 12);
      g.clip();
      cover(g, img, x, y, tw, th);
      g.restore();
      t.needsUpdate = true;
    });
  }
  return t;
}

/** One picture, or a title where a card has none, filling a screen of this size. */
export function onePicture(w, h) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const t = texture(c);
  let turn = 0;
  t.show = (card, color = '#5fd66a') => {
    const mine = ++turn;
    const plain = () => {
      g.fillStyle = '#0d0f17';
      g.fillRect(0, 0, w, h);
      g.fillStyle = color;
      g.fillRect(w * 0.08, h * 0.2, w * 0.05, h * 0.012);
      g.fillStyle = '#f2f3f8';
      g.font = `600 ${Math.round(h * 0.1)}px ${FONT}`;
      const y = wrap(g, card.title, w * 0.08, h * 0.36, w * 0.84, h * 0.12, 3);
      g.fillStyle = '#9ea3b8';
      g.font = `400 ${Math.round(h * 0.05)}px ${FONT}`;
      wrap(g, card.note || card.date || '', w * 0.08, y, w * 0.84, h * 0.07, 2);
      t.needsUpdate = true;
    };
    if (!card.projectImage) return plain();
    return picture(card.projectImage).then((img) => {
      if (mine !== turn) return;
      if (!img) return plain();
      cover(g, img, 0, 0, w, h);
      t.needsUpdate = true;
    });
  };
  return t;
}

/** The notebook's top page: the list of papers, or one paper's title page. */
export function paperPage() {
  const W = 768;
  const H = 1035;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const t = texture(c);
  const paper = () => {
    g.fillStyle = '#f4efe4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#1c2140';
    g.textBaseline = 'alphabetic';
  };
  t.list = (cards) => {
    paper();
    g.font = `700 64px ${FONT}`;
    g.fillText('Papers', 64, 128);
    let y = 200;
    for (const d of cards) {
      if (y > H - 70) break;
      g.fillStyle = '#5c63a0';
      g.font = `600 22px ${FONT}`;
      g.fillText((d.date.match(/\d{4}/) || [''])[0], 64, y);
      g.fillStyle = '#1c2140';
      g.font = `500 25px ${FONT}`;
      y = wrap(g, d.title, 146, y, W - 210, 31, 2) + 17;
    }
    t.needsUpdate = true;
  };
  t.show = (d) => {
    paper();
    g.fillStyle = '#5c63a0';
    g.font = `600 28px ${FONT}`;
    g.fillText([d.date].join(''), 64, 130);
    g.fillStyle = '#1c2140';
    g.font = `700 58px ${FONT}`;
    let y = wrap(g, d.title, 64, 220, W - 128, 66, 7) + 14;
    g.fillStyle = '#5c63a0';
    g.font = `500 27px ${FONT}`;
    y = wrap(g, d.volume || '', 64, y, W - 128, 36, 2) + 26;
    g.fillStyle = '#1c2140';
    g.font = `400 32px ${FONT}`;
    wrap(g, d.description || '', 64, y, W - 128, 44, 6);
    t.needsUpdate = true;
  };
  return t;
}

/** The printer's display: how far the print has got. */
export function printerDisplay() {
  const c = canvas(256, 64);
  const g = c.getContext('2d');
  const t = texture(c);
  let last = -1;
  t.show = (done) => {
    const n = Math.round(done * 100);
    if (n === last) return;
    last = n;
    g.fillStyle = '#05121c';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#3fb4ff';
    g.fillRect(12, 46, 232 * done, 6);
    g.font = `600 26px ${FONT}`;
    g.fillText(n < 100 ? `Printing ${n}%` : 'Centi-seed', 12, 34);
    t.needsUpdate = true;
  };
  t.show(1);
  return t;
}
