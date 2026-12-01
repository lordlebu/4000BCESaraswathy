# Pinaka and Gandiv — Twin Cities archery range

The range is a compact 18-by-14-tile Harappan courtyard in Varuna’s Field Diary’s top-down JRPG perspective. It reuses the approved ground, brick surfaces, houses, shrubs, neem, lamps, and four-direction character art. The camera follows the controlled archer on both ground axes. Parallax is disabled.

## Play

- Walk to the gate beside Harappa’s Shaded Courtyard and choose **Enter Archery Ground**. Each visit starts with Varuna in control of the range. **Exit Archery Ground** or a reload returns to the same overworld gate and the journey’s chosen protagonist. Practice arrows, orders, and hits belong to the session.
- Move with WASD, arrow keys, or the touch pad. Select a target in the scene or dock. Use **Prepare Shot** and then **Release**, or Q and F. Use C or the stance button to crouch. Moving, changing stance, or switching control cancels preparation. Refill practice quivers at the rack beside the south gate.
- Select an actor in the courtyard or dock. Select Mithra or Varuna individually to switch control without moving their equipment or ammunition. Tap the instructor and choose a drill for a paced explanation. The instructor and two trainees use the Harappan NPC Factory roster.
- Select individual archers or use **Select group**. Choose a practice target and **Assign target** to give it to the selection. **Ready bow** prepares the archers, **Fire** authorizes one shot each, and **Practise** repeats. Ready, clear archers release in the same tick. Blocked archers look for a clear position. The status row shows each archer’s assignment and ammunition.
- Use **Position order** to Hold, Move here, Follow, Regroup, or Withdraw. **Move here** accepts a ground tap or a named practice position. **Ceasefire** applies to the selection. **Global ceasefire** is always available and cancels everybody’s pending releases and shooting-related repositioning. On touch, one finger can move while the other issues an order. Swipe the single-row roster to reach additional actors.

- Trainees practise a pair of shots, rest, and fetch arrows when their quivers empty. They return to their practice spot after collecting arrows. Explicit orders, target assignments, Hold, and ceasefire suspend their routine. To hand it back, select the trainee and choose **Resume training** in **Position order**.

## Implementation

- The scene and simulation read the same courtyard configuration. Actors use stable IDs and individual equipment, targets, positions, skills, orders, and action phases. The 60 Hz simulation keeps the same deliberate shot cycle, seeded accuracy, and harmless friendly obstruction.
- X and D are the ground axes. Z is elevation. Walking and projectile sweeps use the same solid scenery volumes, with actor clearance added for walking. Target stands also block walking, while their scoring faces still use the existing projectile hit geometry. Actor spacing and destination reservations keep the group apart. Arrows and shadows sort by ground depth, while embedded arrows sort with what they hit.
- The seven drills share the same simulation. The instructor’s instructions grant no XP or saved progress. The existing gate placement, bake backfill, journey schema, and road-company circuits remain in use.
- The approved sprite sheets are the current artwork. Foot-anchored crouch compression, bow overlays, and practice props are temporary and shared across the compatible bodies. Representative pose and prop samples go to the owner before production artwork integration.

## Harappa dependencies to revisit with Lothal

- **Layout** uses Harappa's courtyard bounds, cardinal targets, south-gate station, rack, scenery, and trainee spawn points. The retreat order uses the entrance station.
- **Controls** read the Harappa layout directly for target and position names and use its default target. The instructor's drills refer to this courtyard's cover and gate.
- **NPC generation** uses the Twin Cities seed and Harappan names, wardrobes, and placements for the instructor and trainees.
- **Renderer** uses Twin Cities terrain and prop atlases, Harappa's brick apron and entrance pattern, and the current target, rack, and cover drawings. Move these bindings into the layout when adding Lothal.

## Review

During development, run `npm run typecheck` and `npx vitest run test/archery.test.ts`. The existing desktop and portrait touch scenarios run with `npm run test:e2e -- e2e/archery.spec.ts`. They cover the range entry and saved return, controller switching, directional shots, group orders, and selection-independent ceasefire. Set `PINAKA_RECORD_VIDEO=1` to keep gameplay recordings for review.
