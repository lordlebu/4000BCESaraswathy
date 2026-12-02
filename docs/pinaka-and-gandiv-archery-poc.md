# Pinaka and Gandiv — Regional archery ranges

Harappa is an 18-by-14-tile brick courtyard. Lothal is a 16-by-13-tile range with timber fencing, reed targets, wetland borders, and saltgrass. Both use Varuna’s Field Diary’s top-down camera, which follows the controlled archer on both ground axes.

## Play

- At Harappa, walk to the gate beside the Shaded Courtyard. At Lothal, visit **The Camp in the Kilns**. Choose **Enter Archery Ground**. Each visit starts with Varuna in control of the range. **Exit Archery Ground** or a reload returns to the same overworld gate and the journey’s chosen protagonist. Practice arrows, orders, and hits belong to the session.
- Move with WASD, arrow keys, or the touch pad. Select a target in the scene or dock. Use **Prepare Shot** and then **Release**, or Q and F. Use C or the stance button to crouch. Moving, changing stance, or switching control cancels preparation. Refill practice quivers at the rack beside the south gate.
- Select an actor in the courtyard or dock. Select Mithra or Varuna individually to switch control without moving their equipment or ammunition. Tap the instructor and choose a drill for a paced explanation. The instructor and two trainees use the NPC Factory with each range’s map and spawn configuration.
- Select individual archers or use **Select group**. Choose a practice target and **Assign target** to give it to the selection. **Ready bow** prepares the archers, **Fire** authorizes one shot each, and **Practise** repeats. Ready, clear archers release in the same tick. Blocked archers look for a clear position. The status row shows each archer’s assignment and ammunition.
- Use **Position order** to Hold, Move here, Follow, Regroup, or Withdraw. **Move here** accepts a ground tap or a named practice position. **Ceasefire** applies to the selection. **Global ceasefire** is always available and cancels everybody’s pending releases and shooting-related repositioning. On touch, one finger can move while the other issues an order. Swipe the single-row roster to reach additional actors.

- Trainees practise a pair of shots, rest, and fetch arrows when their quivers empty. They return to their practice spot after collecting arrows. Explicit orders, target assignments, Hold, and ceasefire suspend their routine. To hand it back, select the trainee and choose **Resume training** in **Position order**.

## Implementation

- The scene and simulation read the same courtyard configuration. Actors use stable IDs and individual equipment, targets, positions, skills, orders, and action phases. The 60 Hz simulation keeps the same deliberate shot cycle, seeded accuracy, and harmless friendly obstruction.
- X and D are the ground axes. Z is elevation. Walking and projectile sweeps use the same solid scenery volumes, with actor clearance added for walking. Target stands also block walking, while their scoring faces still use the existing projectile hit geometry. Actor spacing and destination reservations keep the group apart. Arrows and shadows sort by ground depth, while embedded arrows sort with what they hit.
- The seven drills share the same simulation. The instructor’s instructions grant no XP or saved progress. Harappa keeps its save/bake backfill. Lothal uses the existing camp POI and its per-seed coordinates as the gate. Both entrances use the existing journey save.
- The body and fixed bow arm share one sprite. A separate drawing hand and short forearm move with the string through the simulation’s draw phase, then hold until release or cancellation. North folds the arms into the back silhouette and centers the bow behind the body, with only a little arrow visible. South uses a compact bow and a foreshortened reach in front of the chest. East and west show the side draw. The shared arrow atlas supplies the nocked, flying and embedded arrow at the projected gameplay angle. Each target keeps its six most recent visible arrows. Up to twelve other impacts show for six seconds. These display limits live in the presentation code and all impact art clears on exit.
- Varuna, Mithra and the `traveller-adult-m` body have four-direction standing and crouched action art. The generated body and hand use the existing skin and second-garment palette slots. The review fixtures show the as-painted/madder and dark/indigo kits with their assigned portraits. Other bodies keep their own dyed sprites and directional equipment overlays until compatible drawing-arm art exists.

## Range configuration

`src/world/archeryLayout.ts` describes dimensions, bounds, gate gaps, actor spawns, targets, rack, cover, collision footprints, scenery, and art references. Harappa keeps its approved brick art. Lothal uses patches of grass and wetland among the settlement soil and teaches crouching with a timber screen. Both layouts run through the same encounter scene, simulation, controls, and retreat command.

Standing overworld frames for Varuna and Mithra both measure 40 px of visible height. The previous standing bow frames measured 35–36 px. The art builder now fits all standing action frames to 40 px at the same foot anchor. Crouched frames retain the stance proportions from the source.

## Review

The tracked art plates rebuild with `python tools/build-archery-art.py`. Verify the committed outputs with `python tools/build-archery-art.py --check`. During development, run `npm run typecheck` and `npx vitest run test/archery.test.ts`. The Harappa desktop and Lothal portrait touch scenarios run with `npm run test:e2e -- e2e/archery.spec.ts`. They cover the range entry and saved return, controller switching, directional shots, group orders, and selection-independent ceasefire. Set `PINAKA_RECORD_VIDEO=1` to keep gameplay recordings for review.
