// The words that go with the object: one item at a time, a scrubber to run through them, and the whole list on
// request.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  List,
  Lock,
  X,
} from 'lucide-react';
import { neighbour } from './stations';
import { isPrivate } from './items';
import { spanOf } from './dates';
import { wordsOf } from './words';
import { RIDES } from './captions';
import { chromeOf } from './chrome';

// How one item gives way to the next. `dir` is 1 going forward.
const SWAP = {
  enter: (dir) => ({ opacity: 0, x: dir * 28 }),
  rest: {
    opacity: 1,
    x: 0,
    transition: { type: 'spring', stiffness: 210, damping: 30, delay: 0.06 },
  },
  leave: (dir) => ({
    opacity: 0,
    x: dir * -20,
    transition: { duration: 0.16, ease: 'easeIn' },
  }),
};

/** When: the same on every card, the year, or two years with a line between them. */
function When({ date }) {
  const [from, to] = spanOf(date);
  return (
    <time className="reader__when">
      {from}
      {to ? (
        <>
          <i aria-hidden="true" />
          <span className="is-unseen"> to </span>
          {to}
        </>
      ) : null}
    </time>
  );
}

// A project of one's own has no organisation: say where it can be seen
const homeOf = ({ url }) => {
  if (!url) return 'Personal project';
  return /^https:\/\/github\.com/.test(url) ? 'GitHub' : 'Live site';
};

/** Every card has the same four parts in the same places: its name, its link, where and when, and one sentence. */
function Item({ item, station }) {
  const { card } = item;
  const credit = station.id === 'work' && RIDES[card.company]?.credit;
  const secret = isPrivate(card);
  const { name, from, when, line } = wordsOf(card);
  // Papers and press pieces name where they came out; in the Lab `location` is a tagline
  const place = item.section === 'lab' ? '' : card.volume || card.location;
  const where = from || place?.split(', Volume')[0];
  return (
    <>
      <div className="reader__title">
        <h3>{name}</h3>
        {card.url && !secret ? (
          <a
            className="reader__open"
            href={card.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${card.title} in a new tab`}
            title="Open in a new tab"
          >
            <ExternalLink size={20} aria-hidden="true" />
          </a>
        ) : null}
      </div>
      <p className="reader__meta">
        <When date={when || card.date} />
        {where || !secret ? <span>{where || homeOf(card)}</span> : null}
        {secret ? (
          <span>
            <Lock size={14} aria-hidden="true" />
            Private
          </span>
        ) : null}
      </p>
      <p className="reader__words">{line}</p>
      {credit ? (
        <p className="reader__credit">
          <a href={credit.url} target="_blank" rel="noreferrer">
            {credit.words}
          </a>
        </p>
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
            {wordsOf(item.card).name}
            <When date={item.card.date} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A fine line as long as the section, and on it a mark over the part you are reading. Press or run along it. */
function Scrubber({ items, index, onIndex }) {
  const track = useRef();
  const n = items.length;
  const pick = (e) => {
    const r = track.current.getBoundingClientRect();
    const at = Math.floor(((e.clientX - r.left) / r.width) * n);
    onIndex(Math.max(0, Math.min(n - 1, at)));
  };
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
      aria-valuetext={wordsOf(items[index].card).name}
      style={{ '--n': n, '--i': index }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons) pick(e);
      }}
    >
      <i />
    </div>
  );
}

/** On to the next item, or at the end of a section, on to the next section. */
function Step({ by, index, n, station, onStep }) {
  const inside = index + by >= 0 && index + by < n;
  const Arrow = by < 0 ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      className="reader__step"
      onClick={() => onStep(by)}
      aria-label={
        inside
          ? `${by < 0 ? 'Previous' : 'Next'} item`
          : `Go to ${neighbour(station.id, by).name}`
      }
    >
      <Arrow size={20} aria-hidden="true" />
    </button>
  );
}

/** On a phone the panel answers a finger: sideways for the next or the last item, down from its top to put it
 *  away. The words move with the finger, so it is clear that they can. */
const useSwipe = (moves, onMove, onDown) => {
  const from = useRef(null);
  const slide = (x) => {
    const el = moves?.current;
    if (!el) return;
    el.style.translate = x ? `${x}px 0` : '';
    el.style.opacity = x ? 1 - Math.min(0.5, Math.abs(x) / 160) : '';
  };
  const away = (e) => [
    e.changedTouches[0].clientX - from.current.x,
    e.changedTouches[0].clientY - from.current.y,
  ];
  return {
    onTouchStart: (e) => {
      const { clientX: x, clientY: y } = e.touches[0];
      from.current = e.touches.length === 1 ? { x, y } : null;
    },
    onTouchMove: (e) => {
      if (!from.current || !onMove) return;
      const [x, y] = away(e);
      from.current.sideways ||=
        Math.abs(x) > 10 && Math.abs(x) > 1.6 * Math.abs(y);
      if (from.current.sideways) slide(x * 0.4);
    },
    onTouchCancel: () => {
      from.current = null;
      slide(0);
    },
    onTouchEnd: (e) => {
      slide(0);
      if (!from.current) return;
      const [x, y] = away(e);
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
  onStep,
  onClose,
  onSize,
}) {
  const calm = useReducedMotion();
  const [all, setAll] = useState(false);
  const box = useRef();
  const heading = useRef();
  const words = useRef();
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

  const swipe = useSwipe(words, all ? null : onStep);
  const pull = useSwipe(words, all ? null : onStep, onClose);

  return (
    <aside
      ref={box}
      className={all ? 'reader is-list' : 'reader'}
      style={{
        '--hue': station.color,
        '--ring': chromeOf('ring'),
        '--flow': `${index * 75}deg`,
      }}
      aria-labelledby="reader-name"
    >
      <div className="reader__screen">
        <header {...pull}>
          {/* A new key each time, so that its reflections run once round with every step */}
          <i
            key={`${station.id}-${index}`}
            className="chrome"
            style={{ '--strip': chromeOf(station.id) }}
            aria-hidden="true"
          />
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
        <div
          ref={words}
          className="reader__stage"
          aria-live="polite"
          {...swipe}
        >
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
            <>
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
                >
                  <Item {...{ item, station }} />
                </motion.article>
              </AnimatePresence>
              {many
                ? items.map((it) => (
                    <div
                      key={it.slug}
                      className="reader__room"
                      aria-hidden="true"
                    >
                      <Item item={it} station={station} />
                    </div>
                  ))
                : null}
            </>
          )}
        </div>
      </div>
      <div className="reader__controls">
        <Step by={-1} n={items.length} {...{ index, station, onStep }} />
        {many ? <Scrubber {...{ items, index, onIndex }} /> : null}
        <Step by={1} n={items.length} {...{ index, station, onStep }} />
      </div>
    </aside>
  );
}
