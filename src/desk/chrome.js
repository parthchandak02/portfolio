// The section signs in liquid chrome, like the logo: strips of 16 frames in which the reflections go round once
// (made by scripts/desk/chrome). A strip is only fetched when its card opens.
const files = import.meta.glob('./chrome/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** A strip as a CSS picture: a station's id, or `ring` for the link button. */
export const chromeOf = (name) => `url(${files[`./chrome/${name}.webp`]})`;
