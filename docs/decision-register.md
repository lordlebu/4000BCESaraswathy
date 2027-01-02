# Decision register

This is the single list of product and engineering decisions. The owner decides policy,
design and scope. A recommendation grants no implementation permission. Update an existing
ID in place, retaining the rationale when it closes. See [interaction traces](interaction-audit.md)
for counts, [delivery history](milestones.md) for scope and [fallback evidence](fallback-register.md)
for technical severity. Priority measures consequence, not effort. A rejected recommendation
is the reviewer's assessment unless an owner ruling is cited.

## Approved direction

The [owner brief](product-design.md) settles convergence, the common travel lifecycle,
Soma’s role, threat-only focused combat and presentation references. It supersedes
conflicting early constraints. It does not choose a storage architecture or settle
the following details. D01–D05 retain their original subjects.

The [visual guide](art-direction.md) governs new art. Retain Meru C01–C12 and approved snow.
The previously approved passage, blue lotus and Brahmakamalam remain in the game
while the [Meru brief](Meru-JRPG-Art-Transformation.md) guides their redesign.
The owner selected elevated orthographic composition and organic stepped terrain
for the complete overworld pass. [Clearing B](art-studies/meru/README.md) awaits
selection. No batch until selection. Use hosted CI for E2E and manual hosted
play for artistic acceptance. The owner approved the six revised
Gandharvas alongside Varuna and Mithra for directional animation. S01, S02
and their archery frames remain rejected.

## Owner review

### D01 — Field archery and disclosure

**High · Owner decision required · Moderate gameplay usability improvements · Reward impact is judgment**

- **Position and evidence.** [Bow & Hearth](archery.md) includes drills and voluntary
  territorial defence. [The repeat journey](../e2e/repeat-journey.ts) checks that driving off
  the Frilled Shringasaurus spends an arrow and records the animal. The previous claim of
  purely observational wildlife was false. Both approaches now offer the same record through peaceful observation. Free and Teen remain [owner policy](store-kit/listing.md).
- **Challenge.** Collection credit may encourage confrontation. App also calls
  `metOnTile` on arrival when the seeded creature is out. [Canon](../data/canon/species.json)
  places the species in Narmada and Aravali. Neither fact proves an equally discoverable
  peaceful sighting in a particular walk.
- **Alternatives.** Keep the reward, verify or provide an equivalent observation route,
  or restrict collection credit to observation. Review territorial injury disclosures in each case.
- **Recommendation and impact.** Retain voluntary defence and verify equal nonviolent access
  before changing rewards. Approve accurate store wording before submission. A change to
  collection rules could affect existing progress. Keeping today’s feedback may suggest that
  shooting is expected.

### D02 — Preparation across journeys

Approved. Check party and capacity only. Retire supplies, crafting, ammunition and economic gates.

### D03 — Railway and Soma settlement

Approved. Use ordinary rail. Validate the actual stop and preserve observations, permission and custody.

### D04 — Preparation grades and fatigue

Approved. Rest without resources. Remove material yields and preparation grades.

### D05 — Passenger interactions and canon

**Medium · Owner decision required · Changes not recommended · Judgment**

- **Position and evidence.** The [S4H review](archive/pinaka-and-gandiv-archery-poc.md#decisions-for-owner-review)
  records possible passenger lines, vendor exchange terms and aboard meal or rest effects.
  Existing interactions do not establish authorization for these benefits.
- **Challenge.** A visible vendor can imply trade. An added effect can bypass regional costs.
- **Alternatives.** Retain conversation and inspection, approve specific lines only, or
  define item IDs, quantities, per-run limits and clock effects.
- **Recommendation and impact.** Keep inspection and existing dialogue pending explicit
  terms. Clarify availability to avoid fruitless searching. New exchanges require inventory
  and save checks. Preserve differing accounts of Soma duration for the canon owner.

### D13 — Exploration freedom

Keep narrative and site conditions. Local aid replaces resource deliveries.
**High · Approved · Guided sandbox**

Keep continuous walking, detours and free return. A clue may suggest a direction.
Only sight locates a place. Remember discoveries across visits, independently of
reachability, permission and field observations. The [foothill survey](gameplay.md#western-foothills) covers both branches and the lookout.

The separate University commission starts beside Base Camp. Its route through woodland, alpine camps, snow and cave leaves the northern scar closed. The approved design includes a hybrid ascent with moderate challenges
without grinding, a concealed valley whose nature remains ambiguous, Gandharvas
related to Yakshas without settling biology, and Mariçi’s inherited guardianship.
Conduct and ordeal both matter. The valley shelters true Soma. Only custodians can offer a gift. No harvesting or trade.
The original expedition and its two field records remain independently complete.
The [three approved figures](art-handover.md) depict the sentinel, gardener and current Mariçi.
The [commission](../src/content/meruCommission.ts) records any sealed gift in the University account, outside the satchel.

The [acceptance matrix](roadmap.md#curated-journey) tracks D13. The second commission
closes at Base Camp on return. Breach and failed extraction are failure paths,
and a truthful knowledge-only report is a valid conclusion. After acceptance and verified main at
`7146fed`, the five regional walks share a survey. A known destination can
remain marked while the notebook is closed. No mark grants passage or services.

### D14 — Encounter presentation

**High · Owner decision required · Significant architectural changes · Judgment**

- **Position and evidence.** [Bow challenges](../src/game/bowChallenge.ts) already work
  from regional and expedition scenes. A small playable focus is approved. The parent
  camera now favours a fully visible legal encounter lane before the original fallback.
- **Challenge and alternatives.** Compare temporary bounds on the parent camera with
  a dedicated local scene. Bounds reuse real terrain but can clip escape routes near
  edges. A separate scene can control composition but must reconstruct terrain, actors,
  ammunition and the return point.
- **Recommendation and impact.** Evaluate both with edge terrain, companions, touch and
  interruption. Prefer the lower transfer cost if all actions stay reachable. Keep the
  implementation undecided. Unbounded travel can pull attention away from a threat.

### D15 — Shared journey ownership

**High · Owner decision required · Significant architectural changes · Judgment**

- **Position and evidence.** The [ownership audit](../src/README.md#journey-ownership-audit)
  finds an existing passage coordinator and several authoritative local checkpoints.
- **Challenge and alternatives.** Retain separate integrations, share pure checks and
  validated handoffs, or centralize mutations in one manager.
- **Recommendation and impact.** Compare two modes using the same observable outcome
  before extracting rules. Prefer explicit responsibilities over a new global manager.
  Current repeated projections can drift. Moving every save field at once risks lost
  progress and broad regressions. Require separate approval for ownership or schema changes.

## Review findings

### D06 — Diary arbitration

The [delivery fixtures](../test/encounterDelivery.test.tsx) exercised a pending road,
open card, late tile, duplicate visitor acknowledgement and reload. The visit stayed
pending until eligible and dispatched once. [Diary projection](../test/diaryEvents.test.ts)
kept intervening events separate. No ordering failure reproduced in these cases.
The queue is unchanged. Browser focus after interruption remains a CI check.

**Medium · Deferred · Significant architectural changes · Judgment**

- **Position and evidence.** [Stage 4](archive/diary-event-overhaul-plan.md#implementation-progress)
  remains partial. Priority and cancellation exist. Central arbitration and a contextual
  text/art gate were proposed. The [incident register](fallback-register.md) records stale reports.
- **Challenge and alternatives.** A central queue could coordinate overlapping events, or
  duplicate existing readiness rules. Compare a focused ordering guard with a rewrite.
- **Recommendation and impact.** Reproduce a collision before redesign. Preserve pending
  encounters, focus return and one-time rewards. A premature rewrite risks lost memories.

### D07 — Context and repeated navigation

**Medium · Deferred · Low-risk interaction improvements · Hypothesis**

- **Position and evidence.** [Making and camp paths](interaction-audit.md#prepare-make-and-settle)
  now offer direct return, a remembered recipe section and a short-rest shortcut. Discovery already offers direct reading. The [scene contract](ui-design.md)
  protects keyboard and touch access.
- **Challenge and alternatives.** Reopening can be administrative or a deliberate pause.
  Compare current navigation, restoring the last safe section and automatic repeat.
- **Recommendation and impact.** Observe first-use and repeat sessions. Prefer contextual
  return and visible blocked reasons over auto-repeat. Keep story, recruitment, resource and
  time choices deliberate. Stale focus after a changed scene is the main regression risk.

### D08 — Fallback visibility

**High · Deferred · Moderate gameplay usability improvements · Verified paths, incidence unknown**

- **Position and evidence.** [VisitorView](../src/game/systems/VisitorView.ts) can return
  the player's tile only on isolated land. [Roster](../src/ui/TravelParty.tsx) resolves
  saved Harappa IDs and uses the saved slot when a profile is missing.
- **Challenge and alternatives.** A passing acknowledgement can hide overlap. A generic
  name can obscure assignment. Compare current recovery with deterministic adjacent placement
  and saved profile resolution.
- **Recommendation and impact.** Reproduce isolated tiles and unresolved IDs before changing
  recovery. Preserve the queue and genuine isolation case. Better identification helps
  the player without inventing terrain or people. No specific live incident is attributed.

### D09 — Installation evidence

**High · Deferred · Low-risk interaction improvements · Evidence gap**

- **Position and evidence.** [Pages deployment](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/50994840391)
  succeeded. [Installation tests](../test/installable.test.ts) check configuration.
- **Challenge and alternatives.** Chromium and manifest assertions cannot certify native
  installation. Qualify the copy or verify installed and returning profiles on actual devices.
- **Recommendation and impact.** Keep support conditional. Check fullscreen fallback,
  retirement, preference retention and second launch before stronger claims. No runtime change.

### D10 — Audio and additional regions

**Low · Deferred · Changes not recommended · Hypothesis**

- **Position and evidence.** The [build plan](archive/build-plan.md) proposed ambient audio.
  No tracked MP3, WAV or OGG files or game audio playback calls were found in the reviewed tree.
  [Canon counts](../README.md#world-and-canon) distinguish regions and field maps.
- **Challenge and alternatives.** An ambient loop or new map might support immersion but
  neither is established as a barrier to exploration. Compare optional sound, new regions
  and deeper existing routes.
- **Recommendation and impact.** Prioritize existing routes. New audio needs mute and
  accessibility review. New regions cost authored content, art, navigation and persistence work.

### D11 — Verification overhead

**Medium · Resolved · Low-risk interaction improvements · Verified documentation conflict**

- **Position and evidence.** The previous session skill claimed orientation owned policy
  and assumed fixed host limitations. [Policy](../AGENTS.md) requires actual tool checks.
- **Challenge and alternatives.** Repeating full local suites for prose duplicates CI.
  Removing either CI event would lose independent evidence, as the [sprint incident](archive/testing-evidence.md#discovery-sprint-ci-follow-up-10-november-2026) shows.
- **Recommendation and impact.** Scope the skill to tasks, run targeted checks locally and
  retain both CI events. This reduces startup work without reducing regression coverage.

### D12 — Automatic progression

**Medium · Rejected · Changes not recommended · Review judgment**

- **Position and evidence.** [Settlement](archive/settling-in.md) and the homestead trace
  depend on local knowledge, evidence and language.
- **Challenge and alternatives.** One-click resolution is faster than answering, but turns
  earned knowledge into a silent gate. Compare hints, automatic answers and unchanged play.
- **Recommendation and impact.** Reject automatic answers. Prefer a clue when blocked.
  Keep the player's interpretation and avoid bypassing progression.

### D16 — Adventure guidance in Records

Retire material pins and recipe goals. Keep earned narrative leads.
Owner direction for J1–J6. Present one curated thread over the existing seeded
simulation, using railway and Gorur Gari pacing as references. Keep walking, detours,
optional activities, developer tools and voluntary return. Any future restriction
of exploration needs a separate decision. Tracking expresses intent only. Existing
activity owners control permissions, transactions and outcomes. See
[Diary and Goals](diary-and-events.md#adventure-links).

### D17 — Walking the mountain

Owner decision for R0–R5. Accept the University commission at Base Camp and
walk to a separate woodland mouth. D13 keeps North Scar a viewpoint. Preserve
fog, local decisions, passage permission, custody and an explicit report at camp.
Use knee-deep water on the playable Meru surface. Keep the beds closed. Blue
lotus belongs in shallow pools and Brahmakamalam on damp rocky margins.
Apply Lothal foreground fading to new regions, starting with Meru.

The watch offers an optional friendly archery match after the sentinel grants
passage. Three exchanges are a gameplay default. Results have no bearing on
the gardeners' consent, Mariçi's inherited charge or the commission report.
