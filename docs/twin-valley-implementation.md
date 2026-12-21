# Twin-valley implementation ledger

The [Twin Cities uplift](twin-cities-uplift.md) records the current seven-phase architecture,
versioned generation, railway review, and release decision.


## Rail bridge, mixed verges and walkway follow-up - 18 November 2026

The owner approved the generated JRPG **rail** bridge with proper cast shading (upper crossing),
vegetation C (object shrubs at cliffs, old grass at borders), and covered clay walkway lamps.
The lower **road** bridge is accepted and retained. Otters gain a short bounded trail using the
accepted water ripple. [Selections, provenance, implementation and verification](archive/twin-walkway-phase.md).
New/replacement art must be sampled for owner selection before applying it; mixed forms and
accepted exceptions are deliberate. Final phase checks pass: 3,863 unit tests, ten focused browser cases and
type/build/data/size gates (app 219.6/220 KiB gzip). Rail abutments overlap both banks; the
road bridge remains accepted. Owner review/merge and broader final review remain.


## Cave household and road follow-up - 18 November 2026

Implemented the owner's follow-up: Yamantaka at double map scale; a 1.5-tile cave body with
half-tile entrance; 75% Icmic cooker; reused Maru cook portrait/nomad sprite; sparse existing-style
highland trees/frozen conifers; stone/sandstone/brick road masks and small grassy path stones.
Every cave rest now selects shared-meal and three-companion sleeping paintings through the
actual standing-on POI, keeping other shelters unchanged. Both new rest paintings are delivered.
[Scope, provenance and verification](archive/twin-cave-roads-phase.md). Muted sage and the very slow cave
schedule remain approved. Final phase checks pass: 3,860 unit tests, eight browser cases and
type/build/size/data gates (app 218.0/220 KiB gzip). Owner review/merge and the broader final
integrated review remain pending.

> **Current checkpoint - 18 November 2026:** Muted sage is approved; terrain softening, shrubs, slow cave walks and bounded ambience are implemented. Required illustration backlog: **0**. [Current completion audit](twin-cities-art-status.md) and [terrain decision/evidence](archive/twin-terrain-softening.md) override earlier dated counts and production instructions below.


## Terrain height and palette follow-up - 18 November 2026

The new map now bakes stepped height shading, river-bank bands and soft sand/turf/rock/snow
transitions directly into a shared ground atlas. Ground stays one quad per tile, with no new
per-frame animation or biome/elevation/save changes. The northeast meadow uses a muted sage
palette and sparse broad turf/stone clusters instead of the bright flat green. Cool lichen and
dry olive are available as development review samples; the owner selected sage.
See [terrain samples and implementation notes](archive/twin-terrain-softening.md). Buildings, sprites,
portraits, event cards and the accepted Beedu remain unchanged. The owner approved muted sage. Eight combined browser checks pass; final
integrated review remains pending.


## Landscape and motion follow-up - 18 November 2026

The required illustration backlog remains **zero**. The owner added one focused landscape/
motion pass: simple NES JRPG cliff shrubs and half-size grass/desert border bushes, richer
older-map ground decor, very slow cave residents, cave smoke, subtle river ripples and localized
desert haze. These are implemented with capped static placements and small cached pixel effects;
phase-end browser, build and size checks pass. Desert haze remains after its measured on/off
comparison; the cave software-renderer samples are noisy, as recorded in the phase ledger.
The cave turn is now 120 seconds with a single slow out-and-back, independent of journey-time
jumps. Existing buildings, Beedu and saved geography remain accepted. See the
[landscape/motion ledger](archive/twin-landscape-motion-phase.md) for scope, exact prompt and budgets.

After this pass, the required work is still the final integrated visual/gameplay/save/performance
review, resolving findings, and owner review/merge. Further character and seasonal art is optional.

## Place-view phase delivered — 18 November 2026

All fifteen remaining place panoramas are delivered. Together with the accepted Harappa court,
**all 16 twin-valley stops have individual preferred painted views; no required illustrations remain.**
The new panels are 512×224 full-colour PNGs (16:7), using cozy watercolor/fine ink and distinct
local palettes. Crop/resize only; no palette reduction. Total new art: 3,677,562 bytes. The cave
shows its northeastern green meadow, stream and three mountain depth bands; desert stops stay arid.
The actual place caller selects these through the existing preferred-art registry. Map graphics,
buildings, accepted courtyard, Beedu, portraits, events and gameplay rules are unchanged.

**Next:** finish the integrated crop/readability, fog/dusk, keyboard/touch, cave alternation,
Beedu sighting/event, tram turnaround, optional Kang bust, save/reload and measured frame/load
review. Resolve findings, then review/merge. Extra NPC replacements and seasonal animation takes
remain optional; this is not a new map repaint. Earlier illustration backlog counts below are
historical. See [current audit](twin-cities-art-status.md) and [place production ledger](archive/twin-place-views-phase.md).


## Northeast highlands — owner update, 18 November 2026

The Windward Cave moves from the northwest desert to **(51,12) in the northeast**. Its stable
`poi_northwest_cave_camp` id remains for diaries, discoveries, conversations and quest references.
Fresh and saved twin-city maps receive the same bounded landscape addition; saved city ground,
buildings, roads, rail, other POIs and journey progress remain intact.

Completed in this follow-up: the original sage/mint meadow (now superseded by muted sage);
rounded foothills, bare blue-grey mountains and snow-capped peaks on the north/east border;
and a narrow mountain stream joining the Saraswati. The meadow keeps both residents' local
walking/seated turns and rotating props clear. The northwest Gedrosian margin remains arid.
New ground and hill/mountain forms use **“nes jrpg sprite”**, compact crop/resize-only sources,
simple pixel shapes and layered light/shadow. Buildings and accepted Beedu are unchanged.
The earlier northwest cave instructions below are superseded by this relocation.
See [terrain prompts and rebuild](twin-highlands-jrpg-prompts.md).

The fifteen place-view paintings were subsequently delivered; no required illustrations remain.
The final combined visual/performance review is the remaining required phase.

Phase-end results: typecheck, 1,322 combined UI/content/art/scene checks, production build,
unchanged bundle budgets and all six targeted browser cases pass. Old portrait behavior fails
the new continuity regression. Journey UI loads on travel; the initial app is 219.6 KiB gzipped
within its 220 KiB budget. The new dry-prop atlas is 6,024 bytes; accepted building images and
Beedu map art remain untouched. Exact-head CI and final integrated review remain open.

## Delivered graphics phase — owner update, 18 November 2026

1. **Cards and entry delivered:** replaced the 19 remaining happening fillers and both journey/entry
   banners with distinct cozy watercolor paintings and broader scene palettes. Preserve accepted
   originals as fallbacks. Match named faces/clothing to their existing portraits. The 15 place
   views remain the next phase, rather than claiming the whole illustration programme complete.
2. **Landscape:** reuse suitable older-map cliff and small-decor placements, filtered away from
   roads, rail, buildings, courts and cave routes. Add a sparse generated **“nes jrpg sprite”**
   dry-country set (cactus, flowering cactus, grass and stones). No extra dense texture.
3. **Buildings frozen:** keep all existing building styles, art, lots, positions and proportions.
4. **Global stranger identity:** keep one face before/after introduction; only the visible name
   changes. Unknown profile cards must not redact the identity input used by the portrait hash.
5. **Tram pace:** remove the valley's 100ms/tile override and use the existing 240ms/tile pace,
   2.4 times the previous viewing duration, preserving gameplay time/fare/route/turnaround rules.
6. **Verification/publication:** phase production complete; combined identity, scene, art-resolution
   and ride checks together. Raw generations/reviews remain in existing ignored desktop paths.

## Kang statue material correction — 17 November 2026

Both bust event paintings distinguish sculpture from the living sitter: hair, eyebrows, beard,
moustache, face and cloak read as carved stone, not flesh, hair strands or draped fabric.
The carving stage remains unpainted pale sandstone; its small study is uniform terracotta clay.
At the final unveiling only, **lapis lazuli eye inlays** and basic red-ochre/indigo paint accents
finish the sculpture. Most stone stays bare, especially the carved hair and beard. Living Kang
keeps his dark hair/beard, brown skin and light-indigo dress. This is a painting correction;
quest rules and resource requirements are unchanged. The later event/travel phase above leaves
**15 place views** as the current required illustration backlog.
Exact edit prompts and retained raw-history locations are in [the watercolor ledger](twin-kang-watercolor-prompts.md).

## Latest Kang and phase status — 17 November 2026

Phase-end verification: typecheck, 1,239 focused content/art/retention checks, production build
and bundle budgets pass. The real Kang conversation/optional commission browser case passes,
including loading the new 256px portrait. Unit integration checks select distinct carving and
unveiling paintings through the actual event resolver. Initial test-reader RGB/RGBA mismatch was
corrected; final output is full-colour RGB, without quantization. Latest-head CI remains required.

Kang's NES JRPG sprite now wears **light indigo**. His conversation portrait and the statue
carving/unveiling cards use the owner's initial **simple cozy watercolor** style. The optional
five-beat bust quest and three persistent map stages are wired; these are distinct delivered
paintings, not a generic event fallback. Full-colour resize only. At that historical checkpoint the art
backlog was **15 place views**, all now delivered; see [the phased checklist](twin-cities-art-status.md) and
[original plan checkpoint](twin-cities-art-plan.md#conclusion-checkpoint--17-november-2026).

## Priest Kang character and bust — 17 November 2026

Kang now also uses a generated **“nes jrpg sprite”** twenty-pose overworld sheet. His three bust
quest stages share the same face, headband, beard and cloak silhouette, rendered in sandstone.
Both use compact RGBA sources and resize-only delivery. See [the exact prompt/rebuild ledger](twin-kang-jrpg-prompts.md).
Four of fifteen named overworld identities now have generated JRPG sheets; the other eleven
retain their preceding compact NES sheets. Kang now wears light indigo and has a delivered
cozy watercolor conversation portrait plus carving and unveiling event paintings. The required
illustrations at that historical checkpoint were **15 place views**, subsequently delivered. Beedu remains unchanged.

## Cave household update — 17 November 2026

Mirlepa and Yamantaka now take turns sitting and walking beside the northeast cave. Each
120-second turn leaves one in a generated seated pose while the other follows a short cardinal
out-and-back route. Both use the same approved twenty-pose NES JRPG sheet quality. The routes
stay on opposite sides, avoid other residents, props, water and the entrance, and follow restored
POI coordinates. This is local presentation; neither joins the three city circuit walkers.

Three **“nes jrpg sprite”** props — prayer flags, a fictional solarpunk Icmic cooker and a bonfire —
have paired visual states. Six arrangements change every five journey days and repeat after
thirty days. Returning on the same journey day gives the same arrangement. The cooker is a
fictional insulated terracotta/basket design with a brass reflector, not a historical technology
claim. This adds no fuel consumption, quest gate, combat or saved schema. Large generation
originals remain ignored. See [the prompt and rebuild ledger](twin-cave-jrpg-prompts.md).

> **Current art forms (17 November 2026):** Follow [the element-by-element guide](art-direction.md#current-element-by-element-direction--17-november-2026). New overworld people, wandering animals and trams use **“nes jrpg sprite”**; Beedu alone keeps its accepted small SNES art. Terrain/buildings remain simple NES; off-map portraits/events/places/plates remain painted, with the two Denisovan portrait exceptions. Older prompts below are production history where they conflict; new delivery uses resize only, without colour reduction.

## Approved generated NES JRPG character batch

### Wildlife, transport and documentation follow-up

Final tram import maps generated right/left/down/up to the engine's right/left/up/down rows;
the final delivery checks and typecheck pass. The 18 animal/tram runtime PNGs total 82.8 KB.
The preceding generated character commit's PR CI passed; this new batch requires fresh CI.

The fox, otter, crane and pelican now have generated NES JRPG right/left/front/back sprites;
the ostrich/emu tram has sixteen generated poses with proper end-on geometry. Compact RGBA
inputs are tracked under `assets/source/twins/fauna/` and required by `tools/twin-fauna.json`.
The builder point-enlarges these samples without palette, colour or alpha quantization. Default
fauna rebuilds never write accepted Beedu; `--beedu` is an explicit separate rebuild option.
All 147 focused wildlife/frame/map/docs/RGBA tests pass. The new guide in `art-direction.md`
lists each element's form, and related briefs plus agent entry points link to it. Historical
SNES/quantized production notes are labelled as superseded for the new JRPG art.

Nemi, Mirlepa and Yamantaka now use the owner-approved generated “nes jrpg sprite” direction,
with sixteen standing/walking poses and four seated facings each. Back views show backs;
east/west profiles and Yamantaka's three-head silhouette were inspected in the generated sheets.
Compact RGBA source atlases live in `assets/source/twins/people/`; the manifest requires them,
so missing accepted sources fail instead of silently reverting to the interim art. The builder
only rearranges source pixels into the existing 20-frame runtime strips. No palette or alpha
quantization is applied. Large raw sheets and review composites stay ignored. The remaining
twelve named sheets retain the earlier cute NES art. Beedu is accepted and unchanged.
Batch verification: all 56 character/source/resident/traveller tests pass. The new source guard
compares every delivered RGBA row against the tracked atlas, catching dropped or reordered poses,
colour reduction and alpha changes. Sprite-manifest checks pass; Beedu's asset and builder have
no diff. The preceding commit's full push and PR CI were green; this batch requires fresh CI.

## Overworld art follow-up

After game PR #262 opened, the owner requested cuter carrier-like map characters and animals.
All fifteen named sheets now use round larger heads, compact bodies and short limbs. Mirlepa
has folded knees, closed eyes and a woven cap; Yamantaka keeps three separate heads and one
small coat. The two Denisovan skin ramps follow their fairer portrait direction.
Four animal species and both ostrich-tram atlases have new outlined silhouettes and faces.
Beedu uses the owner's sole SNES exception: a finer 48×32 logical grid delivered in the existing
96×64 cells, curved wings, small cephalic fins, a whip tail and restrained shading. No animation
counts, actor counts, world layout, movement, runtime draw calls or collision rules changed.
All sources remain reproducible; raw review sheets remain ignored. Phase-end checks for this
art follow-up are recorded after the earlier gameplay results below.

Sprite follow-up checks: 139 wildlife/map/frame/story tests plus 17 character-sheet tests pass;
the sprite manifest validates. The 34 updated runtime images total approximately 44.8 KB.
Review composite: ignored `dump/twin-city-art-review/cute-sprite-review.png`, including the
original carrier for comparison. No image-generation or palette-reduction pass was used.
The previous PR pipeline passed its build/unit gate but failed two dusk carrier conversations.
Reproduction showed the cave had entered the road-company stop pool. It is now excluded with
the other expansion stops, restoring established routes rather than changing test coordinates.
After the fix, all 34 traveller tests and both previously failing keyboard/touch dusk browser
cases pass. Follow-up total: 190 relevant unit/frame checks plus the two browser regressions.

Owner authorized phased implementation and new review branches on 17 November 2026.
This ledger distinguishes authored code from validated / published work. Do not treat the
original planning estimates or a completed source edit as evidence that the game passed CI.

## Phase 1: canon and conversation states — authored

Canon 3.8.0 is exported by the lore repository's exporter. New content: the Windward Cave
POI; Mirlepa and three-headed Yamantaka; intermittent cook/herder NPCs; Priest Kang; the cave
discovery and welcome; the actual-flight beedu event; and Kang's optional five-beat bust arc.
The existing Denisovan culture is reused and the character-species vocabulary gains Denisovan.
Named Denisovans retain their own identity and Maru contacts. No random culture pool is added.

Kang is explicitly invited through “Ask about making the bust”. Declining leaves the invitation
open. Court site selection, preparation, carving and unveiling occur on return visits, with
existing story flags. The finished life-size head-and-shoulders bust remains a Harappa courtyard
object. Workers' dialogue changes after unveiling. Flight-witness dialogue requires a personal
sighting flag, rather than unlocking from a rumour. Flags are passed consistently to line
selection and hearing so dialogue indices describe the same available set.

## Phase 2: geography, people and story scenery — authored

The cave is at the northwestern anchor (5,5), on the existing walkable rocky margin. Adding it
to a saved map does not cut a Manhattan road through the ridge or rebuild city ground. The
existing High Camp inspires a stable household; only the cook/herder visits change by day.

All fifteen NPC identities (thirteen main characters plus two helpers) use compact code-authored
NES sheets and the existing character loader. Yamantaka has a wider 34×40 cell with three
separate head masses, Mirlepa uses seated poses, and one helper at most appears. The cave's
central threshold is reserved. Static residents share traveller scale, row depth and culling.

A seven-frame story atlas supplies the cave, hearth/fold, sand accent and three bust stages.
The bust site is chosen from dry courtyard corners clear of existing POIs, roots and routes;
its scenery slot is reserved before house placement. Existing accepted map assets remain.

Rebuild: `node tools/build-twin-people.js` and `node tools/build-twin-stories.js`.

## Phase 3: beedu and narrative connection — authored

`content/beedu.ts` caches a validated western sand–coast loop and derives one lifecycle from
supplied scene time. The renderer owns one body, one flattened kite-style shadow and one short
sand accent. Flight has hidden, sand-stirring, emerging, gliding, descending and burrowing states.
The clock is not advanced by player steps or rendered-frame counts. Reduced motion keeps the
wing still and reduces the sand effect. Invalid routes produce no ambient animal.

Only a real nearby, visible flight reports a sighting. Fog and camera bounds are checked;
the event waits for movement/riding, another card, conversation or panel to finish. Its prose
describes a sighting already made, so queueing cannot falsely keep a vanished animal overhead.
The introductory event is deduplicated through existing history; later conversations use
the persistent witness fact. No mount, combat, harvesting or compulsory rare-spawn gate is added.

## Art delivery — in progress

The built-in image generator recovered after the desktop reboot. The original ten twin-valley
portraits now have 256×256 full-colour painted deliveries. Mirlepa and Yamantaka also have
portraits: JoJo-inspired anime linework, fairer Tibetan-inspired faces, Kalash-inspired highland
dress, the established earth palette, and exactly three heads for Yamantaka. Kia portraits were
corrected against existing Kia face references to light open wraps and marsh flowers, preserving
their faces and ages. All were resized only, without colour quantization. Sources stay ignored.
No paid CLI/API fallback was used. At that earlier checkpoint Kang’s portrait and the remaining
event/place/journey paintings were pending; the latest Kang delivery and current 15-view list
are recorded above.

Generated portraits/event paintings use the existing preferred-edition path and art
manifest. Follow `twin-portrait-prompts.md` and the original
plan's face/costume requirements. Keep sources and review captures in their established ignored
desktop locations and ship only compact runtime outputs.

## Verification and publication

The owner authorized phase-end testing on 17 November. The corrected full unit run passes:
163 files and 3,640 tests (`npm test -- --maxWorkers=2`). Typecheck, canon-lock and sprite-manifest
checks pass. The integration production build and bundle budgets passed (app 218.0/220 KB gzip,
canon 130.3/350 KB); exact final-head build results must still be confirmed by CI.
Lore schema/reference lint, playability and export-boundary checks pass, including the actual
sibling bundle comparison. Canon is 3.8.0, with 939 lore entities and 602 exported entities.

The first unrestricted unit attempt hit sandbox cache permissions; the host run was overloaded.
The corrected two-worker full run is green. Phase-end checks caught and fixed missing People-diary
gifts on the new introductions, a delta column that disabled beedu flights, the typed activity ref,
new language inks / role fallbacks, adapter coverage, stale counts and unfinished story-art names.
Quest art uses the established fallback until accepted paintings are delivered; tests were not
weakened to allow missing files.

The first targeted browser run passed four cases and failed three: two new cases used a wrong
button selector; one desktop case stayed on the loading state. Selectors were corrected from the
captured DOM. The isolated run passed six cases; the Kang case additionally needed the card's
normal “Go on” confirmation after each choice. That corrected case now passes separately:
all seven targeted cases are green across the final run and focused rerun. This covers actual
cave conversations/portraits, optional commission/decline/reopen/accept, named NES identities,
city materials and desktop/mobile courtyard paintings. All test screenshots,
logs and raw generations remain in ignored storage. No final performance review is claimed.

Git refreshes recovered after reboot. Both checkouts use fresh `feat/twin-valley-stories` branches
from refreshed main. Previous game PR #261 is merged: head `21edff01f3f4da508b26893e77077e125a224971`,
merge `129a78a6b7b63b6ecfbc212a9ceb273b9585fbd8`, merged 16 November 2026 at 21:39:35 UTC.
Previous lore PR #167 is merged: head `5dd4457c4734ea0256ade498e3a3f347f96bd77f`,
merge `e5f07f57b4e68e1619d1888604c69155e97dff70`, merged 14 November at 17:01:47 UTC.
The new lore commit is `9a882d07d9e49e3c456b25c613961158aa8a114c`, published in
[lore PR #168](https://github.com/lordlebu/SouthOfTethys/pull/168). Its exact-head push validation,
PR validation and additional CI all passed. The game implementation is published in
[game PR #262](https://github.com/lordlebu/4000BCESaraswathy/pull/262), initially at
`6c26e2207932fd69426b806202737605fb3ff120`. Its build/unit job passed; the two dusk carrier
browser failures are addressed and verified by this art follow-up. The updated exact-head
pipeline remains the merge gate; do not describe the previous failing run as green.
Before publishing, refresh main and verify previous merges, then place compatible work on one
fresh review branch per repository. The lore PR and game PR must link their canon dependency.
