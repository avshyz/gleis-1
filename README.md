# Gleis 1

**Live: <https://avshyz.github.io/gleis-1/>**

A countdown to **Tuesday 22 December, 07:36 (Europe/Berlin)**, rendered as a low-poly,
tilt-shift diorama of a small German town and its railway station.

Before the moment, the platform is full of people waiting in the dark and the cold. Open the
page after the moment and an old steam locomotive runs in off the curve, the doors come open,
and they board.

**Everything in the scene is generated in code.** No models, no textures, no image files, no
fonts. Every building, tree, rail, wagon, hedge, person and puff of steam is built from
primitives at load time by `docs/src/*.js`. The only dependency is three.js itself, vendored
into `site/vendor/` so the page needs no build step.

## Running it

```bash
node tools/serve.mjs
```

Then open <http://localhost:4173>. There is nothing to install for the site itself; it is a
static folder.

## Deploying

The site is the `docs/` folder and nothing else — no build step, no Actions workflow. GitHub
Pages is set to serve `main` / `docs`, so every push to `main` deploys it. The folder is named
`docs/` only because that is the one subfolder branch-based Pages will serve.

## How it is put together

| File | What it does |
|---|---|
| `src/main.js` | Boot, device tier, lights, the frame loop, input, adaptive quality |
| `src/terrain.js` | Ground, the far-ground skirt, roads, the rail corridor's constants |
| `src/bend.js` | One global space warp that bends the whole world onto a 760 m arc |
| `src/town.js` | Procedural houses, church, barns, street lamps, chimneys |
| `src/nature.js` | Conifers, bare trees, hedges, field boundaries, the frozen river |
| `src/station.js` | Permanent way, Gleis 1, the Bahnhof, canopy, goods yard, signals |
| `src/train.js` | The locomotive, tender and carriages, with rods driven off distance |
| `src/people.js` | The crowd: seven instanced meshes, three behaviour states |
| `src/steam.js` | Exhaust, chimney smoke and breath, from one small particle pool |
| `src/postfx.js` | The tilt-shift chain: focus band, bloom, grade, ACES, grain |
| `src/sequence.js` | The arrival and boarding choreography |
| `src/countdown.js` | The clock. One fixed instant, the same for every visitor |

A few decisions worth knowing about:

- **The time of day is not a style choice.** 07:36 on 22 December in Germany is before
  sunrise, so the scene is lit at blue hour: the snow is a mid blue-grey and the lamps and the
  lit windows are the brightest things in the frame.
- **The world is bent, the train is not.** Everything static is modelled along a straight axis
  and warped onto a large arc, so the track sweeps through the frame. The train is rigid and
  rides the arc instead.
- **Lit and emissive surfaces have separate exposures**, which is what lets the snow sit dark
  while the lamps stay hot.
- **Nothing in the frame is random per load.** Every generator is seeded, so the town is the
  same town on every visit.

## Performance

Measured in headless Chrome on an Apple-silicon Mac, with vsync disabled so the numbers are
real frame cost rather than a capped rate:

| Viewport | Frame cost | Draw calls | Triangles |
|---|---|---|---|
| 1440x900 dpr 2 | ~2.6 ms | 48 waiting, ~200 with the train in | ~0.8 M |
| 390x844 dpr 3 (iPhone-class) | ~1.4 ms | ~50 / ~155 | ~0.73 M |
| 412x915 dpr 2.6 (Pixel-class) | ~1.4 ms | ~50 / ~155 | ~0.73 M |

These are a mobile *viewport* on a desktop GPU, not a phone's GPU, so treat them as an upper
bound. The page also adapts at runtime: it drops depth-of-field iterations, then pixel ratio,
then shadow resolution if it measures less than 26 fps.

Transferred weight, gzipped: **471 KiB**, of which 419 KiB is three.js. Time to interactive on
a local server: about 330 ms.

## Licence

MIT for the code in this repository. three.js is MIT, © three.js authors.
