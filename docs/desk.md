# The desk

The home page: a 3D desk where each object is a section of the site. The earlier site, with the prism, is kept at
`/classic` (`src/pages/classic.astro`, not listed in search). `/desk`, where the desk was drafted, leads to `/`, and
links to the earlier site's sections (`/#education`) open the object that holds them (`placeOf` in `items.js`). Links
with `?scene=` or `?glass=` go on to `/classic`.

## How it fits together

| Part                                                                                     | Where                                                           |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Stations: which object shows which sections, colours, what the camera must keep in sight | `src/desk/stations.js`                                          |
| The items of each station, their order and their addresses                               | `src/desk/items.js`                                             |
| What each object does while you are with it                                              | `src/desk/stages/` (one file per object; `runs.jsx` holds two)  |
| The scene, camera travel, dragging                                                       | `src/desk/World.jsx`                                            |
| Loading the model, and `pivot` for parts that move                                       | `src/desk/model.js`, `baked.js`                                 |
| The road, a ride's shadow and its headlights                                             | `src/desk/light.js`                                             |
| Screens that change picture in strokes or blocks                                         | `src/desk/swap.js`                                              |
| What the panel says about each card                                                      | `src/desk/words.js`                                             |
| Pictures and words painted on the objects                                                | `src/desk/screens.js`, `icons.js`, `captions.js`                |
| The loading screen, and every download                                                   | `src/desk/boot.js` (lines in `outline/`, sizes in `files.json`) |
| Names, menu and the glass reader                                                         | `src/desk/DeskApp.jsx`, `Reader.jsx`, `Contact.jsx`, `desk.css` |
| The row of sections on a phone                                                           | `src/desk/Dock.jsx`                                             |
| The model and its light                                                                  | `scripts/desk/`, output in `public/desk/`                       |

- **The split.** The object shows the thing (a picture, a page, a printed model); the reader beside it, or under
  it on a phone, has the words for that one item. Both follow one `index`, so the scrubber, a drag or wheel on the
  scene, the arrow keys and a press on the object all do the same.
- **Nothing cut off.** Each station names a box in `stations.js`; `fit` works out the camera's distance so that
  the whole box shows in what the reader leaves free. A stage whose parts move outside its box needs a bigger box.
- **Glass.** The panel is clear, with a breath of the station's colour and a thin chrome rim. Parth chose glass over a paper and a gadget
  look in December 2026, and later turned down the bright mark and moving colour it first had.
- **Dark blue and purple.** Parth's choice (December 2026), with the logo's own colours: the sky behind the desk runs from
  `--desk-bg` to `--desk-bg-2` in `desk.css` (the 3D canvas is see-through), the sections' colours in `stations.js` stay
  between blue and orchid, and the room's light puts violet on the wood and the mat (`VIOLET` in `model.js`) without a
  new bake. The things on the desk keep their own colours.
- **Liquid chrome.** The logo's look, used small on the cards at Parth's wish: each section's sign bent from a rod
  (`chrome.js`, made by `scripts/desk/chrome`: `lines.mjs`, then `chrome.py`), the ring round a link, the thin rim of the
  panel and the mark on the line. The finish varies by section. Its reflections move only when the reader steps on.
- **Left and right.** One line of controls: a fine line with a mark over the part you are on, between two arrows. At
  either end the arrow goes on to the next section, so one button walks through the whole desk. The panel
  is always as tall as the section's longest item (`reader__room`), so the arrows stay under the pointer.
- **Which project goes where.** Software is on the laptop, physical builds on the 3D printer, desk devices and pieces
  driven by readings of the world (`SIGNALS` in `captions.js`) on the microcontroller, and the rest of the Lab on the
  drawing tablet. A new tool goes to the laptop and a new Lab piece to the tablet unless `SIGNALS` or `MOVED` names it.
  `MOVED` puts single cards with another object: peer review with the papers, a working tool from the Lab on the laptop.
- **Said once.** The reader has the words, so an object doesn't repeat them (Parth, December 2026: the laptop showed a
  project's name in too many places). What is left is what the real thing has printed on it: a newspaper's headline, a
  paper's title, the plate on the trophy, "Speaker" or "Judge" on a pass.
- **One card, four parts.** Every item has a plain name, its link (one round button in a chrome ring, always at
  the top right), one line of when and where, and one short sentence (`words.js`, with its limits; a private tool has a
  lock instead of a link). Parth found the full descriptions too long, uneven and hard to understand (December 2026).
  The full title of a paper or a press piece is on the object, and all full texts are at `/classic`.
- **When.** Every date is drawn by one component (`When` in `Reader.jsx`), always first on its line and in the section's
  colour: a year, or two years with a line between them, ending in "Now" if it goes on. `spanOf` in `dates.js` reads it
  from the card's `date`. The list has the same dates on the right. After the date comes who it was for; a project of
  one's own says "Live site", "GitHub" or "Private" there.
- **The laptop** types a project's name on its own keys, the line clears, and the project fills the screen: its picture,
  or its icon drawn line by line (`codeScreen` in `screens.js`). `TYPED` in `captions.js` has short names for long
  titles. Parth turned down keys that turned into a pad of pastel icon tiles (December 2026).
- **No glows.** Parth turned down the prism, the rainbow, glowing rings and lines of light between objects (December 2026) as not in keeping with the site. Things move the way the real thing would: a wire, a pen, a speaker, a page.
- **Rides.** Each employer has its own vehicle on the road (`RIDES` in `captions.js`): a robotaxi for Zoox, a Tesla
  Semi for Tesla and an expandable shelter on a trailer for BERG. A school has none: its logo floats there by itself,
  with no cloud (Parth's choice). A ride drives on and fades, and only then the next drives in behind it
  (`stages/Road.jsx`). Each fades as one picture (`fader` in `model.js`), so its inside never shows. Parth found the
  earlier change in fine grain, where one turned into the other, weird (December 2026).
- **A floating logo** is a solid shape: `trace.js` finds the outline of its picture and `logo.js` gives it thickness. It
  used to be a stack of flat cut-outs, which flickered through each other as it swayed. It faces the visitor and fades
  in as it rises, once the ride has gone. Parth disliked logos that spun and grew (December 2026), and the road signs
  that did so are gone: the ride and the card already say who and when.
- **The Semi's tractor** is a model by Oleksii Rozumnyi under CC BY 4.0, reduced (`scripts/desk/source/README.md`).
  The credit in the Tesla item must stay. Its trailer is ours.
- **The shelter** (`scripts/desk/hauliers.py`) follows the maker's photos and measurements. When it stops, or at a tap,
  the lids lift and the sides come out under them.
- **Each interaction is what the thing would do.** Parth's measure is the 3D printer, which prints what you pick (December
  2026). Nothing is laid out beside an object just to be chosen from: they turned down a fan of loose photos under the
  frame and a wall of medals over the trophy.
- **The newspaper** holds the press, the microphone the talks and judging. The paper comes up off the desk and opens to a
  spread for each piece (`stages/Newspaper.jsx`); each leaf that turns is printed on both sides. The
  words on it are only what the card says: no made-up article text.
- **The photo frame** is picked up, and its photos slide through it (`photoStrip`), following a finger that drags.
- **Medals** are tossed into the cup the first time and stay there. The one you are reading comes up, and the plate on
  the trophy names it (`MEDALS` in `captions.js`).
- **Labels.** An item doesn't repeat its category; the list heads each group instead.
- **The robotaxi** (`scripts/desk/robotaxi.py`) is measured from photographs: each panel is an outline in the pixels of
  a side view, wrapped round one body curve. Its windows are holes, so the bake lights the cabin, and the site hangs
  real see-through glass (`glass_*`) in them. The doors are their own objects: they open when it stops, or at a tap.
- **On a phone** one row at the bottom holds all the sections, on the desk and in the reader (`Dock.jsx`). A tap opens
  one; a finger that slides along it raises the icons, and the camera looks at each object in turn (`glanceOf`), with its
  name in large words above (`Look`). Parth turned down a grid of coloured tiles that covered half the page, and tabs
  that ran off the edge (December 2026). The reader answers a sideways swipe (next, last) and a pull down on its top
  (close). `tall` in `stations.js` gives a station a closer view there. Tilting looks round the object where the browser
  gives the tilt without asking for permission, so not on an iPhone.
- **Loading.** `boot.js` runs before React and starts every download at once. Its percentage is honest: 92 points are
  bytes received, counted against the sizes known at build time, and the last 8 are steps that have happened (`step`).
  The desk draws itself in lines as far as the count has got, under the site's own camera, so the lamp then lights the
  real thing exactly where it was drawn. The lines give way round a finger, and a thing that is tapped opens first. A
  file that fails is tried three times, then there is a button. The light of the other look (day) comes after the desk is
  up. Files are asked for with their hash, so a second visit takes them from the browser's cache.
- **Lights on.** The desk starts dark and light spreads out from the lamp (`reach` in `baked.js`). Night and day change
  the same way.
- The content is the site's own cards (`src/content/cards/`, `src/data/lab.js`). A new card appears on the desk
  by itself. A new card shows its title and first sentence until it has an entry in `words.js`. A new tool gets a general icon
  until it has one in `icons.js`; a new project needs a print, and a new
  employer a ride and a new award a short name, in `captions.js`. A new section must be added to a station. `test/desk.test.js` checks these.
- `/#build` opens a station and `/#code/tandem` an item. `?look=day` opens in daylight. The lamp
  switches between night and day.
- Everything but the fonts loads from this site. No 3D service, key or outside script is involved.
- With no WebGL the menu and the reader still work, and with reduced motion things change without moving.

## Changing the model

The desk is modelled in Python with Blender, so it can be rebuilt from text. It needs Python 3.13:

```sh
python3 -m venv /tmp/bl && /tmp/bl/bin/pip install bpy==5.3.1 pillow
cd scripts/desk
/tmp/bl/bin/python still.py night /tmp/look.png            # a quick picture, about 15 s
mkdir -p /tmp/bake
/tmp/bl/bin/python bake.py model /tmp/bake
/tmp/bl/bin/python bake.py night /tmp/bake 2048 20         # about 5 minutes each on 4 cores
/tmp/bl/bin/python bake.py day /tmp/bake 2048 20
cd ../.. && node scripts/desk/pack.mjs /tmp/bake
npx @gltf-transform/cli@4.5.1 meshopt /tmp/bake/desk.glb public/desk/desk.glb
node scripts/desk/ship.mjs                                 # sizes and hashes, after any change in public/desk
mkdir -p /tmp/lines                                        # the lines of the loading screen
NODE_PATH=$(npm root -g) node scripts/desk/outline.mjs /tmp/lines
/tmp/bl/bin/python scripts/desk/outline.py /tmp/lines
```

`outline.mjs` needs Playwright, and the Python packages numpy, scipy and scikit-image. Run it as well when the overview
in `stations.js` changes, since the lines are what that camera sees.

Anything that moves about must be its own object in `models.py`. If it leaves its place, list it in `MOVES` in
`bake.py` too, so that the desk doesn't keep its shadow.

Bake the model and both looks together: the pictures only fit the model they were unwrapped with.

A model made elsewhere (Spline, Sketchfab, a scan) can join the desk as a GLB: import it in `models.py`, give it
one of the materials there, and it is lit and packed with everything else. Check its licence first.
