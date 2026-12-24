// The background scenes the site can show behind the page, and which one a visitor gets. Each entry is loaded
// only when it is picked, so a scene nobody chose costs nothing. To add one, write a component that takes the
// props described in docs/scenes.md, put it in this folder, and add a line below.
//
//   id:        the name in ?scene=<id> and in localStorage; lower case, no spaces
//   label:     what the picker calls it
//   play:      the play button's label, [dark mode, light mode]
//   load:      () => import('./File.jsx'), whose default export is the scene component
//   credit:    who made a borrowed model, when its licence asks for a visible credit (SceneCredit.jsx)
//   usesLock:  true if the scene has a beam the lock button holds; other scenes hide that button
//   ownsShift: true if the scene plays its own light/dark transition and calls onShiftDone when it ends;
//              otherwise the canvas eases the background across and ends the switch itself

export const SCENES = [
  {
    id: 'prism',
    label: 'Prism',
    play: ['Play with prism', 'Play with bubbles'],
    load: () => import('./PrismScene.jsx'),
    ownsShift: true,
    usesLock: true,
  },
  {
    id: 'robot',
    label: 'Robot',
    play: ['Play with the robot', 'Play with the robot'],
    load: () => import('./Robot.jsx'),
    credit: {
      title: 'NEXBOT',
      author: 'aximoris',
      url: 'https://community.spline.design/file/615b9422-9985-43f6-8593-d7d7bc3b0be1',
      licence: 'CC BY 4.0',
      licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      changes: 'adapted',
    },
  },
];

export const DEFAULT_SCENE = 'prism';
export const SCENE_KEY = 'pc-scene'; // localStorage
export const SCENE_PARAM = 'scene'; // ?scene=robot

export const sceneById = (id) =>
  SCENES.find((s) => s.id === id) ?? SCENES.find((s) => s.id === DEFAULT_SCENE);

export const isScene = (id) =>
  typeof id === 'string' && SCENES.some((s) => s.id === id);

/** The scene to show: a valid ?scene= wins, then the remembered choice, then the default. */
export const pickScene = ({ param = null, stored = null } = {}) => {
  const fromUrl = typeof param === 'string' ? param.trim().toLowerCase() : '';
  if (isScene(fromUrl)) return fromUrl;
  if (isScene(stored)) return stored;
  return DEFAULT_SCENE;
};

/** The scene after `id` in the list, wrapping round: what the picker's button moves to. */
export const nextScene = (id) => {
  const i = SCENES.findIndex((s) => s.id === id);
  return SCENES[(i + 1) % SCENES.length].id;
};

/** The search string with ?scene= set to `id`, or removed when `id` is the default. Other params are kept. */
export const searchWithScene = (search, id) => {
  const params = new URLSearchParams(search);
  if (id === DEFAULT_SCENE) params.delete(SCENE_PARAM);
  else params.set(SCENE_PARAM, id);
  const s = params.toString();
  return s ? `?${s}` : '';
};

// Started loads are shared, so the scene's code can be fetched alongside the canvas's rather than after it
const loading = new Map();
export const preloadScene = (id) => {
  const entry = sceneById(id);
  if (!loading.has(entry.id)) {
    const p = entry.load();
    // a failed download (offline for a moment) is tried again next time rather than remembered
    p.catch(() => loading.delete(entry.id));
    loading.set(entry.id, p);
  }
  return loading.get(entry.id);
};
