// The page around the 3D desk: names over the objects, the spectrum menu, and the panel that reads out a
// station's cards. All of it is ordinary HTML, so it works with a keyboard and a screen reader.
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
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { timelineDataByCategory } from '../data/timelineData';
import { newestFirst } from '../data/spectrum';
import { sectionOf } from '../data/sections';
import { openLabel } from '../components/labLink';
import { STATIONS, neighbour, stationOf } from './stations';
import './desk.css';

const World = lazy(() => import('./World'));

const SECTION_NAMES = {
  experience: 'Career',
  education: 'Education',
  speaking: 'Speaking',
  judging: 'Judging and peer review',
  media: 'Press',
  awards: 'Awards',
  memberships: 'Memberships',
};

const cardsOf = Object.fromEntries(
  Object.entries(timelineDataByCategory).map(([id, cards]) => {
    const first = sectionOf(id)?.preview || [];
    const rank = (c) => first.indexOf(c.title) + 1 || 999;
    return [
      id,
      [...cards].sort(
        (a, b) => rank(a) - rank(b) || newestFirst(a.date, b.date)
      ),
    ];
  })
);

const fromHash = () => {
  const id = window.location.hash.slice(1);
  return stationOf(id) ? id : null;
};

// A station with a single card opens on it
const firstPick = (id) => {
  const cards = (stationOf(id)?.sections || []).flatMap((s) => cardsOf[s]);
  return cards.length === 1 ? cards[0] : null;
};

const isPrivate = (card) => /private/i.test(card.note || '');

function Card({ card, open, onToggle }) {
  const id = `card-${card.title.replace(/\W+/g, '-').toLowerCase()}`;
  const place = card.location || card.company;
  return (
    <li className={open ? 'desk-card is-open' : 'desk-card'}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
      >
        {card.projectImage ? (
          <img
            src={card.projectImage}
            alt=""
            loading="lazy"
            width="72"
            height="54"
          />
        ) : null}
        <span>
          <strong>{card.title}</strong>
          <small>
            {[card.note || place, card.date].filter(Boolean).join(' · ')}
          </small>
        </span>
      </button>
      <div id={id} className="desk-card__more" hidden={!open}>
        <p>{card.description}</p>
        {card.volume ? <p className="desk-dim">{card.volume}</p> : null}
        {card.note && place ? <p className="desk-dim">{place}</p> : null}
        {card.url && !isPrivate(card) ? (
          <a href={card.url} target="_blank" rel="noreferrer">
            {card.category === 'lab' || card.category === 'tools'
              ? openLabel(card.url)
              : 'Open'}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </li>
  );
}

function Panel({ station, picked, onPick, onGo, onClose }) {
  const before = neighbour(station.id, -1);
  const after = neighbour(station.id, 1);
  const heading = useRef();
  const body = useRef();
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    body.current?.scrollTo(0, 0);
  }, [station]);
  return (
    <aside
      className="desk-panel"
      style={{ '--hue': station.color }}
      aria-labelledby="desk-panel-name"
    >
      <header>
        <div>
          <h2 id="desk-panel-name" ref={heading} tabIndex={-1}>
            {station.name}
          </h2>
          <p>{station.line}</p>
        </div>
        <button
          type="button"
          className="desk-round"
          onClick={onClose}
          aria-label="Back to the whole desk"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div className="desk-panel__body" ref={body}>
        {station.sections.map((id) => (
          <section key={id}>
            {station.sections.length > 1 ? <h3>{SECTION_NAMES[id]}</h3> : null}
            <ul>
              {cardsOf[id].map((card) => (
                <Card
                  key={card.title}
                  card={card}
                  open={picked === card}
                  onToggle={() => onPick(picked === card ? null : card)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <nav aria-label="Neighbouring stations">
        <button
          type="button"
          onClick={() => onGo(before.id)}
          style={{ '--to': before.color }}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          {before.name}
        </button>
        <button
          type="button"
          onClick={() => onGo(after.id)}
          style={{ '--to': after.color }}
        >
          {after.name}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </nav>
    </aside>
  );
}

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
  const [active, setActive] = useState(fromHash);
  const [hovered, setHovered] = useState(null);
  const [picked, setPicked] = useState(() => firstPick(fromHash()));
  const [day, setDay] = useState(
    () => new URLSearchParams(window.location.search).get('look') === 'day'
  );
  const [flat, setFlat] = useState(() => !canDraw());
  const [ready, setReady] = useState(flat);
  const labels = useRef({});
  const [w, h] = useWindow();
  const station = stationOf(active);

  const go = useCallback((id) => {
    setPicked(firstPick(id));
    setHovered(null);
    setActive(id);
    const url = id
      ? `#${id}`
      : window.location.pathname + window.location.search;
    if (id !== fromHash()) window.history.pushState(null, '', url);
  }, []);

  useEffect(() => {
    const back = () => {
      setPicked(firstPick(fromHash()));
      setActive(fromHash());
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  useEffect(() => {
    const key = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') go(null);
      if (e.key === 'ArrowRight') go(neighbour(active, 1).id);
      if (e.key === 'ArrowLeft') go(neighbour(active, -1).id);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [active, go]);

  useEffect(() => {
    document.documentElement.classList.toggle('desk-day', day);
  }, [day]);

  const narrow = w < 820;
  const panel = useMemo(() => {
    if (!active) return { x: 0, y: 0 };
    return narrow ? { x: 0, y: h * 0.56 } : { x: 440, y: 0 };
  }, [active, narrow, h]);

  const className = [
    'desk',
    active && 'is-reading',
    ready && 'is-ready',
    flat && 'is-flat',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <main className={className}>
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
                cards={cardsOf}
                active={active}
                hovered={hovered}
                picked={picked}
                panel={panel}
                labels={labels}
                day={day}
                onDay={() => setDay((d) => !d)}
                onHover={setHovered}
                onPick={go}
                onMiss={() => {}}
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
        <Panel
          station={station}
          picked={picked}
          onPick={setPicked}
          onGo={go}
          onClose={() => go(null)}
        />
      ) : null}

      {active || flat ? null : (
        <p className="desk-hint">Drag to look along the desk</p>
      )}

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
