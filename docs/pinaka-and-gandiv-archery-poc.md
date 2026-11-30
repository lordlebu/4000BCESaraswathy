# Pinaka and Gandiv — Twin Cities archery range

Milestone 1B brings the practice range into Varuna’s Field Diary’s top-down JRPG presentation. The range is a compact 18-by-14-tile Harappan courtyard using the game’s approved settlement ground, brick surfaces, houses, shrubs, neem, and lamps. The camera follows Varuna on both ground axes and allows room for the action dock. The ground fills the view, including on a portrait phone.

## Play

- Walk to the gate beside Harappa’s Shaded Courtyard and choose **Enter Archery Ground**. **Exit Archery Ground** or a reload returns you to the overworld gate with your journey intact. Practice arrows, orders, and hits belong to the session.
- Move freely with WASD, the arrow keys, or the touch pad. Two directions can be held together. Tap or click one of the four targets or use the target selector in the dock. Use **Prepare Shot** and then **Release**, or Q and F. Use C or the stance button to crouch. Moving or changing stance cancels a prepared shot. Refill at the rack beside the south gate.
- Select Mithra in the courtyard or dock to reveal **Ready bow**, **Fire**, **Practise**, and **Ceasefire**. Her status row shows the target assigned to her current order. She reports obstructions and looks for a nearby clear shot during Fire or Practise. On touch, one finger can keep Varuna moving while a second issues a command. Ceasefire remains available while an order is active, even after deselection, and cancels pending releases and repositioning.

## Implementation decisions

- Simulation X and D are east–west and north–south ground coordinates. Z is elevation. Ground coordinates project directly to the orthographic view, and an airborne object draws at screen Y = D − Z, with a visible ground shadow. Both archers share one movement and swept collision model.
- The deterministic 60 Hz simulation retains Ready → Nock → Aim → Draw → Release → Recover, finite ammunition, friendly obstruction, and distance-based assisted accuracy. Launch offsets and spread follow the full ground aim vector. Mithra checks nearby candidate positions and their walking segments without adding a separate navigation system.
- The scene reuses the four-direction overworld frames. The foot-anchored crouch treatment, bow overlays, and practice props stay in place until the dedicated artwork pass. The approved sprite sheets, illustrations, and portraits remain the production references.
- The gate continues to use its existing authored placement and one-time bake backfill. The practice gate stays outside road-company circuit selection. The [canon dependency](https://github.com/lordlebu/SouthOfTethys/pull/193) is the one from Milestone 1.

## Before expanding encounters

- **Projectile depth rendering.** Arrows and impacts currently share a foreground layer. Integrate them with courtyard depth sorting so props and actors can occlude them correctly without changing the trajectory.
- **Environment collision.** Movement uses courtyard bounds and the cover footprint. Define collision and projectile-blocking geometry for scenery that should act as a boundary or obstacle.
- **Range configuration.** Courtyard dimensions, starts, targets, cover, and the rack are fixed in code. Define one shared range configuration for the scene and simulation before adding another encounter.

## Review

```sh
npm run typecheck
npx vitest run test/archery.test.ts
npm run test:e2e -- e2e/archery.spec.ts
```

The focused tests cover cardinal and diagonal shots, normalized movement, crouch and cover, friendly obstruction, replenishment, and deterministic repositioning and ceasefire. The desktop browser test also checks the voluntary entry and saved return, and the touch test selects targets in the courtyard and commands Mithra during held movement. Use the gameplay captures for final visual and pose approval.
