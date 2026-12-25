# The desk

A draft of a new front page at `/desk`: a 3D desk where each object is a section of the site. It is kept out of
search (`noindex`) and the regular site doesn't link to it.

## How it fits together

| Part | Where |
| --- | --- |
| Stations: which object shows which sections, colours, camera views | `src/desk/stations.js` |
| The 3D scene, camera travel, the 3D print | `src/desk/World.jsx` |
| Baked material (night and day pictures, plus live shine) | `src/desk/baked.js` |
| Rainbow, beam, trail and pools of light | `src/desk/light.js` |
| The laptop's, notebook's, photo's and printer's pictures | `src/desk/screens.js` |
| Names, menu and panel (ordinary HTML) | `src/desk/DeskApp.jsx`, `desk.css` |
| The model and its light | `scripts/desk/`, output in `public/desk/` |

- The content is the site's own cards (`src/content/cards/`, `src/data/lab.js`). A new card appears on the desk
  with no change here. A new section must be added to a station; `test/desk.test.js` fails until it is.
- `/desk/#build` opens on a station, and `?look=day` opens in daylight. The lamp switches between the two.
- Everything loads from this site. No 3D service, key or outside script is involved.
- With no WebGL the menu and panels still work.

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

Bake the model and both looks together: the pictures only fit the model they were unwrapped with.

A model made elsewhere (Spline, Sketchfab, a scan) can join the desk as a GLB: import it in `models.py`, give it
one of the materials there, and it is lit and packed with everything else. Check its licence first.
