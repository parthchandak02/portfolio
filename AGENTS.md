# Portfolio (agent notes)

The prism and its scenes are the earlier site, at `/classic`. Before changing that 3D scene, its shaders, post-processing or the prism and bubbles switch, read
[docs/3d-debugging.md](docs/3d-debugging.md). It lists the shader patterns that break on some GPUs, how to
measure in a real browser, and the checklist to run before deploying.
The background is swappable (prism, robot, ...): to add or change a scene, see [docs/scenes.md](docs/scenes.md)
(`?scene=<id>`, the registry in `src/scenes/index.js`, and the props every scene receives).

To add or edit a card (a job, paper, award, press piece), see [docs/content.md](docs/content.md): each card is a
Markdown file in `src/content/cards/<section>/`, checked at build time by `scripts/cards.mjs`.

Never run `npm run dev` or `npm start` here: they free port 3000, which another service on this machine uses. Test
with `npm run build` and `astro preview` on another port.

New dependency versions must be at least 7 days old (`.npmrc` sets `min-release-age=7`); for a security fix that needs a newer release, pass `--min-release-age=0` (or `--min-release-age-exclude=<pkg>`) to `npm install`.

## Card loader workflow

`scripts/cards.mjs` is the Astro/Vite plugin that turns `src/content/cards/<section>/*.md` into the
`virtual:cards` module the site imports. Field tables and writing tips live in
[docs/content.md](docs/content.md); this section is how to run and check the loader itself.

### Purpose

When Parth adds or edits a card, the loader validates every Markdown file at build time (and on reload in
dev) so a misspelt field, missing logo, unknown parent, or duplicate title fails with the file's name
instead of shipping a broken page. `src/data/timelineData.js` and `src/data/spectrum.js` read
`cardsBySection` from `virtual:cards`.

### Entrypoints

| Path | Role |
| --- | --- |
| `scripts/cards.mjs` | Vite plugin: `loadCards(root)`, date helpers, default export wired in `astro.config.mjs` |
| `scripts/cards.test.mjs` | Fixture tests for valid cards, sort order, and every reject path |
| `src/content/cards/<section>/*.md` | One card per file; sections come from `src/data/sections.js` (Lab stays in `src/data/lab.js`) |
| `docs/content.md` | Front matter fields, tile vs timeline rules, and what the checks cover |

### How to run

The plugin is already registered in `astro.config.mjs`. Any build loads and checks every card:

```bash
npm run build
```

In a throwaway root (or from the real repo), call the loader directly:

```bash
node --input-type=module -e "import { loadCards } from './scripts/cards.mjs'; loadCards(process.cwd()); console.log('ok');"
```

A problem throws `The portfolio's cards have problems:` with one line per file. Editing a card while a
dev server is up invalidates `virtual:cards` and triggers a full reload (do not use `npm run dev` on
this machine; use `astro preview` on another port after a build, or run the loader check above).

### How to test

```bash
npm test
```

That includes `scripts/cards.test.mjs` (temp fixtures plus a load of the real cards) and
`test/cardLoaderDocs.test.js`, which checks that this section still names the plugin and
`virtual:cards`. After adding a card, also skim [docs/content.md](docs/content.md) so public counts
still match the EB-1A petition.

## Cook stills workflow

`cook/` is this site's visual cook loop: a brief, a fixed shot list, a round ledger, and two scripts that
capture screenshots and lay them beside local references so a round can be judged without guessing.

### Purpose

After UI work, shoot the four fixed views and compare each still to its reference. State files
(`BRIEF.md`, `SHOTS.md`, `ROUNDS.md`) stay in git. `cook/refs/` and `cook/stills/` stay local (often
gitignored when the references are third-party).

### Entrypoints

| Path | Role |
| --- | --- |
| `cook/shoot.sh <round>` | Capture S01 to S04 into `cook/stills/<round>/` |
| `cook/compare.sh <round>` | Write side-by-side JPGs into `cook/compare/<round>/` |
| `cook/SHOTS.md` | What each shot shows: route, viewport, wait, what to take from it |
| `cook/BRIEF.md` | Target, bar, rules, time, and permissions for the run |

`<round>` is a label such as `r16`. Both scripts call helpers under `~/.claude/skills/cook/scripts/`
(`shoot.mjs` and `side-by-side.mjs`).

### How to run

1. Build, then preview on the cook port (default 8839), not 3000:

```bash
npm run build
npx astro preview --host 127.0.0.1 --port 8839
```

2. From the repo root in another shell:

```bash
bash cook/shoot.sh r16
bash cook/compare.sh r16
```

Set `COOK_PORT=8840` (or another free port) if 8839 is taken. Shoot expects the preview at
`http://127.0.0.1:$COOK_PORT`. It clicks "Back to the portfolio" for the hero shots and the light-mode
toggle for S04.

Shots (full detail in `cook/SHOTS.md`):

- S01: hero, dark mode
- S02: Selected work (`/#selected`)
- S03: Lab (`/#lab`)
- S04: hero, light mode

Compare writes `wide.jpg` and `phone.jpg` with the reference on the left and the new still on the right.
You need `cook/refs/` populated with the R01 to R05 files named in `compare.sh`.

### How to test

There is no automated pixel assert. `npm test` includes `test/cookScripts.test.js`, which checks that the
scripts exist and keep the documented round argument and default port. To check a real round by eye, run
shoot then compare and open `cook/compare/<round>/`.

## Card logos workflow

`scripts/logos/` turns organisation artwork and hand-drawn topic marks into the one-colour white PNGs
cards show at 50 px. Full option tables live in [scripts/logos/README.md](scripts/logos/README.md).

### Purpose

When a new card needs a logo, make a white-on-transparent 512 x 512 PNG that matches the existing set,
preview it beside neighbours, and record how it was built so it can be rebuilt later. Topic marks cover
work with no organisation behind it (independent research).

### Entrypoints

| Path | Role |
| --- | --- |
| `scripts/logos/make-logo.mjs` | Convert an SVG, PNG or JPG into `public/logos/<name>-logo.png` |
| `scripts/logos/preview.mjs` | Write a review sheet (large + dark card + light card) for one or more logos |
| `scripts/logos/render-topics.mjs` | Render `scripts/logos/topics/*.svg` to `public/logos/topic-<name>.png` |
| `scripts/logos/sources.json` | Source URL and args for each generated organisation logo |
| `scripts/logos/README.md` | Option tables, ink modes, topic drawing spec |

### How to run

From an organisation's official file (prefer vector over a screenshot):

```bash
node scripts/logos/make-logo.mjs <source.svg|png|jpg> public/logos/<name>-logo.png [--ink any|alpha|dark] [--crop x,y,w,h] [--erase x,y,w,h] [--stack] [--box w,h]
node scripts/logos/preview.mjs /tmp/sheet.png public/logos/<name>-logo.png public/logos/zoox-logo.png public/logos/wsu-logo.png
```

Useful flags: `--ink alpha` when the source is already white on transparent; `--ink dark` for a dark mark
on a coloured tile; `--stack` for a long one-line wordmark; `--crop` / `--erase` to drop taglines.
Record the source and args in `scripts/logos/sources.json`.

Topic marks (drawn SVGs, not converted):

```bash
node scripts/logos/render-topics.mjs            # all topics
node scripts/logos/render-topics.mjs robotics   # one name
```

Point the card's `companyLogo` at `/logos/<file>.png`. See [docs/content.md](docs/content.md).

### How to test

There is no automated pixel assert for a new logo. Open the preview sheet and check the mark is neither
louder nor quieter than its neighbours at 50 px on dark and light cards. `npm test` includes
`test/logoScripts.test.js`, which checks that the three scripts exist, keep the documented CLI shapes,
and that AGENTS.md still names them.

## Lab projects workflow

Lab side projects are not Markdown cards. Each one is an object in `src/data/lab.js`. Adding one object
puts a portrait tile in the Lab section and a dated tick on the spectrograph. Field tables for ordinary
cards stay in [docs/content.md](docs/content.md); this section is how to ship a Lab entry without guessing.

### Purpose

The Lab is for visual and data explorations. A working tool (an app, CLI or service Parth uses, public or private) is a Markdown card in `src/content/cards/tools/` instead: private ones set `note: <tagline> · Private` and have no `url` and no screenshot, or link only to a public repo.

When Parth ships a new public experiment, the Lab is the fast path onto the page: no card loader front
matter, no logo script. The same list feeds `timelineDataByCategory.lab` in `src/data/timelineData.js`,
so the strip, the Lab grid, and the Projects band stay in sync from one file.

### Entrypoints

| Path | Role |
| --- | --- |
| `src/data/lab.js` | `labProjects` array: one object per experiment |
| `src/data/sections.js` | Lab section `preview` titles (what shows before "Show all") |
| `public/images/lab/<slug>.png` | Portrait still each tile loads via `projectImage` |
| `src/components/LabShowcase.jsx` | Renders the Lab grid from those objects |
| `src/data/timelineData.js` | Merges `lab: labProjects` into the page's card list |

### How to run

1. Drop a still at `public/images/lab/<slug>.png` (portrait crop; match the neighbours).
2. Prepend an object to `labProjects` in `src/data/lab.js` (newest first):

```js
{
  title: 'slug',
  date: 'Nov 2026',
  category: 'lab',
  location: 'Short tagline',
  description: 'One or two sentences for the fog reveal.',
  url: 'https://example.com',
  projectImage: '/images/lab/slug.png',
  skills: ['TypeScript', 'Data'],
}
```

`title` is the visible name and the React key. `location` is the short tag under the name. `url` is what
the tile opens (GitHub or a live site). Keep `category: 'lab'`.

3. If it should appear before "Show all", add its `title` to the Lab `preview` list in
`src/data/sections.js`.

4. Check without freeing port 3000:

```bash
npm test
npm run build
npx astro preview --host 127.0.0.1 --port 4321
```

Open `/#lab` and confirm the new tile and its link.

### How to test

```bash
npm test
```

That includes `test/timelineData.test.js` (Lab preview titles must exist in `lab.js`, and featured picks
must name real cards or Lab projects) and `test/labProjectsDocs.test.js`, which checks that this section
still names `lab.js`, the Lab images folder, and the preview list. There is no pixel assert for a new
still: compare it by eye next to the neighbouring Lab tiles.

## Selected work workflow

Selected work (`/#selected`) opens the portfolio ahead of the eight bands: four large glass cards
(`FEATURED` in `src/data/featured.js`), each marked with a small diamond on the spectrograph and
with one small animated scene inside (`src/components/FeatureArt.jsx`).

### Purpose

When Parth promotes a new card to the top of the portfolio or updates one of the four featured picks,
`src/data/featured.js` is the single list that drives the `#selected` cards, the diamond markers on the
strip (`src/data/spectrum.js`), and the short label shown in the sticky band bar (`featuredName` in
`src/components/BandBar.jsx`).

### Entrypoints

| Path | Role |
| --- | --- |
| `src/data/featured.js` | `FEATURED` array and `featuredName(title)` helper |
| `src/components/FeatureCards.jsx` | Renders each large card and the scene its `moment` names (`light`, `robot`, `audio`, `alarm`), plus `PortfolioDoor` |
| `src/components/FeatureArt.jsx` | The scenes: robotaxis rolling through, Centi-seed walking to the sun, the patent's record as a sound clip, a day's alarms (styles in `FeatureArt.css`). They run only on screen and stand still with reduced motion |
| `src/components/seedGait.js` | How Centi-seed walks, so planted feet never slide |
| `src/components/Timeline.jsx` | Matches `FEATURED` titles to cards and renders the `#selected` section |
| `src/data/spectrum.js` | Marks one spectrum line per featured pick with `featured: true` and builds `selectedBand` |

### How to run

1. Make sure the underlying card already exists in `src/content/cards/<section>/*.md` (or `src/data/lab.js`)
and has a matching dated line in `src/data/spectrum.js`.
2. Edit or add the entry in `FEATURED` in `src/data/featured.js`:

```js
{
  title: 'Exact card title',
  name: 'Short card heading',
  kind: 'Where or what · Year',
  line: 'One short sentence for the large card; full story stays in the card details.',
  moment: 'light', // 'light' | 'robot' | 'audio' | 'alarm'
}
```

`title` must match the card's `title` exactly. `name` is the large card heading and what `BandBar` shows
while reading `#selected`. `moment` selects the scene in `src/components/FeatureCards.jsx`.

3. Check without freeing port 3000:

```bash
npm test
npm run build
npx astro preview --host 127.0.0.1 --port 4321
```

Open `/#selected` and confirm the large card, its moment, its details drawer, and its diamond on the strip.

### How to test

```bash
npm test
```

That includes `test/timelineData.test.js` (every `FEATURED` entry must name a real card and `featuredName`
must return its short label), `test/spectrum.test.js` (each pick places one diamond on the strip and
populates `selectedBand`), and `test/selectedWorkDocs.test.js`, which checks that this section still names
`featured.js`, `FEATURED`, `FeatureCards.jsx`, and the supported moments.

## Spectrograph bands workflow

The hero spectrograph (`src/components/Spectrograph.jsx`) and the sticky band bar
(`src/components/BandBar.jsx`) both read `spectrumBands` from `src/data/spectrum.js`: eight coloured
bands spanning `SPECTRUM_START` (2015) to `SPECTRUM_END` (2027), where every dated item is one tick
that lights its band's wavelength in the rainbow and jumps to a card on the page.

### Purpose

Adding a Markdown card or Lab project is only half of shipping new work for bands that keep an explicit
item list. `career` (`experience`, `education`), `impact`, `projects` (`lab`, `projects`), and the
`media` half of `recognition` pull their ticks straight from cards via `fromCards`. The remaining bands
(`patent`, `research`, `judging`, `memberships`, plus awards and talks in `recognition`) list each tick
in `src/data/spectrum.js` so multiple milestones (such as three patent filings or nine peer reviews) can
share one card or link to individual DOIs and proof pages.

### Entrypoints

| Path | Role |
| --- | --- |
| `src/data/spectrum.js` | `spectrumBands`, `SPECTRUM_START`, `SPECTRUM_END`, `startOf`, `endOf`, `newestFirst`, `bandForSection`, and card matching (`findCard`, `CARD_FOR_BAND`, `CARD_OVERRIDES`) |
| `src/components/Spectrograph.jsx` | Hero tick strip, eight unfolded lanes, readout link labels, and prism wavelength glow |
| `src/components/spectroPlace.js` | Piece-wise year `warp(t)` and pixel `place(entries, width)` for the hero strip |
| `src/components/BandBar.jsx` | Sticky band bar that morphs ticks out of the strip and scrolls to `item.card` |
| `src/components/bandPlace.js` | Linear date `layout(items, width)` for one band's ticks in the sticky bar |

### How to run

1. If the new card is in `experience`, `education`, `impact`, `media`, `projects`, or `src/data/lab.js`,
`fromCards` adds its tick automatically from the card's `date`, `title`, `company`, `location`, `parent`,
and `url`.
2. If the new work is a paper (`research`), patent milestone (`patent`), judging or peer review
(`judging`), award or talk (`recognition`), or society (`memberships`), add a line to that band's
`items` array in `src/data/spectrum.js`:

```js
{
  t: 2026.75,
  when: 'Oct 2026',
  title: 'Short line title for the strip readout',
  meta: 'Journal, venue, or role',
  url: 'https://doi.org/10.xxxx/example', // optional public proof link
}
```

`t` is a decimal year between `SPECTRUM_START` and `SPECTRUM_END` (for example, `startOf('Oct 2026')` is
`2026 + 9 / 12`). `spectrum.js` links each line's `card` field to a card title automatically when at
least 75% of words over three letters match (`findCard`), when `meta` starts with `'Peer reviewer'`, or
when the band is in `CARD_FOR_BAND`. If a line's title is too different from its card's `title`, add an
entry to `CARD_OVERRIDES` in `src/data/spectrum.js` (or set `card` on the item).

3. Check without freeing port 3000:

```bash
npm test
npm run build
npx astro preview --host 127.0.0.1 --port 4321
```

Hover or tap the new tick on the hero strip and in the sticky band bar to confirm its readout, proof link,
and card jump.

### How to test

```bash
npm test
```

That includes `test/spectrum.test.js` (every line sits inside `SPECTRUM_START..SPECTRUM_END`, resolves
`item.card` to a real card or Lab project, and keeps `startOf`/`endOf`/`newestFirst` in sync with
`scripts/cards.mjs`), `test/spectroPlace.test.js`, `test/bandPlace.test.js`, and
`test/spectrographDocs.test.js`, which checks that this section still names `spectrum.js`,
`spectrumBands`, `spectroPlace.js`, and `bandPlace.js`.

