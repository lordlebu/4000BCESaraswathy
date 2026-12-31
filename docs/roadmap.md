# Incremental convergence

[Owner direction](product-design.md) establishes the destination. This sequence proposes
small reviewable changes, each requiring separate authorization. Use the [decision register](decision-register.md)
for open choices and [milestones](milestones.md) for shipped behaviour. Compare each
slice with its previous working path before removing anything.

The current implementation shares the manual cargo preview and roster projection,
adds known-departure guidance and offers observation at both territorial encounters.
[D03](expeditions.md) now supports qualified rail settlement in both directions.
Review [the station editions](art-placement.md#passenger-railway-and-crossings) alongside the camera and lighting changes.

| Phase | Smallest useful boundary and dependency | Evidence to advance |
|---|---|---|
| 0 · Documentation | Reconcile the deployed baseline, [ownership audit](../src/README.md#journey-ownership-audit) and [player paths](interaction-audit.md). | Check links, data, versions and exact PR scope. Verify both CI events and owner merge before feature work. |
| 1 · Common foundations | Agree responsibility for each handoff (D15). Start with formed-party identity, duty and equipment projections. Compare one missing-supplies preview (D02) and contextual blocked reasons (D07). | Same members and costs across callers. No inventory change on preview. Cancel and reload preserve stock, diary and location. Reproduce F1 cases (D08). |
| 2 · Travel | Using phase 1, compare a train stop and a Gorur Gari halt. Align confirmed departure, interruption, arrival and return before extending to public carts and dhows. Check local tram and walking without adding steps. | Reload before and after each boundary. No repeated fare, diary result or lost stop. Preserve timetable, coach movement, turn-back and distinct scenery. |
| 3 · Focused encounters | Use phase 1 resource checks and phase 2 return semantics. Evaluate a field edge and a cart clearing (D01, D14). | No attack on ordinary people or wildlife. Preserve practice, authorized threats, exit position and spent arrows. Verify injury, recovery and focus on keyboard and touch. |
| 4 · Soma | Verify both qualified rail directions and keep narrated transfers available. | Wrong stop gives no objective credit. Correct landing settles once. Reload preserves party, camp, observations, vigil and reporting. Phase 3 is needed only for supported encounters. |
| 5 · Exploration | Complete the [Meru acceptance gate](#curated-journey) before regional migration (D13). | Player can find a resident, ignore the cue, discover something else, return and resume. Check fog, map space and reading controls. |
| 6 · Consolidation | After parity, retire superseded callers individually. Keep readers needed by supported saves. | Trace every remaining caller. Compare first and repeat paths, interruption, accessibility and short-session recall with representative players. Record input counts, missed actions, backtracking and changed outcomes. |

## Curated journey

The [original journey and second commission](gameplay.md#western-foothills) share the traveller, clock, party, diary and save. **Verified** indicates direct evidence for the scope named. **Implemented** indicates shipped code or a review branch with review work still open.

| Milestone | Status | Delivered scope and limits |
|---|---|---|
| M0 | Verified | Sandbox baseline, source authority, save and ownership boundaries reviewed in game #338. |
| M1 | Verified | Station, Base Camp and western trail accepted. Native display textures and independent shadows retained. |
| M2 | Verified | Both foothill branches, habitats, clearings, lookout, optional survey guidance, remembered terrain and free return in #339. |
| M3 | Verified | Original fieldwork, camping, qualified rail and narrated transfers, permission, specimen, report and vigil retained. Existing CI and focused regressions cover these paths. |
| M4 | Verified | Canon #211 and game export agree on the separate commission, walkable passage, protected population and inherited office. The Scar stays closed. |
| M5 | Verified | Woodland, stream, alpine rest, wind exposure, snow ridge, cave, mist and retreat. Survival uses issued meals, a water skin and decisions about exposure. No new injury simulation or defensive battle. |
| M6 | Verified | Three named custodians, passage terms, channel stewardship, riddles, negotiated refusal and sealed custody in #340. The valley’s nature remains open. |
| M7 | Verified | Walked the accord route from a saved station arrival to Base Camp and back to the railway. Reloaded at the cave and after filing. Tests cover knowledge alone, withdrawal, breach and failed extraction. The report goes from camp. No separate University delivery quest. |
| M8 | Implemented | Narmada and Aravali gain planted approaches, Lothal and Dwarka retain their coastal precincts, and the Twin Cities retain their courtyards and relief. All five share walking scale, fog, remembered surveys and optional route marks. Locally verified development startup, coastal reloads and wildlife, Twin Cities terrain and Aravali–Narmada rail arrival. |
| M9 | Implemented | The shared camera fit reserves a row for the regional journal. A single fog surface replaces the per-cell veil. Keep regional terrain, travel adapters and save readers. Locally verified open-sky clicks, rider scale, automatic zoom recovery, save migration and survey marks kept separate from story flags. Full transfer parity remains open. |

**Acceptance.** Both hosted checks passed for game #338 (`c9fa381`), #339 (`31b3fc2`), #340 (`f23ed5d`) and canon #211 (`f9716f6`). Game main passed at `7146fed`. Package D requires green push and pull-request runs on the same revision. Check the latest #341 revision after the startup, survey, framing and rider fixes.

**Remaining review.** Check trail and bank transitions, contact shadows and short landscape screens in motion. The save fixtures cover older journeys and migration of the first regional survey flags. They do not cover every historical save or interrupted transfer. Real-device frame pacing, memory use and load times remain unmeasured.

**Deferred gameplay.** Survival stays at the level of provisions, exposure and retreat. Deeper survival, injury simulation and defensive combat remain outside this release.

**Startup transfer.** Package A measured 183.76 KiB gzipped, the #340 build at `a3898a8` measured 189.68 KiB, and the initial Package D build measured 189.97 KiB (+0.29 KiB). This exceeds the 180 KiB target but stays under the 200 KiB warning and 220 KiB ceiling. Frame time and mobile load parity remain unverified.

## Release obligations and deferrals

Before store submission obtain disclosure approval (D01). Qualify installation claims
until device checks (D09). Keep grade and fatigue changes (D04), passenger economics
(D05), event centralization (D06), sound and new regions (D10) outside this sequence.
Keep both CI events (D11). Exclude automatic story resolution (D12), the withdrawn
vignette and the abandoned React upgrade.

## Adventure guidance J1–J6

[Coverage and verification](diary-and-events.md#adventure-links) distinguish shared
guidance from individual playthrough evidence. Keep the retained simulation and
free detours under [D16](decision-register.md#d16--adventure-guidance-in-records).
The next release gate is owner review after both hosted checks on the same head.
