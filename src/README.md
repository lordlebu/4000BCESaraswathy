# Source guide

Start at `main.tsx` for mount and `ui/App.tsx` for seed selection, boot state and the
active field session. React 19 owns the DOM, Records and accessible controls. Phaser 4
owns the canvas and camera under `game/`. Cross that boundary through EventBus.
Keep React out of scenes and scene references out of UI state.

## From canon to a walk

1. Change authored identities, locations and relationships in
   [SouthOfTethys](https://github.com/lordlebu/SouthOfTethys). Run
   `python utils/export_canon_bundle.py --apply` there against the matching game checkout.
2. Review the whole generated bundle and lock in `data/canon/` together. Never hand-edit
   them. Run `npm run check:data` here and compare with the upstream export. The local
   hashes alone cannot establish cross-repository agreement.
3. Adapt canon in `content/places.ts`. Game-owned recipes live in `data/making/`.
   Keep costs, timing, gates and calculations here. The historical bestiary is provenance.
4. Feed typed data into seeded generation under `world/`. Preserve RNG order, deterministic
   retries and authored anchors. Keep both content and generation independent of rendering.
5. Trace progression through `journey.ts`, the UI action and the resulting saved state.
   Test the real caller as well as the rule. A rendered scene alone cannot prove persistence.

See [storage](../docs/persistence.md), [rendering](../docs/rendering.md),
[testing](../docs/testing.md) and the [playtest route](PLAYTEST.md).

## Journey ownership audit

Source baseline at 83c6be0. The last column proposes boundaries for review (D15).
None of the differences below establishes a runtime defect by itself. Paths below
are relative to src. See [recovery](../docs/persistence.md) for the acceptance contract.

| Concern and evidence | Classification | Preserve or converge |
|---|---|---|
| [Interregional offers and Passage](content/interregional.ts) already cover overland, rail and maritime. App holds a pending card alongside the rail or expedition checkpoint. | Intentional specialization | Reuse authorization, departure and validated landing. The card reports a transaction. It cannot authorize another trip. |
| [PublicRail](ui/PublicRail.tsx) commits a checkpoint before the visual montage. [Road travel](world/expeditionTravel.ts) advances by segments. [Crossing](ui/useCrossing.ts) can dismiss the presentation before the field loads. | Historical architectural divergence | Compare the observable commitment and arrival conditions, not animation end times. Retain vehicle clocks and turn-back support. |
| [Soma transactions](content/somaTransactions.ts) keep a pending leg and resolve the intended POI. Public rail can land at an authorized intermediate stop. | Necessary exception | Feed a confirmed landing to objective evaluation only after D03. Preserve the actual stop even when it fails the objective. |
| TravelParty, ExpeditionControls and SomaExpeditionPanel each calculate two walkers plus recruits. With no party they distinguish a solo passenger, a default cart pair and an unready group. | Verified duplication | Derive formed-party membership once from [stable IDs and duties](content/expeditionParty.ts). Keep contextual admission rules and Enkidu’s relationship flags separate. Avoid a second roster from visible sprites. |
| Soma already uses expedition grant, transfer, readiness and refund helpers. Cart and Soma present different loaders and mat requirements. | Historical architectural divergence | Share a missing-quantity preview and explicit application through existing rules. Do not copy cargo into a second inventory. |
| Field shots debit the satchel, road shots use a loaded quiver and range ammunition is temporary. [Expedition settlement](content/expedition.ts) refunds remaining stock. | Intentional specialization | Share equipment identity, source selection and spend checks. Pooling all arrows would leak free practice stock or refund spent arrows. |
| [Soma camp](content/somaCamp.ts) already imports activity, duration, meal and finish logic from [expedition camp](content/expeditionCamp.ts). Scheduled residents and permanent settlement have different lifetimes. | Intentional specialization | Share action offers, costs and completion evidence. Preserve site eligibility, camp stage, local support and regional schedules. |
| [Rail passenger talk](ui/RailPassengerConversation.tsx) reuses ConversationWindow and ambient topics with stranger defaults, a plains biome and limited lines. | Unconfirmed concern | Check repeat meetings and region-specific prose before extending the exploration relationship model. Do not invent familiarity or misidentify a passenger. |
| [Happenings](ui/useHappenings.ts), discovery notices and passage cards reach different surfaces. Passenger diary entries deduplicate by passage ID. Caravan settlement owns its summary. | Unconfirmed concern | Exercise overlapping arrival and conversation before centralizing queues. One outcome may have a notice and a durable entry. Counting both as rewards would be wrong. |
| [Journey rules](journey.ts), collection, expedition flags and saved vigil stages represent different facts. | Necessary exception | Let the diary project them together. A sighting cannot silently satisfy an authored discovery gate or time-specific vigil. |
| [Territory](content/territory.ts) chooses eligible ground. Field and caravan callers offer Approach, while range orders and [bow encounters](world/bowEncounter.ts) have distinct goals. | Intentional specialization | Share eligibility explanations, tactical inputs and recovery rules where equivalent. Keep threat activation distinct from training and narrative interruptions. |
| Regional generation, moving train cutaways and [local bow challenges](game/bowChallenge.ts) use different camera spaces. | Intentional specialization | Reuse projection, input handoff and return checks. Do not impose coach bounds on exploration or a new map on each fight. |
| [Save decoding](save.ts) reconciles old illustrated passages without cargo, active transport and missing coordinator records. Preview, coastal and rail-review scopes differ. | Necessary exception | Test current, legacy and malformed fixtures before considering retirement. Never infer a production route from review entry or remove a reader solely because its writer disappeared. |
| The old art brief excluded all threats despite App’s territorial action and collection handler. | Confirmed defect in documentation | Historical scope is labelled. Current player guidance distinguishes a real animal from a practice target. No runtime fix follows. |

### Proposed ownership boundary

Keep the game’s existing pure domain rules. A view requests an intention. The relevant
rule checks identity, eligibility, available stock and the last accepted checkpoint.
The owning transaction applies the change once. The scene presents the result, and
the diary records the durable outcome. A transient camera, animation, component or
review link never owns progression. Compare two real callers before extracting a
shared rule. Keep rendering and authored lore on their existing sides of the boundary.
