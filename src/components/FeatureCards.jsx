import { useEffect, useRef } from 'react';
import { reducedMotion } from '../hooks/glassMotion';
import SelectedMark from './SelectedMark';
import { AlarmScene, PatentScene, SeedScene, ZooxScene } from './FeatureArt';
import './FeatureArt.css';
import './FeatureCards.css';

/**
 * One of Selected work's large cards: the same glass as every tile, and the same details below it (see TileGrid).
 * Words, then one small scene that plays while the card is on screen (see FeatureArt). The whole card opens it.
 */
const FeatureCard = ({ feature, open, onOpen, hero = false, column = 0 }) => {
  const card = useRef(null);
  const { moment } = feature;

  // It rises into view the first time it shows; with reduced motion it is simply there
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

  return (
    <div
      ref={card}
      className={`lab-tile fcard fcard--${moment}${hero ? ' fcard--hero' : ''}${open ? ' is-open' : ''}`}
      style={{ '--n': column }}
    >
      <button
        type="button"
        className="fcard__open"
        onClick={onOpen}
        aria-expanded={open}
        aria-label={`${feature.name}, ${feature.kind}. ${open ? 'Close' : 'Show'} the details`}
      />
      <div className="fcard__text">
        <span className="fcard__kind">{feature.kind}</span>
        <h3 className="fcard__name">{feature.name}</h3>
        <p className="fcard__line">{feature.line}</p>
      </div>
      {moment === 'light' && (
        <>
          <ZooxScene />
          <span className="fcard__credit">
            Vehicle adapted from an icon by Cécile Lanza Parker, Noun Project
            (CC BY)
          </span>
        </>
      )}
      {moment === 'robot' && <SeedScene card={card} />}
      {moment === 'audio' && <PatentScene card={card} />}
      {moment === 'alarm' && <AlarmScene />}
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
