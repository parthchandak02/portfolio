// Drawings for Selected work's large cards (see FeatureCards). Each is plain SVG or HTML, sized by its card and
// coloured by CSS (FeatureArt.css), so it stays sharp at any size and follows light and dark mode.

// Find My Zoox: a side view of the bidirectional robotaxi, drawn for this card (no logo): a short, tall,
// symmetric box in sage, a black skirt with deep arches at both ends, big two-tone wheels with an X of petals,
// dark glass across the side and a sensor pod on each roof corner. The light bars and the rider's phone share one
// colour, `--light`; the light pattern is illustrative, not the vehicle's real one.
const Wheel = ({ x }) => (
  <g transform={`translate(${x} 250)`}>
    <circle r="56" className="zx-tire" />
    <circle r="42" className="zx-hub" />
    {[45, 135, 225, 315].map((a) => (
      <ellipse
        key={a}
        cx="0"
        cy="-21"
        rx="11.5"
        ry="17"
        className="zx-petal"
        transform={`rotate(${a})`}
      />
    ))}
    <circle r="7" className="zx-cap" />
  </g>
);

const ZOOX_LIGHTS = (
  <>
    <rect x="160" y="35" width="280" height="4" rx="2" />
    <rect x="31" y="22" width="26" height="4" rx="2" />
    <rect x="543" y="22" width="26" height="4" rx="2" />
    <rect x="51" y="92" width="4" height="70" rx="2" />
    <rect x="545" y="92" width="4" height="70" rx="2" />
  </>
);

export const ZooxScene = ({ lights, calling }) => (
  <svg
    className={`fcard__vehicle${calling ? ' is-calling' : ''}`}
    viewBox="0 0 740 320"
    aria-hidden="true"
  >
    <defs>
      <filter id="zx-blur" x="-20%" y="-200%" width="140%" height="500%">
        <feGaussianBlur stdDeviation="7" />
      </filter>
      <filter id="zx-pool" x="-20%" y="-200%" width="140%" height="500%">
        <feGaussianBlur stdDeviation="16" />
      </filter>
      <linearGradient id="zx-door" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" className="zx-glass-hi" />
        <stop offset="0.55" className="zx-glass-lo" />
      </linearGradient>
    </defs>

    {/* The ground: its shadow, and the colour it throws on the road */}
    <ellipse cx="300" cy="306" rx="276" ry="9" className="zx-shadow" />
    <ellipse
      cx="300"
      cy="302"
      rx="240"
      ry="16"
      className="zx-pool"
      filter="url(#zx-pool)"
    />

    {/* Body: a rounded box, the same at both ends */}
    <path
      className="zx-body"
      d="M48 200V102C48 58 72 32 116 32H484C528 32 552 58 552 102V200Z"
    />
    {/* Dark glass: wrapped round each end, and the two doors in the middle */}
    <path
      className="zx-glass"
      d="M60 104C60 70 78 50 112 48H122V188H60Z M540 104C540 70 522 50 488 48H478V188H540Z"
    />
    <rect x="170" y="46" width="126" height="146" rx="9" fill="url(#zx-door)" />
    <rect x="304" y="46" width="126" height="146" rx="9" fill="url(#zx-door)" />
    <path className="zx-glint" d="M184 58H226L184 124Z M318 58H360L318 124Z" />
    <path className="zx-glint" d="M70 76C78 60 92 52 110 50H118L70 124Z" />
    {/* The black skirt, deep arches at both ends, and the wheels */}
    <path
      className="zx-skirt"
      d="M48 200H552V218C552 234 540 244 520 244H80C60 244 48 234 48 218Z"
    />
    <path className="zx-seam" d="M122 120H170 M430 120H478" />
    <circle cx="138" cy="250" r="72" className="zx-skirt" />
    <circle cx="462" cy="250" r="72" className="zx-skirt" />
    <Wheel x={138} />
    <Wheel x={462} />

    {/* Sensor pods, reaching out from the roof corners */}
    <path className="zx-trim" d="M44 30H84V40H44Z M516 30H556V40H516Z" />
    <rect x="28" y="2" width="32" height="34" rx="7" className="zx-pod" />
    <rect x="540" y="2" width="32" height="34" rx="7" className="zx-pod" />
    <rect x="32" y="5" width="24" height="9" rx="4" className="zx-pod-cap" />
    <rect x="544" y="5" width="24" height="9" rx="4" className="zx-pod-cap" />

    {/* Its lights, with a soft glow behind them */}
    <g className="zx-lights-glow" filter="url(#zx-blur)" ref={lights}>
      {ZOOX_LIGHTS}
    </g>
    <g className="zx-lights">{ZOOX_LIGHTS}</g>

    {/* The rider's phone, lit the same colour */}
    <g className="zx-phone" transform="translate(620 112) rotate(8)">
      <circle cx="45" cy="88" r="40" className="zx-ripple" />
      <circle cx="45" cy="88" r="40" className="zx-ripple zx-ripple--2" />
      <rect width="90" height="176" rx="16" className="zx-phone-body" />
      <rect x="5" y="5" width="80" height="166" rx="12" className="zx-screen" />
      <rect
        x="32"
        y="12"
        width="26"
        height="7"
        rx="3.5"
        className="zx-island"
      />
      <circle cx="45" cy="84" r="20" className="zx-dot" />
      <rect x="22" y="128" width="46" height="5" rx="2.5" className="zx-copy" />
      <rect x="30" y="138" width="30" height="4" rx="2" className="zx-copy" />
    </g>
  </svg>
);

// The audio patent: the cabin from above, two benches facing each other and a speaker in each corner. Rings
// spread from the speakers in the colour of what is playing.
const SPEAKERS = [
  [34, 30],
  [146, 30],
  [34, 170],
  [146, 170],
];
export const Cabin = ({ mode }) => (
  <svg
    className={`fcard__cabin is-${mode}`}
    viewBox="0 0 180 200"
    aria-hidden="true"
  >
    <rect x="8" y="6" width="164" height="188" rx="40" className="cb-shell" />
    <rect x="18" y="16" width="144" height="168" rx="32" className="cb-floor" />
    {/* Benches */}
    {[24, 140].map((y) => (
      <g key={y}>
        <rect
          x="40"
          y={y}
          width="100"
          height="36"
          rx="10"
          className="cb-bench"
        />
        <rect
          x="46"
          y={y + 6}
          width="42"
          height="24"
          rx="7"
          className="cb-seat"
        />
        <rect
          x="92"
          y={y + 6}
          width="42"
          height="24"
          rx="7"
          className="cb-seat"
        />
      </g>
    ))}
    {SPEAKERS.map(([x, y]) => (
      <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
        <circle r="20" className="cb-ring" />
        <circle r="20" className="cb-ring cb-ring--2" />
        <circle r="7" className="cb-speaker" />
      </g>
    ))}
    {/* What plays, in the middle of the cabin */}
    <g transform="translate(90 100)">
      <circle r="17" className="cb-source" />
      <path
        className="cb-glyph cb-glyph--music"
        d="M-3 6V-8L7-10V4 M-3 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M7 4a3 3 0 1 1-6 0a3 3 0 1 1 6 0"
      />
      <path className="cb-glyph cb-glyph--nav" d="M0-9L8 8L0 3L-8 8Z" />
      <path
        className="cb-glyph cb-glyph--urgent"
        d="M0-10L10 8H-10Z M0-3V2 M0 4.5V5"
      />
    </g>
  </svg>
);

// The mixer beside the cabin: one fader per kind of sound, at the level the cabin would play it
export const Mixer = ({ levels }) => (
  <div className="fcard__mixer" aria-hidden="true">
    {levels.map(([name, level, tone]) => (
      <span key={name} className={`fcard__fader fcard__fader--${tone}`}>
        <span className="fcard__track">
          <span className="fcard__fill" style={{ '--level': level }} />
        </span>
        <span className="fcard__fader-name">{name}</span>
      </span>
    ))}
  </div>
);
