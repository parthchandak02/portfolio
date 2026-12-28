// The page around the 3D desk: names over the objects, the menu, and the reader with a station's
// words. All of it is ordinary HTML, so it works with a keyboard and a screen reader.
import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { MotionConfig, motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { STATIONS, homeInset, neighbour, stationOf } from './stations';
import { hashOf, itemsOf, readHash } from './items';
import { SIGNS } from './signs';
import * as boot from './boot';
import Contact from './Contact';
import Dock, { Look } from './Dock';
import Reader from './Reader';
import './desk.css';

const World = lazy(boot.world);

// Without WebGL, or if the model can't load, the menu and panels still work on a plain ground
class Sturdy extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const useWindow = () => {
  const [size, setSize] = useState([window.innerWidth, window.innerHeight]);
  useEffect(() => {
    const on = () => setSize([window.innerWidth, window.innerHeight]);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
};

export default function DeskApp() {
  const [{ id: active, index, dir }, setPlace] = useState(() => ({
    ...readHash(window.location.hash),
    dir: 1,
  }));
  const [hovered, setHovered] = useState(null);
  const [tried, setTried] = useState({}); // stations where the visitor has found out how to move
  const [glance, setGlance] = useState(null); // on a phone, what the camera looks at from the whole desk
  const [day, setDay] = useState(boot.startsByDay);
  const [flat, setFlat] = useState(boot.flat);
  const [ready, setReady] = useState(flat);
  const [panel, setPanel] = useState([0, 0]);
  const labels = useRef({});
  const [w, h] = useWindow();
  const station = stationOf(active);
  const items = itemsOf(active);

  const go = useCallback((id, at = 0) => {
    setHovered(null);
    setGlance(null);
    setPlace({ id, index: at, dir: 1 });
    const url = id
      ? hashOf(id, at)
      : window.location.pathname + window.location.search;
    if (id !== readHash(window.location.hash).id)
      window.history.pushState(null, '', url);
  }, []);

  const pick = useCallback((i) => {
    setPlace((p) => {
      const to = Math.max(0, Math.min(itemsOf(p.id).length - 1, i));
      if (!p.id || to === p.index) return p;
      navigator.vibrate?.(6); // a small tick under the finger, where the phone has one
      return { id: p.id, index: to, dir: to > p.index ? 1 : -1 };
    });
    setTried((t) => ({ ...t, [readHash(window.location.hash).id]: true }));
  }, []);

  // The address follows the item without filling the visitor's history
  useEffect(() => {
    if (active) window.history.replaceState(null, '', hashOf(active, index));
  }, [active, index]);

  /** Move through a station's items; `stay` keeps a drag from running on to the next station. */
  const step = useCallback(
    (by, stay) => {
      const to = index + by;
      if (active && to >= 0 && to < items.length) pick(to);
      else if (!stay) {
        const next = neighbour(active, by);
        go(next.id, active && by < 0 ? itemsOf(next.id).length - 1 : 0);
      }
    },
    [active, index, items, go, pick]
  );

  /** From the whole desk of a phone, a swipe looks at the next thing; at a station it steps through its items. */
  const swipe = useCallback(
    (by, stay) => {
      if (active) step(by, stay);
      else setGlance((id) => neighbour(id, by).id);
    },
    [active, step]
  );

  /** The count is at 100: the lamp goes on, and what was picked in the drawing opens. */
  const start = useCallback(() => {
    setReady(true);
    const first = boot.picked();
    if (readHash(window.location.hash).id) boot.end();
    else if (first) setTimeout(() => go(first), 1300);
  }, [go]);

  useEffect(() => {
    const back = () => setPlace({ ...readHash(window.location.hash), dir: 1 });
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  useEffect(() => {
    const key = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const act = {
        Escape: () => go(null), // and from a glance back to the whole desk
        ArrowRight: () => step(1),
        ArrowLeft: () => step(-1),
        ArrowDown: () => go(neighbour(active, 1).id),
        ArrowUp: () => go(neighbour(active, -1).id),
      }[e.key];
      // In the open list, up and down belong to the list
      if (
        !act ||
        (/Up|Down/.test(e.key) && e.target.closest?.('.reader__list'))
      )
        return;
      e.preventDefault();
      act();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [active, go, step]);

  useEffect(() => {
    document.documentElement.classList.toggle('desk-day', day);
  }, [day]);

  const narrow = w < 820;
  // Room is kept for the tallest item seen here, in coarse steps, so the camera doesn't bob from item to item
  const room = useRef({});
  const onSize = useCallback((pw, ph) => {
    setPanel([pw, Math.ceil(ph / 24) * 24]);
  }, []);
  const spot = `${active}${w}${h}`;
  if (room.current.spot !== spot) room.current = { spot, h: 0 };
  room.current.h = Math.max(room.current.h, panel[1]);
  const covered = active
    ? Math.min(room.current.h, h * (h > 700 ? 0.66 : 0.76))
    : 0;
  const beside = active && !narrow ? panel[0] + 40 : 0;
  const inset = useMemo(() => {
    if (!active) return homeInset(w, h);
    if (narrow)
      return {
        left: 0,
        right: 0,
        top: 62,
        bottom: covered + 34,
      };
    if (h < 500) return { left: 0, right: beside, top: 10, bottom: 46 };
    return { left: 0, right: beside, top: 70, bottom: 118 };
  }, [narrow, covered, beside, active, w, h]);

  // Until the desk is there, its drawing keeps to the same room
  useEffect(() => {
    boot.setRoom(inset, Boolean(active));
  }, [inset, active]);

  const className = [
    'desk',
    active && 'is-reading',
    ready && 'is-ready',
    flat && 'is-flat',
    glance && 'is-glancing',
  ]
    .filter(Boolean)
    .join(' ');

  const tip = station && !tried[active] && station.tip;

  return (
    <main
      className={className}
      style={{
        '--right': `${inset.right}px`,
        '--bottom': `${inset.bottom}px`,
      }}
    >
      <div
        className="desk-world"
        aria-hidden="true"
        style={{ cursor: hovered ? 'pointer' : 'grab' }}
      >
        {flat ? null : (
          <Sturdy
            onFail={() => {
              boot.end();
              setFlat(true);
              setReady(true);
            }}
          >
            <Suspense fallback={null}>
              <World
                active={active}
                index={index}
                onIndex={pick}
                glance={glance}
                onStep={swipe}
                onMiss={() => setGlance(null)}
                hovered={hovered || glance}
                lamp={ready}
                inset={inset}
                labels={labels}
                day={day}
                onDay={() => setDay((d) => !d)}
                onHover={setHovered}
                onPick={go}
                onReady={start}
              />
            </Suspense>
          </Sturdy>
        )}
      </div>
      <header className="desk-name">
        <h1>Parth Chandak</h1>
        <p>Senior Creative Technologist at Zoox</p>
      </header>

      <div className="desk-tools">
        <Contact />
        <button
          type="button"
          className="desk-round"
          onClick={() => setDay((d) => !d)}
          aria-label={day ? 'Turn the desk to night' : 'Turn the desk to day'}
        >
          {day ? (
            <Moon size={20} aria-hidden="true" />
          ) : (
            <Sun size={20} aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="desk-labels" aria-hidden="true">
        {STATIONS.map((s) => (
          <span
            key={s.id}
            ref={(el) => {
              labels.current[s.id] = el;
            }}
            className={hovered === s.id ? 'is-on' : ''}
            style={{ '--hue': s.color }}
          >
            <i>{s.name}</i>
          </span>
        ))}
      </div>

      {station ? (
        <Reader
          {...{ station, items, index, dir, onSize }}
          onIndex={pick}
          onStep={step}
          onClose={() => go(null)}
        />
      ) : null}

      {tip && !flat ? (
        <p key={tip} className="desk-hint">
          {tip}
        </p>
      ) : null}

      {narrow ? (
        <>
          {active || !ready ? null : (
            <Look glance={glance} onStep={swipe} onOpen={go} />
          )}
          <Dock
            active={active}
            glance={glance}
            names={Boolean(active) || !ready}
            onLook={(id) => {
              if (!active && ready) setGlance(id);
            }}
            onLand={(id) => {
              if (active || !ready) go(id);
            }}
            onOpen={(id) => go(active === id ? null : id)}
          />
        </>
      ) : (
        <MotionConfig reducedMotion="user">
          <nav className="desk-menu" aria-label="Sections">
            {STATIONS.map((s) => {
              const Icon = SIGNS[s.id];
              return (
                <button
                  key={s.id}
                  type="button"
                  style={{ '--hue': s.color }}
                  className={hovered === s.id ? 'is-on' : ''}
                  aria-current={active === s.id ? 'true' : undefined}
                  onClick={() => go(active === s.id ? null : s.id)}
                  onPointerEnter={(e) =>
                    e.pointerType === 'mouse' && setHovered(s.id)
                  }
                  onPointerLeave={() => setHovered(null)}
                >
                  {active === s.id ? (
                    <motion.b
                      layoutId="menu-drop"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 26,
                      }}
                    />
                  ) : null}
                  <Icon size={19} aria-hidden="true" />
                  <span>{s.name}</span>
                </button>
              );
            })}
          </nav>
        </MotionConfig>
      )}
    </main>
  );
}
