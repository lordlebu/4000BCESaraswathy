# Working on Varuna's Field Diary

[AGENTS.md](AGENTS.md) is the mandatory policy. Check the branch and PR there first.
For design work use [product direction](docs/product-design.md), [interaction evidence](docs/interaction-audit.md)
and the [decision register](docs/decision-register.md). Use the [index](docs/README.md)
for specialist work. Historical proposals are not authorization.

## First trace the player action

South of Tethys is a naturalist RPG in Jambhudweepa. Begin with a normal seed and a real
entry point. The older landmark walk remains one activity. Follow an observation or
conversation through the rule, the resulting diary entry and the next available action.
Compare the state after reload. A passing helper test cannot demonstrate that a player
can reach the mechanic.

- [Progression and camp life](docs/gameplay.md) covers understanding, gathering, cooking
  and settling. Ask `src/journey.ts` for a gate and its explanation. A panel must never
  infer a second ladder from stored rungs. Keep learned history when the context changes.
- [Records](docs/diary-and-events.md) separates the durable ledger from its projection.
  Inspect the event producer, choice, dismissal and reopened memory. Preserve chronology,
  priority and reward idempotence. Check the [prompt catalog](docs/event-prompts.md)
  when changing woven events.
- [Transport](docs/transport.md) covers travel offers, boarding and cutaways. Trace
  origin, party, provisions, departure, committed arrival and recovery. Do not settle
  a leg twice. A rail review scene cannot demonstrate public access.
- [Expeditions](docs/expeditions.md) covers Soma, base camp and the vigil. Preserve the
  distinction between a passenger journey and the narrated transfer. Check the saved
  phase, location and fog at both ends.
- [Archery](docs/archery.md) distinguishes practice from field encounters. Keep equipment
  with the actor when switching control. Distinguish the practice target from the territorial Frilled Shringasaurus.
  Verify spent arrows survive retreat and reload.

## Code and data boundaries

Read the [source guide](src/README.md) for the upstream export and adapter process.
The 3.15.0 canon lock records 620 entities. Check the actual lock after every export.
Authored identities and relationships belong upstream. Game rules, recipe costs and
layout decisions belong here. Cross-check exported IDs against actual consumers.

React owns accessible DOM controls and the shell. Phaser owns the map. Use EventBus at
the boundary. Keep pure rules independent of both. For a generated layout failure record
the seed, map and generator version before changing anything. Preserve RNG call order,
authored anchors, validated retries and the world bake. Compare fresh generation with
a reload. Use [Twin Cities](docs/twin-cities-uplift.md) and [coast](docs/salt-and-silt.md)
for regional evidence. Review flags and survey profiles are outside ordinary play.

## Persistence and release

`JOURNEY_VERSION` lives in `src/storageKeys.ts`. It is at 22 — a one-time fresh start
for older production journeys without migration. Preserve preferences and current or
newer saves. Change journey and bake contracts together. See [storage](docs/persistence.md)
before touching boot, seed selection or review isolation.

The v22 game is installable and online-only. Keep the old URL at `public/sw.js` for
retirement. Check [publishing](docs/publishing.md) before reporting deployment.
Confirm which host and commit were actually observed. A manifest alone cannot establish
installation on a particular device.

## Presentation

Read [UI and camera](docs/ui-design.md) before changing the dock or modal flow.
Measure the map and action area on the affected displays. Test keyboard, touch,
reading size and focus restoration. Check both sides of a threshold. For visual work
read [art direction](docs/art-direction.md), [handover](docs/art-handover.md),
[placement](docs/art-placement.md) and [rendering](docs/rendering.md) as applicable.
Find the actual approved reference for that element and verify the loaded result.
Preserve source artwork, alpha, manifests and build inputs. Historical quantization
instructions cannot override the current delivery ruling.

## Verification

Use the [testing handbook](docs/testing.md) and [playtest routes](src/PLAYTEST.md).
Choose a failure case that reaches the changed seam. Check a positive case alongside
each negative assertion. Look for disappearing elements, hidden fallbacks, silent
substitutions, stale caches and skipped action dispatch. Trace each significant issue
through the [fallback register](docs/fallback-register.md).

For documentation run `npx vitest run test/docs.test.ts`, check links and scripts, inspect
the scoped diff and run `git diff --check`. Metadata can trigger browser CI even alongside
Markdown. Follow the mandatory handoff policy for both events. For priorities
see [roadmap](docs/roadmap.md). Older module notes and owner decisions remain searchable
in [the engineering record](docs/archive/agent-notes.md).
