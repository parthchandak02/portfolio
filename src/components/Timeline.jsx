import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import CardDetail from './CardDetail';
import CompanyCard from './CompanyCard';
import LabShowcase from './LabShowcase';
import CardTile, { isTile } from './CardTile';
import FeatureCard, { PortfolioDoor } from './FeatureCards';
import TileGrid from './TileGrid';
import { useTypewriterHighlight } from '../contexts/TypewriterHighlightContext';
import { categoryOrder, timelineDataByCategory } from '../data/timelineData';
import { sectionOf } from '../data/sections';
import { FEATURED } from '../data/featured';
import SelectedMark from './SelectedMark';
import { bandForSection, newestFirst, spectrumBands } from '../data/spectrum';
import { DISCLOSE_MS } from './disclosure';
import './Timeline.css';

// A section's visible title, where its band holds groups of different kinds (see data/sections.js)
const headingOf = (item) => sectionOf(item.category?.toLowerCase())?.heading;

const GroupHead = ({ heading }) =>
  heading ? (
    <div className="timeline__group-head">
      <h3 className="timeline__group-title">{heading.title}</h3>
      <p className="timeline__group-line">{heading.line}</p>
    </div>
  ) : null;

const Timeline = ({
  data = [],
  className = '',
  showFilters = false, // Now controlled by parent
  activeFilters = [], // Now receives array of active filters instead of single activeFilter
  lightMode = false,
  currentTitle = null, // the card whose line is lit on the band bar
  ...props
}) => {
  const { getCurrentHighlights } = useTypewriterHighlight();
  const highlights = getCurrentHighlights();

  // Projects done inside a role (they name it as their parent) show in that role's card, not on their own
  const childrenOf = useMemo(() => {
    const out = {};
    data.forEach((item) => {
      if (item.parent) (out[item.parent] ||= []).push(item);
    });
    return out;
  }, [data]);

  // Filter data based on active filters
  const filteredData = useMemo(() => {
    const own = data.filter((item) => !item.parent);
    if (activeFilters.length === 0) return own;
    // Show items that match any of the active filters
    return own.filter((item) =>
      activeFilters.includes(item.category?.toLowerCase())
    );
  }, [data, activeFilters]);

  // Cards follow the bands of the spectrograph (Career, Patent, Research, ...), so a band's cards sit together.
  // Inside a band, newest first by start date; ties put the longer or ongoing one first.
  const bandIndex = (item) => {
    const band = bandForSection(item.category?.toLowerCase());
    return band ? spectrumBands.indexOf(band) : spectrumBands.length;
  };
  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      if (activeFilters.length === 0) {
        const byBand = bandIndex(a) - bandIndex(b);
        if (byBand) return byBand;
        const byCategory =
          categoryOrder.indexOf(a.category?.toLowerCase()) -
          categoryOrder.indexOf(b.category?.toLowerCase());
        // A band's headed groups (Tools, Lab, Engineering) keep their section order
        if (headingOf(a) || headingOf(b)) {
          if (byCategory) return byCategory;
        }
      }
      return newestFirst(a.date, b.date);
    });
  }, [filteredData, activeFilters]);

  // Long sections open on a few of their cards (preview in data/sections.js); "Show all" brings in the rest, which
  // condense into their places. Jumping to a card that isn't showing yet (from the band bar) opens its section.
  const [shownAll, setShownAll] = useState({});
  const showAll = (id) => setShownAll((s) => ({ ...s, [id]: true }));
  const previewOf = (item) => sectionOf(item.category?.toLowerCase())?.preview;
  const isShown = (item) => {
    const preview = previewOf(item);
    return (
      !preview ||
      shownAll[item.category?.toLowerCase()] ||
      preview.includes(item.title)
    );
  };
  // Cards that came in with "Show all" condense into place (see Timeline.css)
  const revealed = (item) =>
    previewOf(item) && !previewOf(item).includes(item.title) ? '' : undefined;
  useEffect(() => {
    const onShow = (e) => {
      const card = data.find((c) => c.title === e.detail);
      if (card && previewOf(card)) showAll(card.category.toLowerCase());
    };
    window.addEventListener('pc-show-card', onShow);
    return () => window.removeEventListener('pc-show-card', onShow);
  }, [data]);
  const showAllButton = (id, hidden) =>
    hidden > 0 && (
      <button
        type="button"
        className={`timeline__more ${lightMode ? 'timeline__more--light' : 'timeline__more--dark'}`}
        onClick={() => showAll(id)}
      >
        Show all{' '}
        {sortedData.filter((c) => c.category?.toLowerCase() === id).length}{' '}
        {sectionOf(id).noun}
      </button>
    );

  // The Lab renders as one card of tiles, in the place of its first item
  const labItems = sortedData.filter((item) => item.category === 'lab');
  const firstLabIndex = sortedData.findIndex((item) => item.category === 'lab');

  // Everything but jobs and degrees shows as glass tiles, a band's run of them sharing one grid
  // An opened tile stays as it is and its details open in a row under it (see TileGrid); Escape closes them.
  // Opening another while one is open first closes that one fully, then opens the next (nextTile waits meanwhile).
  const [openTile, setOpenTile] = useState(null);
  const [nextTile, setNextTile] = useState(null);
  const waiting = useRef(null);
  const closeTile = () => {
    clearTimeout(waiting.current);
    setNextTile(null);
    setOpenTile(null);
  };
  const openTileNext = (key) => {
    clearTimeout(waiting.current);
    if (openTile || nextTile) {
      setOpenTile(null);
      setNextTile(key);
      waiting.current = setTimeout(
        () => {
          setNextTile(null);
          setOpenTile(key);
        },
        openTile ? DISCLOSE_MS + 80 : DISCLOSE_MS
      );
    } else {
      setOpenTile(key);
    }
  };
  useEffect(() => () => clearTimeout(waiting.current), []);
  useEffect(() => {
    if (!openTile) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeTile();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openTile]);
  const detailFor = (item) => () => (
    <CardDetail item={item} subprojects={childrenOf[item.title]} tab />
  );
  const segments = useMemo(() => {
    const out = [];
    const seen = new Set();
    sortedData.forEach((item, index) => {
      if (item.category === 'lab') {
        if (index === firstLabIndex) out.push({ kind: 'lab', index });
        return;
      }
      // Jobs and degrees: every role at one organisation shares one card, placed where its newest role falls
      if (!isTile(item)) {
        const key = `${item.category}|${item.company || item.title}`;
        if (seen.has(key)) return;
        seen.add(key);
        const roles = sortedData
          .map((it, i) => ({ item: it, index: i }))
          .filter(
            ({ item: it }) =>
              !isTile(it) && `${it.category}|${it.company || it.title}` === key
          );
        out.push({ kind: 'company', key, roles });
        return;
      }
      const prev = out[out.length - 1];
      // Runs follow the bands, so a keynote sitting among press pieces joins their grid
      const band = bandIndex(item);
      if (
        prev &&
        prev.kind === 'tiles' &&
        prev.band === band &&
        headingOf(prev.items[0].item) === headingOf(item)
      )
        prev.items.push({ item, index });
      else out.push({ kind: 'tiles', band, items: [{ item, index }] });
    });
    return out;
  }, [sortedData, firstLabIndex]);

  // Selected work opens the portfolio: the cards marked with a diamond on the strip, each as one large card
  const featured = useMemo(() => {
    const cards = Object.values(timelineDataByCategory).flat();
    return FEATURED.map((f) => {
      const card = cards.find((c) => c.title === f.title);
      return card && { item: card, feature: f };
    }).filter(Boolean);
  }, []);

  const itemAttrs = (item, index) => ({
    style: {
      '--band-hue':
        bandForSection(item.category?.toLowerCase())?.hue || '#ff6b35',
    },
    'data-current': currentTitle === item.title ? 'true' : undefined,
    'data-category': item.category?.toLowerCase() || 'other',
    'data-title': item.title,
    'data-index': index,
    // The section's anchor goes on its first card that is showing
    id:
      sortedData.findIndex(
        (d) => d.category === item.category && isShown(d)
      ) === index
        ? item.category?.toLowerCase()
        : undefined,
  });

  return (
    <div
      className={`timeline ${lightMode ? 'timeline--light' : 'timeline--dark'} ${className}`}
      {...props}
    >
      {/* Timeline content */}
      <div className="timeline__content">
        {/* Timeline line */}
        <div className="timeline__line" />

        {/* Selected work, ahead of the bands. Its tiles say data-category="selected", so jumps to a card
            land on the card in its band, not on its copy here. */}
        {featured.length > 0 && activeFilters.length === 0 && (
          <section
            className="timeline__selected"
            id="selected"
            aria-labelledby="selected-title"
          >
            <div className="timeline__selected-head">
              <h2 id="selected-title" className="timeline__selected-title">
                <SelectedMark on className="timeline__selected-mark" />
                Selected work
              </h2>
              <a className="timeline__skip" href="#portfolio">
                Full portfolio
              </a>
            </div>
            <div
              className={`timeline__tiles timeline__selected-grids lab ${lightMode ? 'lab--light' : 'lab--dark'}`}
            >
              {/* The first pick leads as one wide card; the rest follow in a row under it */}
              {[featured.slice(0, 1), featured.slice(1)].map((group, g) => (
                <TileGrid
                  key={g ? 'rest' : 'lead'}
                  openKey={openTile}
                  holdKey={nextTile}
                  onOpen={openTileNext}
                  onClose={closeTile}
                  entries={group.map(({ item, feature }, column) => ({
                    key: `selected:${item.title}`,
                    attrs: {
                      style: {
                        '--band-hue':
                          bandForSection(item.category)?.hue || '#ff6b35',
                      },
                      'data-current':
                        currentTitle === item.title && !openTile
                          ? 'true'
                          : undefined,
                      'data-category': 'selected',
                      'data-title': item.title,
                    },
                    tile: (toggle, open) => (
                      <FeatureCard
                        feature={feature}
                        hero={g === 0}
                        column={column}
                        open={open}
                        onOpen={toggle}
                      />
                    ),
                    detail: () => (
                      <CardDetail
                        item={item}
                        subprojects={childrenOf[item.title]}
                        tab
                        picture={feature.moment !== 'robot'}
                      />
                    ),
                  }))}
                />
              ))}
            </div>
            <PortfolioDoor lightMode={lightMode} />
          </section>
        )}

        {/* Timeline items */}
        <div className="timeline__items">
          {sortedData.length > 0 ? (
            segments.map((segment) => {
              if (segment.kind === 'lab') {
                return (
                  <div
                    key="lab"
                    className="timeline__item"
                    data-category="lab"
                    data-title="Lab"
                    data-index={segment.index}
                    id="lab"
                  >
                    <GroupHead heading={sectionOf('lab').heading} />
                    <LabShowcase
                      items={labItems.filter(isShown)}
                      revealed={revealed}
                      lightMode={lightMode}
                    />
                    {showAllButton(
                      'lab',
                      labItems.filter((c) => !isShown(c)).length
                    )}
                  </div>
                );
              }
              if (segment.kind === 'tiles') {
                return (
                  <div
                    key={`tiles-${segment.items[0].item.title}`}
                    className={`timeline__tiles lab ${lightMode ? 'lab--light' : 'lab--dark'}`}
                  >
                    <GroupHead heading={headingOf(segment.items[0].item)} />
                    <TileGrid
                      openKey={openTile}
                      holdKey={nextTile}
                      onOpen={openTileNext}
                      onClose={closeTile}
                      entries={segment.items
                        .filter(({ item }) => isShown(item))
                        .map(({ item, index }) => ({
                          key: item.title,
                          attrs: {
                            ...itemAttrs(item, index),
                            'data-revealed': revealed(item),
                          },
                          tile: (toggle, open) => (
                            <CardTile
                              item={item}
                              open={open}
                              highlighted={highlights.timelineCards.includes(
                                item.title
                              )}
                              onOpen={toggle}
                            />
                          ),
                          detail: detailFor(item),
                        }))}
                    />
                    {[
                      ...new Set(
                        segment.items.map(({ item }) =>
                          item.category?.toLowerCase()
                        )
                      ),
                    ].map((id) => (
                      <Fragment key={id}>
                        {showAllButton(
                          id,
                          segment.items.filter(
                            ({ item }) =>
                              item.category?.toLowerCase() === id &&
                              !isShown(item)
                          ).length
                        )}
                      </Fragment>
                    ))}
                  </div>
                );
              }
              const { roles } = segment;
              return (
                <div
                  key={segment.key}
                  className="timeline__company"
                  style={{
                    '--band-hue': bandForSection(roles[0].item.category)?.hue,
                  }}
                >
                  <CompanyCard
                    lightMode={lightMode}
                    childrenOf={childrenOf}
                    roles={roles.map(({ item, index }) => ({
                      item,
                      attrs: itemAttrs(item, index),
                      highlighted: highlights.timelineCards.includes(
                        item.title
                      ),
                    }))}
                  />
                </div>
              );
            })
          ) : (
            <div className="timeline__empty">
              <p>No items found for the selected filters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Timeline;
