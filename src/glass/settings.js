// The glass's settings, in one place (see docs/liquid-glass.md). LiquidGlass reads GLASS every frame, so the
// tuning panel (?glass=tune, GlassTuner.jsx) can change it live.

// Apple's two kinds of glass: "regular" frosts what is behind it, so anything can sit on it; "clear" lets the
// scene through sharp and only dims it a little. ?glass=clear (or ?glass=regular) picks one to compare.
export const VARIANTS = {
  regular: { frost: 0.9, rimFrost: 0.2 },
  clear: { frost: 0.12, rimFrost: 0.05 },
};
export const DEFAULT_VARIANT = 'regular';

// Every setting the panel offers: its default (the regular glass), range and a plain description
export const TUNABLES = [
  {
    key: 'solid',
    label: 'Solid fill',
    hint: '0 is pure glass, 1 is the old solid card',
    min: 0,
    max: 1,
    step: 0.01,
    value: 0,
  },
  {
    key: 'frost',
    label: 'Frost',
    hint: 'How much the middle blurs what is behind',
    min: 0,
    max: 1,
    step: 0.01,
    value: VARIANTS.regular.frost,
  },
  {
    key: 'rimFrost',
    label: 'Edge frost',
    hint: 'Blur on the rim, where the bending shows',
    min: 0,
    max: 1,
    step: 0.01,
    value: VARIANTS.regular.rimFrost,
  },
  {
    key: 'dim',
    label: 'Dimming (dark mode)',
    hint: 'How hard bright light behind a card is toned down',
    min: 0,
    max: 12,
    step: 0.1,
    value: 5.5,
  },
  {
    key: 'whiten',
    label: 'Whiteness (light mode)',
    hint: 'How milky the glass is on the light page',
    min: 0,
    max: 1,
    step: 0.01,
    value: 0.5,
  },
  {
    key: 'bend',
    label: 'Edge bend',
    hint: 'How strongly the rim refracts (glass thickness)',
    min: 0,
    max: 2.5,
    step: 0.05,
    value: 1,
  },
  {
    key: 'bezel',
    label: 'Edge width',
    hint: 'How wide the curved, bending rim is',
    min: 0.3,
    max: 2,
    step: 0.05,
    value: 1,
  },
  {
    key: 'dispersion',
    label: 'Colour fringe',
    hint: 'Rainbow split on bright edges',
    min: 0,
    max: 0.12,
    step: 0.005,
    value: 0.035,
  },
  {
    key: 'rim',
    label: 'Rim highlight',
    hint: 'The thin line of light round each card',
    min: 0,
    max: 2,
    step: 0.05,
    value: 1,
  },
  {
    key: 'sheen',
    label: 'Inner sheen',
    hint: 'The soft light just inside the rim',
    min: 0,
    max: 4,
    step: 0.1,
    value: 1,
  },
  {
    key: 'lightDeg',
    label: 'Light direction',
    hint: 'Where the light comes from, in degrees (-125 is up-left)',
    min: -180,
    max: 180,
    step: 1,
    value: -125,
  },
  {
    key: 'glow',
    label: 'Pointer glow',
    hint: 'How much the glass lights up under the pointer',
    min: 0,
    max: 4,
    step: 0.1,
    value: 1,
  },
];
export const DEFAULTS = Object.fromEntries(
  TUNABLES.map((t) => [t.key, t.value])
);

export const variantFrom = (search) => {
  const asked = new URLSearchParams(search || '').get('glass');
  return asked && VARIANTS[asked] ? asked : DEFAULT_VARIANT;
};

// ?glass=grid draws a grid under the glass in place of the scene, which shows exactly how the rims bend it
export const gridFrom = (search) =>
  new URLSearchParams(search || '').get('glass') === 'grid';

// ?glass=tune shows the tuning panel, and the values last set there (kept in this browser only)
export const tuneFrom = (search) =>
  new URLSearchParams(search || '').get('glass') === 'tune';

export const TUNE_KEY = 'pc-glass-tune';

// Keeps only known settings, clamped to their ranges
export const cleanSettings = (raw) => {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  TUNABLES.forEach(({ key, min, max }) => {
    const v = Number(raw[key]);
    if (raw[key] !== undefined && raw[key] !== null && Number.isFinite(v))
      out[key] = Math.min(max, Math.max(min, v));
  });
  return out;
};

const search = typeof window !== 'undefined' ? window.location.search : '';

const saved = () => {
  if (!tuneFrom(search)) return {};
  try {
    return cleanSettings(JSON.parse(window.localStorage.getItem(TUNE_KEY)));
  } catch (e) {
    return {};
  }
};

export const GLASS = {
  ...DEFAULTS,
  ...VARIANTS[variantFrom(search)],
  ...saved(),
  grid: gridFrom(search),
  tune: tuneFrom(search),
};
