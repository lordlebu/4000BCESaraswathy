# Pinaka and Gandiv — Regional archery ranges

Five practice grounds use Varuna’s Field Diary’s top-down camera, which follows the controlled archer on both ground axes.

| Range | Overworld entrance | Setting and roster |
| --- | --- | --- |
| Harappa | Gate beside the Shaded Courtyard | Brick courtyard with Harappan archers |
| Lothal | The Camp in the Kilns | Timber fencing, reed targets and wetland edges with Harappan archers |
| North Dwarka | The Caravan Ground | Sandy wagon yard and timber screen with Kia archers |
| Narmada | The High Camp | Wooded glade with felt tents and a fallen log, with Maru archers |
| Aravali | Nomad Ground | Shingle camp with felt tents, scattered stone and driftwood cover, with Maru archers |

## Play

- Choose **Enter Archery Ground** at the local entrance. Each visit starts with Varuna in control of the range. **Exit Archery Ground** or a reload returns to the same overworld gate and the journey’s chosen protagonist. Orders, and hits belong to the session.
- Move with WASD, arrow keys, or the touch pad. Select a target in the scene or dock. Use **Prepare Shot** and then **Release**, or Q and F. Use C or the stance button to crouch. Moving, changing stance, or switching control cancels preparation. Refill practice quivers at the arrow rack.
- Select an actor in the courtyard or dock. Select Mithra or Varuna individually to switch control without moving their equipment or ammunition. Tap the instructor and choose a drill for a paced explanation. The instructor and two trainees use the NPC Factory with each range’s map and spawn configuration.
- Select individual archers or use **Select group**. Choose a practice target and **Assign target** to give it to the selection. **Ready bow** prepares the archers, **Fire** authorizes one shot each, and **Practise** repeats. Ready, clear archers release in the same tick. Blocked archers look for a clear position. The status row shows each archer’s assignment and ammunition.
- Use **Position order** to Hold, Move here, Follow, Regroup, or Withdraw. **Move here** accepts a ground tap or a named practice position. **Ceasefire** applies to the selection. **Global ceasefire** is always available and cancels everybody’s pending releases and shooting-related repositioning. On touch, one finger can move while the other issues an order. Swipe the single-row roster to reach additional actors.

- Trainees practise a pair of shots, rest and resume. Explicit orders, target assignments, Hold, and ceasefire suspend their routine. To hand it back, select the trainee and choose **Resume training** in **Position order**.


## Bow & Hearth · encounters outside the range

**Face charging target** on open ground in daylight or **Target practice** at a
caravan clearing starts a drill on the current scene. The charging target is a
gameplay fixture, with no new species, diary reward or permanent defeat.
Field, cart and range shots use unlimited arrows. Aim and shoot together or use Prepare Shot then Release. Cancelling leaves the encounter open. Retreat restores the parent activity. A hit shortens the next warning until you choose Rest and recover.

## Territorial wildlife

The [territory rules](../src/content/territory.ts) select plains, hills or mountains
in Narmada and Aravali. In daylight the field action uses seeded signs away from roads,
tracks, bridges, fords and planks. Caravan clearings use their regional biome and daylight.
**Approach** is voluntary. A successful defence drives the animal off. BowChallenge
calls App’s collection handler for an unrecorded Frilled Shringasaurus. A player can
be hurt or retreat. The drill target above has no such species entry.
See [production approval](archive/continuous-edges-plan.md#production-activation--pr-330)
and [D01](decision-register.md#d01--field-archery-and-disclosure).

For approved assets, drill configuration and delivery history see the
[range record](archive/pinaka-and-gandiv-archery-poc.md). Party state is covered in
[expeditions](expeditions.md).

## Encounter focus

Field and cart encounters first look for an unobstructed lane that fits the target
inside the parent camera. At tight edges the existing legal lane remains available.
The camera stays with the player. Observe the frill from a distance for the same
collection entry without drawing a bow. Approach remains voluntary and risks injury.
Leaving attempts to restore the previous control if it is still mounted.

## Further focused combat work

Reuse aiming, preparation, cancellation, stance, movement and companion commands where
the actor and context support them. Range practice and drills remain explicit choices.
A designated threat can request defence at a valid site. A nearby NPC or animal alone
never enables attack. Do not expose a permanent combat bar during ordinary travel.

- Enter from a confirmed location or halt. Remember the actor, party, parent activity,
  position, camera, input focus and pending objective. Suspend competing actions.
- Keep the threat, escape path, usable ground and relevant companions in reach without
  demanding a regional walk. Respect terrain, occlusion, fog, keyboard and touch.
- Keep arrows unlimited. Preserve injury and recovery across supported
  exits. On resolution, retreat or interruption restore control and the preceding
  context without advancing the route or duplicating an encounter reward.

Compare bounded camera and dedicated scene approaches under [D14](decision-register.md#d14--encounter-presentation).
A focused experience is approved. Its technical implementation remains open.

## The Gandharva watch

Accept at the clearing. Choose the active party member and their target,
prepare, reposition with the arrows and release. The watch aims at the positions
held when the draw began. Each side has two archers and each archer shoots once
per round. After three rounds the captain calls a halt. A touch scores one point.
A tie stands. Ceasefire cancels both teams' shots and orders immediately.
Practice has no access to injury, loot, ammunition or quest progression.
