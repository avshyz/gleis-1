# Brief: Gleis — countdown to Tue 22 Dec 07:36 (Germany)

Target: A GitHub Pages three.js site. A low-poly tilt-shift town seen from a bird-eye angle, with a
train station whose Gleis is full of anxious people waiting. A counter runs to
**Tue 22 Dec 2026, 07:36 Europe/Berlin** (= 2026-12-22T06:36:00Z). Open the page after that moment and
the old steam locomotive (Harry Potter vibe) rolls into the Gleis and the people, now happy, board it.
Stack: three.js (vendored module + import map), vanilla ES modules, no build step, static `site/`.

References: no supplied references. Study set gathered into `cook/refs/` for private study only
(low-poly diorama / tilt-shift miniature / Hogwarts-Express-style locomotive). Not published, not
copied 1:1. Match their quality in an own style — layout and content are ours.

Bar (per shot, per dimension):
composition 99.9 | light 99.9 | color 99.9 | materials 99.9 | detail near+far 99.9 | motion 9/10
Measured perf bar: >= 55 fps desktop 1440x900, >= 30 fps mobile emulation (iPhone-class, 375x812, DPR 2),
first paint to interactive < 2.5 s on a cold load, total page weight < 1.5 MB.

Calibration offset: none yet.

Rules:
- Zero external assets: every mesh, material, texture and effect generated in code. three.js itself is
  vendored as the library, nothing else. No downloaded models, textures, HDRIs, fonts or images in `site/`.
- Sound: off by default, opt-in mute toggle, WebAudio-synthesised only (station ambience, whistle,
  wheels). Dropped entirely if it sounds cheap.
- Extra bans (slop list): eyebrow labels, monospace uppercase text, random serif fonts, purple
  gradients, beige, 01/02/03 counters, glowing orbs, shockwave rings, decorative particles, long thin
  decorative lines, em dashes in any text, generic float-up motion.
- Must include: bird-eye angle, tilt-shift depth of field, low-poly facets, a living town (cars,
  smoke, birds, lights, people walking), anxious waiting crowd before, happy boarding after, old steam
  locomotive with carriages, countdown readout, works on mobile portrait and landscape.
- Keep the build runnable at the end of every round.

Time: floor 8h, no hard cap. Started: 2026-12-14 09:00 CET.
Usage: 5h window, about 20% per hour, never 100%.
Hardware: realtime path must stay cheap enough for a mid phone; stills rendered offline at high
sample counts through the same scene code.
Deliverable: the static site in `site/`, a GitHub Pages workflow, a README, and approved stills.
Permissions: download — dev tooling and private reference study images only.
Push — YES (user, 2026-12-14 09:1x: "you may push, the no push instruction is outdated").
Publish — YES, GitHub Pages, at ship time only, after the stills are approved.
`cook/` is working state and is not published.

User's words:
"a small website, hosted on github pages using three js it has a counter to this:
Tue 22 Dec - 07:36 (Germany time)
Before a countdown - shows a small town, train station, people waiting in the pier (Gleis) anxious, world living
when opening the page after the countdown has elapsed, the train arrives to the gleis
People happy board in
low poly look, tilt shift, bird eye angle on the world, the train looks like the old locomotive (harry potter vibe kinda)
use threejs
Should also work for mobile pages
To test performance u can use the mobile emulator"
