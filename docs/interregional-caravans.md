# Along the old river

The owner authorized private Gorur Gari journeys between the Camp in the Kilns
at Lothal and the Caravan Ground at North Dwarka on 14 December 2026.
[SouthOfTethys #203](https://github.com/lordlebu/SouthOfTethys/pull/203)
records the permission at both ends. The Elephantbird service keeps its normal
keeper, vehicle, fare in time and illustrated crossing. Harappa and Lothal
are linked by coastal dhow.

## Taking the cart

At either camp choose **Prepare caravan**. Varuna and Mithra can set out
alone together or take their existing Harappa recruits. Load one prepared
meal per person, a water skin and a reed mat. The shared starter issue
can be collected once. Spare arrows are optional.

Choose **Continue journey** to set off. At the next stretch the cart waits
for the party. **Halt at campsite** goes to the clearing. Use the party
roster to walk beside the cart or regroup. Explore the clearing before
pitching camp. Wildlife observations and traveller meetings leave diary
entries. The central station has one bundle of five arrows for the party.
Fill either quiver from cargo and choose **Target practice** to visit the
reed targets. Exit to rejoin the same cart.

**Make camp** starts the existing living camp routine. Share a meal, take
a short rest or stay until dawn, then pack. The journey clock counts road
tiles and completed activities. The arrival step adds no second fare.
**Return** retraces the same road. **Arrive** unpacks the cart at the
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
  there, keeping rendering and animation separate. There is no combat system.

## Verification

Run `npx vitest run test/caravan.test.ts test/expedition.test.ts` and
`npm run test:e2e -- e2e/caravan.spec.ts --workers=1`. For a release check,
point PLAYWRIGHT_BASE_URL at the production preview and set PINAKA_RECORD_VIDEO
to 1. Inspect the clearing, both segment changes and the final regional landing.
See [testing](testing.md) for the full CI and regression commands.
