// The words that go with the object: one item at a time, a scrubber to run through them, and the whole list on
// request.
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

function Title({ text }) {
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
const SWAP = {
  enter: (dir) => ({ opacity: 0, x: dir * 36, filter: 'blur(10px)' }),
  rest: { opacity: 1, x: 0, filter: 'blur(0px)' },
  leave: (dir) => ({ opacity: 0, x: dir * -36, filter: 'blur(10px)' }),
};

function Item({ item }) {
  const { card } = item;
  const where = card.location || card.company;
  const facts = [item.group, card.note, card.volume].filter(Boolean);
  const what = card.category === 'lab' || card.category === 'tools';
  return (
    <>
      <p className="reader__meta">
        {[where, card.date].filter(Boolean).join(', ')}
      </p>
      <Title text={card.title} />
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
function Scrubber({ items, index, onIndex }) {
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
          {i === index ? (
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

/** The panel gives like a drop when its item changes: it leans the way the reader is going, then settles. */
const wobble = (el, dir) => {
  const phone = window.innerWidth < 820;
  const base = phone ? 30 : 34;
  const corners = (a, b, c, d) =>
    phone ? `${a}px ${b}px 0 0` : `${a}px ${b}px ${c}px ${d}px`;
  const lean = (k) => {
    const [near, far] = [base + 26 * k * dir, base - 26 * k * dir];
    return corners(near, far, near, far);
  };
  el.animate(
    [
      { borderRadius: lean(0), translate: '0 0', scale: '1 1' },
      {
        borderRadius: lean(1),
        translate: phone ? '0 0' : `${dir * -9}px 0`,
        scale: phone ? '1 1' : '1.018 0.985',
        offset: 0.22,
      },
      {
        borderRadius: lean(-0.45),
        translate: phone ? '0 0' : `${dir * 4}px 0`,
        scale: phone ? '1 1' : '0.992 1.008',
        offset: 0.55,
      },
      { borderRadius: lean(0.15), offset: 0.8 },
      { borderRadius: lean(0), translate: '0 0', scale: '1 1' },
    ],
    { duration: 720, easing: 'ease-out' }
  );
};

/** On a phone the panel answers a finger: sideways for the next or the last item, down from its top to put it away. */
const useSwipe = (onMove, onDown) => {
  const from = useRef(null);
  return {
    onTouchStart: (e) => {
      const { clientX: x, clientY: y } = e.touches[0];
      from.current = e.touches.length === 1 ? { x, y } : null;
    },
    onTouchEnd: (e) => {
      if (!from.current) return;
      const x = e.changedTouches[0].clientX - from.current.x;
      const y = e.changedTouches[0].clientY - from.current.y;
      from.current = null;
      if (Math.abs(x) > 44 && Math.abs(x) > 1.6 * Math.abs(y))
        onMove?.(x < 0 ? 1 : -1);
      else if (y > 56 && y > 1.6 * Math.abs(x)) onDown?.();
    },
  };
};

export default function Reader({
  station,
  items,
  index,
  dir,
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

  const swipe = useSwipe(all ? null : (by) => onIndex(index + by));
  const pull = useSwipe((by) => onIndex(index + by), onClose);

  const last = useRef(item);
  useEffect(() => {
    if (last.current !== item && many && !calm) wobble(box.current, dir);
    last.current = item;
  }, [item, dir, many, calm]);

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
        <header {...pull}>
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
        <div className="reader__stage" aria-live="polite" {...swipe}>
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
                key={`${station.id}-${item.slug}`}
                custom={dir}
                variants={SWAP}
                initial={calm ? false : 'enter'}
                animate="rest"
                exit={
                  calm ? { opacity: 0, transition: { duration: 0 } } : 'leave'
                }
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              >
                <Item item={item} />
              </motion.article>
            </AnimatePresence>
          )}
        </div>
      </div>
      <div className="reader__controls">
        {many ? (
          <div className="reader__scrub">
            <button
              type="button"
              className="reader__step"
              disabled={index === 0}
              onClick={() => onIndex(index - 1)}
              aria-label="Previous item"
            >
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
            <Scrubber {...{ items, index, onIndex }} />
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
