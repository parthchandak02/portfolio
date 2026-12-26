# Background scenes

The 3D background is swappable. The prism (with soap bubbles in light mode) is the default; a humanoid
robot that watches the pointer is the second. Each scene is one file in `src/scenes/` plus one line in
`src/scenes/index.js`. Read [3d-debugging.md](3d-debugging.md) before writing shaders for one.

## Picking a scene

- **Link:** `/classic/?scene=robot` (any id from the registry). The choice is remembered in `localStorage` under
  `pc-scene`, so the next visit opens on it. An unknown id falls back to the remembered one, then the prism.
- **Picker:** the round button under the spectrograph's chevron (bottom-right corner on a phone) steps to the
  next scene, without a reload. Its icon is the scene it leads to: a robot while the prism is up, a prism while the
  robot is. It hides while reading and in the playground, like its neighbours.
- **Code:** `useScene()` (`src/hooks/useScene.js`) returns `{ scene, setScene }`. `App.jsx` passes `scene` to
  `Canvas3D` and renders `ScenePicker`.

Each scene's code loads on its own the first time it is picked (the picker starts the download on hover), and
the old scene keeps drawing until the new one is ready. The loading screen waits for the chosen scene's first
frames (`scene-ready`).

## The registry: `src/scenes/index.js`

```js
{
  id: 'robot',                       // ?scene=robot, and the value stored under pc-scene
  label: 'Robot',                    // what the picker calls it
  play: ['Play with the robot', 'Play with the robot'], // the play button's label, [dark, light]
  load: () => import('./Robot.jsx'), // default export: the scene component
  ownsShift: false,                  // see "The light/dark switch" below
  credit: { title, author, url, licence, licenceUrl, changes }, // only for a borrowed model, see below
  usesLock: false,                   // true only if the lock button means something here (the prism's beam)
}
```

Give the picker an icon for it in `ICONS` in `src/components/ScenePicker.jsx` (any `lucide-react` icon); a
scene without one gets a generic shapes icon. The play button's icons for a scene are in `SCENE_ICONS` in
`src/components/PlayModeToggle.jsx`.

### Borrowed models

Check the licence allows a public site before using someone's model. If it asks for a credit (CC BY does), fill in
`credit`: `SceneCredit` then shows it at the end of the page and at the foot of the playground while that scene is up.
The robot is NEXBOT by aximoris (CC BY 4.0); [scripts/robot/README.md](../scripts/robot/README.md) says how its file
was made.

## The contract: props every scene receives

The scene renders inside the shared `<Canvas>` (`src/components/Canvas3D.jsx`), which keeps for every scene:
the orthographic camera (`zoom` 60, so 1 scene unit is 60 CSS px, looking down -z from z = 100), the canvas's
fixed device pixel ratio (`src/hooks/quality.js`), Bloom (threshold 1: colours above 1 glow) and the colour
grade, the shader warm-up, the loading screen's signal, the strip's swarm of light, and the page's background
colour.

| Prop | Type | Meaning |
| --- | --- | --- |
| `lightMode` | boolean | The page's mode. Mid-switch it flips while the page is faded out. |
| `viewportPosition` | `{ x, y }`, -1..1, y up | The pointer, frozen while the lock button is on (the prism's beam uses this). Re-renders the scene on every move. |
| `isLocked` | boolean | The lock button: hold the toy still. |
| `isPlayMode` | boolean | The playground is open (only the toy and the way back are on screen). |
| `focusWave` | number or null | Nanometres of the band being read or picked on the strip (the prism lights it in its rainbow). |
| `focusHue` | CSS colour or null | That band's colour, for tinting. |
| `shift` | `null`, `'shatter'` (to light) or `'vortex'` (to dark) | A light/dark switch is playing. Set the moment the button is pressed, before `lightMode` flips. |
| `onShiftDone` | function | Call once your switch is over, if the scene `ownsShift`. |

For a character that should keep watching even when the beam is locked, and without a React render per mouse
move, read the live pointer instead: `const pointer = usePointer()` from `src/scenes/pointer.js` gives
`{ x, y, seen, touch, at, downAt }` in window CSS px, updated by listeners; read it inside `useFrame`.
`toScene(x, y, width, height)` in `src/scenes/robotMotion.js` turns it into scene units.

## The light/dark switch

`src/hooks/modeShift.js` runs it: it fades the page out, flips the mode, and fades it back in 0.6 to 1 s later.
The scene hears of it through `shift`. A switch only ends when `endShift()` runs; until then the next press is
ignored, so a scene must never leave one hanging.

- `ownsShift: true` (the prism): the scene plays its own transition and calls `onShiftDone()` at the end.
  It also draws its own background (`<color attach="background">`).
- `ownsShift` left out (the robot, and any new scene): the canvas eases the background between the two
  page colours and ends the switch itself after a second. Ease your own materials towards `lightMode`
  over about half a second (the robot lerps one `uLight` uniform and its lights).

If the visitor swaps scenes mid-switch, the canvas ends the switch itself.

## Adding a scene (porting an R3F example)

1. Copy the example's scene contents (not its `<Canvas>`) into `src/scenes/MyScene.jsx`, default-exporting a
   component that takes the props above. Drop its own camera, `OrbitControls`, `<Environment>` downloads and
   post-processing; the shared canvas has them or doesn't want them. Bring your own lights.
2. Swap `state.pointer`/`useThree().pointer` (only updated over the canvas, which ignores pointer events here)
   for `usePointer()`.
3. Place it for both sizes from `useThree().size`: the name and title sit top-centre on a desktop and across
   the top third on a phone, so keep the subject in the lower 60% (see `layout()` in `robotMotion.js`).
4. Keep the site's identity: the spectrum is its highlight, so give the scene a rainbow element. The robot is the
   exception: Parth asked for it plain, with no rainbow on it.
5. Make it cheap on phones (`isPhone` from `src/hooks/quality.js`: fewer segments, no extra render targets),
   honour `prefers-reduced-motion` (no idle drift or bobbing), and check every shader against the table in
   [3d-debugging.md](3d-debugging.md).
6. Add the registry line and a picker icon, then `npm test`, `npm run build`, and look at it at 1440 x 900 and
   390 x 844 in both modes, switching modes and scenes back and forth (`?scene=<id>`).

## Files

| Path | Role |
| --- | --- |
| `src/scenes/index.js` | `SCENES`, `DEFAULT_SCENE`, `pickScene`, `nextScene`, `preloadScene` |
| `src/scenes/PrismScene.jsx` | The prism, bubbles and their switch (`Scene`, `Bubbles`, `ModeShift`) |
| `src/scenes/Robot.jsx`, `robotMotion.js` | The robot, and its joints and testable maths |
| `public/gltf/nexbot.glb`, `scripts/robot/` | The robot's model, and how it was made |
| `src/components/SceneCredit.jsx`, `.css` | The credit for a borrowed model |
| `src/scenes/pointer.js` | `usePointer()`, the live pointer |
| `src/hooks/useScene.js` | URL and storage, `setScene` |
| `src/components/ScenePicker.jsx`, `.css` | The round button |
| `test/scenes.test.js` | Registry, choice and robot maths |
