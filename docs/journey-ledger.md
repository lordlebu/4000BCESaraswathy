# Interregional journeys · implementation ledger

Depends on lordlebu/SouthOfTethys#204, export 3.15.0 at 25a36f6b46b136995304c470df63ab16a989c991. Draft pending owner review.

| Route | Organizers and anchors | Current integration |
|---|---|---|
| Dwarka – Lothal | Jarro at Caravan Ground, Kunch at Camp in the Kilns | Playable private Gorur Gari, public Elephantbird compatibility |
| Lothal – Narmada | Kunch at camp, Marn at High Camp | Elephantbird compatibility |
| Aravali – Narmada | Hesh at Rail-Head, Marn at High Camp | Elephantbird compatibility |
| Aravali – Twin Cities | Hesh at Rail-Head, Tavra at Harappa Station | Elephantbird compatibility |
| Lothal – Twin Cities | Thrali at camp, Hutel at Twin Landing | Illustrated dhow |
| Lothal – Aravali | Thrali at camp, Hesh at Rail-Head | Illustrated dhow |
| Aravali – Narmada – Meru | Selu, Varni, Tseru at dedicated platforms | Existing service, coach and schedule with intended stops |

## Ownership and migration

The optional passage in the existing save identifies a committed trip and its pending card. An absent passage keeps old expedition and train checkpoints playable without a retroactive charge or origin card. Existing expedition data owns cargo, seed, signatures and supplies. The railway owns manifests, position and timetable. Passenger settlements append a diary entry keyed by trip ID. Prior region bakes retain their old sites and get a platform on reachable ground. Meru uses the reserved shelf. Service anchor IDs remain stable.

## Verification and outstanding work

Canon lint, playability, export boundary and canon CI passed. Typecheck, data lock, sprite and caravan flora checks ran locally. New route and reversal tests passed for 100 seeds per direction on each of four public corridors. Station approach placement and the Aravali coastal anchor passed 100 layouts per region. The 4,833-test suite passed locally and in CI at 2bdeaef. After correcting the three failing browser cases, the Lothal crossing, Meru grade and four-person arrival, reload and return journey each passed in Chromium. The final build and typecheck passed. Resuming a validated end-of-road checkpoint now opens the Arrive action directly. Only a newly confirmed draft in the same scene reuses its verified route. Startup moved from 192.36 through 192.90 to 193.04 KiB gzipped, above the optimization target and within enforced budgets. Production captures cover Dwarka departure and Lothal to Aravali arrival. Verification continued in a memory-backed checkout after the workspace became read-only. Check CI on both final heads before release.

Public cart profiles are generator-tested. They still use the illustrated crossing in the UI pending approval and integration of the Elephantbird atlas. No new live walking or vehicle permissions. The regional platforms use travel markers and existing railway art. Bespoke regional scenery and portraits remain pending. Review Rail-Head departure, station identities and vocabulary, and the two separate art sheets together. Confirm service presence, legacy recovery, modal ordering, Soma transfers and desktop and mobile regression evidence before release. Do not merge or deploy without explicit authorization.
