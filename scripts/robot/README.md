# The robot model

`public/gltf/nexbot.glb` is [NEXBOT - robot character concept](https://community.spline.design/file/615b9422-9985-43f6-8593-d7d7bc3b0be1)
by [aximoris](https://community.spline.design/@aximoris), from the Spline Community, under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The licence allows changes and use on a public site if the
author is credited, so the site shows a credit whenever the robot is up (`credit` in `src/scenes/index.js`). Keep it.

Changes made: converted to glTF, parts regrouped into joints, right-hand limbs mirrored for the left, meshes
simplified, original materials left out (`src/scenes/Robot.jsx` has ours).

You only need these scripts to rebuild the file. They use packages the site doesn't, so run them in a scratch folder:

1. `npm i @splinetool/runtime @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer three@0.176.0`
2. Save `https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode` there, with a page that loads it into a canvas:

   ```html
   <canvas id="c"></canvas>
   <script type="module">
     import { Application } from './node_modules/@splinetool/runtime/build/runtime.js';
     window.a = new Application(document.getElementById('c'));
     await window.a.load('./scene.splinecode');
     window.ok = 1;
   </script>
   ```
3. Copy both scripts in, serve the folder, then `node export.cjs http://localhost:8123/page.html nex.json` (needs
   Playwright) and `node build.mjs nex.json nexbot.glb`. The second prints each joint's position, which `MODEL` in
   `src/scenes/robotMotion.js` repeats; `npm test` checks that they agree.
