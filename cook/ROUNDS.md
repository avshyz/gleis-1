# Cook ledger: Gleis countdown site

Copy this to `cook/ROUNDS.md` at the start of a run. Keep the header current. Add one round entry per round, newest at the bottom. Label every number as measured or eyeballed.

Started: 2026-12-14 09:00 CET
Time: floor 8h | cap none
Bar: composition [99.9] | light [99.9] | color [99.9] | materials [99.9] | detail [99.9] | motion [9/10]
Calibration offset: [none yet] (from [user estimate, date])
Usage: [5h window], about 20% per hour, never 100%
Gate: stills approved [no] | final render [not started]
Best so far: round [N], `cook/stills/r[NN]/`, [commit or snapshot]

## Decisions

Made without asking, one line each.
- 09:02 Blue-hour dawn, snow, lamps lit, because 07:36 on 22 Dec in Germany is before sunrise (~08:17); it also makes the maroon loco and its warm headlamp pop against cold blue.
- 09:04 Vendor three r187 as a module + import map, no bundler, because GitHub Pages then needs no build step and the page stays one static folder.
- 09:05 Tilt-shift as a screen-space focus band rather than depth-of-field, because the camera is fixed and bird-eye, the band is the authentic miniature look, and it costs one cheap blur chain on mobile.
- 09:06 Seeded RNG for the whole town, because every round must render the identical framing and layout for the side-by-sides.
- 09:18 Push and publish allowed after user said so mid-run; still gated behind stills approval.

## User feedback inbox

Exact words. Close an item only when a still or clip proves it.
- 11:50 "It should be more zoomed in, we should see more details of the passangers" | round 05 | done, proof: cook/stills/r05/S02-crowd.png
- 14:00 "It should be more colorful briht lively, more details on people the whole city is not interesting just the Gleis and the people" | round 06 | open
- 09:1x "you may push, the no push instruction is outdated" | round 03 | done, logged in BRIEF.md

---

## Round [NN]

Time: [start] to [end] | total elapsed [h]
Usage: [% of window at the end of the round, or "not readable"]
Focus: [shot and dimension], because [user feedback / lowest score / largest gap]

Changes:
- [what changed, where]

Stills: `cook/stills/r[NN]/` | Side by side: `cook/compare/r[NN]/`

Scores, eyeballed: critic median after calibration ([n] critics, [models or "same model"])

| Shot | Comp | Light | Color | Materials | Detail | Motion | vs last round |
|---|---|---|---|---|---|---|---|
| S01 | | | | | | | |
| S02 | | | | | | | |

Raw critic medians before calibration: [ ]
Own score (logged, never decides): [ ]

Measured (command and result):
- [color check S01: saturation delta [+/-0.00], brightness delta [+/-0.00]]
- [render: [N] s per frame at [resolution], [N] sub-frames]

Not checked this round:
- [what, and why]

Top gaps from critics:
1. [shot, region, what is wrong, what to change]
2. [ ]
3. [ ]

Progress note sent: [time]
Stop check: bar [no] | floor [no] | stills approved [no] | final checked [no] -> [next round / ship / stop at cap]
Next focus: [ ]

---

## Round 03

Time: 09:06 to 10:55 CET | total elapsed 1h55m (run started 09:00)
Usage: not readable from inside the session
Focus: composition and light on S01, because round 1 and 2 were unreadable — too dark,
the station blocked the Gleis, and half the frame was empty snow.

Changes:
- Camera moved to the far side of the tracks and raised to ~45 degrees. Nothing else clears
  both the platform canopy and the carriage roofs, and it is what a tilt-shift miniature
  actually looks like. All five presets rebuilt around that. `site/src/camera.js`
- Terrain flipped: hills and woods now rise BEHIND the town (+z) instead of behind the lens.
  `site/src/terrain.js`, `site/src/nature.js`
- Added a far-ground skirt out to 1450 m, flattened the detailed plate's edge into it, and
  pulled the sky dome's lowest band to the fog colour. Before this the world ended mid-frame
  and the sunrise read as a hard red stripe. `site/src/terrain.js`, `site/src/sky.js`
- Goods yard east of the station: two sidings, shed, wagons and vans, crane, coal stage,
  signal box, railway cottages, lineside tree belt. That quarter of the frame was blank snow.
- Field boundaries (hedge / dry stone wall / post line) over the whole landscape.
- Far bank: Bachweg, a hamlet, a mill, a wayside chapel, a level crossing with gates.
- Crowd now stands in clusters seeded along the platform, not in an even line. `site/src/people.js`
- Lamps moved out from under the canopy to the platform edge, on swan-neck brackets; canopy
  pulled back 3.3 m from the edge so a bird-eye camera can see the queue and the doors.
- Steam rebuilt: unlit basic material, 3 small puffs per chuff instead of 1 large one, faded
  toward the air colour. It was rendering as blue boulders over the station. `site/src/steam.js`
- Locomotive split across three materials (lacquered crimson, satin smokebox, polished brass),
  crimson re-keyed to the measured study hexes. `site/src/train.js`, `site/src/palette.js`
- Conifer shade graded to blue-black, from the measured reference.
- Exposure 1.08 -> 1.78, hemisphere 0.55 -> 2.15, fog 0.0021 -> 0.00105.
- Harness: `lockShot` so the sequence cannot steal the camera back from the renderer.

Stills: `cook/stills/r03/` | Contact sheet: `cook/compare/r03/sheet.jpg`

Measured (command and result):
- Draw calls: 45 waiting, 189 with the train in. Triangles 574k / 608k. (`renderer.info`, headless Chrome/Metal)
- Frame rate in the harness: 60.0 on every shot, but that is vsync-capped and is NOT headroom.
  A real frame-cost bench is added but not yet run.
- Page weight: not measured yet.

Not checked this round:
- Real mobile frame cost (vsync cap hides it).
- Colour check against the references (the study set is "own style", so a direct delta is
  of limited use; needs a per-region read instead).
- Audio: not reviewed by ear.

Own score (logged, never decides): composition 72, light 74, colour 62, materials 66,
detail 70, motion — not yet judged in motion.

Top gaps, own read:
1. Colour: the frame is still close to monochrome blue. Warm light is confined to windows
   and lamps; the snow has one hue.
2. The crowd reads as coloured dots at the hero distance; posture does not yet carry anxiety.
3. The station building and the town roofs are large flat planes.
4. Foreground bokeh is a featureless white mass in several shots.

Progress note sent: 10:56, contact sheet to the user.
Stop check: bar no | floor no (1h55m of 8h) | stills approved no | final not started -> next round
Next focus: colour separation and crowd legibility, then a real mobile frame-cost measurement.

---

## Round 05

Time: 11:45 to 13:50 CET | total elapsed 4h50m
Focus: the user's note, which beats the critic list: "It should be more zoomed in, we should
see more details of the passangers." Then the two things both critics put first.

User feedback addressed:
- "more zoomed in, more details of the passengers" -> every shot re-staged at roughly a third
  of the previous distance, framed so a passenger is 60-90 px tall at 1080p, and the figures
  rebuilt to survive that distance.

Changes:
- **Crowd rebuilt.** Seven instanced meshes instead of five: legs that swing when they walk,
  a scarf, mittens, a case. Three real behaviour states, not one: waiting (knots pressed to
  the edge, craning down the line with a foot forward, pacing a short beat, checking a watch,
  weight shifting from leg to leg), the train arriving (a step back from the edge and a turn
  toward it), boarding (walk to the nearest door, queue, climb the footboard, gone).
  `site/src/people.js`
- **Breath.** Every second figure breathes in the cold; the rate rises with anxiety and again
  with relief. It is the detail that says the air is below freezing.
- **Carriage doors.** The critics' first finding was that the crowd was lined up against a
  sealed wall. Each carriage now has doors on both sides, recessed, with a vestibule light
  that comes up as the train settles and a soft pool of that light on the platform (additive,
  falloff baked into vertex colours, so it has no edge). `site/src/train.js`
- **Passengers appear in the windows** as the platform drains, front coach first, so the
  "aboard" beat has a payoff instead of an empty train.
- **Permanent way rebuilt.** Both critics independently named the bare evenly-spaced sleepers
  as the thing that gave the whole scene away as code. Now: two continuous rails in segments
  with foot, web and polished head; sleepers sunk into ballast with only their tops showing
  and spacing that wanders; drifted snow on the shoulder and between the rails; the same
  treatment on every siding.
- Trodden, scuffed patches on the platform and bags **put down** beside their owners.
- Canopy shortened from 56 m to 32 m — a roof over the whole platform is a black lid in a
  bird-eye frame and it hid the subject — with snow on top and a lit valance underneath.
- A carriage siding with stock close to the running lines, filling the quarter of the frame
  that was bare snow in every shot.
- Lit and emissive surfaces split onto separate exposures (`LIT_GAIN`), with the engine kept
  at a higher gain than the landscape so the crimson does not read as black.
- Steam: five small puffs per chuff instead of one large one, lower opacity, subdivided
  spheres. Headlamp now throws a real beam down the track.
- Portrait gets its own camera staging rather than a widened lens.

Stills: `cook/stills/r05/` | Sheet: `cook/compare/r05/sheet.jpg`

Scores, eyeballed, critic median on round 03 (two critics, same model, zero context):
composition 60 | light 57 | colour 44 | materials 49 | detail 54
Measured by the critic on r03: mean HSV saturation 0.67-0.76 against 0.23-0.41 for the
references; 85-97% of chromatic pixels inside a single 30-degree hue wedge.
A fresh critic pass on r05 is running.

Measured this round (commands, headless Chrome on Apple silicon, vsync disabled):
- Frame cost 2.63 ms desktop 1440x900 dpr2; 1.30-1.41 ms at phone viewports. This is a phone
  VIEWPORT on a desktop GPU, not a phone's GPU: treat it as an upper bound, not a phone number.
- Draw calls 48 waiting / ~200 with the train in. Triangles 0.77-0.81 M.
- Page weight 471 KiB gzipped, of which 419 KiB is three.js. Boot to interactive ~330 ms.

Not checked this round:
- Real hardware. No physical phone has run this.
- Audio: not reviewed by ear.
- The live sequence end to end in a browser, as opposed to jumped-to states.

Progress note sent: 13:52, sheet to the user.
Stop check: bar no | floor no (4h50m of 8h) | stills approved no | final not started -> next round
Next focus: colour separation (still the lowest-scoring dimension), then the live run-through.

---

## Round 06

Time: 14:00 to 15:00 CET | total elapsed 6h
Focus: the user's second note, which redirects the whole piece: "It should be more colorful
briht lively, more details on people the whole city is not interesting just the Gleis and the
people."

User feedback addressed:
- **Just the Gleis and the people.** Every shot re-staged to look ALONG the platform instead
  of across it, so the crowd fills the frame and recedes. The town is now a backdrop. The
  platform crowd went 160 -> 240 and the town crowd 54 -> 36.
- **More colourful, bright, lively.** The coat palette was twelve muted winter colours; it is
  now twenty saturated ones, and the hats match. Lit surfaces lifted (`LIT_GAIN` 0.46 -> 0.62),
  saturation 1.0 -> 1.14, lamps and canopy lights brighter.
- **The platform is dressed for 22 December**, which is both the real date and the cheapest
  honest source of colour at this hour: a Christmas tree strung with 54 coloured bulbs, bulb
  garlands slung between the lamp posts down the whole platform, a Glühwein stand with a
  red-and-white striped awning and its own bulbs, a lit flower and newspaper stall, and a lit
  departure board.
- **More detail on people**: umbrellas (one in ten, and from a bird-eye camera they are the
  most colourful silhouette a person can have), per-figure body width, shoulders hunched
  against the cold, brighter luggage.

Also this round:
- **Glazed canopy.** A solid roof over the platform was a black lid from a bird-eye camera and
  it hid the subject. It is now glass panes on glazing bars with snow lying on them, which is
  also what these stations actually had.
- **Bug fixed:** the "halo" spheres around every lamp were rendering as solid dark balls
  hanging over the crowd — an unlit basic material trimmed for exposure cannot be a glow in
  the air. Removed; the bloom already does that job.
- **Bug fixed:** the dev server never started when launched directly, because its entry check
  compared an unencoded path against a file URL and the project path contains spaces.
- **Perf:** pixel ratio is now derived from a pixel budget rather than capped at 2. In the
  app's own browser pane this took the frame rate from 33 fps to the 120 fps vsync cap.
- Staging is blended across window aspect rather than switching between two cases at 0.92.

Stills: `cook/stills/r06/` | Sheet: `cook/compare/r06/sheet.jpg`

Measured: draw calls 53 waiting / ~195 with the train in; triangles 0.84-0.89 M; 120 fps
(vsync cap) in the app's browser pane at 741x996 dpr 1.88.

Not checked: real phone hardware; audio by ear; a fresh critic pass on r06.

Progress note sent: 15:02, sheet to the user.
Stop check: bar no | floor no (6h of 8h) | stills approved no | final not started -> next round
Next focus: the carriage windows blow out to flat yellow and hide the passengers behind them;
the right third of the frame is still bare snow; the glazed canopy reads slightly milky.
