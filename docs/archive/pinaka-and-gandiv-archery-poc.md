# Pinaka and Gandiv — Regional archery ranges

> Historical evidence. See the [archive index](README.md) for current guidance.

Five practice grounds use Varuna’s Field Diary’s top-down camera, which follows the controlled archer on both ground axes.

| Range | Overworld entrance | Setting and roster |
| --- | --- | --- |
| Harappa | Gate beside the Shaded Courtyard | Brick courtyard with Harappan archers |
| Lothal | The Camp in the Kilns | Timber fencing, reed targets and wetland edges with Harappan archers |
| North Dwarka | The Caravan Ground | Sandy wagon yard and timber screen with Kia archers |
| Narmada | The High Camp | Wooded glade with felt tents and a fallen log, with Maru archers |
| Aravali | Nomad Ground | Shingle camp with felt tents, scattered stone and driftwood cover, with Maru archers |

## Play

- Choose **Enter Archery Ground** at the local entrance. Each visit starts with Varuna in control of the range. **Exit Archery Ground** or a reload returns to the same overworld gate and the journey’s chosen protagonist. Practice arrows, orders, and hits belong to the session.
- Move with WASD, arrow keys, or the touch pad. Select a target in the scene or dock. Use **Prepare Shot** and then **Release**, or Q and F. Use C or the stance button to crouch. Moving, changing stance, or switching control cancels preparation. Refill practice quivers at the arrow rack.
- Select an actor in the courtyard or dock. Select Mithra or Varuna individually to switch control without moving their equipment or ammunition. Tap the instructor and choose a drill for a paced explanation. The instructor and two trainees use the NPC Factory with each range’s map and spawn configuration.
- Select individual archers or use **Select group**. Choose a practice target and **Assign target** to give it to the selection. **Ready bow** prepares the archers, **Fire** authorizes one shot each, and **Practise** repeats. Ready, clear archers release in the same tick. Blocked archers look for a clear position. The status row shows each archer’s assignment and ammunition.
- Use **Position order** to Hold, Move here, Follow, Regroup, or Withdraw. **Move here** accepts a ground tap or a named practice position. **Ceasefire** applies to the selection. **Global ceasefire** is always available and cancels everybody’s pending releases and shooting-related repositioning. On touch, one finger can move while the other issues an order. Swipe the single-row roster to reach additional actors.

- Trainees practise a pair of shots, rest, and fetch arrows when their quivers empty. They return to their practice spot after collecting arrows. Explicit orders, target assignments, Hold, and ceasefire suspend their routine. To hand it back, select the trainee and choose **Resume training** in **Position order**.

For [scene-first UI integration](ui-streamline-plan.md#seamless-ui-integration), keep the range
selectors, shot and stance actions, and Global ceasefire reachable during practice. Preserve
simultaneous touch movement and orders, the roster and the current two-axis follow camera.

## Implementation

- The scene and simulation read the same courtyard configuration. Actors use stable IDs and individual equipment, targets, positions, skills, orders, and action phases. The 60 Hz simulation keeps the same deliberate shot cycle, seeded accuracy, and harmless friendly obstruction.
- X and D are the ground axes. Z is elevation. Walking and projectile sweeps use the same solid scenery volumes, with actor clearance added for walking. Target stands also block walking, while their scoring faces still use the existing projectile hit geometry. Actor spacing and destination reservations keep the group apart. Arrows and shadows sort by ground depth, while embedded arrows sort with what they hit.
- The seven drills share the same simulation. The instructor’s instructions grant no XP or saved progress. Harappa keeps its save and bake backfill. The other four ranges use their existing canon entrances and their per-seed coordinates. All five use the existing journey save.
- The body and fixed bow arm share one sprite. A separate drawing hand and short forearm move with the string through the simulation’s draw phase, then hold until release or cancellation. North folds the arms into the back silhouette and centers the bow behind the body, with only a little arrow visible. South uses a compact bow and a foreshortened reach in front of the chest. East and west show the side draw. The shared arrow atlas supplies the nocked, flying and embedded arrow at the projected gameplay angle. Each target keeps its six most recent visible arrows. Up to twelve other impacts show for six seconds. These display limits live in the presentation code and all impact art clears on exit.
- Varuna, Mithra and the `traveller-adult-m` body have four-direction standing and crouched action art. The generated body and hand use the existing skin and second-garment palette slots. Other bodies retain their own dyed sprites and equipment overlays. Directional alignment for those NPC body families is an incremental art refinement.

## Range configuration

`src/world/archeryLayout.ts` describes entrance identity, dimensions, bounds, actor spawns, roster culture and wardrobe, targets and defaults, rack, cover, collision footprints, scenery, and art references. All layouts use the same encounter scene, simulation, controls, and retreat command. Target IDs belong to each layout. Harappa and Lothal retain their original IDs and roster choices.

Standing overworld frames for Varuna and Mithra both measure 40 px of visible height. The previous standing bow frames measured 35–36 px. The art builder now fits all standing action frames to 40 px at the same foot anchor. Crouched frames retain the stance proportions from the source.

## Expedition party

Open **Expedition party** at Harappa and form a party with Varuna and Mithra. Talk with either of the resident trainees to invite them. A member’s conversation offers Leadership, Scouting, Archery and Supply handling duties. The roster shows who is available, who is controlled and each companion’s current activity. Use the roster’s position order to Follow, Hold, Regroup or Withdraw with one companion or the whole party. Dismissing a trainee returns them to ordinary practice.

The journey stores only stable recruit IDs and duties, and the existing appearance journal retains the trainees’ kits. The next visit uses the same generated profiles and starts a fresh practice session. Duties describe the assembly roster. The courtyard rehearses party movement while Enkidu’s overworld choices use their existing journey flags.

## First expedition — Gate A

At Harappa, open **Expedition party** and **Prepare expedition**. Load food, a water skin, a reed mat and clay into the Gorur Gari. The starter issue is available once per journey. The cart follows the existing cart-compatible road from the Archery Ground to the Earthen Workshop. Deliver a unit of clay at the workshop or return with it. Any remaining cargo goes back to the satchel at Harappa.

The convoy walks in duty-based positions. Direct the party, or switch to Varuna or Mithra and walk near the cart. **Halt**, **Regroup party** and **Continue journey** manage the convoy. The roster opens individual and explicit whole-party orders. The cart checks every terrain cell touched by the cart, yoke and ox in the new facing before moving. Companions reserve spaces in roster order and look for a nearby clear position when their usual formation is occupied. A blocked route can be recovered at Harappa.

The local scene expands each canonical road step to three cells. Each checkpoint still maps to the same overworld tile. The workshop approach uses the existing Twin Cities pottery, shade, home, garden and neem sprites, with worn road shoulders and vegetation clustered by the journey seed. Scenery placement keeps the road and an intermediate roadside clearing open. The clearing is reserved for Gate B.

The save keeps the route, phase, last reached waypoint and cargo in the ordinary journey. Reload at Harappa and choose **Resume expedition** to restart at the saved waypoint with the cart halted. A saved route that no longer fits the map can be recovered at the gate with its cargo. Gate B will check for a suitable intermediate camp stop and extend the cart road if needed.

## Living expedition camp

Choose **Halt at campsite** to guide the convoy to the reserved roadside clearing, then **Make camp** once the party is together. The cart stays at the checkpoint while the shelter, hearth, equipment and mats occupy the adjacent clearing. Companions prepare the site in duty order and take up watch, hearth and rest stations. **Party and orders** keeps individual and group orders available. **Resume duties** hands an ordered companion back to the camp routine.

An established camp offers a communal meal, a short rest, and rest until dawn. A completed meal uses one prepared food per party member. Cancel an unfinished meal or rest to keep the provisions and time. **Pack camp** clears the equipment and lets the party form up to continue to the workshop or return. Setting up again uses the same reusable gear. It does not issue more supplies.

The expedition saves the validated campsite, parked facing, durable camp stage, activity and outcomes through the existing journey. Preparing, resting and packing rebuild their unfinished visual work when resumed. Each completed activity commits its provisions and time together. If the saved site no longer fits the route, **Recover at Harappa** returns only the cargo still on board. A single diary entry records the return, the delivery and the camp activities that completed.

During setup, **Cancel camp setup** clears the partial camp and regroups the party without advancing time. If camp packing stalls, **Pack and regroup** secures the equipment and advances the usual packing time once. In both cases companions resume convoy movement. The camp dock shows when the communal meal has completed. The camera adjusts to fit the camp and convoy in the space above the dock.

Use the shared dock and sheets for phase-appropriate camp actions and party orders. Keep setup
cancellation, meal and rest cancellation, and packing recovery reachable in their current phases.
Preserve the camera's existing camp and convoy fit.

Incremental artwork follow-ups include more detailed reed mats, clearer road surfaces, and richer roadside and campsite compositions.

## Regional expedition foundation

The expedition registry defines the departure and destination POIs, eligible transport, supplies, delivery and campsite availability. Harappa to the Earthen Workshop remains the local delivery. The [old river caravan](interregional-caravans.md) connects Lothal and North Dwarka. The Gorur Gari profile uses the existing vehicle adapter for capacity and terrain permissions. The road layout checks the whole rig along each leg in both directions, and the convoy uses the same footprints for movement and camp clearance. Route planning, the scene and vehicle artwork load on demand.

The existing journey version and `harappa-workshop` save keys are unchanged. A saved route is checked against the loaded map, never replaced on resume. An unavailable definition or transport exposes **Recover expedition cargo** in the Map sheet. Recovery settles the remaining cargo and any diary entry together. The returned record retains the one-time starter issue, including when the next expedition uses a different definition or transport.

For elephantbird review, Lothal’s Camp in the Kilns to Kavik’s Tower is the leading candidate. Seven of the eight sampled seeds had a road of four to eight steps on permitted terrain. One had no continuous route. Vehicle clearance and campsite placement still need testing with the future rig. The game’s vehicle record describes a four-person, two-wheeled cart drawn by the coast-road Steppe-Plumed Elephantbird. Roadside and camp rendering currently use Twin Cities artwork. The existing Twin Cities Ostrich tram has six places and runs between Harappa Tram Yard and the Raised Brick Quarter. A future expedition can use the ordinary railway’s station, path and ride-cost rules. The road convoy does not board vehicles.

## Soma expedition — Meru foothills review

The revised milestone starts at Meru before any new transport. Start Vite and visit `/?meru=review&seed=foothills-review` to open the 48×36 field map at Mount Meru Base Camp. Review journeys use a separate seed namespace. The map has no ordinary travel link or published map coordinates. The elephantbird expedition and any expansion of the existing local railways are deferred.

The protected east and west trails leave Base Camp, pass off-path clearings and meet at the lookout below the northern scar. The clearings use the existing overnight camp rules. One generated pilgrim walks between the camp stops using the existing NPC Factory and appearance journal. The place panels and west and east Field Diary observations use prose while new illustrations await artwork review. The living plant stays in lore while the placement, collection, party provisioning and ceremony are reviewed for Stage S3.

The flora record describes a day and a night of effects. Ila relays three days from Guyuk. The historical Meru records also leave questions about the destruction of the north slope and the cause of the Shattering. These accounts remain available as written. The southern Aravali Rail-Head is the recommended connection for S4, after an accepted Soma round trip and separate canon approval for the inter-regional route and vehicle.

The future Meru station has a level 12×5 footprint south of Base Camp at x=13–24, y=30–34, with a one-tile approach at (24,29). Generation and older Meru review bakes keep those tiles clear without moving any site or trail.

The owner-approved S2C atlas in `assets/meru/foothills.png` supplies the stone-and-timber headquarters, storeroom, covered bench, campsites, vegetation and rock forms. Its frame map accompanies the original approved pixel art. The Meru scene alone requests this atlas. At load it composes continuous seeded ground from the palette patches and joins trails from the bake’s road grid. Pale shale opens up the western shelf, darker moss and clustered trees enclose the eastern habitat, and dark strata and talus break up the northern scar.

The surface retains the Windward Cave approach of seeded ground variation, blended terrain boundaries and separate relief layers. Drawn ledges and stone treads follow the same edge grades used by keyboard, tap, guidance and the pilgrim. The playable grades and mature saves keep their original geography. The trails are dry throughout Meru, so the map uses no bridge or water crossing.

Meru’s small shade mask uses a terrain-shaped contour within the original visible, remembered and undiscovered cells. It preserves the existing visibility radius, road reveal, discovery and saved exploration. The short portrait dock scrolls standing readouts to make room for pinned 44px actions.

### Stage S3A — Invitation, preparation and departure

Speak to Ila at The Quiet Atelier or The Rail-Head, then assemble the persistent expedition party
at The Rail-Head. Commit one prepared food per member and one water skin. A reed mat is optional.
The shared starter issue remains available once per journey. The narrated foot profile advances
the journey clock by five in-game days per leg. This is compressed gameplay time. The owner
placed Aravali in northern Jambhudweep, Narmada in the central region and Meru south of the
midpoint. The S4A timetable below replaces the earlier provisional railway duration.

The saved trip keeps a pending leg until the destination scene confirms the intended arrival POI.
Skip and Continue settle the same transaction. Reload can resume narration or restore the
committed location. Production uses the ordinary journey seed and preserves fog for both maps.
The party stays at Base Camp while the player explores. A safe return refunds committed supplies
and records an incomplete visit. Expedition camping, specimen collection, the Three Pressings
and the railway are later gates.

## Review

The tracked four-direction Gorur Gari atlas rebuilds from the owner-approved transparent component sheet in `assets/source/expedition/`. Verify it with `python tools/build-expedition-vehicle.py --check`. The runtime layers keep the cart, ox, yoke, shafts, cargo and shadows independent. Side-view wheels use two pixel-snapped frames while the cart moves. The front and back views show the wheels edge-on.

`test/expedition.test.ts` checks eight seeded routes and camp clearance, convoy and returning behaviour, activities and reload. `e2e/expedition.spec.ts` exercises the workshop round trip and camp on desktop and portrait touch. Set `PINAKA_RECORD_VIDEO=1` for gameplay recordings.

The tracked art plates rebuild with `python tools/build-archery-art.py`. Verify the outputs with `python tools/build-archery-art.py --check`. Run `npm run typecheck` and `npx vitest run test/archery.test.ts` to check canon entrances, roster compatibility, target IDs and station access for all five layouts. Run `npm run test:e2e -- e2e/archery.spec.ts` for Harappa desktop, Lothal touch, and the three regional entrance, shot and return scenarios. Set `PINAKA_RECORD_VIDEO=1` to keep gameplay recordings for review.

### Stage S3B — Living foothill party

The Meru field party follows the same walkable slopes and blocked cliff edges as the protagonist.
**Party orders** opens a live sheet beside the scene with individual commands, explicit All
companions selection and Regroup all. **Expedition details** opens the roster and supply ledger.
Base Camp keeps provision transfers and the return confirmation there. At the protected habitats
and Base Camp, **Soma fieldwork** opens notes, permissions and specimen collection as appropriate.
The place's existing observation still opens its event card.
Varuna and Mithra can exchange control in Meru. The journey still returns to the saved overworld
protagonist. Settled positions and orders resume on reload. Invalid positions ask the player to
regroup at Base Camp before the new positions are saved. Regroup status uses reachable terrain
edges so actors on opposite sides of a ledge still count as separated.

The two Path Clearings reuse the expedition camp routines and clock. Camp setup, packing, meals
and rest commit by revision. Existing shelter, bags and hearth art appears as companions finish
each setup task and is removed as they pack each station. Layouts retain walking room around the
clearing marker, keep major props off the trails and preserve work routes with resting stations occupied.
Pitch or cancel an unfinished activity directly from the dock. An established clearing opens
**Camp activities** for meals, rest and packing, with the phase shown in the field dock. Pack
before departing Meru. Base Camp retains its existing land-based facilities.

Soma is limited to its two authored habitats and excluded from ordinary flora and gathering
pools. Existing notebook entries count. Once both habitats are recorded and Ila's permission has
been acknowledged at Base Camp, a single collection adds a specimen and records the spent
entitlement in the same journey save. An early return remains possible. The return marks fieldwork
finished only when both habitats are recorded and the spent entitlement has yielded a specimen
still held in the satchel. The ceremony remains pending.

Homestead art is requested at its construction stage, and the opening art is behind the opening
panel. The focused pass cut cold, portrait-sized Aravali response bodies from 5,237.38 KiB
to 5,086.65 KiB on localhost Chromium Canvas, with nine homestead requests deferred. Both warm
starts served 0.61 KiB after the service worker had cached the assets.
The startup application target is 180 KiB gzipped, with a warning above 200 KiB and a hard ceiling
of 220 KiB. The canon ceiling stays at 350 KiB.

The approved Soma sprite is a Meru-only texture. It marks the two protected habitat approaches
and follows the usual fog and ground-depth rules. The botanical plate appears in the habitat field
notes, and the specimen uses its own icon in the satchel. The plate and icon are requested when they
are shown. The three production images are crops of the approved 1536×1024 sheet. The plant and icon
use nearest-neighbour samples from the lower-right panel with the paper made transparent. The field
plate is a 512px lossless WebP crop of the lower-left painting. The upper habitat compositions are reference only. The Meru
terrain and atlas are unchanged.

The integrated build measured about 179.4 KiB of gzipped startup application JavaScript. In local Chromium
Canvas with four party members, walking averaged 59.7 frames per second at 390×844 with touch
and a device-pixel ratio of 2. Camp setup averaged 60.0; the party-commands dialog painted in
11 ms. The same portrait route averaged 59.7 before artwork integration but its camp setup
stalled at an occupied approach. The revised route around occupied stations completed setup,
meal, packing and reload. The cold Meru sample added about 3 KiB of response bodies; it fetched
the plant and deferred the plate and icon. These are local browser samples, with JavaScript
heap measured separately from texture memory.

### Stage S3C — The Three Pressings

After returning with both habitat observations and the permitted specimen, share the field notes
with Ila at the Quiet Atelier or arrange to meet her at dawn. The Aravali glass-herbalists carry
the fresh stalk in a sealed case. The party keeps watch over Guyuk’s seed trays through dawn, noon and dusk. The
pressed drink is served that day as part of the vigil.

Beginning at dawn commits the specimen and the first pressing. The noon and dusk actions each
advance the journey clock by six in-game hours. Reload resumes an active vigil at the Atelier.
Dusk commits one Field Diary entry. The collection entitlement stays spent. The vigil uses the
existing botanical plate and keeps the two historical accounts of Soma’s effects in canon.

### Stage S4A — Meru Passenger Railway foundation

The ground-supported steam service leaves the landward side of The Rail-Head, stops at the
University approach on the Narmada Plateau and terminates in Meru's protected station reserve.
Its two coaches carry 24 passengers. The outbound timetable is 06:00 from Aravali, 16:00–18:00
at Narmada and 06:00 the next day at Meru. The reverse leaves Meru at 06:00, stops at Narmada
18:00–20:00 and reaches Aravali the next dawn. Waiting for departure is separate from the 24-hour run.

The rules exchange one save patch per confirmed checkpoint. A reload keeps the last committed
clock, stop and manifest. Recovery requires a verified landing and preserves existing expedition
cargo. Each coach has a stable ID and twelve places per segment. An assignment stays with the
passenger until they get off. Coach B holds one outbound Narmada–Meru place for the owner's
future vendor. Pre-coach development checkpoints recover at their last verified station.
The station resolver uses existing map anchors and bakes. The route rules
are ready for a later carriage scene. The current player routes and narrated Soma transfer remain in use.

Owner ruling (S4D.2): public railway access is independent of Soma progression.

### Stage S4B.1 — Station access and boarding

The station action is available at the loaded Rail-Head,
University approach, and Meru foothill landing. The three station views reuse those entrances
without editing the local maps. Walk the Phaser platforms with arrow keys, WASD, or click and
tap on the ground. Footprints block the props and track bed. Prop foregrounds and the original
party sprites are sorted by their ground contact, and recruited members use their saved looks.
Meru's entrance is the east approach to the 12×5 reserve. The full train is viewed separately so
the foothills platform can show only the nearest coach at its shared scale.

Use `?rail=review&seed=<journey-seed>` on the development server, then **Copy journey
for review**. The copy requires a valid ordinary save. It retains the existing party and
uses separate keys for the journey and world bakes. Use **Review station** to inspect all three
anchors. The review clock reads the saved journey elapsed time from a 06:00 origin. The posted
departure, wait, and both calendar days are visible before boarding. Walk to the marked coach
door to enable boarding.

Plateau boarding starts at 18:00 toward Meru or 20:00 toward Aravali. The checkpoint starts at
that departure, so the new party pays only its wait and keeps the same coach allocations across
reload. The carriage review shows coach assignments. **Return to boarding platform** leaves
the departure wait committed and clears just the railway checkpoint. Future regional travel,
physical seats, passenger movement and onboard activities are separate work.

Run `python tools/build-railway-art.py --check` to verify the approved station and train
plates, ground-supported rail tile pair, and separate locomotive and coach cutouts. The tracked
source sheet is the approved composition with the characters removed. The tiles and cutouts
also assemble the exterior view. The ordinary browser suite runs the
portrait boarding and reload scenario on Vite. The production-art browser scenario checks the
saved unlock and station art without loading the review module.

### Stage S4B.2 — Playable coaches

The development railway review opens Coach A at the platform door. Walk its six double
benches and luggage-and-bedding bay, then use the east gangway to visit Coach B. Coach B has
eight dining and four communal places, with a clear entrance to the future stall bay. The
reserved manifest place remains part of Coach B's twelve. Use the west gangway to return to
Coach A and its platform door to step back onto the original platform.

Both 264 × 112 cabins use the station walk grid, contact-depth sorting and the party's original
sprites and saved appearances. At 2× display scale the camera follows the leader across the
aisle in portrait. The review saves the current coach and settled cell for the boarded run.
The manifest, provisions and journey clock stay the same while exploring either cabin.
Older or invalid carriage position data resumes by the platform door.

The railway art check also verifies the cabin plates, foregrounds, and separate window frames
and pane masks. The panes show a static fill in the parked review.

### Stage S4C.1 — Railway animation review

After boarding in the isolated railway review, expand **Railway animation preview**.
Play or pause from the coach, select a still moment, or switch to the platform view.
A full demonstration takes 48 seconds with the four-second Narmada stop, using the
existing timetable in either direction. Narmada departures preview only the remaining leg.
The animation cursor is saved separately for the boarded run and reloads paused.
Returning to the boarding platform still uses the existing checkpoint transaction.

The exterior plates restore the track behind the painted coach with approved station pixels.
The original locomotive and two coaches follow that track and align Coach A with the boarding
anchor. Each interior retains its existing camera and mask. Three pixel-art landscape bands
show Aravali, Narmada and Meru, with shared route position across coach changes. Day and night
bands come from the tracked approved concept. The dawn and dusk palette follows the game clock
curve, with a steady amber glow over interior wood at night. Reduced motion offers still
preview stages with the same walkable interiors.

Rebuild or verify the review artwork with `python tools/build-railway-art.py --check`
(omit `--check` to rebuild). The 48-second timeline is presentation only. It leaves the
saved railway clock, manifest, inventory and timetable intact.

### Stage S4C.2 — Public passenger travel

Enter a passenger station and walk to the marked door.
Boarding commits the displayed wait. Walk between coaches or view the exterior for as long
as desired. **Continue to next stop** commits the scheduled leg. At Narmada, Coach A’s
platform door gives access to the platform. Reboard the same train for onward travel,
or leave for the region and catch a later scheduled service. Departing Narmada commits
the two-hour dwell. At the terminus, leave through Coach A onto the station platform.

Reload resumes the saved checkpoint, coach position or platform visit. If a saved run
cannot resume, **Recover to station** checks its last station and then its origin
against the regional bake before clearing the run. The review playback controls remain
available in the isolated development review.

### Stage S4D.1 — Passenger places

New public runs board four to six local passengers at each boarding station. Their identities
and existing sprite appearances derive from the world seed, run and station. On a full route
two riders leave at Narmada. New riders join at departure and may occupy their vacated places.
The manifest saves each coach and zero-based place. Places follow the carriage furniture in
layout order. Coach B’s final place is reserved on the outbound Narmada–Meru segment.
Runs saved before S4D.1 finish with their existing manifest.

### S4D.2 — Public access and living passengers

Walk to a verified station and its coach door to board at any stage of the journey.
Rail travel uses the public timetable independently of Soma objectives. In the visible
coach, one seated rider at a time can step toward the aisle, pause and return. Party
movement takes priority. Narmada arrivals and departures briefly show the passengers
who changed at that checkpoint. Reduced motion keeps the seated figures still.

### S4D.3 — Boarding the next public service

Enter the marked regional station to see the map clock, the wait and each remaining
timetable stop. The quote holds while the platform is open. Walk to the marked coach
door manually or choose **Walk to coach door**, then **Wait and board next train**.
Boarding saves the wait and departure together. The timetable runs daily, including
both Narmada departures. At an arrival, use Coach A’s platform door to reboard or
leave for the region. The railway clock resumes from the saved journey on landing.

### S4E–S4G — Continental passenger travel

New public runs use service version 3. Both terminals depart daily at 06:00. Outbound,
Plateau Station receives the train at 06:00 on day two and releases it at 08:00.
In reverse the stop is 04:00–06:00 on day two. Both terminals are reached at 06:00
on day three. Travellers boarding at Plateau have 22 hours remaining toward Meru or
24 toward Aravali. The initial platform wait is additional. These are game timetable
choices. The locked service record specifies the route and train without a duration
or kilometre scale. Version 2 runs and the isolated carriage review keep the S4A timetable.

Continue one checkpoint at a time or skip from aboard the train to the final region.
Both actions validate the saved run, station anchors, manifest and scheduled offsets.
Skip stages the intervening arrival, two-hour stop, passenger exchange and landing
before one save. An invalid transition leaves the previous save available for recovery.
A full version 3 trip commits 7,200,000 journey-clock units plus the boarding wait.
The coach clock shows committed time relative to boarding day. A six-second skippable
scene follows a manually advanced leg. Reduced motion goes straight to the stop.
Travellers can explore either coach for as long as they like.

At Plateau, visible riders use carriage paths. Coach B reaches the platform through
Coach A. Walking, camera changes and animations do not mutate the manifest. Through
passengers keep their places. A verified regional landing also remembers subsequent
walked tiles so reloading can resume exploration. The active Soma vigil retains its
own clock and resume location. Rail checkpoints do not issue, consume or complete
quest items, meals, camp activities or diary entries.

Dining and rest effects await a durable passenger fatigue or meal effect supported by
the existing systems. Camp meals currently require a camp, use expedition cargo and
advance the clock. Vendor trade awaits approved stock and exchange terms. The existing
reserved place remains available. Generated passenger conversation awaits authored text.

### S4H — Railway passenger experience

Manual travel saves the next checkpoint, then shows the travel scene. Skip or let the
scene finish to reveal the station and its passenger exchange. Reload opens the saved
checkpoint immediately. Reduced motion goes directly to the arrival. Walking riders
follow the visible floor route with depth ordering past the party and fade at the door.

Walk beside a bench, table, passenger or window to see its actions. Sitting moves the
leader to an available physical place for the visit. Standing or walking returns the
leader to the floor. Rest and window observations are voluntary. At a dining table the
traveller can inspect food and a water skin in their personal satchel. The ordinary meal
effect eases walking fatigue in the regional scene. The public train therefore offers
inspection only. Expedition cargo stays with the expedition.

New continental departures from Plateau toward Meru take a travelling vendor in Coach B,
place 12. Approach the vendor for conversation. Through runs acquire the vendor when
they depart Plateau. Historical manifests keep the assignment after terminal arrival.
Seats, sightings and conversations do not add elapsed travel time.

#### Decisions for owner review

- Retain the current guard on **new public boarding** during a decoded dawn, noon or
  recovery vigil. The vigil requires its saved clock to match its current pressing and
  resumes at the Quiet Atelier. Before a vigil begins and after a completed dusk,
  public boarding remains available independently of Soma progression.
- To enable vendor transactions, supply the existing item IDs and quantities given and
  received per exchange, plus the stock limit or repeat rule per run. The existing
  priced-dialogue/gift system requires authored terms. The road line about twine and
  salt supplies conversation only.
- Optional railway-specific passenger lines for approval: “I get off at Plateau. Will
  you be staying aboard?” (Plateau-bound rider) and “We have time to stretch our legs
  while they take on water.” (through rider at Plateau). Current conversations reuse
  the authored road greeting and packing advice, and can disclose the speaker’s
  destination from the manifest.

### S4I — Carriage transfers and vendor stock

Crossing a gangway clears the sitting pose, conversation and nearby controls after the
new carriage position is saved. The destination carriage offers interactions at its
own settled floor cell. Passenger identities and assigned places continue to come
from the checkpoint manifest.

The vendor catalog accepts existing satchel items or materials. Each approved offer
specifies what the traveller gives, what they receive, and its purchase limit per run.
A successful exchange saves the personal satchel and purchase count together.
Stale quotes, insufficient payment and exhausted stock leave the save intact. Damaged
purchase counts disable trading for that run while allowing travel. A new run starts
with its full allocation. The catalog awaits the owner's item quantities and limits.
The two proposed S4H passenger lines and the boarding guard remain on the owner review list.

### S4J — Full-screen railway

Public travel uses a parchment playfield with a bounded follow camera. Door and gangway
labels route the player to the verified floor cell. The actionable threshold and the
saved standing cell remain separate from the rendered seat. Each coach has twelve
cushion anchors. Dining partners face across the table. Pilgrim and carrier art uses
the authored upright profile with the lower legs concealed at the cushion.

Wait and Sleep both commit the next scheduled arrival through the same checkpoint
transaction. The six-second presentation is skippable and reduced motion reveals the
arrival immediately. Exterior observation reads the presentation frame only. During
travel, the renderer scrolls a single approved landscape behind the faster track
and alternates pixels inside one exposed driving wheel. Linked rods remain fixed.

### S4K — Moving landscape and passenger poses

The exterior separates the approved day and night paintings into distant ridges, middle
ground and near vegetation. They move at 9%, 34% and 76% of track speed. Each has its own
repeat length. Adjacent regions dissolve over the middle of each leg in either direction.
The chimney plume and driving-wheel phases use the existing visual distance. Reduced
motion keeps both still. Door and gangway labels sit below the playable surface.

The pilgrim and carrier use four owner-approved seated frames per sheet. Their walking
frames, manifest places and approach cells are preserved.

### S4L — Public railway and Soma expedition

An active expedition can ride the public service in either direction. Its roster,
committed provisions, field notes and specimen survive boarding, checkpoints and
regional arrival. On a fresh rail arrival in Meru, Varuna or Mithra leads from the
verified station entrance. Companions assemble by Base Camp and follow; reloading
restores the new foot position. The party can walk back onto the station entrance
to board a return train. The narrated Soma transfer carries the regional clock
across the crossing as well as charging its existing travel time.

Public travel remains separate from expedition settlement. The narrated return still
returns the provisions and records whether fieldwork is ready to share with Ila. A
dawn, noon or recovery vigil resumes at the Quiet Atelier and prevents new boarding.
After dusk, public boarding is available again.

Owner decisions still open are whether a public railway leg can substitute for the
narrated expedition transfer, vendor exchange terms, the proposed passenger lines in
S4H, and any onboard meal or rest effect. The differing canon accounts of Soma's
duration remain as written.

### S4M — Railway interface and surroundings

The coach and station use the shared dock and action rail. Timetables, help and coach assignments
are in the journey or station sheet. The player still walks to the door, gangway, seat, table or
rider before using the relevant action. Party duties and assignments can be inspected aboard.
The existing expedition roster is where party composition and duties can be changed.

The approved regional scenery extends beyond the carriage and platform plates. It shares the
window and exterior preview frame and stays separate from the playable grid. The exterior and
coach keep the original orthogonal art, cameras and animation. Passenger and vendor conversations
use the shared event card, with the original lines, destinations and trade rules.

This architecture is intended for later use at archery ranges and campsites. Combat, new weapons,
crafting changes, additional artwork and new vendor or dialogue content are separate decisions.

#### Dynamic train cutaway

The owner-approved desktop composition shows one continuous train. The occupied coach is open,
with a taller timber wall above its windows and visible running gear below. The locomotive and
spare coach remain enclosed and connected. Crossing the gangway switches which coach is open.
The cutaway preserves the 264 × 112 walkable interior and uses the same camera zoom across
orientations. Portrait follows the player with a horizontal crop, including neighbouring stock
when the camera reaches a coach end.

Track, wheels, steam and regional parallax use the live preview distance. Wait and Sleep begin
their arrival montage at the current visual position. Observing the train does not advance the
saved clock.

The revised perimeter has a single timber crown, larger spoked wheels and separate suspension on a
shared rail datum. The boarding steps and gangway carry camera-projected labels. The dock shows
one nearby action, Journey, the view toggle and Wait or Depart; other nearby actions use the
Journey sheet. Build or validate the native cutaway artwork with `tools/build-railway-art.py`.

## Bow & Hearth · encounters outside the range

**Face charging target** on open ground in daylight or **Target practice** at a
caravan clearing starts a drill on the current scene. The charging target is a
gameplay fixture, with no new species, diary reward or permanent defeat.
Aim and shoot together or use Prepare Shot then Release. A release spends one
satchel arrow in the field or one arrow from Varuna’s road quiver. The range
remains separate. Retreat or reload leaves the party in place with spent arrows
gone. A hit shortens the next warning until recovery with food or medicine.
The cart and travel clock remain halted during the drill.

During a drill use the arrows, WASD or touch buttons to move. Field steps
use the normal terrain, time and discovery rules within two tiles. Road
steps use the walker's clearance and stay within formation while the cart
waits. Movement cancels a draw. Tap the target to aim or use the dock.
Once loose, the arrow keeps its launch trajectory. Solid ground obstacles
and companions still intercept shots. Escape or Retreat ends the drill.
