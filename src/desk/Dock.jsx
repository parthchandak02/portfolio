// Getting around on a phone: one row of all the sections, where the thumb is. A tap opens one. A finger that slides
// along the row makes the icons rise under it and names them, and the camera looks at each thing on the way (`onLook`).
// Lifting the finger stays there; moving off the row takes it back.
import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { STATIONS, stationOf } from './stations';
import { itemsOf } from './items';
import { SIGNS } from './signs';

export default function Dock({
  active,
  glance,
  names, // whether to name what is under the finger, where nothing else on the page does
  onLook,
  onLand,
  onOpen,
}) {
  const row = useRef();
  const from = useRef(null);
  const [over, setOver] = useState(null); // the section under a sliding finger
  const slid = useRef(false);

  /** Raise the icons near `x`, or lay them all down. */
  const rise = (x) => {
    for (const el of row.current.children) {
      const d =
        x === null
          ? 1e9
          : (x - el.offsetLeft - el.offsetWidth / 2) / el.offsetWidth;
      el.style.setProperty('--rise', Math.exp(-(d * d) / 2.2).toFixed(3));
    }
  };

  const slide = (e) => {
    if (!from.current) return;
    const box = row.current.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left, e.clientY - box.top];
    if (!slid.current) {
      if (Math.abs(e.clientX - from.current.x) < 7) return;
      slid.current = true;
      row.current.setPointerCapture(e.pointerId);
    }
    if (y < -90) {
      rise(null);
      setOver(null);
      if (over) onLook(from.current.glance);
      return;
    }
    rise(x);
    const i = Math.floor((x / box.width) * STATIONS.length);
    const { id } = STATIONS[Math.max(0, Math.min(STATIONS.length - 1, i))];
    if (id === over) return;
    navigator.vibrate?.(6);
    setOver(id);
    onLook(id);
  };

  const lift = (e) => {
    if (!from.current) return;
    from.current = null;
    rise(null);
    if (e.type === 'pointerup' && slid.current && over) onLand(over);
    setOver(null);
  };

  const named = stationOf(over);
  const at = STATIONS.indexOf(named);
  const current = active || over || glance;
  return (
    <nav
      className={over ? 'dock is-sliding' : 'dock'}
      aria-label="Sections"
      style={{ '--count': STATIONS.length, '--at': Math.max(0, at) }}
    >
      {named && names ? (
        <span
          className="dock__name"
          aria-hidden="true"
          style={{ '--hue': named.color }}
        >
          {named.name}
        </span>
      ) : null}
      <div
        ref={row}
        className="dock__row"
        onPointerDown={(e) => {
          from.current = { x: e.clientX, glance };
          slid.current = false;
        }}
        onPointerMove={slide}
        onPointerUp={lift}
        onPointerCancel={lift}
      >
        {STATIONS.map((s) => {
          const Sign = SIGNS[s.id];
          return (
            <button
              key={s.id}
              type="button"
              aria-label={`${s.name}, ${itemsOf(s.id).length}`}
              aria-current={active === s.id ? 'true' : undefined}
              className={current === s.id ? 'is-here' : ''}
              style={{ '--hue': s.color }}
              onClick={() => {
                // The end of a slide is not a tap
                if (!slid.current) onOpen(s.id);
                slid.current = false;
              }}
            >
              <Sign size={21} strokeWidth={1.9} aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** What the camera is looking at, large, over the row: the whole of it opens the section, and it can be swiped. */
export function Look({ glance, onStep, onOpen }) {
  const from = useRef(null);
  const swiped = useRef(false);
  const station = stationOf(glance);
  const n = station ? itemsOf(station.id).length : 0;
  const swipe = {
    onTouchStart: (e) => {
      from.current = e.touches[0].clientX;
      swiped.current = false;
    },
    onTouchEnd: (e) => {
      const x = e.changedTouches[0].clientX - from.current;
      if (Math.abs(x) < 40) return;
      swiped.current = true;
      onStep(x < 0 ? 1 : -1);
    },
  };
  if (!station)
    return (
      <div className="look" {...swipe}>
        <h2>Look around</h2>
        <p>Slide along the row, or tap anything on the desk.</p>
      </div>
    );
  return (
    <button
      type="button"
      key={station.id}
      className="look"
      style={{ '--hue': station.color }}
      onClick={() => {
        if (!swiped.current) onOpen(station.id);
      }}
      {...swipe}
    >
      <h2>{station.name}</h2>
      <p>{station.line}</p>
      <span className="look__open">
        {n > 1 ? `Open all ${n}` : 'Open'}
        <ArrowRight size={18} aria-hidden="true" />
      </span>
    </button>
  );
}
