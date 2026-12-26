import { Fragment, useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../hooks/glassMotion';
import { LEG, SIZE, robotPose, settle, sunHeight } from './seedGait';

// The small scenes in Selected work's large cards (see FeatureCards). They share one drawing style: rounded white
// lines on a plain ground, with one lit thing in each. Colours are in FeatureArt.css, so they follow light and dark
// mode. A scene only moves while it is on screen, and stands still for visitors who ask for less motion.

// True while the element is on screen, and motion is welcome
const useMoving = (ref) => {
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const io = new IntersectionObserver(
      (entries) => setMoving(entries[entries.length - 1].isIntersecting),
      { threshold: 0.2 }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref]);
  return moving;
};

// Counts up while it is running, one step every `ms`
const useSteps = (running, ms) => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setStep((s) => s + 1), ms);
    return () => clearInterval(t);
  }, [running, ms]);
  return step;
};

// Where a mouse is across the card, 0 to 1, and null once it leaves. Touches scroll the page, so they don't count.
const usePointerAcross = (card, onMove) => {
  const fn = useRef(onMove);
  fn.current = onMove;
  useEffect(() => {
    const el = card.current;
    const move = (e) => {
      if (e.pointerType !== 'mouse' || reducedMotion()) return;
      const r = el.getBoundingClientRect();
      fn.current(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
    };
    const leave = () => fn.current(null);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [card]);
};

// Find My Zoox: robotaxis roll through, and each one that stops lights up in its own rider's colour. Adapted from
// the "zoox robotaxi" icon by Cécile Lanza Parker from the Noun Project (CC BY 3.0, credited on the card): its wheels
// are split off so they can turn, and a light is added. The light is illustrative, not the vehicle's real pattern.
const ZOOX_ICON =
  'M121.112042,111.001433 L122.156352,111.005836 L123.608541,111.018362 L124.508962,111.030892 L125.362003,111.046952 L126.173477,111.0667 L127.32547,111.103588 L128.416645,111.149672 L129.119998,111.185771 L130.153417,111.24838 L130.836436,111.295992 L131.866609,111.37662 L132.565634,111.436743 C135.71946,111.71687 138.292568,114.079136 138.84065,117.197581 C139.403158,120.398103 139.841348,123.963734 140.155737,127.895211 C141.863001,128.953868 143,130.844154 143,133 C143,136.313708 140.313708,139 137,139 C134.779338,139 132.840444,137.793605 131.802952,136.000448 L108.197048,136.000448 C107.159556,137.793605 105.220662,139 103,139 C99.6862915,139 97,136.313708 97,133 C97,130.844154 98.1369987,128.953868 99.8440521,127.896087 L99.8029061,128.423818 C100.119812,124.276061 100.571525,120.533922 101.158653,117.196523 C101.707174,114.078623 104.280024,111.716955 107.433387,111.43683 C107.904291,111.394998 108.364155,111.356689 108.820728,111.321689 L109.50409,111.271645 L110.776246,111.191541 L111.754542,111.141669 L113.12078,111.087969 L114.591532,111.047964 L116.203712,111.020642 L118.474051,111.002784 L118.474051,111.002784 L121.112042,111.001433 Z M103,129 C100.790861,129 99,130.790861 99,133 C99,135.209139 100.790861,137 103,137 C105.209139,137 107,135.209139 107,133 C107,130.790861 105.209139,129 103,129 Z M137,129 C134.790861,129 133,130.790861 133,133 C133,135.209139 134.790861,137 137,137 C139.209139,137 141,135.209139 141,133 C141,130.790861 139.209139,129 137,129 Z M102.292893,133.707107 C102.605313,134.019526 102.605313,134.526058 102.292893,134.838478 L101.727208,135.404163 C101.414788,135.716582 100.908256,135.716582 100.595837,135.404163 C100.283418,135.091744 100.283418,134.585212 100.595837,134.272792 L101.161522,133.707107 C101.473942,133.394687 101.980474,133.394687 102.292893,133.707107 Z M104.838478,133.707107 L105.404163,134.272792 C105.716582,134.585212 105.716582,135.091744 105.404163,135.404163 C105.091744,135.716582 104.585212,135.716582 104.272792,135.404163 L103.707107,134.838478 C103.394687,134.526058 103.394687,134.019526 103.707107,133.707107 C104.019526,133.394687 104.526058,133.394687 104.838478,133.707107 Z M136.292893,133.707107 C136.605313,134.019526 136.605313,134.526058 136.292893,134.838478 L135.727208,135.404163 C135.414788,135.716582 134.908256,135.716582 134.595837,135.404163 C134.283418,135.091744 134.283418,134.585212 134.595837,134.272792 L135.161522,133.707107 C135.473942,133.394687 135.980474,133.394687 136.292893,133.707107 Z M138.838478,133.707107 L139.404163,134.272792 C139.716582,134.585212 139.716582,135.091744 139.404163,135.404163 C139.091744,135.716582 138.585212,135.716582 138.272792,135.404163 L137.707107,134.838478 C137.394687,134.526058 137.394687,134.019526 137.707107,133.707107 C138.019526,133.394687 138.526058,133.394687 138.838478,133.707107 Z M120.559479,113.000348 L117.86514,113.005727 L115.978182,113.023746 L115.11315,113.037758 L113.897332,113.065472 L112.762171,113.101694 L111.688071,113.146953 L110.655435,113.201781 L109.644668,113.266708 L108.973296,113.315866 L107.610357,113.428985 C105.357955,113.629074 103.520204,115.315981 103.128404,117.543051 C102.623506,120.413033 102.219709,123.597812 101.917423,127.096798 C102.268636,127.033416 102.630416,127 103,127 C106.313708,127 109,129.686292 109,133 C109,133.340829 108.971582,133.67502 108.916986,134.000333 L131.083014,134.000333 C131.028418,133.67502 131,133.340829 131,133 C131,129.686292 133.686292,127 137,127 C137.369236,127 137.730682,127.033353 138.081489,127.09721 C137.780055,123.602882 137.376085,120.418484 136.870842,117.543784 C136.479355,115.316324 134.641421,113.628991 132.388688,113.428901 L131.0258,113.315799 L130.0188,113.243856 L129.343798,113.201734 L128.31127,113.146917 L127.237289,113.101668 L126.102252,113.065455 L124.886555,113.037747 L124.021599,113.023739 L122.134771,113.005725 L120.559479,113.000348 Z M101.727208,130.595837 L102.292893,131.161522 C102.605313,131.473942 102.605313,131.980474 102.292893,132.292893 C101.980474,132.605313 101.473942,132.605313 101.161522,132.292893 L100.595837,131.727208 C100.283418,131.414788 100.283418,130.908256 100.595837,130.595837 C100.908256,130.283418 101.414788,130.283418 101.727208,130.595837 Z M105.404163,130.595837 C105.716582,130.908256 105.716582,131.414788 105.404163,131.727208 L104.838478,132.292893 C104.526058,132.605313 104.019526,132.605313 103.707107,132.292893 C103.394687,131.980474 103.394687,131.473942 103.707107,131.161522 L104.272792,130.595837 C104.585212,130.283418 105.091744,130.283418 105.404163,130.595837 Z M135.727208,130.595837 L136.292893,131.161522 C136.605313,131.473942 136.605313,131.980474 136.292893,132.292893 C135.980474,132.605313 135.473942,132.605313 135.161522,132.292893 L134.595837,131.727208 C134.283418,131.414788 134.283418,130.908256 134.595837,130.595837 C134.908256,130.283418 135.414788,130.283418 135.727208,130.595837 Z M139.404163,130.595837 C139.716582,130.908256 139.716582,131.414788 139.404163,131.727208 L138.838478,132.292893 C138.526058,132.605313 138.019526,132.605313 137.707107,132.292893 C137.394687,131.980474 137.394687,131.473942 137.707107,131.161522 L138.272792,130.595837 C138.585212,130.283418 139.091744,130.283418 139.404163,130.595837 Z M120.553612,114.550541 L121.622204,114.554868 L123.128585,114.569482 L124.519278,114.593862 L125.382203,114.615549 L126.19381,114.64159 L126.95414,114.67199 L127.663232,114.706754 L128.321127,114.745888 L128.916383,114.788481 C130.65585,114.924741 132.019769,116.338243 132.093856,118.081465 L132.111021,118.529773 L132.12506,118.993314 L132.143768,119.966132 L132.148442,120.47543 L132.148171,121.567809 C132.142072,122.499212 132.12072,123.355899 132.084045,124.138145 C132.013,125.653658 130.807242,126.857832 129.311149,126.944951 L129.137282,126.95 L127.995594,126.95 C127.455199,126.95 127.009989,127.358282 126.951991,127.883462 L126.945596,127.997684 L126.942269,129.506506 C126.938809,131.075106 125.711561,132.355548 124.165344,132.445007 L123.992276,132.45 L116.057716,132.45 C114.504865,132.45 113.228693,131.249159 113.115822,129.719665 L113.108114,129.548413 L113.082416,127.982768 C113.073637,127.447872 112.666006,127.011793 112.145677,126.956026 L112.032557,126.95 L110.862718,126.95 C109.287193,126.95 107.98974,125.711952 107.915955,124.138155 C107.87928,123.355904 107.857928,122.499215 107.851829,121.56781 L107.851558,120.475574 L107.856236,119.966235 L107.874993,118.992037 L107.906137,118.081474 C107.977577,116.400513 109.248362,115.02614 110.898711,114.807939 L111.083603,114.788496 L111.691931,114.745039 L112.351405,114.705968 L113.062076,114.671275 L113.823995,114.640954 L114.637212,114.614999 L115.501777,114.593403 L116.895014,114.56917 L118.40407,114.554709 L120.553612,114.550541 Z M119,116.453433 L118.420224,116.454646 L116.931404,116.468858 L115.558693,116.492617 L114.302243,116.525902 L113.162206,116.568691 L112.466931,116.602486 L111.823509,116.640488 L111.231984,116.682693 C110.499328,116.740085 109.914965,117.301823 109.817488,118.013836 L109.804585,118.158137 L109.787838,118.595592 L109.763629,119.510976 L109.751515,120.488212 L109.751777,121.553567 L109.765982,122.606296 C109.776632,123.114511 109.7926,123.59549 109.81387,124.049174 C109.838257,124.569327 110.238188,124.986439 110.744189,125.043372 L110.862718,125.05 L112.032557,125.05 C113.585409,125.05 114.86158,126.250841 114.974451,127.780335 L114.98216,127.951587 L115.007858,129.517232 C115.016637,130.052128 115.424268,130.488207 115.944597,130.543974 L116.057716,130.55 L119,130.549433 L119,116.453433 Z M121,116.452433 L121,130.549433 L123.992276,130.55 C124.532671,130.55 124.977881,130.141718 125.035878,129.616538 L125.042273,129.502316 L125.045601,127.993494 C125.049061,126.424894 126.276308,125.144452 127.822525,125.054993 L127.995594,125.05 L129.137282,125.05 C129.698065,125.05 130.15987,124.609338 130.18613,124.049169 L130.211347,123.428088 L130.211347,123.428088 L130.234018,122.606293 L130.248223,121.553566 L130.248486,120.488384 L130.236381,119.511489 L130.212191,118.596445 L130.19557,118.162142 C130.164364,117.427901 129.623839,116.823858 128.915117,116.700982 L128.771231,116.682926 L127.876187,116.621817 L127.20838,116.585828 L126.109276,116.539739 L124.893487,116.503142 L123.561228,116.47606 L122.112712,116.458516 L121,116.452433 Z';
const ZOOX_PARTS = ZOOX_ICON.split(/ (?=M)/);
const isSpoke = (d) => /^M(10[1-5]|13[5-9])\.\d+,13[03]\./.test(d);
const ZOOX_BODY = ZOOX_PARTS.filter((d) => !isSpoke(d)).join(' ');
const spokesOf = (left) =>
  ZOOX_PARTS.filter((d) => isSpoke(d) && d.startsWith('M10') === left).join(
    ' '
  );
const ZOOX_WHEELS = [
  [103, spokesOf(true)],
  [137, spokesOf(false)],
];
const RIDER_COLOURS = ['#7c9bff', '#ffb35c', '#5fd9b0', '#d08cff'];
const GAP = 1.15; // from one car to the next, in car widths (a car's drawing is 50 units wide)
const TURN = ((GAP * 50) / (2 * Math.PI * 6)) * 360; // how far its wheels, 6 units in radius, turn over that gap

export const ZooxScene = () => {
  const ref = useRef(null);
  const step = useSteps(useMoving(ref), 5200);
  return (
    <div ref={ref} className="zx" aria-hidden="true">
      {[2, 1, 0, -1, -2].map((at) => {
        const car = step - at;
        return (
          <div
            key={car}
            className={`zx__car${at === 0 ? ' is-lit' : ''}`}
            style={{
              '--light': RIDER_COLOURS[(car + 8) % RIDER_COLOURS.length],
              transform: `translateX(${at * GAP * 100}%)`,
            }}
          >
            <span className="zx__rings">
              <i />
              <i />
              <i />
            </span>
            <span className="zx__pool" />
            <svg viewBox="95 109 50 30.2">
              <path
                className="zx__window"
                d="M109 116 H131 V126 H126.5 V129 L124 131.5 H116 L113.5 129 V126 H109 Z"
              />
              <path className="zx__ink" d={ZOOX_BODY} />
              {ZOOX_WHEELS.map(([x, d]) => (
                <path
                  key={x}
                  className="zx__ink zx__wheel"
                  d={d}
                  style={{
                    transformOrigin: `${x}px 133px`,
                    transform: `rotate(${at * TURN}deg)`,
                  }}
                />
              ))}
              <rect
                className="zx__roof"
                x="111"
                y="111.6"
                width="18"
                height="0.9"
                rx="0.45"
              />
            </svg>
          </div>
        );
      })}
    </div>
  );
};

// Centi-seed: the sun drifts across the sky and the robot carries its plant after it. On a mouse, the sun follows
// the pointer. The walk is worked out from how far the robot has gone, so planted feet never slide (see seedGait).
const SUN_STOPS = [236, 92, 262, 160, 58];
const LEGS = [
  // hip, which way it bends, half a stride apart from its neighbour, on the far side
  [-24, -1, true, true],
  [24, 1, false, true],
  [-32, -1, false, false],
  [32, 1, true, false],
];

const bodyAt = (x, pose) =>
  `translate(${x} ${150 - (LEG - pose.drop) * SIZE}) scale(${SIZE})`;

export const SeedScene = ({ card }) => {
  const ref = useRef(null);
  const sun = useRef(null);
  const patch = useRef(null);
  const body = useRef(null);
  const plant = useRef(null);
  const legs = useRef([]);
  const world = useRef({ sun: 160, goal: 160, x: 160, v: 0 });
  const led = useRef(false); // the pointer has the sun
  const moving = useMoving(ref);

  usePointerAcross(card, (at) => {
    led.current = at !== null;
    if (at !== null) world.current.goal = 40 + at * 240;
  });

  useEffect(() => {
    if (!moving) return undefined;
    let frame = 0;
    let last = performance.now();
    let next = last + 900;
    let stop = 0;
    const draw = (now) => {
      const w = world.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (led.current) next = now + 2500;
      else if (now > next) {
        w.goal = SUN_STOPS[stop % SUN_STOPS.length];
        stop += 1;
        next = now + 6000;
      }
      settle(w, dt);
      const pose = robotPose(w.x);
      const y = sunHeight(w.sun);
      sun.current.setAttribute('transform', `translate(${w.sun} ${y})`);
      patch.current.setAttribute('cx', w.sun);
      body.current.setAttribute('transform', bodyAt(w.x, pose));
      const lean = Math.max(-16, Math.min(16, (w.sun - w.x) * 0.16));
      plant.current.setAttribute('transform', `rotate(${lean} 0 -26)`);
      LEGS.forEach(([hip, , late], i) => {
        const leg = late ? pose.late : pose.early;
        legs.current[i].setAttribute(
          'transform',
          `translate(${hip} ${-leg.lift}) rotate(${leg.angle})`
        );
      });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [moving]);

  const rest = robotPose(160);
  const leg = ([hip, bend, late, far], i) => (
    <path
      key={i}
      ref={(el) => {
        legs.current[i] = el;
      }}
      className={`seed__leg${far ? ' seed__leg--far' : ''}`}
      d={`M0 0 L${bend * 17} ${LEG * 0.4} L0 ${LEG - 3}`}
      transform={`translate(${hip} 0) rotate(${(late ? rest.late : rest.early).angle})`}
    />
  );
  return (
    <svg ref={ref} className="seed" viewBox="0 -34 320 194" aria-hidden="true">
      <defs>
        <radialGradient id="seed-glow">
          <stop offset="0.2" stopColor="#ffc765" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffc765" stopOpacity="0" />
        </radialGradient>
      </defs>
      <line className="seed__ground" x1="-400" y1="151" x2="720" y2="151" />
      <ellipse
        ref={patch}
        cx="160"
        cy="151"
        rx="62"
        ry="7"
        fill="url(#seed-glow)"
      />
      <g ref={sun} transform={`translate(160 ${sunHeight(160)})`}>
        <circle r="34" fill="url(#seed-glow)" />
        <circle r="11" className="seed__sun" />
      </g>
      <g ref={body} transform={bodyAt(160, rest)}>
        {LEGS.slice(0, 2).map(leg)}
        <g ref={plant}>
          <path className="seed__stem" d="M0 -26 C-2 -38 3 -46 0 -58" />
          <path
            className="seed__leaf"
            d="M0 -56 C4 -68 16 -70 24 -66 C20 -56 10 -52 0 -56Z"
          />
          <path
            className="seed__leaf"
            d="M1 -45 C-5 -56 -17 -57 -24 -52 C-19 -43 -9 -40 1 -45Z"
          />
        </g>
        <path className="seed__pot" d="M-11 -27 H11 L8 -12 H-8Z" />
        <rect className="seed__joint" x="-8" y="-5" width="16" height="8" />
        <rect
          className="seed__body"
          x="-45"
          y="-12"
          width="38"
          height="22"
          rx="7"
        />
        <rect
          className="seed__body"
          x="7"
          y="-12"
          width="38"
          height="22"
          rx="7"
        />
        {LEGS.slice(2).map((l, i) => leg(l, i + 2))}
      </g>
    </svg>
  );
};

// The audio patent: its published record, drawn as a sound clip that plays from the day it was filed to the day it
// was published. Only what the filing itself states; how the invention works is not shown. A mouse scrubs it.
const PATENT_FILINGS = [
  ['US', '2026/0003563 A1'],
  ['WO', '2026/005985 A1'],
];
const BARS = Array.from({ length: 34 }, (_, i) => {
  const swell = Math.sin((Math.PI * (i + 0.5)) / 34);
  return Math.round(
    16 + swell * (44 + 40 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)))
  );
});
const Wave = ({ played = false }) => (
  <span className={`wave__bars${played ? ' wave__bars--played' : ''}`}>
    {BARS.map((h, i) => (
      <i key={i} style={{ height: `${h}%`, animationDelay: `${i * -170}ms` }} />
    ))}
  </span>
);

export const PatentScene = ({ card }) => {
  const ref = useRef(null);
  const moving = useMoving(ref);
  usePointerAcross(card, (at) => {
    const el = ref.current;
    el.classList.toggle('is-scrubbed', at !== null);
    if (at !== null) el.style.setProperty('--at', `${at * 100}%`);
  });
  return (
    <div
      ref={ref}
      className={`wave${moving ? ' is-moving' : ''}`}
      aria-hidden="true"
    >
      <div className="wave__clip">
        <Wave />
        <Wave played />
      </div>
      <div className="wave__dates">
        <span>
          Filed
          <b>June 2024</b>
        </span>
        <span>
          Published
          <b>January 2026</b>
        </span>
      </div>
      <div className="wave__filings">
        {PATENT_FILINGS.map(([office, number]) => (
          <span key={office}>
            <b>{office}</b> {number}
          </span>
        ))}
      </div>
    </div>
  );
};

// CALarm, in the app's own look: its split-flap board, pixel type and coral, and rows from its schedule. The next
// alarm counts down; at zero the four flaps turn over to spell RING, though the phone is on Silent, and the board
// moves on to the next meeting. An example day.
const MEETINGS = [
  ['9:30 AM', 'Team standup', '\u22121m'],
  ['11:00 AM', 'Product sync', '\u22121m'],
  ['3:30 PM', 'Client demo', '\u22125m'],
];
// One beat a second. The wait is cut short: the board skips from minutes away to the last seconds.
const BOARD = ['0459', '0458', '0003', '0002', '0001', 'RING', 'RING', 'RING'];
const FLAP_MS = 260; // one turn; as long as the flap animations in FeatureArt.css
const RIFFLE_MS = 90; // a turn when it riffles through others on its way
const REEL = '0R7N3G5I8';

// One split flap. A new second is a single turn; a jump to something else riffles through a few characters first.
const Flap = ({ to, riffle }) => {
  const [[shown, before], turn] = useState([to, to]);
  const settled = useRef(to);
  useEffect(() => {
    if (settled.current === to) return undefined; // nothing to turn to yet
    settled.current = to;
    const via = Array.from(
      { length: riffle },
      (_, i) => REEL[(to.charCodeAt(0) + i * 2) % REEL.length]
    );
    const timers = [...via, to].map((next, i) =>
      setTimeout(
        () => turn(([now, old]) => (now === next ? [now, old] : [next, now])),
        i * RIFFLE_MS
      )
    );
    return () => timers.forEach(clearTimeout);
    // The riffle belongs to the change that started it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return (
    <span className="flap" style={{ '--turn': `${FLAP_MS}ms` }}>
      <i className="flap__half">{shown}</i>
      <i className="flap__half flap__half--low">{before}</i>
      {shown !== before && (
        <Fragment key={before + shown}>
          <i className="flap__half flap__fall">{before}</i>
          <i className="flap__half flap__half--low flap__land">{shown}</i>
        </Fragment>
      )}
    </span>
  );
};

export const AlarmScene = () => {
  const ref = useRef(null);
  const step = useSteps(useMoving(ref), 1000);
  const now = Math.floor(step / BOARD.length);
  const at = step % BOARD.length;
  const board = BOARD[at];
  const ringing = board === 'RING';
  const jump = at === 0 || at === 2 || at === 5; // not just the next second
  return (
    <div
      ref={ref}
      className={`alarm${ringing ? ' is-ringing' : ''}`}
      aria-hidden="true"
    >
      <div className="alarm__head">
        <span>{ringing ? 'Ringing' : 'Next alarm'}</span>
        <span className="alarm__silent">
          <svg viewBox="0 0 16 16">
            <path d="M8 2.5c-2.2 0-3.6 1.6-3.6 3.8v2.6L3 11h10l-1.4-2.1V6.3C11.6 4.1 10.2 2.5 8 2.5Z M6.6 12.9a1.5 1.5 0 0 0 2.8 0 M2.5 2.5l11 11" />
          </svg>
          On silent
        </span>
      </div>
      <div className="alarm__board">
        <Flap to={board[0]} riffle={jump ? 1 : 0} />
        <Flap to={board[1]} riffle={jump ? 2 : 0} />
        <span className="alarm__colon">:</span>
        <Flap to={board[2]} riffle={jump ? 3 : 0} />
        <Flap to={board[3]} riffle={jump ? 4 : 0} />
      </div>
      <div className="alarm__rows">
        {[-1, 0, 1, 2].map((row) => {
          const n = now + row;
          const [time, name, lead] =
            MEETINGS[(n + MEETINGS.length) % MEETINGS.length];
          return (
            <div
              key={n}
              className={`alarm__row${row === 0 ? ' is-now' : ''}`}
              style={{
                transform: `translateY(${row * 100}%)`,
                opacity: row === 0 || row === 1 ? 1 : 0,
              }}
            >
              <span className="alarm__time">{time}</span>
              <span className="alarm__name">{name}</span>
              <span className="alarm__lead">{lead}</span>
              <span className="alarm__box" />
            </div>
          );
        })}
      </div>
    </div>
  );
};
