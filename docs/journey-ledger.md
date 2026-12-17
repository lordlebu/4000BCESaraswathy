# Interregional journeys · implementation ledger

Depends on lordlebu/SouthOfTethys#204, export 3.15.0 at d2a5e07b5d064247e2f4c5a968dff41b41c95715. Draft pending release review.

| Route | Organizers and anchors | Current integration |
|---|---|---|
| Dwarka – Lothal | Jarro at Caravan Ground, Kunch at Camp in the Kilns | Playable private Gorur Gari, public Elephantbird caravan |
| Lothal – Narmada | Kunch at camp, Marn at High Camp | Elephantbird caravan |
| Aravali – Narmada | Hesh at Rail-Head, Marn at High Camp | Elephantbird caravan |
| Aravali – Twin Cities | Hesh at Rail-Head, Tavra at Harappa Station | Elephantbird caravan |
| Lothal – Twin Cities | Thrali at camp, Hutel at Twin Landing | Illustrated dhow |
| Lothal – Aravali | Thrali at camp, Hesh at Rail-Head | Illustrated dhow |
| Aravali – Narmada – Meru | Selu, Varni, Tseru at dedicated platforms | Existing service, coach and schedule with intended stops |

## Ownership and migration

The optional passage in the existing save identifies a committed trip and its pending card. An absent passage keeps old expedition and train checkpoints playable without a retroactive charge or origin card. Existing expedition data owns cargo, seed, signatures and supplies. The railway owns manifests, position and timetable. Passenger settlements append a diary entry keyed by trip ID. Prior region bakes retain their old sites and get a platform on reachable ground. Meru uses the reserved shelf. Service anchor IDs remain stable.

A read of an old illustrated cart departure with no expedition leaves the traveller at the original camp to rebook. An old crossing already on the destination map waits for the actual landing point. No cargo or party is synthesized. Invalid boarding records cannot replay the origin card. A saved Soma leg owns its narrative position and applies its original clock and inventory rules independently of railway tickets.

## Acceptance update

- The six road and harbour sites now publish their based vehicles. The active scene reports usable stands. Conversation and Travel check the same site, player, organizer, service, capacity and conflicting journeys. Passenger tickets allow solo travel. Carts share party duties, provisions, cargo, route validation and settlement.
- Both [source sheets](https://github.com/lordlebu/4000BCESaraswathy/tree/9a9216dcddae85d3bcbc5698aab56bde6a5cefe5) received owner approval. The original PNGs are under assets/source/journeys. Run `node tools/build-journey-art.js --check` to reproduce the crop and frame checks. Each animal uses its own footprint in expeditionTransport. Both rigs share the 80 × 64 pivot and cart frames. The three 164 × 90 station frames include the keeper and use the existing one-tile interaction point. Full plates and portraits use the folio registry. Existing railway platforms and coach scenes are unchanged.
- Unit integration exercises all 20 directed offers, including ten real road traversals, six rail legs and four maritime lifecycle checks. Seed tests cover both directions of all four public cart corridors. Production Playwright records the four public roads, two dhow crossings, and railway boarding, temporary stops and final arrival. Review attachments in the Actions production art report. Prior measured startup was 193.04 KiB gzipped. Current commit-specific results belong in the PR to avoid changing the verified head.
- Canon lint, playability, export comparison and both canon workflows passed. Local typecheck, reproducible artwork and focused tests passed. Both PRs stay unmerged pending owner release authorization.
- On 892177a the production report passed all 15 checks and all four push browser shards passed. Three unit failures identified missing adapter accounting, a stale Meru text-only expectation and oversized portraits. Registered the adapted vehicle field, asserted the dedicated station and all remaining text-only entries, and resized the three portraits below the unchanged 150 KiB limit. All 66 focused checks passed. See PR #326 for final head verification and retained evidence.

## Final canon approval

The owner approved Selu, Varni, Tseru and Hesh’s landward Rail-Head departure. Canon de1697f corrects Hesh’s Narmada offer and separates directional prose on all six corridors. Only places.json and its lock changed in the export. The journey acceptance test checks the physical offer, both card directions and distinct reciprocal narration. No migration, service, art or permission changes. Screenshots stay on the separate review branch. See both PRs for final CI results.

## Cart presentation

- Both rigs share the same packed bed, fitted load and foreground rails. The wheel phase advances every 12 world pixels and holds while stopped. Animal gait, simulation, pivots, saves and collision geometry are unchanged.
- Rebuild the approved ox sheet with `python3 tools/build-expedition-vehicle.py`, then run `node tools/build-journey-art.js` for the bird. Both accept `--check`. Rows 0 and 5 are the bed and cargo. Rows 7–10 contain the rails and four wheel positions.
- Nine focused tests and the isolated Phaser fixture passed locally. The production-art build adds a fixture page only for Playwright. Its four contact sheets each show down, up, right and left with two stationary frames, four moving frames and two final stationary frames. Pixel checks follow each wheel relative to the pivot and compare empty and loaded renders. Evidence remains outside the merge diff. See PR #326 for commit-specific CI results.
