# The desk

A draft of a new front page at `/desk`: a 3D desk where each object is a section of the site. It is kept out of
search (`noindex`) and the regular site doesn't link to it.

## How it fits together

| Part | Where |
| --- | --- |
| Stations: which object shows which sections, colours, what the camera must keep in sight | `src/desk/stations.js` |
| The items of each station, their order and their addresses | `src/desk/items.js` |
| What each object does while you are with it | `src/desk/stages/` (one file per object; `runs.jsx` holds two) |
| The scene, camera travel, dragging | `src/desk/World.jsx` |
| Loading the model, and `pivot` for parts that move | `src/desk/model.js`, `baked.js` |
| The road, a ride's shadow and its headlights | `src/desk/light.js` |
| Screens that change picture in strokes or blocks | `src/desk/swap.js` |
| Pictures and words painted on the objects | `src/desk/screens.js`, `icons.js`, `captions.js` |
| Names, menu and the glass reader | `src/desk/DeskApp.jsx`, `Reader.jsx`, `desk.css` |
| The model and its light | `scripts/desk/`, output in `public/desk/` |

- **The split.** The object shows the thing (a picture, a year, a printed model); the reader beside it, or under
  it on a phone, has the words for that one item. Both follow one `index`, so the scrubber, a drag or wheel on the
  scene, the arrow keys and a press on the object all do the same.
- **Nothing cut off.** Each station names a box in `stations.js`; `fit` works out the camera's distance so that
  the whole box shows in what the reader leaves free. A stage whose parts move outside its box needs a bigger box.
- **Glass.** The panel is tinted by the station's colour, follows the pointer and wobbles when its item changes
  (`wobble` in `Reader.jsx`). Parth chose it over a paper and a gadget look in December 2026.
- **Which project goes where.** Software is on the laptop, physical builds on the 3D printer, desk devices and pieces
  driven by live readings (`SIGNALS` in `captions.js`) on the microcontroller, and the rest of the Lab on the drawing
  tablet. A new tool goes to the laptop and a new Lab piece to the tablet unless its title is in that list.
- **No glows.** Parth turned down the prism, the rainbow, glowing rings and lines of light between objects (December
  2026) as not in keeping with the site. Things move the way the real thing would: a wire, a pen, a speaker, a page.
- **Rides.** Each employer has its own vehicle on the road (`RIDES` in `captions.js`): our own models of a robotaxi
  for Zoox, a Tesla Semi for Tesla and a shelter on wheels for BERG; schools float by as their logo over a cloud.
  One turns into the next through a line of light: each has its own clipping plane, moved in `stages/Road.jsx`.
- **The robotaxi** (`scripts/desk/robotaxi.py`) is measured from photographs: each panel is an outline in the pixels of
  a side view, wrapped round one body curve. Its windows are holes, so the bake lights the cabin, and the site hangs
  real see-through glass (`glass_*`) in them. The doors are their own objects: they open when it stops, or at a tap.
- **On a phone** the front view is the whole desk over a list of the sections, and the menu becomes tabs along the
  bottom of the reader. The reader answers a sideways swipe (next, last) and a pull down on its top (close). `tall` in
  `stations.js` gives a station a closer view there. Tilting looks round the object where the browser gives the tilt
  without asking for permission, so not on an iPhone.
- **Lights on.** The desk starts dark and light spreads out from the lamp (`reach` in `baked.js`). Night and day change
  the same way.
- The content is the site's own cards (`src/content/cards/`, `src/data/lab.js`). A new card appears on the desk
  by itself. A new tool gets a general icon until it has one in `icons.js`; a new project needs a print, and a new
  impact card a caption, and a new employer a ride, in `captions.js`. A new section must be added to a station. `test/desk.test.js` checks these.
- `/desk/#build` opens a station and `/desk/#code/tandem` an item. `?look=day` opens in daylight. The lamp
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
```

Anything that moves about must be its own object in `models.py`. If it leaves its place, list it in `MOVES` in
`bake.py` too, so that the desk doesn't keep its shadow.

Bake the model and both looks together: the pictures only fit the model they were unwrapped with.

A model made elsewhere (Spline, Sketchfab, a scan) can join the desk as a GLB: import it in `models.py`, give it
one of the materials there, and it is lit and packed with everything else. Check its licence first.
