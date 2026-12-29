# Interaction audit at v22

Evidence for the [decision register](decision-register.md). These are bounded
segments traced through runtime handlers and browser scenarios at [1a60388](https://github.com/lordlebu/4000BCESaraswathy/tree/1a60388299e66685ebf624fb7bc223290f5f50d8).
The [PR run](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/50888684259)
passed. This is a review of executable paths, not a fresh playthrough or player study.

**Inputs / surfaces / choices** counts clicks, taps, key commands or committed selections,
distinct task views used (including the starting view, excluding the final destination),
and consequential decisions exercised. A result card with a separate action counts as a
view. Repeated story pages in the same reader count once. Choices are reviewer judgments.
A confirmation of the same decision adds an input only. Counts are for the stated segment,
not universal minima. Walking distance, waits, fixture setup, screenshots and reloads are
excluded. Many fixtures set the map, seed, hour or inventory and suppress interruptions.
They cannot establish natural encounter frequency, perceived difficulty or time to reach a gate.

Scenario names refer to [browser specs](../e2e/) and their shared helpers.
Follow the named [UI components](../src/ui/) through App and their action handlers.
The last column identifies the routine step, available help or candidate shortcut and
the consequence of going too far. Recommendations require owner review.

## Find something worth recording

| Intention and boundary | Inputs / surfaces / choices | Runtime and browser evidence | Friction and protected depth |
|---|---|---|---|
| Reach Lothal with defaults | 7 or 2 / 2 / 1 | Opening → FrontDoor, opening. Continue five times, Begin, Set out. Skip → Set out also reaches camp. | Keep Skip visible and optional. Removing the prologue loses authored context. Character choice is extra. |
| Explore one tile | 1 / 1 / 1 | WorldScene and walk.ts wait for the next idle tile after a directional command. | App calls metOnTile on arrival for visible creatures and flora. Preserve route choice and fog. A scripted tour would surrender discovery. |
| Read a changed finding and return | 2 / 2 / 1 | DiscoveryNotice → focused diary heading → Close, discovery-feedback. Click and touch variants. | Direct focus avoids searching. Automatic opening would interrupt exploration. |
| Follow a sub-location clue | 3–4 / 2 / 2 | Examine → alternatives → optional lower route → Go in, fielddiary and PlacePanel. | Leave the route and its prerequisites visible. Automatic entry could obscure the reason for a gate. |
| Start a conversation with a nearby resident | 1 / 1 / 1 | PlacePeople or dock Talk → Conversation, talking. Profile and Escape add two optional inputs. | Retain both entry points and optional detail. Never choose a reply on the player’s behalf. |
| Find a settlement goal from the field | 2 / 2 / 1 | Records → Goals, records.ts and settling-road. Opening the notes is a separate test assertion. | Keep the next clue on the guide rail and the full list optional. Avoid duplicating the list in notes. |
| Inspect a memory in an open feed | 1 / 1 / 1 | Diary row disclosure, fielddiary. See also the resolved occurrence rules in [Records](diary-and-events.md). | Compact repeats reduce scanning. Preserve distinct choices and never replay rewards. |
| Resume a saved walk from the door | 1 / 1 / 1 | FrontDoor’s Go on walking and frontdoor. Storage restoration is automatic. | Keep the location cue. Silent new-seed selection could strand the returning player. |

## Prepare, make and settle

**Short paths in review.** The table retains the original traces. Counting the same
start and end states from the controls, gathering takes 3 → 2 inputs with **Gather
and return**. Cooking or crafting from a closed Workshop takes 5 → 4 with **Make
and return**, then 3 with the recipes section remembered. Short rest at established
cart camp takes 2 → 1. With three travellers and the required stock already available,
Soma preparation takes 6 → 3 (prepare, load, confirm). These are code-path counts.
The original result cards, manual loads and retreat remain available.

| Intention and boundary | Inputs / surfaces / choices | Runtime and browser evidence | Friction and protected depth |
|---|---|---|---|
| Gather one available material | 3 / 3 / 1 | Take row → primary activity → finish, gathering and useActivity. | Repeated dismissal is a candidate for observation. Preserve the yield, preparation feedback and depletion. |
| Craft a ready recipe | 5 / 4 / 1 | Workshop → Recipes and craft knowledge → Make → primary → finish, making and WorkshopPanel. | Remembering the section could save navigation. Automatic crafting would consume materials. |
| Cook a selected curry | 5 / 4 / 1 | Same sequence in cookfire through ActivityModal. | Reuse the recipe pattern. Keep ingredient alternatives and outcome visible. Do not infer that all recipes are interchangeable. |
| Invite a companion from an eligible meeting | 3 / 2 / 2 | Talk → Invite Enkidu → Go on, bow-and-hearth and Conversation. | Keep roster changes explicit. Acknowledge the response without imposing detailed orders. |
| Switch control in the foothills | 2 / 2 / 1 | Party orders → Control Mithra, soma-foothills and SomaSession. | Keep orders optional and show the controlled actor. Automatic switching risks unintended actions. |
| Eat, rest and pack from a camp menu | 5 / 2 / 3 | Communal meal → Camp → Rest until dawn → Camp → Pack camp, caravan. | Two menu returns deserve review. Retain separate meal, time and departure decisions. |
| Secure Hasme’s support from the building panel | 6 / 2 / 3 | Ask → Listen → two evidence choices → Answer in Kia → Go and build, homestead. | Knowledge and language matter. Surface missing prerequisites without answering for the player. This segment excludes earning support elsewhere and construction. |

## Travel and specialist play

For a qualified [Soma leg](expeditions.md), **Board for Soma** replaces the ordinary
boarding press. The door, timetable, departure card and actual landing remain in
the path. Leaving at an intermediate station requires another booking from the
appropriate endpoint. The separate train and walking choices remain deliberate.

| Intention and boundary | Inputs / surfaces / choices | Runtime and browser evidence | Friction and protected depth |
|---|---|---|---|
| Board the Harappa tram at its stop | 1 / 1 / 1 | B → riding state, twin-cities and WorldScene. | Preserve local boarding and the ride. A full ticket workflow would add overhead here. |
| Take the listed coastal dhow to Aravali | 6 / 6 / 1 | Where to go → Travel → Confirm departure → Begin journey → Step down → Continue, road-company and useCrossing. | Review adjacent confirmations. Preserve destination cost, narrative and confirmed landing. |
| Board the next train toward the Rail-Head at an eligible station | 5 / 4 / 2 | Station → Walk to platform → approach coach → Wait and board → Begin journey, railway and RailStation. | Separate waiting from route choice. Keep coach exploration optional and the timetable consequential. |
| Finish that ride by express travel | 4 / 3 / 1 | Journey → Express travel → Skip remaining journey → Continue, railway and PublicRail. | The shortcut already exists. Preserve the separate ability to explore the carriage and the elapsed journey time. |
| Start a cart with supplied provisions | 10 / 4 / 2 | Travel from here → Load caravan → Issue starter supplies → five loads including spare arrows → Depart → Begin journey, caravan and ExpeditionControls. | Four mandatory units plus optional arrows. Manual control matters for extras. This fixture starts at camp. |
| Fill required cargo on a repeat trip | 4 / 3 / 1 | Travel → select Dwarka → Load caravan → Load provisions, repeat-journey.ts. Asserts two meals, water and mat. | Existing fill avoids unit entry. This stops before departure, excludes any wait and assumes prior issue. Compare equivalent legs before claiming savings. |
| Provision three people at the Rail-Head | 6 / 2 / 1 | Prepare → three food commits → water → Confirm, SomaExpeditionPanel and soma. The interrupted scenario adds Resume, making seven. | A suggested load could cut repetition. Keep optional mat, inventory, party size and pending leg explicit. Narration is separate. |
| Practise one prepared shot after aiming | 2 / 1 / 1 | Prepare Shot → Release, ArcheryControls and archery. Entry adds one. | Keep deliberate timing and cancellation. Group drills belong behind selection. |
| Leave a field encounter or finish a shot | 2 or 4 / 2 / 2 | Face charging target → Retreat, or Prepare → Release → Back after entry, bow-and-hearth. Its cancellation exercise adds another Prepare plus movement. | Disclose spent arrows before commitment. Keep retreat visible and distinguish the practice fixture from wildlife. |
| Drive off territorial wildlife from a halted plateau cart | 5 / 3 / 3 | Explore clearing → Fill Varuna → Approach → Aim and shoot → Back, repeat-journey.ts and BowChallenge. The second approach has an empty quiver and allows retreat. | Collection entry and ammunition use give this a different consequence from practice. Keep approach voluntary and clarify the difference. |

## Evidence limits

The input counts describe the named scripts. Surface and choice counts are review estimates.
The surface counts group panels by task, not by DOM mount. In particular the rail and
camp counts depend on the chosen view and are estimates from the scenario. No inference
about player preference follows from a passing assertion. Next observe a fresh and a
returning player on touch and keyboard. Record backtracking, blocked attempts, whether
they find the existing shortcuts, and what they believe will be spent before committing.

## Convergence comparisons for owner review

These are hypotheses for the next playtest. Compare the same route, stock, roster,
start and end state. The ten-input cart and four-input repeat examples above do
not cover equivalent work.

- **Low risk (D07).** Compare the same action label, a nearby blocked reason and return
  to the last valid section across camp, workshop and conversation. Remove a repeated
  dismissal only if reversible and no information or choice is lost.
- **Moderate (D02).** Compare manual loading, filling only missing essentials on request
  and previewing the previous load. Recompute quantities for changed people and stock.
  Confirm scarce spending. Never restore old amounts blindly or issue a second grant.
- **Architectural (D03, D14, D15).** Compare interrupted journeys, threat exits and
  returning to fieldwork using [the same persistence checks](persistence.md#proposed-continuity-checks).
  Count a shorter path as useful only if consequences and specialist access survive.
- **Avoid (D12).** Do not auto-answer, auto-trade, trigger a fight from proximity alone
  or skip an arrival obligation to reduce clicks.
