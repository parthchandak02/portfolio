import {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useState,
  useMemo,
} from 'react';
import './styles.css';
import Layout from './components/Layout';
// GlassNavigation removed - replaced with white space placeholder
import LightToggle from './components/LightToggle';
import LockToggle from './components/LockToggle';
import PlayModeToggle from './components/PlayModeToggle';
import ScenePicker from './components/ScenePicker';
import Timeline from './components/Timeline';
import BandBar from './components/BandBar';
import ContactButton from './components/ContactButton';
import UITypewriter from './components/UITypewriter';
import useLightMode from './hooks/useLightMode';
import { applyColorMode } from './hooks/colorMode';
import { switchMode } from './hooks/modeShift';
import useGlobalMouse from './hooks/useGlobalMouse';
import useScene from './hooks/useScene';
import { sceneById } from './scenes';
import useScrollHighlight, {
  scrollCardToLine,
} from './hooks/useScrollHighlight';
import { timelineData } from './data/timelineData';
import { bandForSection } from './data/spectrum';
import { TypewriterHighlightProvider } from './contexts/TypewriterHighlightContext';
import ScrollTypewriterController from './components/ScrollTypewriterController';
import Spectrograph from './components/Spectrograph';
import { GLASS } from './glass/settings';

// three.js is most of the download, so the scene loads on its own and the text doesn't wait for it
const Canvas3D = lazy(() => import('./components/Canvas3D'));
// The glass's tuning panel, only with ?glass=tune (see docs/liquid-glass.md)
const GlassTuner = lazy(() => import('./glass/GlassTuner'));

const VISITED_KEY = 'pc-has-visited';

// First visit opens play mode; later visits open the record. Storage can be blocked, so default to play.
const isReturningVisitor = () => {
  try {
    return window.localStorage.getItem(VISITED_KEY) === '1';
  } catch (e) {
    return false;
  }
};

const markVisited = () => {
  try {
    window.localStorage.setItem(VISITED_KEY, '1');
  } catch (e) {
    // ignore: the visit just isn't remembered
  }
};

/**
 * Main App component - Clean, modular structure following React 2024 best practices
 *
 * Features:
 * - Modular component structure
 * - Separation of concerns (UI, 3D, logic)
 * - Custom hooks for state management
 * - CSS modules for styling
 * - Reusable components
 * - Light beam lock/unlock functionality
 * - Responsive sidebar layout with timeline filters and social links
 * - Fast typewriter effect in UI layer
 */
export default function App() {
  const { lightMode, toggleLightMode } = useLightMode();
  // Single source of truth for all mouse state
  const { isLocked, toggleLock, viewportPosition } = useGlobalMouse();
  // Which background scene is up: the prism, or another from src/scenes (?scene=robot, or the picker)
  const { scene, setScene } = useScene();

  // Play mode state - toggle between interactive mode and resume reading mode.
  // First visit: play mode. Returning visitors, and anyone arriving on a #section link, get the record.
  const [isPlayMode, setIsPlayMode] = useState(
    () => !isReturningVisitor() && !window.location.hash
  );
  const togglePlayMode = () => {
    const newPlayMode = !isPlayMode;
    setIsPlayMode(newPlayMode);
    // The playground and the way back both start from the top of the page
    document.querySelector('.main-content-scroll')?.scrollTo({ top: 0 });

    if (newPlayMode) {
      // Entering play mode: automatically unlock the light beam for better UX
      if (isLocked) {
        toggleLock();
      }
    } else {
      // Back to the record: hold the beam, so it drifts on its own and keeps the rainbow lit behind the page
      if (!isLocked) {
        toggleLock();
      }
    }
  };

  // The playground is a true play mode: every drag, by mouse or finger, steers the beam, and only its
  // button leads back. The page's own gestures (scrolling, pull-to-refresh, the bounce at the edge, a long
  // press's menu) are switched off while it is up, so a swipe across the screen never fights the beam.
  useEffect(() => {
    if (!isPlayMode) return undefined;
    const root = document.documentElement;
    root.classList.add('is-playground');
    // One finger steers; two can still pinch to zoom, which some people need to read
    const hold = (e) => {
      if (e.touches.length < 2 && !e.target.closest?.('.play-mode-toggle'))
        e.preventDefault();
    };
    document.addEventListener('touchmove', hold, { passive: false });
    return () => {
      root.classList.remove('is-playground');
      document.removeEventListener('touchmove', hold);
    };
  }, [isPlayMode]);

  // At the very top of the page the play button keeps its label up, so the prism's own screen is easy to find
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const scroller = document.querySelector('.main-content-scroll');
    if (!scroller) return undefined;
    const onScroll = () => setAtTop(scroller.scrollTop < 24);
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  // Get unique categories for filter buttons (excluding 'all')
  const categories = useMemo(() => {
    return [
      ...new Set(
        timelineData.map((item) => item.category?.toLowerCase()).filter(Boolean)
      ),
    ];
  }, []);

  // The record starts with the beam held (drifting on its own, see Scene), matching the toggle at runtime
  useEffect(() => {
    markVisited();
    if (!isPlayMode && !isLocked) {
      toggleLock();
    }
    // Run once on mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // #section links: show the record, then scroll the section into view
  const [hash, setHash] = useState(() => window.location.hash.slice(1));
  useEffect(() => {
    const onHash = () => setHash(window.location.hash.slice(1));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!hash || !(categories.includes(hash) || hash === 'selected')) return;
    if (isPlayMode) {
      togglePlayMode();
      return;
    }
    let cancelled = false;
    const align = () => {
      const target = document.getElementById(hash);
      const scroller = document.querySelector('.main-content-scroll');
      if (!cancelled && target && scroller)
        scrollCardToLine(target, scroller, 'auto');
    };
    requestAnimationFrame(align);
    document.fonts.ready.then(() => {
      if (!cancelled) requestAnimationFrame(align);
    });
    const timer = setTimeout(align, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // togglePlayMode is recreated each render; hash and mode are the real triggers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash, isPlayMode]);

  // The band picked on the spectrograph, lit in the prism's rainbow
  const [focusBand, setFocusBand] = useState(null);

  // Which section and card is in view, for the sticky band bar
  const { visibleCategory, visibleTitle } = useScrollHighlight(
    'all',
    !isPlayMode
  );
  // Once the band bar takes over from the strip, the round buttons step aside; they belong to the top screen
  const handedOver = !isPlayMode && visibleCategory !== 'all';
  // The rainbow lights the band you are reading in the record, or the one picked on the strip above it
  const litBand = handedOver ? bandForSection(visibleCategory) : focusBand;

  // Sync html and body background with light mode to prevent edge bleeding. Only the mode's own classes are
  // touched: the playground and the mode switch keep theirs on the same element. The browser chrome follows.
  useEffect(() => applyColorMode(lightMode), [lightMode]);

  // ?perf turns on a frame recorder for checking the site on a real device (see hooks/perfLog)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('perf'))
      import('./hooks/perfLog').then((m) => m.startPerfLog());
  }, []);

  // The prism shatters into bubbles, or the bubbles collapse into the prism (see hooks/modeShift). The page
  // changes while it is faded out, rendered in slices so the scene keeps its frames.
  const flipMode = () =>
    switchMode(!lightMode, () => {
      applyColorMode(!lightMode);
      startTransition(toggleLightMode);
    });

  return (
    <TypewriterHighlightProvider>
      <ScrollTypewriterController />
      <Layout lightMode={lightMode} darkMode={!lightMode}>
        {/* 3D Canvas Background */}
        <Suspense fallback={null}>
          <Canvas3D
            scene={scene}
            lightMode={lightMode}
            viewportPosition={viewportPosition}
            isLocked={isLocked}
            isPlayMode={isPlayMode}
            focusWave={litBand?.wave ?? null}
            focusHue={litBand?.hue ?? null}
          />
        </Suspense>

        {GLASS.tune && (
          <Suspense fallback={null}>
            <GlassTuner />
          </Suspense>
        )}

        {/* One contact button, always on screen */}
        <ContactButton
          lightMode={lightMode}
          away={isPlayMode}
          reading={handedOver}
        />

        {/* UI Overlay Layer */}
        <div
          className={`layout__ui${handedOver ? ' layout__ui--reading' : ''}${atTop ? ' layout__ui--top' : ''}${isPlayMode ? ' layout__ui--play' : ''}${sceneById(scene).usesLock ? '' : ' layout__ui--nolock'}`}
        >
          {/* Fixed UI Components */}
          <LightToggle lightMode={lightMode} onToggle={flipMode} />
          {sceneById(scene).usesLock && (
            <LockToggle
              isLocked={isLocked}
              onToggle={toggleLock}
              lightMode={lightMode}
            />
          )}
          <PlayModeToggle
            isPlayMode={isPlayMode}
            onToggle={togglePlayMode}
            lightMode={lightMode}
            label={sceneById(scene).play[lightMode ? 1 : 0]}
          />
          <ScenePicker scene={scene} onPick={setScene} />
          {!isPlayMode && (
            <BandBar
              category={visibleCategory}
              title={visibleTitle}
              lightMode={lightMode}
            />
          )}

          {/* Main Content Area - Typewriter always shows, other content conditional */}
          <div className="main-content-scroll">
            {/* Typewriter that always shows regardless of play mode */}
            <UITypewriter lightMode={lightMode} />

            {/* Record spectrograph - visible in both modes */}
            <Spectrograph
              lightMode={lightMode}
              handedOver={handedOver}
              onBand={setFocusBand}
            />

            {/* Resume content - Hidden in play mode */}
            {!isPlayMode && (
              <>
                {/* Empty space container to showcase prism/rainbow effects */}
                {/* Empty space to show the prism and rainbow; shorter on a phone, so Selected work peeks in (styles.css) */}
                <div className="navigation-placeholder" aria-hidden="true" />
                <Timeline
                  data={timelineData}
                  lightMode={lightMode}
                  currentTitle={handedOver ? visibleTitle : null}
                  className="timeline-in-scroll"
                />
              </>
            )}
          </div>
        </div>
      </Layout>
    </TypewriterHighlightProvider>
  );
}
