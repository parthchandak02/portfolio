import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { LiquidGlassPass } from './LiquidGlassPass';
import { readLenses } from './lenses';
import { runFrameJobs } from './frameSync';
import { newBody, springOf, stepBody } from './liquid';
import { GLASS } from './settings';

// Puts the page's cards under liquid glass (see docs/liquid-glass.md). Goes inside the canvas's EffectComposer,
// after the bloom and before the colour grade, so the glass bends the finished scene, glow included, and is graded
// with it. Every frame it reads where the cards are and hands them to the shader.
//
// While it runs, <html> carries .lg-on and the cards drop their own fill and CSS blur (styles.css). Until the
// first frame is drawn, and wherever it doesn't run, the cards keep their solid frosted surface.

const ON = 'lg-on';

// Damps `value` towards `goal`: frame-rate independent
const ease = (value, goal, rate, delta) =>
  value + (goal - value) * (1 - Math.exp(-rate * delta));

export const glassWanted = () =>
  typeof window !== 'undefined' &&
  !window.matchMedia('(prefers-reduced-transparency: reduce)').matches &&
  !window.matchMedia('(prefers-contrast: more)').matches;

const LiquidGlass = () => {
  const { gl, size } = useThree();
  const pass = useMemo(() => new LiquidGlassPass(), []);
  const pointer = useRef({ x: -1e4, y: -1e4, in: 0, press: 0, at: -10 });
  const angle = useRef((GLASS.lightDeg * Math.PI) / 180);
  const motion = useRef(
    typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => () => pass.dispose(), [pass]);

  // The pointer lights the glass: hovering warms it, pressing makes it glow
  useEffect(() => {
    const p = pointer.current;
    const move = (e) => {
      p.x = e.clientX;
      p.y = e.clientY;
      p.in = e.pointerType === 'touch' ? 0 : 1;
    };
    const down = (e) => {
      move(e);
      p.press = 1;
      p.at = performance.now() / 1000; // a touch ripple starts here
      p.rx = e.clientX;
      p.ry = e.clientY;
      p.kick = true; // and the liquid under it is pushed aside
    };
    const up = () => {
      p.press = 0;
    };
    const leave = () => {
      p.in = 0;
      p.press = 0;
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    window.addEventListener('pointerup', up, { passive: true });
    window.addEventListener('pointercancel', up, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  useEffect(
    () => () => {
      document.documentElement.classList.remove(ON);
    },
    []
  );

  const energy = useRef(0);
  const flow = useRef(0); // the liquid's own clock, which runs at the flow speed
  const tint = useMemo(() => new THREE.Color(), []);
  // The settings that live in CSS (shadow, corners, press squish), written only when they change
  const css = useRef('');
  const writeCss = () => {
    const key = `${GLASS.shadow}|${GLASS.radius}|${GLASS.press}`;
    if (key === css.current) return;
    css.current = key;
    const root = document.documentElement.style;
    root.setProperty('--lg-shadow', String(GLASS.shadow));
    root.setProperty('--lg-radius', `${GLASS.radius}px`);
    root.setProperty('--lg-press', String(1 - GLASS.press));
  };
  // The liquid in each card, kept by its element (liquid.js)
  const bodies = useRef(new WeakMap());
  const frame = useRef(0);
  useFrame((_, delta) => {
    const u = pass.uniforms;
    // Whatever moves the page this frame moves it now, before the cards are read (frameSync.js)
    runFrameJobs();
    const canvasBox = gl.domElement.getBoundingClientRect();
    const lenses = readLenses(document, canvasBox);
    const slosh = motion.current ? 0 : GLASS.slosh;
    const spring = springOf(GLASS);
    frame.current += 1;
    const pt0 = pointer.current;
    const kick = pt0.kick
      ? [pt0.rx - canvasBox.left, pt0.ry - canvasBox.top]
      : null;
    pt0.kick = false;
    for (let i = 0; i < lenses.length; i += 1) {
      const l = lenses[i];
      u.uBox.value[i].set(l.box[0], l.box[1], l.box[2], l.box[3]);
      u.uClip.value[i].set(l.clip[0], l.clip[1], l.clip[2], l.clip[3]);
      u.uShape.value[i].set(
        l.radius,
        l.bezel * GLASS.bezel,
        l.thickness * GLASS.bend,
        l.amount
      );
      let body = bodies.current.get(l.el);
      // a card back on screen after a while starts still, wherever it now is
      if (!body || body.frame !== frame.current - 1) {
        body = newBody(l.box);
        bodies.current.set(l.el, body);
      }
      body.frame = frame.current;
      // a press pushes the liquid away from the finger, and it sloshes back
      if (kick && slosh) {
        const kx = (l.box[0] + l.box[2]) / 2 - kick[0];
        const ky = (l.box[1] + l.box[3]) / 2 - kick[1];
        const inside =
          kick[0] > l.box[0] &&
          kick[0] < l.box[2] &&
          kick[1] > l.box[1] &&
          kick[1] < l.box[3];
        if (inside) {
          const len = Math.max(Math.hypot(kx, ky), 1);
          body.vx += (kx / len) * 160 * slosh;
          body.vy += (ky / len) * 160 * slosh;
        }
      }
      stepBody(body, l.box, delta, slosh, spring);
      u.uFade.value[i].set(l.fade[0], l.fade[1], body.ox, body.oy);
    }
    u.uCount.value = lenses.length;
    u.uView.value.set(
      canvasBox.width || size.width,
      canvasBox.height || size.height
    );
    u.uDpr.value = gl.getPixelRatio();
    // The glass follows the page's own colour mode (the class the cards' text colours hang on)
    const light = document.documentElement.classList.contains('light-mode');
    u.uDark.value = ease(u.uDark.value, light ? 0 : 1, 6, delta);
    u.uFrost.value = GLASS.frost;
    u.uRimFrost.value = GLASS.rimFrost;
    u.uDispersion.value = GLASS.dispersion;
    u.uDebug.value = GLASS.grid ? 1 : 0;
    u.uTint.value.set(GLASS.solid, GLASS.dim, GLASS.whiten, GLASS.glow);
    u.uLightAmt.value.set(
      GLASS.rim,
      GLASS.sheen,
      GLASS.rimWidth,
      GLASS.farSide
    );
    tint.setHSL(GLASS.tintHue / 360, 0.85, 0.55); // three keeps colours linear, as the shader wants
    u.uTintColor.value.set(tint.r, tint.g, tint.b);
    u.uColour.value.set(
      GLASS.tint,
      GLASS.saturation,
      GLASS.brightness,
      GLASS.spill
    );
    u.uFx.value.set(
      GLASS.iridescence,
      GLASS.edgeShade,
      GLASS.grain,
      GLASS.magnify
    );
    u.uProfile.value = GLASS.profile;
    const now = performance.now() / 1000;
    const still = motion.current;
    u.uMotion.value.set(
      still ? 0 : now % 1000,
      still ? 0 : GLASS.wobble,
      still ? 0 : GLASS.shimmer,
      still ? 0 : GLASS.ripple
    );
    flow.current = (flow.current + delta * GLASS.flowSpeed) % 10000;
    u.uFlow.value.set(
      flow.current,
      GLASS.flowSize,
      still ? 0 : GLASS.pull,
      GLASS.idle
    );
    const pt = pointer.current;
    u.uRipple.value.set(
      (pt.rx ?? -1e4) - canvasBox.left,
      (pt.ry ?? -1e4) - canvasBox.top,
      now - pt.at
    );
    writeCss();

    // The light sits up and to the left and leans a little towards the pointer, so the highlights travel round
    // the rims as you move; held still when motion is reduced
    const p = pointer.current;
    let goal = (GLASS.lightDeg * Math.PI) / 180;
    if (!motion.current && p.in && canvasBox.width) {
      const nx = (p.x - canvasBox.left) / canvasBox.width - 0.5;
      const ny = (p.y - canvasBox.top) / canvasBox.height - 0.5;
      goal += (nx * 0.9 - ny * 0.5) * GLASS.follow;
    }
    angle.current = ease(angle.current, goal, 3, delta);
    u.uLight.value.set(Math.cos(angle.current), Math.sin(angle.current));

    energy.current = ease(
      energy.current,
      p.in * 0.6 + p.press * 1.4,
      p.press ? 18 : 5,
      delta
    );
    u.uPointer.value.set(
      p.x - canvasBox.left,
      p.y - canvasBox.top,
      motion.current ? 0 : energy.current
    );

    if (pass.drawn > 0) document.documentElement.classList.add(ON);
  });

  return <primitive object={pass} dispose={null} />;
};

export default LiquidGlass;
