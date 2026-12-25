// The words that go with the object: one item at a time, a scrubber to run through them, and the whole list on
// request. It comes in three looks (glass, paper, gadget) that share this markup; desk.css dresses it, and the
// differences that CSS can't make (how a page leaves, the gadget's knob and lettering) are here.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  List,
  X,
} from 'lucide-react';
import { openLabel } from '../components/labLink';
import { neighbour } from './stations';
import { isPrivate } from './items';

const GLYPHS = '#%&/<>+=*01';

/** The gadget's display settles letter by letter from noise. */
const useSettle = (text, on) => {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (!on) {
      setShown(text);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const done = Math.floor(((now - start) / 480) * text.length);
      setShown(
        text.slice(0, done) +
          text
            .slice(done, done + 5)
            .replace(/\S/g, () => GLYPHS[(Math.random() * GLYPHS.length) | 0])
      );
      if (done < text.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, on]);
  return shown;
};

function Title({ text, look, calm }) {
  const settled = useSettle(text, look === 'gadget' && !calm);
  if (look === 'gadget')
    return (
      <h3 aria-label={text}>
        {/* The whole title holds the space, so that nothing jumps while it settles */}
        <span className="reader__ghost">{text}</span>
        <span className="reader__settling" aria-hidden="true">
          {settled}
        </span>
      </h3>
    );
  let n = 0;
  return (
    <h3 aria-label={text}>
      {text.split(' ').map((word, w) => (
        <span key={w} className="reader__word" aria-hidden="true">
          {[...word].map((letter, i) => (
            <i key={i} style={{ '--n': n++ }}>
              {letter}
            </i>
          ))}{' '}
        </span>
      ))}
    </h3>
  );
}

// How one item gives way to the next. `dir` is 1 going forward.
const SWAPS = {
  glass: {
    enter: (dir) => ({ opacity: 0, x: dir * 36, filter: 'blur(10px)' }),
    rest: { opacity: 1, x: 0, filter: 'blur(0px)' },
    leave: (dir) => ({ opacity: 0, x: dir * -36, filter: 'blur(10px)' }),
  },
  paper: {
    enter: (dir) => ({
      opacity: 1,
      x: dir > 0 ? 0 : -420,
      y: dir > 0 ? 6 : -40,
      rotate: dir > 0 ? 1.5 : -14,
    }),
    rest: { opacity: 1, x: 0, y: 0, rotate: 0 },
    leave: (dir) => ({
      opacity: dir > 0 ? 1 : 0,
      x: dir > 0 ? -460 : 0,
      y: dir > 0 ? -50 : 6,
      rotate: dir > 0 ? -16 : 1.5,
    }),
  },
  gadget: {
    enter: { opacity: 0 },
    rest: { opacity: 1 },
    leave: { opacity: 0, transition: { duration: 0 } },
  },
};

function Item({ item, look, calm }) {
  const { card } = item;
  const where = card.location || card.company;
  const facts = [item.group, card.note, card.volume].filter(Boolean);
  const what = card.category === 'lab' || card.category === 'tools';
  return (
    <>
      <p className="reader__meta">
        {[where, card.date].filter(Boolean).join(', ')}
      </p>
      <Title text={card.title} look={look} calm={calm} />
      <p className="reader__words">{card.description}</p>
      {facts.length ? (
        <ul className="reader__facts">
          {facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      ) : null}
      {card.url && !isPrivate(card) ? (
        <a href={card.url} target="_blank" rel="noreferrer">
          {what ? openLabel(card.url) : 'Open'}
          <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      ) : null}
    </>
  );
}

function Whole({ items, index, onPick }) {
  const now = useRef();
  useEffect(() => {
    now.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <ul className="reader__list">
      {items.map((item, i) => (
        <li key={item.slug}>
          {item.group && item.group !== items[i - 1]?.group ? (
            <h3>{item.group}</h3>
          ) : null}
          <button
            type="button"
            ref={i === index ? now : null}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => onPick(i)}
          >
            {item.card.title}
            <small>{item.card.date}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One tick per item, to press or run a finger along. Ticks near the finger, or the current item, stand up. */
function Scrubber({ items, index, onIndex, look }) {
  const track = useRef();
  const [at, setAt] = useState(null);
  const n = items.length;
  const from = (e) => {
    const r = track.current.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * n - 0.5;
  };
  const pick = (e) =>
    onIndex(Math.max(0, Math.min(n - 1, Math.round(from(e)))));
  const middle = at ?? index;
  return (
    <div
      ref={track}
      className="reader__track"
      role="slider"
      tabIndex={0}
      aria-label="Item"
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={index + 1}
      aria-valuetext={items[index].card.title}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setAt(from(e));
        pick(e);
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons) setAt(from(e));
        if (e.buttons) pick(e);
      }}
      onPointerUp={(e) => e.pointerType !== 'mouse' && setAt(null)}
      onPointerCancel={() => setAt(null)}
      onPointerLeave={() => setAt(null)}
    >
      {items.map((item, i) => (
        <span
          key={item.slug}
          className={i === index ? 'is-on' : ''}
          style={{
            '--near': Math.max(
              i === index ? 1 : 0,
              Math.exp(-((i - middle) ** 2) / 3)
            ).toFixed(3),
          }}
        >
          {i === index && look !== 'gadget' ? (
            <motion.b
              layoutId="reader-mark"
              transition={{ type: 'spring', stiffness: 520, damping: 26 }}
            />
          ) : null}
        </span>
      ))}
    </div>
  );
}

/** The gadget's knob: turn it to run through the items. */
function Knob({ index, n, onIndex }) {
  const el = useRef();
  const hold = useRef(null);
  const step = Math.max(14, Math.min(40, 300 / n));
  const angle = (e) => {
    const r = el.current.getBoundingClientRect();
    return (
      (Math.atan2(
        e.clientY - r.top - r.height / 2,
        e.clientX - r.left - r.width / 2 + 0.001
      ) *
        180) /
      Math.PI
    );
  };
  return (
    <div
      ref={el}
      className="reader__knob"
      aria-hidden="true"
      style={{ transform: `rotate(${index * step - 140}deg)` }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        hold.current = { a: angle(e), sum: 0, from: index };
      }}
      onPointerMove={(e) => {
        const h = hold.current;
        if (!h) return;
        const a = angle(e);
        h.sum += ((a - h.a + 540) % 360) - 180;
        h.a = a;
        onIndex(
          Math.max(0, Math.min(n - 1, h.from + Math.round(h.sum / step)))
        );
      }}
      onPointerUp={() => {
        hold.current = null;
      }}
      onPointerCancel={() => {
        hold.current = null;
      }}
    />
  );
}

export default function Reader({
  station,
  items,
  index,
  dir,
  look,
  onIndex,
  onGo,
  onClose,
  onSize,
}) {
  const calm = useReducedMotion();
  const [all, setAll] = useState(false);
  const box = useRef();
  const heading = useRef();
  const before = neighbour(station.id, -1);
  const after = neighbour(station.id, 1);
  const item = items[index];
  const many = items.length > 1;

  useEffect(() => {
    setAll(false);
    heading.current?.focus({ preventScroll: true });
  }, [station]);

  // The camera keeps the object clear of however much room the words take
  useEffect(() => {
    const el = box.current;
    const watch = new ResizeObserver(() =>
      onSize(el.offsetWidth, el.offsetHeight)
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [onSize]);

  const swap = SWAPS[look];
  return (
    <aside
      ref={box}
      className={all ? 'reader is-list' : 'reader'}
      style={{ '--hue': station.color }}
      aria-labelledby="reader-name"
      onPointerMove={(e) => {
        const r = box.current.getBoundingClientRect();
        box.current.style.setProperty('--mx', `${e.clientX - r.left}px`);
        box.current.style.setProperty('--my', `${e.clientY - r.top}px`);
      }}
    >
      <div className="reader__back" aria-hidden="true">
        <i />
        <i />
      </div>
      <div className="reader__screen">
        <header>
          <h2 id="reader-name" ref={heading} tabIndex={-1}>
            {station.name}
          </h2>
          {many ? (
            <button
              type="button"
              className="reader__count"
              aria-expanded={all}
              aria-label={`${index + 1} of ${items.length}. ${all ? 'Hide' : 'Show'} the list`}
              onClick={() => setAll((v) => !v)}
            >
              {index + 1}/{items.length}
              <List size={18} aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            className="desk-round"
            onClick={onClose}
            aria-label="Back to the whole desk"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="reader__stage" aria-live="polite">
          {all ? (
            <Whole
              items={items}
              index={index}
              onPick={(i) => {
                onIndex(i);
                setAll(false);
              }}
            />
          ) : (
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.article
                key={`${look}-${station.id}-${item.slug}`}
                custom={dir}
                variants={swap}
                initial={calm ? false : 'enter'}
                animate="rest"
                exit={
                  calm ? { opacity: 0, transition: { duration: 0 } } : 'leave'
                }
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              >
                <Item item={item} look={look} calm={calm} />
              </motion.article>
            </AnimatePresence>
          )}
        </div>
      </div>
      <div className="reader__controls">
        {many ? (
          <div className="reader__scrub">
            {look === 'gadget' ? (
              <Knob index={index} n={items.length} onIndex={onIndex} />
            ) : null}
            <button
              type="button"
              className="reader__step"
              disabled={index === 0}
              onClick={() => onIndex(index - 1)}
              aria-label="Previous item"
            >
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
            <Scrubber {...{ items, index, onIndex, look }} />
            <button
              type="button"
              className="reader__step"
              disabled={index === items.length - 1}
              onClick={() => onIndex(index + 1)}
              aria-label="Next item"
            >
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </div>
        ) : null}
        <nav aria-label="Neighbouring stations">
          {[before, after].map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onGo(s.id)}
              style={{ '--to': s.color }}
            >
              {i ? null : <ArrowLeft size={18} aria-hidden="true" />}
              {s.name}
              {i ? <ArrowRight size={18} aria-hidden="true" /> : null}
            </button>
          ))}
        </nav>
      </div>
    </aside>
  );
}
