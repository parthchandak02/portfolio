import { startTransition, useCallback, useEffect, useState } from 'react';
import {
  pickScene,
  preloadScene,
  searchWithScene,
  SCENE_KEY,
  SCENE_PARAM,
} from '../scenes';

// Storage can be blocked (private windows, some embeds): then the choice just isn't remembered
const readStored = () => {
  try {
    return window.localStorage.getItem(SCENE_KEY);
  } catch (e) {
    return null;
  }
};
const store = (id) => {
  try {
    window.localStorage.setItem(SCENE_KEY, id);
  } catch (e) {
    // ignore
  }
};

const fromLocation = () =>
  pickScene({
    param: new URLSearchParams(window.location.search).get(SCENE_PARAM),
    stored: readStored(),
  });

/**
 * Which background scene is showing (see src/scenes). ?scene=<id> picks one for this link and is remembered;
 * otherwise the last one picked; otherwise the prism. Its code starts loading at once, beside the canvas's.
 * `setScene` swaps without a reload: the new scene's code loads while the old one keeps drawing.
 */
const useScene = () => {
  const [scene, setSceneState] = useState(() => {
    const id = fromLocation();
    preloadScene(id);
    return id;
  });

  // A ?scene= link is remembered, so the next visit opens on the same scene
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get(SCENE_PARAM))
      store(scene);
    // once, on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setScene = useCallback((id) => {
    const chosen = pickScene({ param: id });
    store(chosen);
    // keep a ?scene= already in the address in step, so a shared or reloaded link shows the same scene
    if (new URLSearchParams(window.location.search).has(SCENE_PARAM)) {
      const { pathname, hash } = window.location;
      window.history.replaceState(
        window.history.state,
        '',
        `${pathname}${searchWithScene(window.location.search, chosen)}${hash}`
      );
    }
    preloadScene(chosen).then(
      () => startTransition(() => setSceneState(chosen)),
      () => {} // a failed download leaves the current scene up
    );
  }, []);

  return { scene, setScene };
};

export default useScene;
