# What reached players

Release baseline for v22. [Continuous journey direction](product-design.md) is forward-looking. Existing boundaries describe delivery history, not requirements to retain separate systems. Use shipped callers and tests for behaviour, the cited
programmes for intent, and the [register](decision-register.md) for unresolved choices.
A merged implementation establishes neither player preference nor universal device support.

**In review · continuous journey.** Qualified Soma rail settlement, three station editions, shared provisioning, travel directions, peaceful
observation and station presentation are described in the [interaction audit](interaction-audit.md)
and [transport guide](transport.md). Rendered acceptance, CI and owner review remain open.

| Programme | Delivered scope and limits |
|---|---|
| [Game plan](archive/game-plan.md) | Seeded walks, geography, sightings and a journal deliver the short-session naturalist loop. Relationships, questions and settlement expanded it. Landmark finding remains one activity. |
| [Build](archive/build-plan.md) and [Phaser migration](archive/phaser-plan.md) | Prototype browser modules gave way to React, Phaser and pure game rules. See [current architecture](../src/README.md). Environmental motion, changing light and animated travel are visual ambience. There is no verified shipped ambient score or footsteps (D10). |
| [Visual endgame](archive/endgame-plan.md#closed--2026-08-24) | Six visual phases closed. The expensive sky vignette was withdrawn. Parked art items were snapshot observations, not narrative endings or a standing backlog. Check current approved assets first. |
| [Settlement](archive/settling-in.md) and [camps](archive/living-camps.md) | Local standing and support lead to homes in Lothal, Dwarka and Narmada. Aravali serves as a crossing. A scheduled camp, caravan halt and expedition camp have different rules. See [gameplay](gameplay.md). |
| [Making](archive/crafting-audit.md) and [simplification](archive/a-lighter-game.md) | Ownership and regrowth changes landed. Preparation grades remain, fatigue is opt-in and the proposed owner play round has no completion evidence here (D04). Historic trade-only items, bench text and crossing timings require reproduction before classification as defects. |
| [Scene-first UI](archive/ui-streamline-plan.md) | Dock, action rail, conversation and map budgets shipped. The proposed stylesheet split and layers were declined in that programme. Current [integration rules](ui-design.md) apply per scene. Delivery of six stages does not certify every control or viewport. |
| [Discoveries](archive/discovery-sprint.md) and [events](archive/diary-event-overhaul-plan.md) | Focused discovery notices, recorded choices, memory cards and compact paging shipped. Stage 4 remains partial (D06). |
| [Regions](twin-cities-uplift.md) and [coast](salt-and-silt.md) | Approved Twin Cities and coastal generation profiles coexist with other regional rules. Six exported field maps and nine canon regions count different things. Survey variants and future expansion have no automatic release mandate. |
| [Travel](transport.md) and [Soma](expeditions.md) | The December cart authorization covers the Lothal–North Dwarka route. Public trains, coach movement, the approved dynamic cutaway, party duties and narrated Meru fieldwork are implemented. D03 now authorizes optional qualified settlement on the train clock. Ordinary passenger service remains independent. |
| [Regional encounters](archive/continuous-edges-plan.md#production-activation--pr-330) | Later production approval superseded the review-only sample status. Five regional cliff treatments and the Frilled Shringasaurus landed. Keep Meru ledges. Distinguish the canonical animal from the charging practice fixture (D01). |
| [Fullscreen and persistence](https://github.com/lordlebu/4000BCESaraswathy/pull/331) | Playable web release. Main CI and [Pages deployment](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/50994840391) succeeded at 83c6be0. V22 is online-only with a one-time reset. Device installation, returning worker retirement in the wild and other store releases are separate evidence questions (D09). |

## Engineering verification ledger

| Scope | Implementation and evidence | Limits |
|---|---|---|
| E0–E3 | [CI scope](https://github.com/lordlebu/4000BCESaraswathy/pull/333) and [verification and deployment](https://github.com/lordlebu/4000BCESaraswathy/pull/334) introduced independent checks, timed shards and a verified main candidate. | Compare wall time and summed job time separately. A feature build cannot authorize deployment. |
| E4 and E6 | [Field loading, local PNG cache and isolated lab](https://github.com/lordlebu/4000BCESaraswathy/pull/335) reached main. [Main verification](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/52231030003) produced candidate 18025390906 for [Pages](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/52232566245). | Startup fell from 201.02 to 182.65 KiB gzip. Keep the 180 KiB objective. Cold and warm launches do not establish a consistent speedup. Lab entry checks do not replace journey tests. |
| E5 and E7 | [Journey ownership](../src/README.md#journey-ownership-audit) covers the shared party, supply, camp, travel time and passenger outcome rules. Existing expedition, rail, interregional, clock and save tests exercise the contracts. | Keep v22 readers, distinct clocks, review fixtures and local admission rules. D02, D03 and D15 remain open. Require both feature checks, owner merge and verified deployment before treating this work as operational. |
