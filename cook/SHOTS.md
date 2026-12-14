# Shots

Fixed camera presets in `site/src/camera.js`. Every round renders the identical framing.
The study set is "same quality, own style": layout and content are ours, the references set the
bar for light, colour, material and detail. Reference notes and measured hexes are from the
study pass; see `cook/refs/SOURCES.md` for provenance.

| Shot | Preset | Shows | Camera | Leads on | Watch for |
|---|---|---|---|---|---|
| S01 | `S01` hero | Bird-eye over the Bahnhof, town behind, track sweeping off to the glow | pos (96, 86, 112) look (2, 4, 8), fov 27, 07:36 blue hour | composition, light | far distance must stay detailed; focus band must land on the platform |
| S02 | `S02` | Along Gleis 1, the waiting crowd reads as a crowd | pos (58, 34, 46) look (-8, 3, 4), fov 30 | crowd posture, lamp pools | anxiety must read from posture and spacing, not faces |
| S03 | `S03` | Three-quarter on the engine running in | pos (52, 20, 40) look (6, 3.2, 1), fov 34 | materials, motion | three materials on the engine; rods in step; steam driven by the chuff |
| S04 | `S04` | Boarding, close on the carriage doors | pos (12, 15, 36) look (-18, 2.6, 3), fov 32 | motion, colour | the relief must be legible; no one may slide or pop |
| S05 | `S05` | Wide over the whole town, the diorama read | pos (128, 148, 168) look (-6, 6, 26), fov 26 | detail density, colour | no copy-paste buildings; roofs must carry the silhouette |
| M01 | `S01` portrait | The hero shot on a phone | 390x844 at dpr 3, fov widened by aspect | composition on mobile | the station must not shrink to nothing |
| M03 | `S03` portrait | Arrival on a phone | 390x844 at dpr 3 | motion on mobile | frame rate, not just looks |
| M04 | `S04` portrait | Boarding on a phone | 390x844 at dpr 3 | crowd on mobile | thinned crowd must still read as full |

## What each reference leads on

| Ref | Leads on | Ignored for |
|---|---|---|
| R05 York trainshed, tilt-shift | the curving fan of track; canopy maroon tying station to engine | its flat overcast light |
| R06 alpine village, miniature | blue-black conifer shade; the focus-band falloff | its saturated midday meadow |
| R04 night station, tilt-shift | lighting ratio: one narrow emissive line, everything else crushed | its near-total blackness |
| R07 crimson loco broadside | proportions: boiler length vs driver diameter vs cab height | its daylight sky |
| R08 Olton Hall from above | the roof plan, which is the angle this camera sees; base crimson 0x561a1a | its shadowless overcast |
| R09 crimson loco three-quarter | the three-material split on the engine | its low heroic angle |
| R03 dense village cluster | roof density: many small roofs packed tight carry the silhouette | its grey studio void |
| R01 stepped-water diorama | quantised depth bands, used here on the frozen river | its studio light |
| R11 station render | open lattice canopy trusses; arched bays with a taller centre block | its desaturated grey |
| R02 castle diorama | one flat colour doing most of the frame | its midday sky |
| R10 low-poly railcar | the faceted nose: few large planes, hard creases | its red livery |
| R12 cutaway box diorama | a dark surround making the lit interior glow without bloom | its cutaway framing |
