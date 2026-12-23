# Liquid glass

The cards (career companies, tiles, opened tile details, "Show all" pills) are Apple-style liquid glass. The glass
is not CSS: the 3D canvas draws it under each card, and the card itself is see-through and only carries its words.

## Why the canvas draws it

Everything behind the cards is the 3D canvas, so the canvas can bend its own picture under each card. That gives
real refraction in every browser. The usual web approach is an SVG displacement filter used as `backdrop-filter:
url(#…)`, which only Chrome and Edge render: Safari, Firefox and every iPhone browser fall back to plain blur
(WebKit bug 245510 is still open). Libraries built on it (liquid-glass-react, @samasante/liquid-glass and others)
have the same limit, and they cost one backdrop read per card.

The method follows Apple's [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) and
[kube.io's physics write-up](https://kube.io/blog/liquid-glass-css-svg):

- **Lensing.** Each card is a slab of glass whose rim (the bezel) curves like a squircle,
  `h(t) = (1 - (1 - t)^4)^(1/4)`. A ray from the eye is bent once at that surface by Snell's law (glass, n = 1.5)
  and lands on the scene nearer the middle, so the scene is magnified and bent along the rim. The middle is flat.
- **Dispersion.** Red, green and blue use slightly different refractive indices, which fringes bright edges.
- **Frost.** Regular glass blurs the scene (a half-size Kawase blur) and is a little clearer on the rim, where the
  bending shows. Clear glass hardly blurs.
- **Adaptive tint.** Bright light behind a card is pressed down in dark mode and the glass whitens in light mode,
  so the words always read. Saturation is kept, so the rainbow still colours the glass.
- **Light.** A hairline highlight runs round the rim, brightest where it faces the light (up and left), with a
  fainter reflection on the far side. The light leans towards the pointer, so highlights travel round the rims;
  the glass glows a little around the pointer and more while it is pressed. Reduced motion holds the light still.
- **Materialising.** When the page fades (mode switch, playground), the bending fades with it. Cards that scroll
  under the band bar fade over the same line as their CSS mask.

## Where it lives

- `src/glass/lenses.js`: which elements are glass (`LENS_SELECTOR`), and reading their boxes, corner radii, rim
  sizes, visibility and fades each frame.
- `src/glass/LiquidGlassPass.js`: the postprocessing pass and its shader.
- `src/glass/LiquidGlass.jsx`: puts the pass in the canvas's `EffectComposer`, after the bloom and before the
  colour grade, and feeds it each frame. While it runs, `<html>` has `.lg-on`.
- `src/glass/settings.js`: every setting, its default and range (`TUNABLES`), and the regular and clear presets.
- `src/glass/liquid.js`: the liquid in each card, a damped spring kept by the card's element. It lags behind the
  card as it scrolls, opens or is pressed, and the shader shifts the lens's bulge and deepens its rim on that side
  (settings: slosh, bounce, thickness, and how much the glass wobbles at rest).
- `src/glass/frameSync.js`: page code that moves cards (the tile grid holding a tile still, its scroll to new
  details) runs as a frame job, just before the glass reads the cards. Done later in the frame (a ResizeObserver,
  the browser's smooth scroll), the page paints the move but the glass shows it a frame late, which flickers.
- `src/styles.css` (`html.lg-on`): the cards drop their fill and CSS blur while the canvas draws their glass.

The contact button floats over other cards, which the canvas can't see, so it keeps its own CSS frost.

## Trying it

- `?glass=clear` shows Apple's clear variant, `?glass=regular` the default.
- `?glass=grid` draws a grid in place of the scene, which shows exactly how each rim bends.
- `?glass=tune` opens a settings panel (`src/glass/GlassTuner.jsx`) with presets and 38 live settings in five
  groups: see-through (solid fill, frost, dimming, whiteness), colour (tint, vibrancy, brightness, light spill,
  iridescence, grain), shape (edge bend, width and profile, magnify, colour fringe, corner radius), light (rim
  highlight and width, far-side glint, sheen, edge shade, light direction, how far it follows the pointer, shadow)
  and touch and motion (pointer glow, touch ripple, press squish, shimmer, liquid wobble, flow speed and size,
  pointer pull, wobble at rest, slosh, bounce, thickness). Values are kept in that
  browser only (localStorage `pc-glass-tune`) and only load with `?glass=tune`, so visitors always get the
  defaults. "Copy settings" copies them as JSON; to ship them, put them in `TUNABLES`' `value`s in
  `src/glass/settings.js`. Presets live in `PRESETS` there. Shadow, corner radius and press squish are CSS
  (`--lg-shadow`, `--lg-radius`, `--lg-press` on `<html>`); the rest are shader uniforms. Motion settings stay off
  with reduced motion.

## Fallbacks

With `prefers-reduced-transparency: reduce` or `prefers-contrast: more`, or before the scene has drawn a frame,
or without WebGL, `.lg-on` is never set and the cards keep their solid frosted surface (`--card-surface`).

## Limits

- The canvas reads the cards' positions on each animation frame. While scrolling fast, a browser that scrolls on
  its compositor can show the page a frame ahead of the canvas. Anything the page does to move cards should run
  through `everyFrame` or `glideScroll` (`src/glass/frameSync.js`), not a ResizeObserver or `behavior: 'smooth'`.
- A card inside a box that clips it (details opening under a tile) is glass only where that box shows it
  (`ancestorClip` in `lenses.js`), so its glass grows with the box. Check scrolling on a real Mac and iPhone after
  changing anything here.
- A lens can only bend the 3D scene, not other page content, so don't put glass over text or images.
- To add glass to another element, add its selector to `LENS_SELECTOR`, and remove its own background and
  `backdrop-filter` under `html.lg-on`.
