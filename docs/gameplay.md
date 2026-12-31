# One journey across activities

## Target model

Follow [product direction](product-design.md). **Explore** a region and choose an
intention. **Travel** when reaching it requires a journey. **Defend** only when a
designated threat calls for it. Return to the interrupted activity or continue from
a confirmed arrival. A change of scene never implies a new character, clock or ledger.

For example, ask a neighbour about a distant plant, choose a connection, pack meals,
halt with companions, respond to a threat and resume at that halt. A spent arrow stays
spent. Arriving unlocks only the objectives whose conditions are satisfied. The same
diary can lead the player back to that neighbour. This illustrates a design contract,
not a promised quest.

Use the same conversation, equipment, crafting, party and camp rules wherever eligible.
An expedition coordinates objectives across those activities. A home stays tied to its
region. Use [transport](transport.md) for the leg lifecycle and [persistence](persistence.md)
for interruption invariants. [Technical evidence](../src/README.md#journey-ownership-audit)
distinguishes shared rules from proposed work.

## Curated exploration

Keep free walking and discovery available while testing clearer local destinations.
Offer a route cue tied to a known clue, a visible resident or a nearby feature. Let the
player ignore it, take a detour and return without losing the objective. Respect fog and
time-dependent presence. A local encounter may focus attention, but preserve the entry
point and return path. See [D13](decision-register.md#d13--exploration-freedom).

### Western foothills

Rail passengers start at Foothills Station. Walk north to Base Camp, where the foot
journey arrives. Open Soma fieldwork for a clue. Follow the western bend, step off the
trail into the clearing or try the eastern route first. Return whenever you like.
Seeing a shelf does not record the field observation or grant collecting permission.
Under Travel, the foothill survey shows remembered ground, tracks and places. A filled
circle records arrival. A blocked path keeps its place on the survey without offering
a marker. Choose a reachable place to trace the path in blue. Trail
notes describe the eastern shade, western shelf and North Scar without revealing
unknown coordinates. Both paths return to the hearth. The Scar remains a viewpoint.

**Second commission.** After returning the foothill fieldwork, take the train back
and open University commission at Base Camp. Bring a water skin and one prepared
meal per walker. Reopen the commission along the trail for bearings and decisions.
Speak to each custodian before answering. The lower woodland entrance remains
the way home. Bring the company back together and report at Base Camp.
A sealed gift travels under custody and never enters the trade inventory.

**M0–M1 review.** Main at `b077e44` used a 16-tile fit and translucent unknown ground.
The pilot fits 10 tiles across at 1024×720 and six at 390×780, with room for the dock.
Party figures use 80 of 128 world pixels per row. The station, camp kitchen, woodland brook and granite shelf share a
[production sheet](../assets/source/meru-sites.png). The brook follows a downhill route to the edge
of the clearing, with stepping stones where it crosses the trail. Granite faces
follow existing cliff edges. Neither changes the walking or camping rules.

A continuous keyboard walk from a v22 rail arrival (seed `s3b-foot-camp`, hour 10)
revealed 81 tiles at the station, 105 at camp, 221 at the bend, 259 in the clearing
and 416 at the western shelf. Returning by a detour and reloading at camp retained
453 tiles and the located habitat.

## Current progression

Observation, conversation and field questions change understanding. Check the
[diary](diary-and-events.md) after each action. Keep discovery rungs independent of
equipment, crafting and XP. A blocked step must tell the player what remains.

## Gathering and making

Habitat determines available resources. Game-owned tiers control depletion and
regrowth. Validate materials against actual node yields and reachable recipes, including
scarce taught recipes. Trace a gathering action through inventory, crafting, cooking
and the next saved journey. See [resource rules](the-ground-that-gives.md) and
[Satchel and Hearth](satchel-and-hearth.md).

## Settling

Distinguish a travel halt from a permanent home. At supported locations preserve
site eligibility, local support, construction stages and resident schedules. Camp
travellers follow the hour and terrain, give way to carriages and must have a viable
route. Check each map separately. Keep intentionally absent encounters absent.
Consult the [settlement record](archive/settling-in.md) and [camp schedules](archive/living-camps.md)
before changing gates. See [transport](transport.md) for road halts and provisions.

## Following an adventure

Open Records → Goals. Follow an earned lead, pause it or resume it after a detour.
Related diary shows the observations you have earned. Return with Back to Goals.
Show me requires a known, passable route. Tracking never books a ticket.

Ask Ila about Meru and accept her invitation. Prepare at The Rail-Head. Use
[Board for Soma](expeditions.md) or the narrated departure. Passenger travel alone
leaves preparation at the origin. Study both habitats through their place controls,
acknowledge permission at Base Camp and collect one stalk. Pack camp and regroup.
The qualified return with the specimen unlocks the second commission. The optional
vigil must finish if started. Take the train back to Meru and open the University
commission at Base Camp. Follow its decisions through descent and file there.
