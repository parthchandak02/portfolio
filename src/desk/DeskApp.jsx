// The page around the 3D desk: names over the objects, the spectrum menu, and the reader with a station's
// words. All of it is ordinary HTML, so it works with a keyboard and a screen reader. It wears one of three
// looks, chosen in the corner or with ?skin=glass, paper or gadget.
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
import { Moon, Sun } from 'lucide-react';
import { STATIONS, neighbour, stationOf } from './stations';
import { hashOf, itemsOf, readHash } from './items';
import Reader from './Reader';
import './desk.css';

const World = lazy(() => import('./World'));

const LOOKS = { glass: 'Glass', paper: 'Paper', gadget: 'Gadget' };
const KEPT = 'pc-desk-look';
const firstLook = () => {
  const asked = new URLSearchParams(window.location.search).get('skin');
  if (LOOKS[asked]) return asked;
  try {
    const kept = window.localStorage.getItem(KEPT);
    if (LOOKS[kept]) return kept;
  } catch {
    // storage can be switched off; the first look will do
  }
  return 'glass';
};

const canDraw = () => {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(gl);
};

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
  const [look, setLook] = useState(firstLook);
  const [tried, setTried] = useState({}); // stations where the visitor has found out how to move
  const [day, setDay] = useState(
    () => new URLSearchParams(window.location.search).get('look') === 'day'
  );
  const [flat, setFlat] = useState(() => !canDraw());
  const [ready, setReady] = useState(flat);
  const [panel, setPanel] = useState([0, 0]);
  const labels = useRef({});
  const [w, h] = useWindow();
  const station = stationOf(active);
  const items = itemsOf(active);

  const go = useCallback((id, at = 0) => {
    setHovered(null);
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

  useEffect(() => {
    const back = () => setPlace({ ...readHash(window.location.hash), dir: 1 });
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  useEffect(() => {
    const key = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const act = {
        Escape: () => go(null),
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
  const spot = `${active}${w}${h}${look}`;
  if (room.current.spot !== spot) room.current = { spot, h: 0 };
  room.current.h = Math.max(room.current.h, panel[1]);
  const covered = active
    ? Math.min(room.current.h, h * (h > 700 ? 0.66 : 0.76))
    : 0;
  const beside = active && !narrow ? panel[0] + 40 : 0;
  const inset = useMemo(() => {
    if (narrow)
      return {
        left: 0,
        right: 0,
        top: 62,
        bottom: covered ? covered + 34 : 112,
      };
    if (active && h < 500)
      return { left: 0, right: beside, top: 10, bottom: 46 };
    return { left: 0, right: beside, top: 70, bottom: active ? 118 : 84 };
  }, [narrow, covered, beside, active, h]);

  const className = [
    'desk',
    active && 'is-reading',
    ready && 'is-ready',
    flat && 'is-flat',
  ]
    .filter(Boolean)
    .join(' ');

  const tip = station
    ? !tried[active] && station.tip
    : narrow && 'Drag to look along the desk';

  return (
    <main
      className={className}
      data-look={look}
      style={{ '--right': `${inset.right}px`, '--bottom': `${inset.bottom}px` }}
    >
      <div
        className="desk-world"
        aria-hidden="true"
        style={{ cursor: hovered ? 'pointer' : 'grab' }}
      >
        {flat ? null : (
          <Sturdy
            onFail={() => {
              setFlat(true);
              setReady(true);
            }}
          >
            <Suspense fallback={null}>
              <World
                active={active}
                index={index}
                onIndex={pick}
                onStep={step}
                hovered={hovered}
                inset={inset}
                labels={labels}
                day={day}
                onDay={() => setDay((d) => !d)}
                onHover={setHovered}
                onPick={go}
                onReady={() => setReady(true)}
              />
            </Suspense>
          </Sturdy>
        )}
      </div>
      {ready ? null : <p className="desk-boot">Setting up the desk</p>}

      <header className="desk-name">
        <h1>Parth Chandak</h1>
        <p>Senior Creative Technologist at Zoox</p>
      </header>

      <div className="desk-tools">
        <a
          href="https://linkedin.com/in/parthchandak02"
          target="_blank"
          rel="noreferrer"
        >
          LinkedIn
        </a>
        <a
          href="https://github.com/parthchandak02"
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>
        <div className="desk-looks" role="group" aria-label="Look of the page">
          {Object.entries(LOOKS).map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={look === id}
              onClick={() => {
                setLook(id);
                try {
                  window.localStorage.setItem(KEPT, id);
                } catch {
                  // not kept, still worn
                }
              }}
            >
              {name}
            </button>
          ))}
        </div>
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
          {...{ station, items, index, dir, look, onSize }}
          onIndex={pick}
          onGo={go}
          onClose={() => go(null)}
        />
      ) : null}

      {tip && !flat ? (
        <p key={tip} className="desk-hint">
          {tip}
        </p>
      ) : null}

      <nav className="desk-spectrum" aria-label="Sections">
        {STATIONS.map((s) => (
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
            {s.name}
          </button>
        ))}
      </nav>
    </main>
  );
}
