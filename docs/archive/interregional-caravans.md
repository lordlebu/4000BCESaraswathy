# Along the old river

> Historical evidence. See the [archive index](README.md) for current guidance.

The owner authorized private Gorur Gari journeys between the Camp in the Kilns
at Lothal and the Caravan Ground at North Dwarka on 14 December 2026.
[SouthOfTethys #203](https://github.com/lordlebu/SouthOfTethys/pull/203)
records the permission at both ends. The Elephantbird service keeps its normal
keeper, vehicle, fare in time and illustrated crossing. Harappa and Lothal
are linked by coastal dhow.

## Taking the cart

At either camp choose **Travel from here**. Choose a destination and, where offered,
public Elephantbird or private Gorur Gari. **Load provisions** fills only the missing supplies. Varuna and Mithra can set out
alone together or take their existing Harappa recruits. Load one prepared
meal per person, a water skin and a reed mat. The shared starter issue
can be collected once. Spare arrows are optional.

Choose **Continue journey** to set off. At the next stretch the cart waits
for the party. **Halt at campsite** goes to the clearing. Use the party
roster to walk beside the cart or regroup. Explore the clearing before
pitching camp. Wildlife observations and traveller meetings leave diary
entries. The central station has one bundle of five arrows for the party.
Fill Varuna’s quiver from cargo and choose **Target practice** at the halted cart.
A charging target uses an open lane in that clearing. Resolve it or retreat before continuing.

**Make camp** starts the existing living camp routine. Share a meal, take
a short rest or stay until dawn, then pack. The journey clock counts road
tiles and completed activities. The arrival step adds no second fare.
Confirm **Turn back** at a safe halt to retrace the same road. **Enter** with the region name unpacks the cart at the
destination. A later trip from there starts a new journey.

## Architecture and compatibility

- The expedition registry checks reciprocal private permissions and both
  regional arrival anchors. The game resolves the existing vehicle record.
  The ordered corridor profile controls segment count and station access.
- Version 1 samples an old channel on a shared longitudinal axis. Terrain
  costs steer the path between reserved crossing points. A bounded retry
  sequence checks the rig in both directions and the camp layout. The same
  curved path mask draws Meru trails and the road surface. Existing painted
  terrain, court props, camp pieces and the layered vehicle atlas supply art.
- The optional caravan state on the existing vehicle record contains the
  journey seed, version, segment, layout signatures, visit keys and quivers.
  No global save reset is required. A mismatched road cannot resume. Use the
  recovery action to unpack at the departure point. Never replace the saved
  signatures on resume.
- The scene commits each movement or activity through the revision-checked
  expedition event. Segment edges share one checkpoint. The regional arrival
  acknowledgement controls final inventory and diary settlement. Party
  identity and duties remain in the journey party record.
- Roadside commands are accepted at a halted clearing with the party together.
  Future activities should define eligibility, state deltas and elapsed time
  there, keeping rendering and animation separate. The optional drill pauses travel.

## Verification

Run `npx vitest run test/caravan.test.ts test/expedition.test.ts` and
`npm run test:e2e -- e2e/caravan.spec.ts --workers=1`. For a release check,
point PLAYWRIGHT_BASE_URL at the production preview and set PINAKA_RECORD_VIDEO
to 1. Inspect the clearing, both segment changes and the final regional landing.
See [testing](../testing.md) for the full CI and regression commands.

## Arrival, rendering and review

The last `arrived` road checkpoint is the durable retry point. The Enter
action publishes the intended address before requesting the next scene.
A reload before the matching scene acknowledgement resumes at the saved
departure camp with the cart still packed. A failed acknowledgement restores
that address. A successful one synchronously commits the map, unpacked
inventory, returned vehicle record and diary entry through the existing
journey save. No second time charge is made. The four-person browser test
holds the next animation frame to exercise the interruption window.

Each corridor segment selects a roadside profile. Its regional traveller pool,
habitat, observations, dialogue by duty and allowed actions load at preparation.
The menu and simulation use the same permissions. Visit keys remain per
segment even if a future corridor repeats a habitat.

Road curves follow the ordered checkpoints. Surface wear, windblown edges,
the lay-by and clustered ground cover are rendered over the existing signed
terrain. They add no blocking objects. The shared moisture field carries the
riverbank colours across the map edges. Existing regional flora, overdraw and
feature sheets supply the planting and rock art.

Open the Playwright HTML reports attached to the CI run for the PR head.
The caravan tests include the three stretches, a moving cart, a four-person
party and daylight and night camps. Compare with the base camp and habitat
captures in `meru.spec.ts` and the four-person clearing in
`soma-foothills.spec.ts`. The Meru review URL requires the development server.
The caravan and Soma clearing tests also run against a production preview.

## Environmental artwork

On 14 December 2026 the owner selected all 16 frames of the old-river sheet.
The source PNG and crop ledger live in `assets/source/expedition/`. Each row
records the stable frame ID, intended habitat, source rectangle and width in
world pixels. Run `node tools/build-caravan-flora.js` to repack the atlas or
add `--check` to compare both production files. The builder samples the
approved RGBA pixels at half display scale. The scene draws them at 2× with
nearest-neighbour filtering.

The caravan scene loads the river atlas and shares the Meru landscape sheet.
The workshop keeps the courtyard neem. `caravanScenery.ts` groups existing
obstacle positions into groves, thorn country, riverbanks and rocky ground.
Orchards use level delta sites with a preference for groups visible from the
same bend. Reed clumps follow marsh and water margins. Only walking-height
ground cover extends past the signed anchors. The same planting plan guides
the meadow, moss, stone and earth patches under the props.

The two reference seeds are `road-company` and `herons-at-dawn`. The scenery
test checks their six pre-art signatures, compares the solid positions,
checks the road and camp exclusions and verifies all 16 frames are used.
The browser crossing checks atlas reuse between stretches.
