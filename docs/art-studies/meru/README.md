# Meru · The clearing below Woodland Passage

**Direction selected. Hosted playtest pending.** [Production assembly](production.png) · [Rail and flora selection](selection.png) · [First comparison](comparison.png)

## Production ledger

The owner selected B with simpler clusters, higher roofs and cooler greens, then
approved rail A, lotus B and bracts C. The production image uses the real
woodland-walk terrain bake and scene placements at the study scale. This static
assembly omits live shadows, fog, lighting and animation. No scene plate ships.

Run `node tools/build-meru-field.js` from the root. Original ImageGen sheets
in assets/source are meru-clearing-kit.png, meru-verges.png and meru-rail-plants.png.
The builder records exact nearest crops, alpha and split points. It appends 21
sprites and eight top/base pairs to the original foothills materials in
assets/meru/field.png and field.json. WorldScene selects meru:foothills-art via
fieldFrame. The passage uses tread, pine, fir, moss-rock and low growth. Lodge,
kitchen, canvas, storehouse, counter and station use separate roofs. The upper
beds use lotus and bracts. Soma, snow, actors and illustrations retain their sources.

Run `python3 tools/build-railway-art.py --meru` and repeat with `--check`.
RailPlatformScene and railExteriorView consume assets/railway/foothills.webp,
foothills-foreground.webp, foothills-animation.webp, locomotive.webp and coach.webp.
Both travel directions use the same stock. The original running gear stays below
rows 62 and 61 respectively. Retain the original station and train inputs.
Earlier runtime cuts are recorded in commit 2090de7. No interior changes.

## Initial comparison and audit history

A northbound traveller should see the way out of camp before reaching its centre.
In A, a horizontal track runs into a miniature landscape whose steps narrow toward a horizon.
The kitchen, headquarters and shelter each imply a different viewing height.
In B, the worn clearing becomes a chain of flat stones between two pines.
The kitchen roof marks the eastern edge. A low bench and fire ring balance it
without closing the approach. Sparse flowers break up the line between grass and rock.
The opening between trees needs to remain visible at dusk.

B tests one shelter and a ground transition. It omits the surrounding station, headquarters,
tents and other working buildings to isolate proportions. Keep all their roles, access
and collision when recomposing the whole route. Check the shelter's low eave and the
density of the roof weave against Varuna before producing separate sprites.
No study image is loaded by the game.

## Scene registration

PR #345 landed at 31d32a1533c9b17d0a056e2871c649a03cb9f561.
On field_map_meru_foothills, walk north from poi_station_meru_foothills (24,30)
to poi_meru_base_camp (24,28). Accept the University commission and stay at camp.
The two northward steps lead to meru-woodland-mouth (24,26). Enter upper woodland,
withdraw and return to camp. The accepted commission stays on the foothills until
the crossing. The event watercolor is independent of the walking scene.

A is a static reconstruction from buildFieldMap, planScene and bakeMeruTerrain with
seed woodland-walk. The 288 × 192 ground crop begins at (640,776) in the 32 px bake.
Expand it fourfold with nearest sampling. Draw Meru scenery by depth, the authored
offsets and spans, using the lower centre of each sprite. Omit fog, lamps, live
lighting, projected scenery shadows, crowds and UI. This is a reference for composition,
not a browser capture. The current passage spans 2.75 tiles. The kitchen is a
conditional placement at (27.06,29.94), distinct from the headquarters hall.

B uses an original ImageGen background informed by the owner's route and settlement
studies (44021 and 44022). Preserve clearing.png at 1536 × 1024. For the comparison
sample the full image at 1152 × 768 with nearest filtering. Composite the same
Varuna northbound cell (26 × 40 at +130+0 from assets/varuna-overworld.png)
at 52 × 80, feet (576,480), above the shared contact ellipse. Both views show
the step halfway between camp and the next tile. The board uses half-size overviews
and three 384 × 368 native crops at (380,150), (733,147) and (10,390).
Neither owner collage belongs in the runtime. The [art plan](../../art-asks.md)
records the study direction. The approved production sheets now have their own cards.

## Pre-production asset ledger

Paths below are relative to assets/meru unless specified. Decisions concern new
overworld work. The production ledger above supersedes this initial assessment.

| Decision | Source and actual caller | Finding |
| --- | --- | --- |
| KEEP | ascent.png snow frames, ascentArt.ts and meru:ascent | Preserve snow pixels, irregular margins, exposed stone and the existing snow bake. |
| KEEP | soma-plant.png via meru:soma-plant and meruSoma | Protected specimen and fog rules remain separate from decorative flora. |
| KEEP | sentinel, gardener, keeper, captain, east and west -walk.png sheets via valleyPeople and watchView | Six identities and directional poses. Original sentinel.png, gardener.png and keeper.png remain reference crops. |
| KEEP | Varuna, Mithra, Mirlepa and Yamantaka overworld sheets, portraits, place and event watercolors, rail interiors | Preserve identities and native colors. Keep the watch poses and separate range weapon anchors. |
| REFINE | foothills.png and foothills.json via meru:foothills-art, meruTerrain and meruScenery | Keep the material sampler and seeded layout. Extend tread north of camp, thin understory around interactions and group juniper, shade-tree, verge, talus and boulders by slope. Preserve steps and crossing anchors. |
| REFINE | woodland.png via meru:brook, granite.png via meru:shelf and non-snow ascent formations | The brook supplies water samples. Match bank height and rock tops to the ground plane. No new water. |
| REFINE | assets/camps/adventurers-1.png through -3.png via meruTent, meruCargo, meruRack | Align tent, cargo, hearth and working space with the open approach. Keep camp identities. |
| REPLACE | passage.png via WorldScene meru:passage | Receding painted stairs obscure the transition. Compose a walkable opening with separate flanks and overhead crowns. |
| REPLACE | camp.png via meru:kitchen, station.png via meru:platform, hall/store/bench/shelter frames in foothills.png | Match roof planes, wall heights, entrance steps and contact shadows. Source crops from assets/source/meru-sites.png remain archived. |
| REPLACE | blue-lotus.png and brahmakamalam.png via meru:blue-lotus and meru:brahmakamalam on upper Meru | Separate blue blooms and notched pads with open water. Root compact cream bracts in moist rock with low foliage. Keep interaction and protection rules. |
| REPLACE after review | Overworld rail exteriors only | Check gauge, boarding and coach identity. railStationArt uses assets/railway/locomotive.webp and coach.webp with ground-track.webp. Keep platform plates, interiors and illustrations separate. |

## Grounding evidence

Alpha bounds on all 20 frames put Varuna and Mithra's foot edge at 40, and Mirlepa
and Yamantaka's at 39. Their standing heights in source pixels are 40, 40, 36 and 29.
The existing walkingSize already compensates for both cave characters. The regular
expedition walkers are Varuna and Mithra. The previous party scale bypass alone
does not establish that either cave character floated. All 16 gardener frames
have two clear top rows. East and west carry 12 extra columns per side and retain
the same bottom edge through frames 16–20.

The previous mark used the arrival biome and centred a padded cell on the departure
tile. Painted centres fell 42–50 world units below that centre even before a
forecourt offset. Arrival-only fading also missed intermediate positions.
These are confirmed geometry differences. Actual appearance in motion, frame
pacing and boarding still require [hosted review](../../../src/PLAYTEST.md).
