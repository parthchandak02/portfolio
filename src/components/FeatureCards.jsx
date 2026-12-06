import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../hooks/glassMotion';
import { glassNotes } from '../hooks/glassSound';
import SelectedMark from './SelectedMark';
import { FEATURED } from '../data/featured';
import { ZooxScene } from './FeatureArt';
import './FeatureArt.css';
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

// Find My Zoox: the robotaxi, lit in a rider's colour. A still showcase: nothing to press, it simply glows.
const ZooxMoment = () => (
  <>
    <span className="fcard__glow" aria-hidden="true" />
    <ZooxScene />
    <span className="fcard__credit">
      Vehicle icon: Cécile Lanza Parker, Noun Project (CC BY)
    </span>
  </>
);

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
  // The sun in the sky moves with the pool of light on the floor, and the robot walks after it
  const lead = (at) => {
    if (!robot.current) return;
    robot.current.follow(at);
    card.current?.style.setProperty(
      '--sun-x',
      `${Math.min(88, Math.max(12, at * 100))}%`
    );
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
      lead((e.clientX - r.left) / r.width);
    };
    el.addEventListener('pointermove', move);
    return () => el.removeEventListener('pointermove', move);
    // lead only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card]);

  // A click on the floor moves the sun there and nothing else; the rest of the card opens the details
  const tap = (e) => {
    e.stopPropagation();
    const r = card.current.getBoundingClientRect();
    lead((e.clientX - r.left) / r.width);
  };

  return (
    <>
      <span className="fcard__sky" aria-hidden="true">
        <span className="fcard__beam" />
        <span className="fcard__sun" />
      </span>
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

// The audio patent: its record, as published. Only what the filing itself states; the details link to it.
const PATENT_FILINGS = [
  ['US', '2026/0003563 A1'],
  ['WO', '2026/005985 A1'],
];
const PatentMoment = () => (
  <div className="fcard__patent" aria-hidden="true">
    <div className="fcard__sheet">
      <span className="fcard__sheet-head">
        <span>Published patent application</span>
        <span>Zoox</span>
      </span>
      <span className="fcard__sheet-title">Audio Prioritization</span>
      <span className="fcard__filings">
        {PATENT_FILINGS.map(([office, number]) => (
          <span key={office} className="fcard__filing">
            <b>{office}</b>
            {number}
          </span>
        ))}
      </span>
      <span className="fcard__dates">
        <span>Filed June 2024</span>
        <span>Published January 2026</span>
      </span>
    </div>
  </div>
);

// CALarm: the app's Live Activity on a locked phone in Silent mode. It counts down to the meeting's alarm, and the
// alarm rings anyway. On first sight the last seconds run out and it rings once; then it counts down for real.
const REST_LEFT = 299; // seconds before the alarm, at rest
const AlarmMoment = ({ card }) => {
  const [left, setLeft] = useState(REST_LEFT);
  const [ringing, setRinging] = useState(false);
  const timers = useRef([]);
  const live = useRef(false);
  const rushing = useRef(false);

  useFirstSight(card, () => {
    if (reducedMotion()) return;
    const at = (ms, fn) => timers.current.push(setTimeout(fn, ms));
    rushing.current = true;
    setLeft(3);
    at(450, () => setLeft(2));
    at(900, () => setLeft(1));
    at(1350, () => {
      setLeft(0);
      setRinging(true);
      glassNotes(
        [
          [1319, 0],
          [1568, 0.12],
          [1319, 0.36],
          [1568, 0.48],
        ],
        { gain: 0.04, decay: 0.4, from: 1 }
      );
    });
    at(3000, () => {
      setRinging(false);
      setLeft(REST_LEFT);
      rushing.current = false;
    });
  });

  // While it is on screen it keeps counting down, a second at a time
  useEffect(() => {
    const el = card.current;
    const io = new IntersectionObserver((entries) => {
      live.current = entries[0].isIntersecting;
    });
    io.observe(el);
    const t = setInterval(() => {
      if (!live.current || rushing.current || reducedMotion()) return;
      setLeft((l) => (l > 1 ? l - 1 : REST_LEFT));
    }, 1000);
    const list = timers.current;
    return () => {
      io.disconnect();
      clearInterval(t);
      list.forEach(clearTimeout);
    };
  }, [card]);

  const m = Math.floor(left / 60).toString();
  const s = String(left % 60).padStart(2, '0');
  const lockMinute = 59 - Math.ceil(left / 60);
  return (
    <div className="fcard__alarm-wrap" aria-hidden="true">
      <div className={`fcard__phone${ringing ? ' is-ring' : ''}`}>
        <span className="fcard__mute" />
        <div className="fcard__screen">
          <span className="fcard__status">
            <span className="fcard__island" />
            <span className="fcard__silent">
              <svg viewBox="0 0 16 16">
                <path d="M8 2.5c-2.2 0-3.6 1.6-3.6 3.8v2.6L3 11h10l-1.4-2.1V6.3C11.6 4.1 10.2 2.5 8 2.5Z M6.6 12.6a1.5 1.5 0 0 0 2.8 0" />
                <path className="fcard__slash" d="M2.5 2.5l11 11" />
              </svg>
              {ringing ? 'Ringing' : 'Silent'}
            </span>
          </span>
          <span className="fcard__lock-time">
            10:{String(lockMinute).padStart(2, '0')}
          </span>
          <div className="fcard__live">
            <span className="fcard__live-head">
              <span>Product sync · 11:00</span>
              <span>Rings 10:59</span>
            </span>
            <span className={`fcard__clock${ringing ? ' is-ring' : ''}`}>
              <span className="fcard__flip">{m}</span>
              <i className="fcard__colon">:</i>
              <span className="fcard__flip">{s[0]}</span>
              <span className="fcard__flip">{s[1]}</span>
            </span>
          </div>
        </div>
      </div>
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
      {moment === 'light' && <ZooxMoment />}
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
      {moment === 'audio' && <PatentMoment />}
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
