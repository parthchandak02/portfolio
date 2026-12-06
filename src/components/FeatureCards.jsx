import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../hooks/glassMotion';
import { glassNotes, glassPad } from '../hooks/glassSound';
import SelectedMark from './SelectedMark';
import { FEATURED } from '../data/featured';
import './FeatureCards.css';

// Calls back once, the first time part of the card is on screen. Each moment plays only then, once per visit.
const useFirstSight = (ref, onSight) => {
  const fn = useRef(onSight);
  fn.current = onSight;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        fn.current();
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
};

const SWATCHES = [
  {
    name: 'Blue',
    hue: '#6a8cff',
    notes: [
      [659, 0],
      [880, 0.26],
      [988, 0.52],
    ],
  },
  {
    name: 'Pink',
    hue: '#ff6b9d',
    notes: [
      [880, 0],
      [740, 0.26],
      [988, 0.52],
    ],
  },
  {
    name: 'Teal',
    hue: '#35d6c0',
    notes: [
      [587, 0],
      [740, 0.26],
      [880, 0.52],
    ],
  },
  {
    name: 'Amber',
    hue: '#ffb02e',
    notes: [
      [784, 0],
      [988, 0.26],
      [1175, 0.52],
    ],
  },
];
const PULSE = [
  { opacity: 0.25 },
  { opacity: 1, offset: 0.2 },
  { opacity: 0.4, offset: 0.4 },
  { opacity: 1, offset: 0.6 },
  { opacity: 0.4, offset: 0.8 },
  { opacity: 1 },
];

// Find My Zoox: the glass calls out once with a light and three notes of its own. Each colour has its own notes,
// the way each rider's car would. Abstract on purpose: it is not the vehicle's real light pattern.
const LightMoment = ({ card }) => {
  const [hue, setHue] = useState(SWATCHES[0]);
  const glow = useRef(null);
  const beacon = useRef(null);
  const call = (swatch) => {
    glassNotes(swatch.notes, { gain: 0.035, decay: 0.8 });
    if (reducedMotion()) return;
    glow.current?.animate(PULSE, { duration: 1500, easing: 'ease-in-out' });
    beacon.current?.animate(PULSE, { duration: 1500, easing: 'ease-in-out' });
  };
  useFirstSight(card, () => call(SWATCHES[0]));
  // The chosen colour lights the whole card: its aura, its rim and its edge on hover
  useEffect(() => {
    card.current?.style.setProperty('--light', hue.hue);
  }, [card, hue]);
  return (
    <>
      <span ref={glow} className="fcard__glow" aria-hidden="true" />
      <span ref={beacon} className="fcard__beacon" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <div className="fcard__light-bar">
        <span className="fcard__note">Simulated light and chime</span>
        <div className="fcard__swatches" role="group" aria-label="Try a color">
          {SWATCHES.map((s) => (
            <button
              key={s.name}
              type="button"
              className="fcard__swatch"
              style={{ '--swatch': s.hue }}
              aria-label={s.name}
              aria-pressed={hue === s}
              onClick={() => {
                setHue(s);
                call(s);
              }}
            />
          ))}
        </div>
      </div>
    </>
  );
};

// Centi-seed: the 3D robot walks in on its own canvas, loaded only when the card is about to show
const RobotMoment = ({ card, lightMode }) => {
  const canvas = useRef(null);
  const robot = useRef(null);
  const light = useRef(lightMode);
  light.current = lightMode;
  const seen = useRef(false);
  const start = () => {
    if (reducedMotion()) robot.current?.rest();
    else robot.current?.walkIn();
  };

  useEffect(() => {
    const el = canvas.current;
    let live = true;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        import('./centiSeedRobot').then(({ createCentiSeed }) => {
          if (!live) return;
          try {
            robot.current = createCentiSeed(el, {
              lightMode: light.current,
              floor: 0.78,
            });
          } catch {
            return;
          } // no WebGL: the card still reads without it
          el.dataset.ready = '';
          if (seen.current) start();
          else robot.current.rest();
        });
      },
      { rootMargin: '400px 0px' }
    );
    io.observe(el);
    return () => {
      live = false;
      io.disconnect();
      robot.current?.dispose();
      robot.current = null;
    };
  }, []);

  useEffect(() => {
    robot.current?.setLightMode(lightMode);
  }, [lightMode]);
  useFirstSight(card, () => {
    seen.current = true;
    start();
  });

  useEffect(() => {
    const el = card.current;
    const mountedAt = performance.now();
    const move = (e) => {
      if (
        !robot.current ||
        performance.now() - mountedAt < 1500 ||
        e.pointerType === 'touch' ||
        (!e.movementX && !e.movementY)
      )
        return;
      const r = el.getBoundingClientRect();
      robot.current.follow((e.clientX - r.left) / r.width);
    };
    el.addEventListener('pointermove', move);
    return () => el.removeEventListener('pointermove', move);
  }, [card]);

  // A click on the floor moves the sun there and nothing else; the rest of the card opens the details
  const tap = (e) => {
    e.stopPropagation();
    const r = card.current.getBoundingClientRect();
    robot.current?.follow((e.clientX - r.left) / r.width);
  };

  return (
    <>
      <canvas ref={canvas} className="fcard__robot" aria-hidden="true" />
      <span className="fcard__floor" onClick={tap} aria-hidden="true" />
      <div className="fcard__cue-bar" aria-hidden="true">
        <span className="fcard__note">Click or tap the floor to move sun</span>
        <span className="fcard__reticle">
          <i />
        </span>
      </div>
    </>
  );
};

// The audio patent: music, and sounds that matter more. The more one matters, the further the music steps back,
// which is what the application describes; the percentages here are for illustration.
const DUCK = { none: 1, nav: 0.45, urgent: 0.12 };
const AudioMoment = ({ card, lightMode }) => {
  const canvas = useRef(null);
  const state = useRef({ mode: 'none', music: 1, other: 0 });
  const pad = useRef(null);
  const timers = useRef([]);
  const frame = useRef(0);
  const [mode, setMode] = useState('none');
  const dark = useRef(!lightMode);
  dark.current = !lightMode;
  const live = useRef(false); // on screen, with motion allowed: the music keeps playing quietly

  const draw = (t) => {
    const cv = canvas.current;
    if (!cv) return;
    const s = state.current;
    s.music += (DUCK[s.mode] - s.music) * 0.11;
    s.other += ((s.mode === 'none' ? 0 : 1) - s.other) * 0.13;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (
      cv.width !== Math.round(w * ratio) ||
      cv.height !== Math.round(h * ratio)
    ) {
      cv.width = Math.round(w * ratio);
      cv.height = Math.round(h * ratio);
    }
    const x = cv.getContext('2d');
    x.setTransform(ratio, 0, 0, ratio, 0, 0);
    x.clearRect(0, 0, w, h);
    const n = Math.floor(w / 7);
    const mid = h / 2;
    const ink = dark.current ? 'rgba(255,255,255,0.72)' : 'rgba(20,20,24,0.62)';
    for (let i = 0; i < n; i += 1) {
      const px = ((i + 0.5) * w) / n;
      const wave =
        0.3 +
        0.7 *
          Math.abs(Math.sin(i * 0.42 + t / 620) * Math.sin(i * 0.13 - t / 900));
      const a = wave * s.music * mid * 0.72;
      x.fillStyle = ink;
      x.fillRect(px - 1, mid - a, 2, a * 2);
      if (s.other > 0.02) {
        const b =
          s.other *
          (0.4 + 0.6 * Math.abs(Math.sin(i * 1.3 + t / 150))) *
          mid *
          0.9 *
          Math.max(0, 1 - Math.abs(i - n * 0.5) / (n * 0.3));
        x.fillStyle = '#ff5a52';
        x.fillRect(px + 1.5, mid - b, 2, b * 2);
      }
    }
  };

  // It only draws while something is changing
  const run = (until) => {
    cancelAnimationFrame(frame.current);
    const tick = (t) => {
      draw(t);
      frame.current =
        t < until || live.current ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  };
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const set = (m) => {
    state.current.mode = m;
    setMode(m);
    pad.current?.setLevel(DUCK[m]);
  };
  const hear = (m) => {
    clear();
    if (!pad.current) pad.current = glassPad();
    set(m);
    if (m === 'nav')
      glassNotes(
        [
          [880, 0],
          [1109, 0.2],
        ],
        { gain: 0.06, decay: 0.8 }
      );
    if (m === 'urgent')
      glassNotes(
        [
          [1319, 0],
          [1319, 0.22],
          [1319, 0.44],
        ],
        { gain: 0.07, decay: 0.4, from: 1 }
      );
    run(performance.now() + 4200);
    timers.current.push(setTimeout(() => set('none'), 2000));
    timers.current.push(
      setTimeout(() => {
        pad.current?.stop();
        pad.current = null;
      }, 3400)
    );
  };

  // First sight plays it silently, so the idea shows even without a press
  useFirstSight(card, () => {
    if (reducedMotion()) return;
    timers.current.push(setTimeout(() => set('nav'), 700));
    timers.current.push(setTimeout(() => set('urgent'), 2500));
    timers.current.push(setTimeout(() => set('none'), 4300));
    run(performance.now() + 5600);
  });
  useEffect(() => {
    requestAnimationFrame(draw);
  }, [lightMode]);
  // While the card is on screen the waveform moves, so it reads as sound before anyone presses a thing
  useEffect(() => {
    const el = canvas.current;
    if (!el || reducedMotion()) return undefined;
    const io = new IntersectionObserver((entries) => {
      live.current = entries[0].isIntersecting;
      if (live.current && !frame.current) run(0);
    });
    io.observe(el);
    return () => {
      live.current = false;
      io.disconnect();
    };
    // run and draw only read refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(
    () => () => {
      clear();
      cancelAnimationFrame(frame.current);
      pad.current?.stop();
    },
    []
  );

  return (
    <div className="fcard__audio">
      <canvas ref={canvas} className="fcard__wave" aria-hidden="true" />
      <div className="fcard__audio-row">
        <span className="fcard__level" aria-live="polite">
          {mode === 'none'
            ? 'Example sounds. Music at full volume'
            : mode === 'nav'
              ? 'Example sounds. Navigation prompt: music steps back'
              : 'Example sounds. Urgent alert: music almost silent'}
        </span>
        <span className="fcard__actions">
          <button
            type="button"
            className={`fcard__action${mode === 'nav' ? ' is-active' : ''}`}
            aria-pressed={mode === 'nav'}
            onClick={() => hear('nav')}
          >
            Navigation prompt
          </button>
          <button
            type="button"
            className={`fcard__action${mode === 'urgent' ? ' is-active' : ''}`}
            aria-pressed={mode === 'urgent'}
            onClick={() => hear('urgent')}
          >
            Urgent alert
          </button>
        </span>
      </div>
    </div>
  );
};

// CALarm: a pill opens into the app's flip clock, counts down, rings once, then keeps the visitor's own time
const clockNow = () => {
  const d = new Date();
  return [
    (d.getHours() % 12 || 12).toString(),
    String(d.getMinutes()).padStart(2, '0'),
  ];
};
const AlarmMoment = ({ card }) => {
  const [digits, setDigits] = useState(clockNow);
  const [phase, setPhase] = useState('rest');
  const timers = useRef([]);
  useFirstSight(card, () => {
    if (reducedMotion()) return;
    const at = (ms, fn) => timers.current.push(setTimeout(fn, ms));
    setPhase('open');
    setDigits(['0', '02']);
    at(280, () => setDigits(['0', '01']));
    at(580, () => {
      setDigits(['0', '00']);
      setPhase('ring');
      glassNotes(
        [
          [1319, 0],
          [1568, 0.12],
        ],
        { gain: 0.04, decay: 0.4, from: 1 }
      );
    });
    at(1150, () => {
      setPhase('rest');
      setDigits(clockNow());
    });
  });
  useEffect(() => {
    const t = setInterval(
      () =>
        setPhase((p) => {
          if (p === 'rest') setDigits(clockNow());
          return p;
        }),
      20000
    );
    const list = timers.current;
    return () => {
      clearInterval(t);
      list.forEach(clearTimeout);
    };
  }, []);
  const [h, m] = digits;
  return (
    <div className="fcard__alarm-wrap" aria-hidden="true">
      <span className="fcard__alarm-pill">
        <span className="fcard__alarm-dot" />
        Calendar alarm · Overrides Silent
      </span>
      <span className={`fcard__clock is-${phase}`}>
        <span className="fcard__flip">{h}</span>
        <i className="fcard__colon">:</i>
        <span className="fcard__flip">{m[0]}</span>
        <span className="fcard__flip">{m[1]}</span>
      </span>
    </div>
  );
};

/**
 * One of Selected work's large cards: the same glass as every tile, and the same details below it (see TileGrid).
 * Each has its own accent: a stage light rises from its foot, its rim catches the light once as it comes into
 * view, and on a mouse its glass follows the pointer. Inside, its one small thing plays.
 */
const FeatureCard = ({ feature, lightMode, open, onOpen, hero = false }) => {
  const card = useRef(null);
  const { moment } = feature;
  const index = FEATURED.indexOf(feature);

  // It condenses into view the first time it shows; with reduced motion it is simply there
  useEffect(() => {
    const el = card.current;
    if (!el) return undefined;
    if (reducedMotion()) {
      el.dataset.seen = '';
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        el.dataset.seen = '';
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // A soft light under the pointer, on a mouse only
  useEffect(() => {
    const el = card.current;
    const move = (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    el.addEventListener('pointermove', move);
    return () => el.removeEventListener('pointermove', move);
  }, []);

  return (
    <div
      ref={card}
      className={`lab-tile fcard fcard--${moment}${hero ? ' fcard--hero' : ''}${open ? ' is-open' : ''}`}
      style={{ '--n': hero ? 0 : index - 1 }}
    >
      <span className="fcard__aura" aria-hidden="true" />
      <span className="fcard__spot" aria-hidden="true" />
      {moment === 'robot' && <RobotMoment card={card} lightMode={lightMode} />}
      {moment === 'light' && <LightMoment card={card} />}
      <button
        type="button"
        className="fcard__open"
        onClick={onOpen}
        aria-expanded={open}
        aria-label={`${feature.name}, ${feature.kind}. ${open ? 'Close' : 'Show'} the details`}
      />
      <div className="fcard__text">
        <span className="fcard__eyebrow">
          <span className="fcard__index" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="fcard__kind">{feature.kind}</span>
        </span>
        <h3 className="fcard__name">{feature.name}</h3>
        <p className="fcard__line">{feature.line}</p>
      </div>
      {moment === 'audio' && <AudioMoment card={card} lightMode={lightMode} />}
      {moment === 'alarm' && <AlarmMoment card={card} />}
      <span className="fcard__rim" aria-hidden="true" />
    </div>
  );
};

// After the last card, a quiet heading where the full portfolio starts (Selected work's skip link lands here)
export const PortfolioDoor = ({ lightMode }) => (
  <h2
    id="portfolio"
    className={`fdoor ${lightMode ? 'fdoor--light' : 'fdoor--dark'}`}
  >
    <SelectedMark on className="timeline__selected-mark" />
    The full portfolio
  </h2>
);

export default FeatureCard;
