# Player-facing fallback register

[Engineering policy and severity definitions](../AGENTS.md#engineering-quality-and-fallback-review)
govern this register. Resolved entries retain their original severity.

| Component and trigger | Intended and observed behaviour, impact | Class, intent and disposition | Verification |
| --- | --- | --- | --- |
| Western foothills · unseen site or interrupted path | Keep exploration open. Withhold exact guidance until a route is known. Remember terrain independently of permission. | F0 deliberate. The old bearing to an unseen site and visible terrain under fog were F2 leaks corrected here. | `actionable.test.ts`, `meruFoothills.test.ts`, `save.test.ts` and the [pilot](gameplay.md#western-foothills). |
| Bow & Hearth | Named meals used to strand returning parties. Transfers and camp meals now resolve the same stacks. The currently requested delivery is reserved before preparing supplies. A blocked firing lane or unloaded drill art permits retreat with ammunition intact. Movement cancels a draw. The isolated cliff comparison keeps the approved atlas in ordinary play. | F3 repeat travel corrected. F0 deliberate safe exit. | `repeatTravel.test.ts`, `provisions.test.ts`, `bowEncounter.test.ts`, field and caravan browser scenarios. |
| Salt & Silt | An invalid layout or unavailable texture enters field-load recovery. Both regenerated regions shipped together in v21 and remain together in [v22](persistence.md). | F0 intentional separation. F1 all 18 sites and supporting dwellings approved. Missing site assignments trigger field-load recovery. F2 living mangroves on exposed seabed corrected. F3 tower and reed supply protected by seeded salvage. The separate production review build needs explicit opt-in and shares no journeys with ordinary play. | `basinHabitat.test.ts`, `coastWorker.test.ts`, `salt.test.ts`, `coast-review.spec.ts` and the [ledger](salt-and-silt.md). |
| `game/scenes/WorldScene.ts` · focus returns before Phaser clears its keyboard queue | Checking only current focus let a conversation key replay as a zoom or movement command. Resetting held keys alone left the queue intact. | F3 unintended movement risk, corrected. Require field ownership at capture and consumption, consume taps once and check held keys against the original press. | `fieldKeyboard.test.ts` exercises Phaser queue replay and held directions. `talking.spec.ts` checks actual portrait framing before and after Escape. |
| `content/presence.ts` · `whoIsHere` and `content/happenings.ts` · `surroundingsAt` receive a foreign POI | A stale Harappa court could supply its residents or place prose on another map. Reject a foreign place before composing a scene. | F2 invalid context, unintended. Corrected at lookup and notification boundaries. | `regionalIntegrity.test.ts` reproduces both lookups and checks regional art bindings. |
| `ui/App.tsx` and `ui/useHappenings.ts` receive late scene reports | Mixing an old tile, nearby roster or witness with the new map could change speaker identity or spend an encounter. Match scene, map, seed and visit. | F3 invalid state, unintended. Reject stale reports and qualify witnesses by map. | `encounterDelivery.test.tsx` exercises stale tiles, foreign sightings and duplicate delivery. |
| `ui/useCrossing.ts` · skip or step down before the destination loads | The old tile could drive the journey roll, or the first event could be lost. A missing road previously allowed silent travel. Require an acknowledged route and evaluate the pending first road after arrival. | F3 sequencing risk, unintended. Keep the road pending and speech blocked while context is unavailable. Commit its flag only after an event opens or a complete roll finds none. | `encounterDelivery.test.tsx` covers every directed road, refusal, skip, reload, reverse travel and an unavailable evaluation followed by an empty roll. `journey.test.tsx` checks cards. |
| `ui/App.tsx` · `speakFirst` and `ui/useRoadTalk.ts` · a speaker is beside a busy traveller | Speech could interrupt travel or spend a call before opening. Defer through presentations and preserve the existing greeting pause. | F2 unintended. Calls expire when the person leaves view or the world changes. | `encounterDelivery.test.tsx`, `bumping.test.ts` and CI speech and crossing scenarios. |
| `content/encounterState.ts` and `ui/useHappenings.ts` · changing maps or waiting on a visitor | Replacing the visit or dequeuing before acknowledgement could lose a sighting. Park local work per map and resume in its own region. | F3 unintended loss. Expired camps and already-seen events deliberately retire. Unavailable forced content waits for another visit with a development warning. | `save.test.ts` and `encounterDelivery.test.tsx` cover persistence and queue ownership. |
| `game/systems/VisitorView.ts` · `toShore` finds no walkable shore within two tiles of a traveller on water | A physical approach would place the visitor in open water. Omit the sprite and acknowledge immediately. The matching world’s queue still waits for readiness before opening dialogue or recording the meeting. | F0 intentional exception. Retain to preserve the encounter without inventing walkable ground. | `visitors.test.ts` checks no sprite and one acknowledgement. `encounterDelivery.test.tsx` checks queued delivery. |
| `game/systems/VisitorView.ts` · short land approach | After rings 3–6, try adjacent walkable tiles in fixed order. Only isolated land shares a tile. | F1 resolved for connected land. | `visitors.test.ts` covers two-tile land, isolated land and water. |
| `content/happenings.ts` · `happeningNow` and `content/travellers.ts` · `companyOn` | Without eligible authored content, local surroundings may yield a seeded scene or silence. A Harappan carrier can legitimately travel outside the valley. Identity is map-qualified. | F0 intentional. Preserve local rosters, global camp stories and pacing. | `happenings.test.ts`, `events.test.ts`, `regionalIntegrity.test.ts`. |
| `ui/eventArt.ts`, `ui/visualBinding.ts` and `ui/journeyArt.ts` · missing or shared plates | Use reviewed takes and explicit alternatives. No primary means no candidate. Ordinary journey arrivals may share the road painting. Only the Twin Cities use their arrival painting. | F0 intentional. Retain reviewed sharing and text-only compositions. Investigate missing required art separately. | `twinEventArt.test.ts` and `regionalIntegrity.test.ts` inspect binding keys, not rendered pixels. |
| `tools/png-cache.js` | A checksum mismatch emits a warning and runs the original encoder on approved source bytes. | F0 local build cache recovery. CI bypasses the cache. | `squeezePng.test.ts` exercises corruption and reuse. |
| `ui/App.tsx` · `fieldMapFromUrl` and `world/bake.ts` · `worldFor` | Without a valid map request use a valid saved region, then the Lothal starting map. An incompatible bake regenerates the requested ground. | F0 intentional boot and cache recovery. These defaults do not select another region's event. | Source review. Invalid persisted-map recovery lacks a dedicated regression here. |
| `ui/TravelParty.tsx` · unresolved trainee profile | Match the saved Harappa key to the seeded roster. If a profile is unavailable, identify the saved slot. | F1 mitigated. Unknown IDs receive no invented identity. | `railway.test.ts` covers the second recruit in isolation and the saved appearance kit. |

Source paths are relative to `src/`. The original incidents lack a route, seed or save. These
entries distinguish reproducible failure paths from attribution to a particular playthrough.

### Adventure guidance

F0. Unknown tracking choices fall back to an eligible current activity or local
leads. Unassociated records remain in the full Diary. Unknown or disconnected
destinations have no Show me action. Passenger arrivals preserve expedition state
and direct the traveller to the qualifying departure. These cases must never grant
progress, fabricate history or expose fogged coordinates.

F3 resolved. A narrated return can retain its Rail-Head anchor after public rail
travel back to Meru. An active commission owns its map, fog and position on reload.
Ignore the earlier expedition anchor while that commission is active. Verified by
reopening the same Valley Lake save during custody and by the Woodland Passage
regression in `e2e/adventure-records.spec.ts`.

### Meru passage and practice

- F0. The approved atlas retains original material frames for other maps. Meru
  explicitly selects new named cuts. Study collages have no runtime fallback.
  Keep the eastern fire when the western site is unsuitable on another seed.
- Resolved. Departure marks now use the actual departing biome and measured
  footprint origin. Foreground overlap follows visible moving party frames
  instead of estimating contact from the last arrival tile.

- F0. Restoring an older foothill bake opens the two approach tiles. On upper
  Meru, a valid older position inside a newly protected bed moves one step
  north. The choice log still has to pass all permission and travel checks.
  Covered by `meruCommission.test.ts` and `meru-passage.spec.ts`.
- F0. A practice exchange has no persistent shots or scores. Interruption
  resumes walking on the saved clearing tile. Only finishing the greeting
  adds a Diary entry. See `watchDuel.test.ts` and `meru-watch.spec.ts`.
- F0. Meru paintings use exact event keys. If one fails, hide the broken image
  and keep the prose and controls. Custody art follows a successful seal save only.
- Resolved. Six dedicated directional sheets replace the temporary road figures
  and static custodians. Both archers use their own bow and greeting poses.
