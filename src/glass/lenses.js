// Which parts of the page are liquid glass, and where they are on screen this frame.
//
// The glass is drawn by the 3D canvas behind the page (see LiquidGlass.jsx and docs/liquid-glass.md): each card
// marks a "lens", a rounded rectangle through which the canvas bends, frosts and lights the scene. The card itself
// is see-through and only carries its words. Every frame the canvas reads each lens's box from the page, so the
// glass follows a card as it scrolls, opens or animates.

// The cards that become glass. They sit over the 3D background and nothing else, which is what the canvas can
// refract. Buttons that float over other cards (the contact button) keep their own CSS frost instead.
export const LENS_SELECTOR = [
  '.company',
  '.lab-tile',
  '.tile-drawer__inner',
  '.timeline__more',
].join(',');

// The shader has a fixed number of slots; past this, the lowest cards on screen are dropped (never seen in
// practice: a screen holds a dozen at most)
export const MAX_LENSES = 24;

// A card's corner radius in px from its computed style ("16px", "50%", "16px 16px" all read as one number)
export const parseRadius = (value, width, height) => {
  if (!value) return 0;
  const first = String(value).trim().split(/\s+/)[0];
  const n = parseFloat(first);
  if (!Number.isFinite(n)) return 0;
  const r = first.endsWith('%') ? (n / 100) * Math.min(width, height) : n;
  return Math.max(0, Math.min(r, width / 2, height / 2));
};

// How strongly a lens bends light. Apple's glass gets thicker, and bends more, as it gets bigger; the bezel, the
// curved rim where the bending happens, is a band along the edge at most 28px wide. Past these sizes the rim
// folds the scene over itself in a band wider than a few pixels, which reads as a smear rather than an edge.
export const lensShape = (width, height) => {
  const half = Math.min(width, height) / 2;
  const bezel = Math.max(6, Math.min(28, half * 0.6));
  const thickness = Math.max(10, Math.min(32, half * 0.35 + 10));
  return { bezel, thickness };
};

// Intersects two boxes given as [left, top, right, bottom]; null if they don't meet
export const clipBox = (a, b) => {
  const l = Math.max(a[0], b[0]);
  const t = Math.max(a[1], b[1]);
  const r = Math.min(a[2], b[2]);
  const btm = Math.min(a[3], b[3]);
  return r > l && btm > t ? [l, t, r, btm] : null;
};

// How visible an element is: its opacity times every ancestor's, 0 once any is hidden. The page fades (the switch
// between modes, the playground) and the glass fades with it, the way Apple's glass "materialises": the bending
// itself grows and shrinks, not just the tint.
export const visibleAmount = (el, styleOf, cache = new Map()) => {
  const chain = [];
  let tail = 1; // what lies above the walked nodes: a cached amount, 1 past the root, 0 under a hidden one
  for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
    if (cache.has(node)) {
      tail = cache.get(node);
      break;
    }
    const style = styleOf(node);
    if (style.visibility === 'hidden' || style.display === 'none') {
      tail = 0;
      cache.set(node, 0);
      break;
    }
    const own = parseFloat(style.opacity);
    chain.push([node, Number.isFinite(own) ? own : 1]);
  }
  let amount = tail;
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    amount *= chain[i][1];
    cache.set(chain[i][0], amount);
  }
  return amount;
};

// Cards that scroll up to the band bar fade out under it through a CSS mask (BandBar.jsx sets --fade-cut and
// --fade-ramp on the card or the item around it). The glass fades over the same line: transparent above `from`,
// solid below `to`, in canvas pixels. [0, 0] when the card isn't fading.
export const fadeOf = (el, rect, canvasBox) => {
  const faded = el.closest('.is-top-fading');
  if (!faded) return [0, 0];
  const cut = parseFloat(faded.style.getPropertyValue('--fade-cut'));
  const ramp = parseFloat(faded.style.getPropertyValue('--fade-ramp'));
  if (!Number.isFinite(cut)) return [0, 0];
  const top = (faded === el ? rect : faded.getBoundingClientRect()).top;
  const from = top + cut - canvasBox.top;
  return [from, from + (Number.isFinite(ramp) ? ramp : 0)];
};

// Collects this frame's lenses relative to the canvas, in CSS pixels: the card's box, its corner radius, its bezel
// and thickness, how visible it is, and the box it is clipped to (the scrolling column, so a card that slides
// under the top edge is cut where the page cuts it). Cards off screen or faded out are skipped.
export const readLenses = (
  doc,
  canvasBox,
  styleOf = (n) => getComputedStyle(n)
) => {
  const out = [];
  const cache = new Map();
  const view = [0, 0, canvasBox.width, canvasBox.height];
  const nodes = doc.querySelectorAll(LENS_SELECTOR);
  for (let i = 0; i < nodes.length && out.length < MAX_LENSES; i += 1) {
    const el = nodes[i];
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const box = [
      r.left - canvasBox.left,
      r.top - canvasBox.top,
      r.right - canvasBox.left,
      r.bottom - canvasBox.top,
    ];
    let clip = clipBox(box, view);
    if (!clip) continue;
    const scroller = el.closest('.main-content-scroll');
    if (scroller) {
      const s = scroller.getBoundingClientRect();
      clip = clipBox(clip, [
        s.left - canvasBox.left,
        s.top - canvasBox.top,
        s.right - canvasBox.left,
        s.bottom - canvasBox.top,
      ]);
      if (!clip) continue;
    }
    const amount = visibleAmount(el, styleOf, cache);
    if (amount < 0.01) continue;
    const style = styleOf(el);
    out.push({
      box,
      clip,
      fade: fadeOf(el, r, canvasBox),
      radius: parseRadius(style.borderTopLeftRadius, r.width, r.height),
      amount,
      ...lensShape(r.width, r.height),
    });
  }
  return out;
};
