// The glass's few settings, in one place (see docs/liquid-glass.md)

// Apple's two kinds of glass: "regular" frosts what is behind it, so anything can sit on it; "clear" lets the
// scene through sharp and only dims it a little. ?glass=clear (or ?glass=regular) picks one to compare.
export const VARIANTS = {
  regular: { frost: 0.9, rimFrost: 0.2 },
  clear: { frost: 0.12, rimFrost: 0.05 },
};
export const DEFAULT_VARIANT = 'regular';

export const variantFrom = (search) => {
  const asked = new URLSearchParams(search || '').get('glass');
  return asked && VARIANTS[asked] ? asked : DEFAULT_VARIANT;
};

// ?glass=grid draws a grid under the glass in place of the scene, which shows exactly how the rims bend it
export const gridFrom = (search) =>
  new URLSearchParams(search || '').get('glass') === 'grid';

const search = typeof window !== 'undefined' ? window.location.search : '';

export const GLASS = {
  ...VARIANTS[variantFrom(search)],
  grid: gridFrom(search),
  // How far apart red and blue bend at the rim, as a spread in refractive index around glass's 1.5
  dispersion: 0.035,
  // Where the light comes from, in radians on screen (y down): up and to the left
  lightAngle: (-125 * Math.PI) / 180,
};
