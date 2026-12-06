// Drawings for Selected work's large cards (see FeatureCards). Each is plain SVG or HTML, sized by its card and
// coloured by CSS (FeatureArt.css), so it stays sharp at any size and follows light and dark mode.

// Find My Zoox: a side view of a bidirectional robotaxi, drawn for this card (no logo). The light bars and the
// rider's phone share one colour, `--light`; the pattern is illustrative, not the vehicle's real one.
const Wheel = ({ x }) => (
  <g transform={`translate(${x} 236)`}>
    <circle r="40" className="zx-tire" />
    <circle r="27" className="zx-hub" />
    {[45, 135, 225, 315].map((a) => (
      <rect
        key={a}
        x="-7"
        y="-25"
        width="14"
        height="19"
        rx="7"
        className="zx-petal"
        transform={`rotate(${a})`}
      />
    ))}
    <circle r="5" className="zx-tire" />
  </g>
);

const ZOOX_LIGHTS = (
  <>
    <rect x="132" y="45" width="336" height="5" rx="2.5" />
    <rect x="82" y="17" width="24" height="5" rx="2.5" />
    <rect x="494" y="17" width="24" height="5" rx="2.5" />
    <rect x="57" y="102" width="5" height="78" rx="2.5" />
    <rect x="538" y="102" width="5" height="78" rx="2.5" />
  </>
);

export const ZooxScene = ({ lights, calling }) => (
  <svg
    className={`fcard__vehicle${calling ? ' is-calling' : ''}`}
    viewBox="0 0 740 300"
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
    <ellipse cx="300" cy="278" rx="262" ry="9" className="zx-shadow" />
    <ellipse
      cx="300"
      cy="276"
      rx="230"
      ry="14"
      className="zx-pool"
      filter="url(#zx-pool)"
    />

    {/* Sensor pods on the roof corners */}
    <rect x="70" y="30" width="56" height="12" rx="6" className="zx-trim" />
    <rect x="474" y="30" width="56" height="12" rx="6" className="zx-trim" />
    <rect x="80" y="4" width="28" height="30" rx="6" className="zx-pod" />
    <rect x="492" y="4" width="28" height="30" rx="6" className="zx-pod" />

    {/* Body */}
    <path
      className="zx-body"
      d="M78 238C60 236 52 224 52 204L56 92C57 58 76 44 110 42H490C524 44 543 58 544 92L548 204C548 224 540 236 522 238Z"
    />
    {/* End glass, then the two sliding doors */}
    <path
      className="zx-glass"
      d="M66 98C66 78 76 66 94 64H108V198H68Z M534 98C534 78 524 66 506 64H492V198H532Z"
    />
    <rect
      x="198"
      y="52"
      width="100"
      height="180"
      rx="10"
      fill="url(#zx-door)"
    />
    <rect
      x="302"
      y="52"
      width="100"
      height="180"
      rx="10"
      fill="url(#zx-door)"
    />
    <path className="zx-glint" d="M214 64H250L214 132Z M318 64H354L318 132Z" />
    <path className="zx-seam" d="M300 52V232 M140 210H180 M420 210H460" />
    {/* Wheel arches and wheels */}
    <path
      className="zx-arch"
      d="M74 238A54 54 0 0 1 182 238Z M418 238A54 54 0 0 1 526 238Z"
    />
    <Wheel x={128} />
    <Wheel x={472} />

    {/* Its lights, with a soft glow behind them */}
    <g className="zx-lights-glow" filter="url(#zx-blur)" ref={lights}>
      {ZOOX_LIGHTS}
    </g>
    <g className="zx-lights">{ZOOX_LIGHTS}</g>

    {/* The rider's phone, lit the same colour */}
    <g className="zx-phone" transform="translate(620 92) rotate(8)">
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
