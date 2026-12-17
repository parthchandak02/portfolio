import { useRef, useCallback, useState, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Beam } from './Beam';
import { Rainbow } from './Rainbow';
import { Prism } from './Prism';
import { Flare } from './Flare';
import { Box } from './Box';
import { calculateRefractionAngle, lerp, lerpV3 } from '../util';
import { onPrismGlow } from '../hooks/prismGlow';
import {
  modeShift,
  shiftTime,
  SHATTER,
  VORTEX,
  smooth,
  easeOutBack,
} from '../hooks/modeShift';

const PULSE_MS = 1500; // the pulse's run from the prism to the rainbow's far end
const CATCH_MS = 900; // the flare's swell and settle

// The rainbow is the site's highlight, so it never goes dark. While the beam is held (the record, and any
// phone, where a finger scrolling the page shouldn't steer it), its source drifts slowly along an arc on the
// left that always strikes the prism: from straight left to a little below, between the two boxes on that
// side, so the beam never clips one and glances away. The rainbow fans gently back and forth as it drifts.
const DRIFT_FROM = 0.02; // radians below straight left
const DRIFT_TO = 0.26;
const DRIFT_PERIOD = 38; // seconds for one sweep there and back
const RAINBOW_LIT = 2.5;
// Should the beam ever miss (a pointer steering it off the prism), the rainbow keeps this much of its light
const RAINBOW_FLOOR = 1.1;

// `active` is false while light mode is up: the scene stays mounted, so its shaders and buffers are ready the
// moment you switch back, but it is hidden and does no work.
const Scene = ({
  lightMode,
  viewportPosition,
  isLocked,
  focusWave = null,
  shift = null,
  active = true,
}) => {
  const [isPrismHit, hitPrism] = useState(false);
  const flare = useRef(null);
  const ambient = useRef(null);
  const spot = useRef(null);
  const boxreflect = useRef(null);
  const rainbow = useRef(null);
  const root = useRef(null);
  const prism = useRef(null);
  const boxes = useRef([]);
  const hit = useRef({ x: 0, y: 0 });
  const beamLight = useMemo(() => ({ value: 1 }), []);

  const { viewport, invalidate } = useThree();
  // Where the beam comes from, in scene units: glides to the drifting source while held, follows the pointer
  // otherwise. Starts on the drift arc so the first frame already lights the prism.
  const source = useRef(null);
  const still = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  // Fix stale closure issue - use ref to store current lock state
  const isLockedRef = useRef(false);

  // Update ref whenever lock state changes AND force re-render
  useEffect(() => {
    isLockedRef.current = isLocked;
    invalidate(); // Force React Three Fiber to re-render
  }, [isLocked, invalidate]);

  const rayOut = useCallback(() => hitPrism(false), []);

  const rayOver = useCallback((e) => {
    // Break raycast so the ray stops when it touches the prism
    e.stopPropagation();
    hitPrism(true);
    // Set the intensity really high on first contact
    rainbow.current.material.speed = 1;
    rainbow.current.material.emissiveIntensity = 20;
  }, []);

  // A moment of light: the prism catches the beam and a pulse runs out along the rainbow. It starts when the
  // lit band changes (picking an item, or scrolling into a section) and when the page asks for one.
  const glow = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return undefined;
    return onPrismGlow((wave) => {
      glow.current = { t: performance.now(), wave };
    });
  }, []);
  useEffect(() => {
    if (
      focusWave &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      glow.current = { t: performance.now(), wave: focusWave };
  }, [focusWave]);

  const vecRef = useRef(new THREE.Vector3());
  const spreadRef = useRef(0.5); // the fan's width, set by where the beam meets the prism

  const rayMove = useCallback(({ api, position, direction, normal }) => {
    if (!normal) return;
    // Extend the line to the prisms center
    vecRef.current.toArray(api.positions, api.number++ * 3);
    // Set flare
    flare.current.position.set(position.x, position.y, -0.5);
    hit.current.x = position.x;
    hit.current.y = position.y;
    flare.current.rotation.set(0, 0, -Math.atan2(direction.x, direction.y));
    // Calculate refraction angles
    let angleScreenCenter = Math.atan2(-position.y, -position.x);
    const normalAngle = Math.atan2(normal.y, normal.x);
    // The angle between the ray and the normal
    const incidentAngle = angleScreenCenter - normalAngle;
    // Glass spreads the colours more the more steeply the beam strikes it, so the fan widens toward grazing
    spreadRef.current = 0.5 * (1 + 0.28 * Math.sin(incidentAngle) ** 2);
    // Calculate the refraction for the incident angle
    const refractionAngle = calculateRefractionAngle(incidentAngle) * 6;
    // Apply the refraction
    angleScreenCenter += refractionAngle;
    rainbow.current.rotation.z = angleScreenCenter;
    // Set spot light
    lerpV3(
      spot.current.target.position,
      [Math.cos(angleScreenCenter), Math.sin(angleScreenCenter), 0],
      0.05
    );
    spot.current.target.updateMatrixWorld();
  }, []);

  useFrame((state) => {
    beamLight.paused = !active;
    if (!active) {
      root.current.visible = false;
      return;
    }
    // Held: the drifting source. Free: the pointer, followed directly.
    const reach = Math.max((viewport.width / 2) * 0.7, 2.6);
    const sweep = still
      ? 0.5
      : 0.5 -
        0.5 * Math.cos((state.clock.elapsedTime * 2 * Math.PI) / DRIFT_PERIOD);
    const below = DRIFT_FROM + (DRIFT_TO - DRIFT_FROM) * sweep;
    const held = isLockedRef.current || !viewportPosition;
    const goalX = held
      ? -Math.cos(below) * reach
      : (viewportPosition.x * viewport.width) / 2;
    const goalY = held
      ? -Math.sin(below) * reach
      : (viewportPosition.y * viewport.height) / 2;
    if (!source.current) source.current = { x: goalX, y: goalY };
    const follow = held ? 0.04 : 1;
    source.current.x += (goalX - source.current.x) * follow;
    source.current.y += (goalY - source.current.y) * follow;
    const fromX = source.current.x;
    const fromY = source.current.y;

    // Update flare position
    if (flare.current) {
      lerpV3(
        flare.current.position,
        [(fromX / viewport.width) * 8, (fromY / viewport.height) * 8, 5],
        0.1
      );
    }

    // Update beam ray
    boxreflect.current.setRay([fromX, fromY, 0], [0, 0, 0]);
    // where the light runs, for the switch to light mode to scatter it
    modeShift.beam = {
      fx: fromX,
      fy: fromY,
      hx: hit.current.x,
      hy: hit.current.y,
      ox: 0,
      oy: 0,
      out: rainbow.current.rotation.z,
    };

    // Switching modes (see hooks/modeShift). To light: the beam overloads the prism, then the scene gives way
    // to its shards. To dark: the scene waits unseen until the droplets' flash, then the prism and the boxes
    // spring out of it and the light comes back on.
    let lit = 1;
    let overload = 0;
    if (shift === 'shatter') {
      const t = shiftTime();
      overload = smooth(t / SHATTER.BREAK);
      root.current.visible = t < SHATTER.BREAK;
    } else if (shift === 'vortex') {
      const k = shiftTime() - VORTEX.FORM;
      root.current.visible = k >= 0;
      const grow = Math.max(0.001, easeOutBack(k / 0.42));
      prism.current?.scale.setScalar(grow);
      boxes.current.forEach((b) =>
        b?.scale.setScalar(
          0.5 * Math.max(0.001, easeOutBack((k - 0.08) / 0.42))
        )
      );
      lit = smooth((k - 0.2) / 0.4);
    } else root.current.visible = true;
    beamLight.value = lit * (1 + overload * 1.2);

    // Glide the highlight to the picked band's wavelength; with nothing picked, ease back to the full spectrum
    const m = rainbow.current.material;
    if (focusWave) lerp(m, 'focus', focusWave, m.focusAmount < 0.05 ? 1 : 0.12);
    lerp(m, 'focusAmount', focusWave ? 1 : 0, 0.08);

    lerp(m, 'endRadius', spreadRef.current, 0.06);

    // The pulse fades in quickly and out as it travels; the catch swells the flare a little and settles
    const g = glow.current;
    const p = g ? (performance.now() - g.t) / PULSE_MS : 1;
    const k = g ? Math.max(0, 1 - (performance.now() - g.t) / CATCH_MS) : 0;
    const swell = k * k * (3 - 2 * k);
    m.pulseR = 0.05 + p * 1.05;
    m.pulseAmt =
      p < 1 ? Math.sin((Math.min(1, p * 6) * Math.PI) / 2) * (1 - p) : 0;
    m.pulseWave = g ? g.wave : 0;
    m.flash = swell * 0.3;
    if (flare.current)
      flare.current.scale.setScalar(
        1.25 * (1 + swell * 0.4) * (1 + overload * 1.6) * Math.max(lit, 0.001)
      );
    if (p >= 1) glow.current = null;

    // Animate rainbow intensity: full while the beam strikes the prism, never below the floor
    lerp(
      rainbow.current.material,
      'emissiveIntensity',
      (isPrismHit ? RAINBOW_LIT : RAINBOW_FLOOR) * lit * (1 + overload * 0.6),
      lit < 1 ? 1 : 0.1
    );
    spot.current.intensity = rainbow.current.material.emissiveIntensity;
    // Animate ambience
    lerp(ambient.current, 'intensity', lightMode ? 0.8 : 0, 0.025);
  });

  return (
    <group ref={root}>
      {/* Lights */}
      <ambientLight ref={ambient} intensity={lightMode ? 0.8 : 0} />
      <pointLight position={[10, -10, 0]} intensity={0.05} />
      <pointLight position={[0, 10, 0]} intensity={0.05} />
      <pointLight position={[-10, 0, 0]} intensity={0.05} />
      <spotLight
        ref={spot}
        intensity={1}
        distance={7}
        angle={1}
        penumbra={1}
        position={[0, 0, 1]}
      />

      {/* Prism + blocks + reflect beam */}
      <Beam ref={boxreflect} bounce={10} far={20} light={beamLight}>
        <Prism
          ref={prism}
          paused={!active}
          position={[0, -0.5, 0]}
          onRayOver={rayOver}
          onRayOut={rayOut}
          onRayMove={rayMove}
        />
        <Box
          ref={(b) => {
            boxes.current[0] = b;
          }}
          position={[2.25, -3.5, 0]}
          rotation={[0, 0, Math.PI / 3.5]}
        />
        <Box
          ref={(b) => {
            boxes.current[1] = b;
          }}
          position={[-2.5, -2.5, 0]}
          rotation={[0, 0, Math.PI / 4]}
        />
        <Box
          ref={(b) => {
            boxes.current[2] = b;
          }}
          position={[-3, 1, 0]}
          rotation={[0, 0, Math.PI / 4]}
        />
      </Beam>

      {/* Rainbow and flares */}
      <Rainbow
        ref={rainbow}
        lightMode={lightMode}
        startRadius={0}
        endRadius={0.5}
        fade={0}
      />
      <Flare
        ref={flare}
        visible={isPrismHit}
        renderOrder={10}
        scale={1.25}
        streak={[12.5, 20, 1]}
      />
    </group>
  );
};

export default Scene;
