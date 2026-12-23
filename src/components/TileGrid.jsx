import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import Disclosure from './Disclosure';
import { everyFrame, glideScroll } from '../glass/frameSync';
import { DISCLOSE_MS } from './disclosure';
import { resolveShownRows, syncShownRows } from './tileGridRows';
import { reducedMotion } from '../hooks/glassMotion';

// How many columns a grid is laid out in right now (its columns follow the width)
const useColumns = (ref) => {
  const [cols, setCols] = useState(1);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return undefined;
    const measure = () => {
      const tracks = getComputedStyle(grid).gridTemplateColumns;
      setCols(Math.max(1, tracks.split(' ').filter(Boolean).length));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(grid);
    return () => ro.disconnect();
  }, [ref]);
  return cols;
};

/**
 * A grid of tiles whose opened tile stays put and is marked as open, while its details open in a full-width panel
 * under the tile's row (see Disclosure). Opening another tile closes the open one fully first (see Timeline), then
 * opens it.
 *
 * entries: [{ key, attrs, tile, detail }]: attrs go on the tile's wrapper, tile renders the tile, detail renders
 * what opens under it. holdKey names a tile waiting to open while another closes: it holds still meanwhile.
 */
const TileGrid = ({ entries, openKey, holdKey = null, onOpen, onClose }) => {
  const grid = useRef(null);
  const cols = useColumns(grid);
  // Each row's details remember the tile key they last showed, so they can close showing it
  const shown = useRef({});
  const laidOut = useRef(cols);
  const {
    shown: nextShown,
    openIndex: at,
    openRow: row,
  } = syncShownRows({
    shown: shown.current,
    entries,
    openKey,
    cols,
    prevCols: laidOut.current,
  });
  laidOut.current = cols;
  shown.current = nextShown;
  const [, settle] = useState(0);
  const openRow = useRef(row);
  openRow.current = row;
  const closed = (r) => {
    if (r === openRow.current) return;
    delete shown.current[r];
    settle((n) => n + 1);
  };

  // While one tile's details close and then another's open, the tile that was clicked holds still on the
  // screen, however the rows around it move; then its details come into view, without moving it off the screen
  const drawers = useRef({});
  const held = at >= 0 ? at : entries.findIndex((e) => e.key === holdKey);
  useLayoutEffect(() => {
    const el =
      held >= 0 && grid.current?.querySelector(`[data-tile="${held}"]`);
    if (!el) return undefined;
    const scroller =
      el.closest('.main-content-scroll') || document.scrollingElement;
    // Where the tile sits in the scrolled content, so the reader's own scrolling is left alone
    const at0 = () => el.getBoundingClientRect().top + scroller.scrollTop;
    let top = at0();
    const end = performance.now() + DISCLOSE_MS * 2 + 80;
    const hold = () => {
      const drift = at0() - top;
      if (Math.abs(drift) > 0.5) {
        scroller.scrollBy({ top: drift, behavior: 'instant' });
        top += drift;
      }
    };
    // Corrected every frame before the glass reads the cards (see glass/frameSync.js), so the tile and its glass
    // never visibly move; and again after layout, for any change that lands later in the frame
    const holding = everyFrame((now) => {
      if (now >= end) return false;
      hold();
      return true;
    });
    const ro = new ResizeObserver(() => {
      if (performance.now() < end) hold();
    });
    [...scroller.children].forEach((c) => ro.observe(c));
    let glide = () => {};
    // Then as much of the details as fits comes into view, but never so much that the tile goes up under the bar
    const reveal = () => {
      const d = drawers.current[row];
      if (!d) return;
      const view = scroller.getBoundingClientRect();
      const below = d.getBoundingClientRect().bottom - (view.bottom - 24);
      const room = el.getBoundingClientRect().top - (view.top + 96);
      const by = Math.min(below, room);
      if (by <= 1) return;
      if (reducedMotion()) scroller.scrollBy({ top: by, behavior: 'auto' });
      else glide = glideScroll(scroller, by);
    };
    const t = at >= 0 && setTimeout(reveal, DISCLOSE_MS + 120);
    const stop = setTimeout(() => ro.disconnect(), end - performance.now());
    return () => {
      holding();
      glide();
      ro.disconnect();
      clearTimeout(t);
      clearTimeout(stop);
    };
  }, [held, at, row]);

  const { byRow } = resolveShownRows(shown.current, entries);
  return (
    <div className="lab__grid tile-grid" ref={grid}>
      {entries.map((e, i) => {
        const r = Math.floor(i / cols);
        const rowEnd = i === Math.min(entries.length - 1, (r + 1) * cols - 1);
        const entry = byRow[r]?.entry ?? null;
        return (
          <Fragment key={e.key}>
            <div
              {...e.attrs}
              data-tile={i}
              className={`timeline__item${i === at ? ' is-open' : ''}`}
            >
              {e.tile(() => (i === at ? onClose() : onOpen(e.key)), i === at)}
            </div>
            {rowEnd && entry && (
              <Disclosure
                open={r === row}
                contentKey={entry.key}
                className="tile-drawer"
                style={{ '--band-hue': entry.attrs.style?.['--band-hue'] }}
                role="region"
                aria-label="Details"
                data-row={r}
                onClosed={() => closed(r)}
              >
                <div
                  className="tile-drawer__inner"
                  ref={(el) => {
                    drawers.current[r] = el;
                  }}
                >
                  {entry.detail()}
                </div>
              </Disclosure>
            )}
          </Fragment>
        );
      })}
    </div>
  );
};

export default TileGrid;
