# Pinaka and Gandiv — Twin Cities archery range

Milestone 1 adds one optional, peaceful practice area beside Harappa's Shaded Courtyard. Walk to the gate and choose **Enter Archery Ground**. The overworld sleeps during a session. **Exit Archery Ground** wakes it at the gate. A reload also returns to the gate, with the same journey, diary and overworld character. Practice quivers, orders, and target hits belong to the session.

## Play

- Select the east or west target, choose **Prepare Shot**, then **Release** when the draw is ready. A shot uses one arrow and leaves a visible shaft or impact. Head to the arrow rack in the near lane and select **Replenish arrows** to refill both practice quivers.
- Move with the arrow keys or WASD, or hold the left and right touch buttons. Up and down change lane. Use **Crouch / stand** or C for stance, Q to prepare, and F to release. Movement, a lane change, or a stance change cancels a prepared shot without spending an arrow.
- Select Mithra, then choose **Ready bow**, **Fire**, or **Practise**. Mithra reports a blocked shot and will look for a clear adjacent lane during autonomous practice. **Ceasefire** cancels pending shots for both archers. An arrow already in flight finishes harmlessly if it meets a person. On touch, a second finger can issue a command while the first holds movement.

## Implementation decisions

- The range uses a flat side-on projection. X is horizontal, D is ground depth, and Z is elevation. Screen Y is ground baseline plus D minus Z. Lane centres guide actor movement. Projectiles sweep continuously between lanes and collide in X, D, and Z. The upper decorative layers scroll independently of the world camera and have no collision or input role.
- One 60 Hz simulation ruleset advances both archers through Ready, Nock, Aim, Draw, Release, and Recover. Pointer, keyboard and autonomous actions all enter that ruleset. Assisted aim uses a deterministic spread that increases with distance. A clear nominal arc can still produce a miss or cover impact. This is a game-feel prototype with one ammunition type and a simple target collider.
- The encounter uses the approved character sheets as source art for temporary profile and crouch poses, with encounter-only bow, hand, and string motion. The original sheets and overworld animation contract stay intact. The environment is temporary pixel-style graphics. The overworld gate uses its written description while its illustration awaits visual approval. The capture is for visual review before full animation sheets or production art.
- The range uses a previously reserved gate tile at (19, 17). New maps append the site after generation. Old valid Twin Cities bakes receive the same placement without changing terrain, roads, or other saved placements. Road-company route selection excludes the practice gate so established seeded circuits and causeway conversations retain their original stops. The game bundle comes from the [canon dependency](https://github.com/lordlebu/SouthOfTethys/pull/193). That dependency also puts the discovery prompts and sub-location arrival lines already shipped by the game back into their canon source records so a normal export preserves the existing copy.

## Verification

The focused browser spec walks through the real entry, plays both target directions and both input modes, and attaches gameplay recordings and screenshots to the Playwright report. The simulation tests cover release pacing, deterministic misses, cancellation, friendly obstruction, cover, ceasefire, and replenishment. The Twin Cities tests exercise the fixed entrance across seeds and verify byte-stable repeated restoration after the one-time backfill.

```sh
npx vitest run test/archery.test.ts test/twinHybrid.test.ts
npm run test:e2e -- e2e/archery.spec.ts
```

The desktop review showed separate preparation and release, readable impacts on both targets, a quiver refill, and distinct background scrolling while the camera followed Varuna. The touch review used a phone-sized Chromium viewport and two simultaneous touch points. Mithra released an ordered shot while Varuna kept moving, then continued autonomous practice and acknowledged ceasefire. Touch was emulated in Chromium. The temporary poses and background are ready for owner direction before the full artwork pass.
