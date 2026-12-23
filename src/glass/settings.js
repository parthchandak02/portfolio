// The glass's settings, in one place (see docs/liquid-glass.md). LiquidGlass reads GLASS every frame, so the
// tuning panel (?glass=tune, GlassTuner.jsx) can change it live.

// Apple's two kinds of glass: "regular" frosts what is behind it, so anything can sit on it; "clear" lets the
// scene through sharp and only dims it a little. ?glass=clear (or ?glass=regular) picks one to compare.
export const VARIANTS = {
  regular: { frost: 0.9, rimFrost: 0.2 },
  clear: { frost: 0.12, rimFrost: 0.05 },
};
export const DEFAULT_VARIANT = 'regular';

// Every setting the panel offers, in groups: its default (Apple's regular glass), range and a plain description
const T = (group, key, label, hint, min, max, step, value) => ({
  group,
  key,
  label,
  hint,
  min,
  max,
  step,
  value,
});
export const TUNABLES = [
  T(
    'See-through',
    'solid',
    'Solid fill',
    '0 is pure glass, 1 is the old solid card',
    0,
    1,
    0.01,
    0
  ),
  T(
    'See-through',
    'frost',
    'Frost',
    'How much the middle blurs what is behind',
    0,
    1,
    0.01,
    VARIANTS.regular.frost
  ),
  T(
    'See-through',
    'rimFrost',
    'Edge frost',
    'Blur on the rim, where the bending shows',
    0,
    1,
    0.01,
    VARIANTS.regular.rimFrost
  ),
  T(
    'See-through',
    'dim',
    'Dimming (dark mode)',
    'How hard bright light behind a card is toned down',
    0,
    12,
    0.1,
    5.5
  ),
  T(
    'See-through',
    'whiten',
    'Whiteness (light mode)',
    'How milky the glass is on the light page',
    0,
    1,
    0.01,
    0.5
  ),

  T(
    'Colour',
    'tint',
    'Tint',
    'Colours the glass, mapped to the light behind it like stained glass',
    0,
    1,
    0.01,
    0
  ),
  T(
    'Colour',
    'tintHue',
    'Tint colour',
    "The tint's hue, 0-360 (20 is the site's orange)",
    0,
    360,
    1,
    20
  ),
  T(
    'Colour',
    'saturation',
    'Vibrancy',
    'How saturated the scene looks through the glass',
    0,
    2.5,
    0.05,
    1
  ),
  T(
    'Colour',
    'brightness',
    'Brightness',
    'Exposure of the scene through the glass',
    0.3,
    2,
    0.05,
    1
  ),
  T(
    'Colour',
    'spill',
    'Light spill',
    "Colours from behind bleed onto the rim, as Apple's glass does",
    0,
    1,
    0.01,
    0
  ),
  T(
    'Colour',
    'iridescence',
    'Iridescence',
    'A soap-film rainbow on the rim that turns with its angle',
    0,
    1,
    0.01,
    0
  ),
  T('Colour', 'grain', 'Grain', 'A fine frosted-glass texture', 0, 1, 0.01, 0),

  T(
    'Shape',
    'bend',
    'Edge bend',
    'How strongly the rim refracts (glass thickness)',
    0,
    2.5,
    0.05,
    1
  ),
  T(
    'Shape',
    'bezel',
    'Edge width',
    'How wide the curved, bending rim is',
    0.3,
    2,
    0.05,
    1
  ),
  T(
    'Shape',
    'profile',
    'Edge profile',
    '0 squircle (Apple), 1 round, 2 raised lip with a dip',
    0,
    2,
    0.05,
    0
  ),
  T(
    'Shape',
    'magnify',
    'Magnify',
    'The face enlarges what is behind, like a lens',
    0,
    0.4,
    0.01,
    0
  ),
  T(
    'Shape',
    'dispersion',
    'Colour fringe',
    'Rainbow split on bright edges',
    0,
    0.12,
    0.005,
    0.035
  ),
  T(
    'Shape',
    'radius',
    'Corner radius',
    "Rounding of the cards in px (16 is today's)",
    4,
    40,
    1,
    16
  ),

  T(
    'Light',
    'rim',
    'Rim highlight',
    'The thin line of light round each card',
    0,
    2,
    0.05,
    1
  ),
  T(
    'Light',
    'rimWidth',
    'Highlight width',
    'How thick that line is, in px',
    0.3,
    6,
    0.1,
    1.3
  ),
  T(
    'Light',
    'farSide',
    'Far-side glint',
    'The reflection on the edge facing away from the light',
    0,
    1.5,
    0.05,
    0.5
  ),
  T(
    'Light',
    'sheen',
    'Inner sheen',
    'The soft light just inside the rim',
    0,
    4,
    0.1,
    1
  ),
  T(
    'Light',
    'edgeShade',
    'Edge shade',
    'A darker band inside the rim away from the light, for depth',
    0,
    0.6,
    0.01,
    0
  ),
  T(
    'Light',
    'lightDeg',
    'Light direction',
    'Where the light comes from, in degrees (-125 is up-left)',
    -180,
    180,
    1,
    -125
  ),
  T(
    'Light',
    'follow',
    'Light follows pointer',
    'How far the light swings with the pointer',
    0,
    3,
    0.05,
    1
  ),
  T(
    'Light',
    'shadow',
    'Shadow',
    'The soft shadow under each card',
    0,
    1,
    0.01,
    0.12
  ),

  T(
    'Touch & motion',
    'glow',
    'Pointer glow',
    'The glass lights up under the pointer',
    0,
    4,
    0.1,
    1
  ),
  T(
    'Touch & motion',
    'ripple',
    'Touch ripple',
    'A press sends a ripple through the glass',
    0,
    2,
    0.05,
    0
  ),
  T(
    'Touch & motion',
    'press',
    'Press squish',
    "Cards shrink a touch while pressed, as Apple's do",
    0,
    0.06,
    0.005,
    0
  ),
  T(
    'Touch & motion',
    'shimmer',
    'Shimmer',
    'A band of light sweeps across the glass now and then',
    0,
    2,
    0.05,
    0
  ),
  T(
    'Touch & motion',
    'wobble',
    'Liquid wobble',
    'The glass drifts gently like liquid, in px',
    0,
    12,
    0.1,
    0
  ),
  T(
    'Touch & motion',
    'flowSpeed',
    'Flow speed',
    'How fast the liquid drifts',
    0,
    3,
    0.05,
    1
  ),
  T(
    'Touch & motion',
    'flowSize',
    'Flow size',
    "How big the liquid's waves are",
    0.3,
    4,
    0.05,
    1
  ),
  T(
    'Touch & motion',
    'pull',
    'Pointer pull',
    'A drop of liquid follows the pointer through the glass, swelling what is under it',
    0,
    1,
    0.01,
    0
  ),
  T(
    'Touch & motion',
    'idle',
    'Wobble at rest',
    'How much the glass wobbles on its own; the rest comes only when a card moves or you touch it',
    0,
    1,
    0.05,
    1
  ),
  T(
    'Touch & motion',
    'slosh',
    'Slosh',
    'The liquid has weight: it lags behind a card as it scrolls or opens, piles up on one side, then settles',
    0,
    3,
    0.05,
    0.6
  ),
  T(
    'Touch & motion',
    'jelly',
    'Bounce',
    'How long the liquid wobbles back and forth before it settles: 0 settles at once, 1 is jelly',
    0,
    1,
    0.05,
    0.4
  ),
  T(
    'Touch & motion',
    'viscosity',
    'Thickness',
    'How thick the liquid is: water snaps back quickly, honey slowly',
    0,
    1,
    0.05,
    0.3
  ),
];

// Starting points for the panel; each sets only what it changes, over the defaults
// Parth's own mix (Dec 23 2026): clean and minimal, no rim light, a deep lip-shaped edge that magnifies, a dark
// inner edge, a strong shadow and the glass always moving. The "liquid" presets below are variations on it.
const PARTH = {
  frost: 0.8,
  rimFrost: 0.1,
  bend: 2,
  bezel: 2,
  profile: 2,
  magnify: 0.4,
  dispersion: 0.12,
  radius: 10,
  rim: 0,
  rimWidth: 0.3,
  farSide: 0,
  sheen: 0,
  edgeShade: 0.6,
  lightDeg: -180,
  follow: 3,
  shadow: 1,
  glow: 4,
  ripple: 0.2,
  press: 0.005,
  wobble: 6,
};

export const PRESETS = [
  { name: 'Regular', about: "Apple's default glass", values: {} },
  {
    name: 'Clear',
    about: "Apple's clear glass: sharp, lightly dimmed",
    values: { ...VARIANTS.clear, dim: 4 },
  },
  {
    name: 'Old solid',
    about: 'The cards as they were before',
    values: { solid: 1, rim: 0, sheen: 0, bend: 0 },
  },
  {
    name: 'Frosted ice',
    about: 'Thick, milky and cool, with a crisp bright rim',
    values: {
      frost: 1,
      rimFrost: 0.7,
      whiten: 0.72,
      dim: 7,
      tint: 0.18,
      tintHue: 205,
      saturation: 0.7,
      bend: 0.6,
      rim: 1.4,
      rimWidth: 1.8,
      sheen: 2,
      grain: 0.5,
      edgeShade: 0.1,
    },
  },
  {
    name: 'Thick lens',
    about: 'Deep, clear glass that bends and magnifies hard at the edge',
    values: {
      frost: 0.35,
      rimFrost: 0,
      dim: 4.5,
      bend: 2.2,
      bezel: 1.7,
      profile: 1,
      magnify: 0.12,
      dispersion: 0.06,
      rim: 1.2,
      sheen: 1.6,
      edgeShade: 0.25,
      shadow: 0.35,
      radius: 24,
      press: 0.02,
      ripple: 0.6,
    },
  },
  {
    name: 'Prism',
    about:
      'Made for the rainbow: strong colour fringe and light spilling onto every rim',
    values: {
      frost: 0.75,
      rimFrost: 0.05,
      bend: 1.5,
      dispersion: 0.11,
      spill: 0.85,
      saturation: 1.5,
      rim: 1.3,
      farSide: 0.9,
      sheen: 1.4,
      follow: 1.8,
    },
  },
  {
    name: 'Soap bubble',
    about: 'Iridescent rims like the light-mode bubbles, with a slow shimmer',
    values: {
      frost: 0.6,
      rimFrost: 0.1,
      whiten: 0.35,
      iridescence: 0.85,
      rim: 1.6,
      rimWidth: 2.2,
      sheen: 2.5,
      farSide: 1,
      bend: 1.2,
      profile: 1,
      shimmer: 0.6,
      wobble: 1.2,
      radius: 28,
    },
  },
  {
    name: 'Smoked glass',
    about: 'Dark and moody: heavily dimmed, deep shadow, a faint warm rim',
    values: {
      frost: 0.95,
      dim: 11,
      whiten: 0.3,
      tint: 0.25,
      tintHue: 28,
      saturation: 0.6,
      brightness: 0.7,
      rim: 0.6,
      sheen: 0.5,
      edgeShade: 0.4,
      shadow: 0.8,
      grain: 0.3,
    },
  },
  {
    name: 'Amber',
    about: "Warm glass in the site's orange, glowing where you touch",
    values: {
      tint: 0.4,
      tintHue: 18,
      saturation: 1.3,
      spill: 0.4,
      rim: 1.2,
      sheen: 1.5,
      glow: 2.5,
      ripple: 1,
      press: 0.015,
      shimmer: 0.4,
    },
  },
  {
    name: 'Liquid',
    about:
      'Alive: the glass drifts, ripples on touch and squishes when pressed',
    values: {
      frost: 0.8,
      rimFrost: 0.1,
      bend: 1.6,
      bezel: 1.4,
      profile: 2,
      wobble: 3,
      ripple: 1.6,
      press: 0.03,
      shimmer: 0.8,
      glow: 2,
      follow: 2.2,
      radius: 30,
    },
  },
  {
    name: 'Your mix',
    about: 'Your settings, exactly as you made them',
    values: PARTH,
  },
  {
    name: 'Still pool',
    about: 'Your mix, calmer: big slow swells, and rings spread when you tap',
    values: {
      ...PARTH,
      wobble: 3,
      flowSpeed: 0.4,
      flowSize: 2.5,
      ripple: 1.2,
      glow: 2,
      dispersion: 0.06,
    },
  },
  {
    name: 'Drop',
    about:
      'A drop of liquid follows your pointer through the glass, swelling what is under it',
    values: {
      ...PARTH,
      pull: 0.7,
      wobble: 2,
      flowSpeed: 0.6,
      magnify: 0.25,
      ripple: 0.8,
    },
  },
  {
    name: 'Current',
    about: 'Faster, tighter flow, like water running over the cards',
    values: {
      ...PARTH,
      wobble: 9,
      flowSpeed: 1.8,
      flowSize: 0.7,
      dispersion: 0.08,
      edgeShade: 0.45,
    },
  },
  {
    name: 'Mercury',
    about: 'Near colourless liquid metal: bright, round-edged, slow and heavy',
    values: {
      ...PARTH,
      profile: 1,
      bend: 2.5,
      frost: 0.9,
      saturation: 0.4,
      brightness: 1.15,
      magnify: 0.3,
      wobble: 4,
      flowSize: 3,
      flowSpeed: 0.5,
      pull: 0.4,
      radius: 14,
    },
  },
  {
    name: 'Tide',
    about: 'Huge waves rolling slowly through every card',
    values: {
      ...PARTH,
      wobble: 12,
      flowSpeed: 0.25,
      flowSize: 4,
      magnify: 0.2,
      shadow: 0.7,
      glow: 3,
    },
  },
  // Motion variations on Parth's mix (Dec 23): the glass moves with the cards, so the motion comes from what the
  // reader does (scroll, open, press) more than from a constant drift
  {
    name: 'Poured',
    about:
      'Your mix, moving with the page: the liquid trails each card as it scrolls or opens, then settles',
    values: { ...PARTH, idle: 0.35, slosh: 1, jelly: 0.35, viscosity: 0.35 },
  },
  {
    name: 'Jelly',
    about:
      'Springy: a card that moves, opens or is pressed wobbles back and forth before it settles',
    values: {
      ...PARTH,
      idle: 0.2,
      slosh: 1.4,
      jelly: 0.9,
      viscosity: 0.15,
      wobble: 5,
      ripple: 0.4,
    },
  },
  {
    name: 'Honey',
    about:
      'Thick and slow: the liquid drags behind the cards and oozes back, no bounce',
    values: {
      ...PARTH,
      idle: 0.25,
      slosh: 1.6,
      jelly: 0,
      viscosity: 0.95,
      magnify: 0.4,
      flowSpeed: 0.35,
      flowSize: 2,
      wobble: 8,
    },
  },
  {
    name: 'Still water',
    about:
      'Perfectly still until something happens: scroll, hover, open or tap and it comes alive',
    values: {
      ...PARTH,
      idle: 0,
      slosh: 1.1,
      jelly: 0.5,
      viscosity: 0.3,
      wobble: 9,
      pull: 0.35,
      ripple: 0.8,
    },
  },
  {
    name: 'Splash',
    about:
      'Every tap sends a ring through the card and the liquid jumps away from your finger',
    values: {
      ...PARTH,
      idle: 0.3,
      slosh: 2,
      jelly: 0.6,
      viscosity: 0.1,
      ripple: 1.6,
      press: 0.015,
    },
  },
  {
    name: 'Wake',
    about:
      'Scrolling drags the liquid hard, so the cards leave a wake that rolls back as they stop',
    values: {
      ...PARTH,
      idle: 0.3,
      slosh: 3,
      jelly: 0.25,
      viscosity: 0.55,
      wobble: 4,
    },
  },
  {
    name: 'Glass rain',
    about: 'A fine, quick ripple all over, and big rings wherever you tap',
    values: {
      ...PARTH,
      ripple: 2,
      wobble: 1.5,
      flowSize: 0.5,
      flowSpeed: 1.2,
      press: 0.02,
      dispersion: 0.1,
    },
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
