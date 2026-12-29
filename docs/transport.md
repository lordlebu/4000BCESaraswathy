# Transport

## Common lifecycle — planned

1. Choose a destination or objective from a valid origin.
2. Compare eligible routes, elapsed time, availability and blocked reasons.
3. Prepare only if needed. Show missing essentials, optional equipment and companions.
4. Board or depart after confirming consequential costs.
5. Travel with the vehicle’s own timetable, controls and scenery.
6. Offer optional local activities such as conversation or observation.
7. Handle interruptions and designated threats only where supported.
8. Halt, explore, camp or resume at supported checkpoints.
9. Verify arrival and settle time, resources and outcomes once.
10. Restore ordinary exploration at the confirmed landing.

These are lifecycle points, not ten screens. Steps 6–8 can recur or be absent.
Compare the existing [interaction traces](interaction-audit.md#travel-and-specialist-play).

| Increment | What to share | What stays local |
|---|---|---|
| Railway and private Gorur Gari first | Use existing offers and passage identity to compare departure, interruption, recovery and verified landing. Reuse one outcome check per leg. | Rail keeps stations, schedules, coach controls and passenger turnover. The cart keeps party cargo, segments, turn-back and camps. |
| Public Elephantbird and coastal dhow | Reuse route permissions, cost explanation and arrival acknowledgement. | Keep public keeper, vehicle and fare. Preserve maritime narration without adding road cargo. |
| Regional tram and walking | Apply only eligibility, movement and return guarantees. | Local rides stay direct. Walking needs no ticket or persistent trip for each step. A planned foot transfer can have its own duration. |
| Future transport | Demonstrate an existing route cannot express the intended journey before adding a new capability. | Expose only supported stops, activities and risks. |

Pilot the same interrupted-arrival check on one rail and one private cart route.
The contrast tests whether a shared boundary works without unifying the simulations.
Keep the existing paths until parity is demonstrated. See [transaction rules](persistence.md).

## Shipped behaviour

## Public passenger railway

In ordinary play, choose a rail destination, walk to the platform, check the service
and board. A station review link is development-only. Follow the public caller from
`src/ui/App.tsx` through RailStation, PublicRail and RailCoach. Check the current
landing and save before boarding. A public ticket does not settle an expedition leg.

New public runs use service version 3. Both terminals depart daily at 06:00. Outbound,
Plateau Station receives the train at 06:00 on day two and releases it at 08:00.
In reverse the stop is 04:00–06:00 on day two. Both terminals are reached at 06:00
on day three. Travellers boarding at Plateau have 22 hours remaining toward Meru or
24 toward Aravali. The initial platform wait is additional.

## Coach and station

Ordinary boarding leaves expedition cargo and objectives intact. [Board for Soma](expeditions.md) books a qualified end-to-end leg. For an existing Soma
trip, consult the journey sheet at a stop. The Rail-Head and Meru foothills supply
different next steps. Narmada remains a transfer stop.

A platform surface of at least 800 × 512 CSS pixels follows the walker at 4×.
Smaller surfaces use 3×. The door action still walks the ground path. Station
backdrops repaint on load or resize. The moving exterior samples the same atlas,
with the timetable controlling the region and the ride controlling the scroll.

The coach and station use the shared dock and action rail. Timetables, help and coach assignments
are in the journey or station sheet. The player still walks to the door, gangway, seat, table or
rider before using the relevant action. Party duties and assignments can be inspected aboard.
The existing expedition roster is where party composition and duties can be changed.

The approved regional scenery extends beyond the carriage and platform plates. It shares the
window and exterior preview frame and stays separate from the playable grid. The exterior and
coach keep the original orthogonal art, cameras and animation. Passenger and vendor conversations
use the shared event card, with the original lines, destinations and trade rules.

Use the scenery approach as a reference for other contexts. A shared visual treatment
does not authorize new controls, artwork, vendor terms or weapons.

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

## Tram and dhow

Harappa and Mohenjodaro share a regional tram. Preserve the approved bridge,
centreline, fares and duration in [Twin Cities](twin-cities-uplift.md).
Use the coastal dhow for the Harappa–Lothal link.

## Caravan

The owner authorized private Gorur Gari journeys between the Camp in the Kilns
at Lothal and the Caravan Ground at North Dwarka on 14 December 2026.
[SouthOfTethys #203](https://github.com/lordlebu/SouthOfTethys/pull/203)
records the permission at both ends. The Elephantbird service keeps its normal
keeper, vehicle, fare in time and illustrated crossing. Harappa and Lothal
are linked by coastal dhow.

## Taking the cart

At either camp choose **Travel from here**. Choose a destination and, where offered,
public Elephantbird or private Gorur Gari. **Load provisions** fills only the missing supplies. Varuna and Mithra can set out
alone together or take their existing Harappa recruits. Load one prepared
meal per person, a water skin and a reed mat. The shared starter issue
can be collected once. Spare arrows are optional.

Choose **Depart** and **Begin journey** after loading. At a road halt use
**Continue journey** to move on. **Halt at campsite** goes to the clearing. Use the party
roster to walk beside the cart or regroup. Explore the clearing before
pitching camp. Wildlife observations and traveller meetings leave diary
entries. The central station has one bundle of five arrows for the party.
Fill Varuna’s quiver from cargo and choose **Target practice** at the halted cart.
A charging target uses an open lane in that clearing. Eligible plateau clearings also offer a separate [territorial encounter](archery.md#territorial-wildlife). Resolve it or retreat before continuing.

**Make camp** starts the existing living camp routine. Share a meal, take
a short rest or stay until dawn, then pack. The journey clock counts road
tiles and completed activities. The arrival step adds no second fare.
Confirm **Turn back** at a safe halt to retrace the same road. **Enter** with the region name unpacks the cart at the
destination. A later trip from there starts a new journey.

For cargo transactions, arrival recovery and approved scenery see the
[caravan implementation record](archive/interregional-caravans.md). See [open decisions](decision-register.md).
