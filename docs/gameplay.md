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
Map lists known paths on foot. Choose a marker or keep walking without one.

**M0–M1 review.** Main at `b077e44` used a 16-tile fit and translucent unknown ground.
The pilot fits 10 tiles across at 1024×720 and six at 390×780, with room for the dock.
It follows the party like the cart and uses the station’s layered framing. The 768×430
foothill atlas and 164×90 station frame remain unchanged. The keeper is painted into
that frame. Review scale, the clearing turn and phone framing before extending the pass.

Seed `s3b-foot-camp`, hour 10, ordinary v22 arrival saves. Separate views at station,
camp, clearing and shelf retained 81, 103, 184 and 266 known tiles respectively.
These are snapshots. The route test covers continuous terrain traversal and the
return via the east. Hosted checks retain the interactive journey scenarios.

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
