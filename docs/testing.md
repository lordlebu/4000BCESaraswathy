# Testing the field diary

For the [Meru art milestone](art-studies/meru/README.md), inspect static PNGs and
run typecheck, diff checks and focused grounding, foreground and watch tests locally.
Keep browser, production-art and full regression checks on GitHub Actions. Record
the owner's [hosted artistic review](../src/PLAYTEST.md) separately from CI.

Use [AGENTS](../AGENTS.md) for required gates. Read the [diagnostic history](archive/testing-evidence.md) for sharding measurements, component traps, timing budgets, freeze investigations and incident traces. Recheck workflow settings before using historical numbers.

## Codex verification policy

This policy takes precedence over manual recipes and historical diagnostics below.

- **Local** — typecheck, run targeted unit tests and deterministic simulations, and validate
  only essential assets. Skip local browser launches, full suites and production builds.
- **GitHub Actions** — keep browser suites, battle integration, full regression and production
  artwork verification hosted. Preserve existing coverage, both required push and pull-request
  checks, and all release protections.
- **Handoff** — finish a cohesive batch before pushing. Look up workflow links once for
  the pushed SHA. Report that exact SHA, PR link and both run links. If unavailable,
  give the filtered Actions link and say what is missing. The owner monitors CI.
  Do not wait, poll, repeatedly fetch logs or push to retrigger jobs.
- **Failure diagnosis** — only when requested, read the relevant failure and target that
  test alone. Keep browser reproduction hosted unless explicitly requested locally.
  In that case use one sequential Chromium session with one worker.

## Verification commands

The following is a command reference for maintainers and hosted jobs.

Use Node 22 and `npm ci`. Install matching Chromium with `npx playwright install chromium`
for browser work. Use Linux or WSL for the Git and Bash fixtures. Browser-only
commands also work from Windows PowerShell. Stop existing preview servers and
run one browser suite at a time.

| Command | Coverage |
|---|---|
| `npm run verify:docs` | CI policy, documentation, art references and installation metadata |
| `npm run verify:quick` | Documentation checks, typecheck and canon lock |
| `npm run verify:smoke` | Front door, traveller selection, Records and reload |
| `npm run verify:journey` | Playthrough, transport, expeditions and journey reset |
| `npm run verify:cart` | Dedicated production renderer fixture and 128 canvas checks |
| `npm run verify:visual` | Pages build and artwork, cart fixture and coastal review |
| `npm run verify:full` | Policy, journey sheets, types, unit tests, canon, build budgets, browser journeys and visual checks |
| `npm run verify:release` | Full verification plus portable build, size budget and asset inventory |

These commands do not publish. Hosted checks still verify the candidate ZIP,
artifact provenance and release limits. The local release command leaves the
portable output in `dist/`. Keep the hosted push and PR evidence for the same SHA.

## Journey reset and encounter regression

Use a real browser movement fixture for an automatic encounter. Open the map, walk, verify that
the visible encounter waits for a clear screen, then select a choice and check the diary.
Keep deprecated storage fixtures in tests for the reset. Gameplay fixtures should use
`e2e/journey-fixture.ts` so they start with a complete current journey.

## Twin-valley terrain review - 18 November 2026

Complete a whole implementation phase before running its combined checks. The approved palette
is **muted sage**; `turf=lichen` and `turf=olive` are development-only palette comparisons,
with no player preference/save field. `e2e/twin-terrain.spec.ts` checks the actual ground texture,
display size, atlas budget, the enabled palette samples and console errors. Combine it with the
landscape and existing cave contracts for the complete eight-case review. The phase ledger
records the commands/results and the Windows dev-server teardown workaround; it does not weaken
CI or replace broader gameplay/save/hardware review. Screenshots and performance JSON belong in
already ignored `dump/twin-city-art-review/` or `test-results/`.


## Windows desktop manual review

Run `powershell.exe -NoProfile -File tools/start-local-game.ps1` from the checkout. This
starts a hidden persistent Vite process if needed, confirms an HTTP response containing the
game entry, then opens the twin-city map. Logs and the server PID stay in ignored `dump/local-dev/`.
This readiness check is not a gameplay test suite.
Pass `-NoBrowser` when a browser tool will open the page separately.

For Codex, launch with host network permission. A sandboxed process can print Vite's ready
message while loopback requests fail with `EACCES` and the desktop browser cannot connect.
Do not report the game as available based only on the ready message: verify the response
from the host environment. An automatic permission-review timeout means the launch has not
been approved/executed; it is not evidence that the game failed.

Written after a run of failures that were each fixed twice before being fixed once. The
specific bugs matter less than the shapes, which recur.

## The rule that would have saved the most time

**Measure the instrument before tuning the threshold.**

The zoom spec inferred the camera's zoom from the byte length of a PNG of the canvas, and
allowed 5% drift. It failed locally, then on a PR, then on `main`. Three fixes went into
making the symptom stop: blaming the code, rewriting the test, then fixing a real but partial
cause underneath.

What settled it was one experiment — *how much does a real zoom step move that number?* The
answer was **6.6%**, against a 5% tolerance and observed noise of 6–9%. The signal and the
noise were the same size, so the measurement could never work, and widening the tolerance
would have made the test unable to detect the thing it existed to check.

That experiment was available from the first failure and takes two minutes. **When a
threshold-based test is flaky, measure the signal before touching the threshold.** If the
margin is not large, the instrument is wrong, not the number.

The fix was to stop measuring through pixels: the scene emits `zoom-changed`, `PhaserGame`
mirrors it to `data-zoom`, and the test asks the camera. Prefer observing state over
inferring it from a rendering.

## A guard that cannot fail is decoration

`test/adapterCoverage.test.ts` exists to catch canon fields the game silently drops. After
writing it, the declaration for `neighbours` was removed to confirm it failed, and with the
right message. It later caught nothing only because nothing had drifted — but the proof that
it *can* fail is what makes the green meaningful.

Do this for anything whose job is to notice absence.

## A shortcut that bypasses the seam hides a broken seam

The vocabulary mechanic was dead in the shipped game — no player could learn a word, because
NPC dialogue never reached the adapter — while the suite was green. Every test that needed a
word called `learn()` directly.

**At least one test per mechanic must use only the paths a player has.**
`test/conversation.test.ts` walks every map talking to people and never calls `learn`. It
found two more content bugs on its first run.

## Allowlists rot silently

Three separate bugs, one shape: a list of permitted things that stopped keeping up.

- `DB_FOLDERS` in the indexer — six entity types never indexed, no error
- `entity_document` — the prose worth retrieving was in fields it did not name
- the adapters — `neighbours`, then `lines`/`knows`/`language`, dropped on the floor

An allowlist is a decision that ages. Where one is necessary, **assert its coverage against
what actually exists** rather than trusting it. That is what `adapterCoverage` does, and why
it fails loudly when canon grows a field.

## Negative tests carry the positive ones

`weather.test.ts` proves the eastern field can be restored. It also proves that under a sky
that never clears, it cannot. Without the second, the first would pass just as well if
conditions were ignored entirely.

Whenever a test asserts a gate opens, assert it stays shut.

## Determinism is a testing feature

`buildFieldMap` is deterministic, so rather than walking a delta hoping to trip over
something, the e2e searches seeds for a convenient world: `poi-252` puts the Eastern Field two
steps from the start, `tower-57` does the same for Kavik's Tower. A 50-second fragile walk
became a 5-second assertion.

**If the world is seeded, search it for the world that makes the test easy.**

The corollary, learned the hard way twice: **a searched seed is a fixture, and fixtures go stale.**
Adding forest and hills to Lothal's palette changed what every tile becomes, so every authored
place moved — the seed that had put the Eastern Field two steps from the start now put it
thirty-nine. Ten specs failed at once, and every one of them was a spec that walks somewhere.

Then it happened again with landforms, **after I had reasoned that it would not**. The argument was
that the route-easing pass runs after placement, so the places stay where they are. True, and
beside the point: the *shaping* decides what terrain each tile is, placement gathers candidates by
terrain, and `pick` indexes those lists with a modulo. So the rule is wider than it first looked —
it is not palettes, it is **anything that changes what a tile is**.

The tell is the *shape* of the failure: ten failures that all share one behaviour is a changed
fixture, where ten scattered across unrelated specs is contention. The fix is to re-run the search,
never to widen the timeouts — that hides the cause and leaves the specs walking half a map. Check
walkability along the route while searching, too, or the key sequence stalls on a tile of sea.

"Never widen the timeouts" is the right rule *for this failure*, and it is worth saying what makes
it right, because it has one real exception and they are easy to confuse. Here the route was
supposed to be two tiles and had silently become thirty-nine: the budget was fine and the work had
grown behind it. Widening would have bought the spec enough room to keep doing the wrong thing.
See the section below for the case where the work is the intended size and the budget genuinely
does not fit it.

## Intermittent means time-dependent

The same commit passed one CI run and failed another. That single fact ruled out a
deterministic break and pointed at something that varies with elapsed time — which turned out
to be the journal panel reflowing as the day turned, dragging the camera with it.

A real product bug, found only because the flake was investigated rather than retried.

## Never run two browser suites at once

Five times now a suite has "failed" — six specs, then thirty-six, then two, then three, then one
— because a second Playwright run was started while one was still going in the background. They
contend for the dev server on one port and for the machine, and the failures scatter across
unrelated specs in a way that looks exactly like a real regression. The 36-failure run was
diagnosed in a minute only because the previous clean run was still on screen.

**The tell is the duration.** This suite takes about **4.7 minutes** at fifty specs, on two
workers. It was three when that figure was first written and the suite was smaller — worth
re-measuring whenever specs are added, because a stale number here makes every normal run look
like contention. Runs of 8.3, 10.1 and 11.8 minutes have all reported failures that vanished on an
idle machine. Nothing a starved run reports should be believed until it is repeated.

But do not stop at the duration either. One 11.8-minute run held three failures: two were real
regressions from the change under test, and only the third was contention. **Re-run each failed
spec alone before dismissing any of them** — a slow run is evidence the failures are suspect,
not evidence they are false.

The same contention appears within a single file, not just across runs. A viewport-resizing test
added beside existing ones failed in the two-worker file run and passed alone, because the specs
share a page. If a new test resizes or navigates differently from its neighbours, check it in
isolation before believing either result.

## Measuring the verification baseline

Use the same commit, seed, viewport and renderer for comparisons. Record the browser
build and runner limits. Compare the elapsed interval across jobs separately from
the sum of their durations. For each Playwright HTML report count retries and
skips separately, including tests that passed only on retry. A single green run
cannot establish a flake rate.

Run `npm run build`, `npm run check:size` and `npm run measure:load` for a root-hosted
production sample. The last command estimates transfer through canvas creation and
settling. Measure time to a usable map separately from navigation to the first
valid `window.__walker()` snapshot with entry screens dismissed. Keep development
server samples separate. Use `npm run perf` for frame times and `npm run simulate`
for seeded event coverage. Neither measures save compatibility.

## What skips the browser suite

CI checks both feature pushes and pull requests (D11). A newer run cancels older
runs for the same branch or PR within that event. Main and nightly runs always run
in full. Pushes compare the whole branch from its merge base with main. PRs compare
the proposed merge with the event's base commit.

[The classifier](../tools/ci-scope.js) selects the narrowest verified profile.

| Profile | Eligible changes | Required checks |
|---|---|---|
| `docs` | Listed Markdown guides, documentation gallery images and description-only edits to the root package or web manifest | CI policy, documentation, art references and installation metadata |
| `docs-test` | The same set plus edits to the existing documentation validation test | All documentation checks and TypeScript |
| `full` | Everything else, including workflow edits, art inputs, lockfiles, ambiguous comparisons and empty diffs | Core suite, build, budgets, canon, eight browser shards, production art and coastal review |

The required `check` and `browser` jobs verify classification. Only the two targeted
profiles permit skipped browser groups. Those runs allocate no Playwright containers.
A broken classifier fails verification. The scope summary records the decision.
The browser summary reports elapsed and summed job seconds for completed work
in the current attempt, excluding the gate. Use GitHub's job logs if timing data is
unavailable. These figures exclude billing rounding.

On Linux or in WSL, run `node --test tools/ci.test.cjs` for the Git and Bash fixtures.
Run `npm test -- test/docs.test.ts test/artAsks.test.ts test/installable.test.ts`
for the targeted contracts. Add `npm run typecheck` for documentation test edits.

## Assigning regression coverage

Use Vitest for deterministic rules, migration and recovery fixtures, simulation,
component integration, asset references and documentation. Keep the browser path
when it verifies input, camera, rendering, real storage, touch or a complete player
journey. For example, the bow unit tests verify flight and resource rules. The
field drill must still release through the UI and verify ammunition after reload.
Coastal review uses a distinct build and storage namespace, so its overlapping
production journeys are intentional. Do not trim one suite to balance another.

Playwright discovers the current non-production inventory on each runner.
[Shard planning](../tools/browser-shards.js) assigns whole files, longest first,
to the lightest group. [Weights](../tools/browser-seconds.json) are rounded mean
summed test seconds per file across main runs 51088175771 and 51112022092,
including retries. Sum across every shard before averaging runs. New files receive
a 60-second estimate. File timing does not predict wall time with parallel workers.
Refresh only when measured skew warrants it. Validate changes by comparing the
union of shard IDs, including multiplicities, with unsharded Playwright discovery.
Run `npx playwright test --list --grep-invert @production-art --reporter=json`
for the reference inventory. Three production groups share the clean Pages build. With
`PLAYWRIGHT_PRODUCTION_ART=1` set for discovery, use `--grep @production-art`
and exclude `cart-motion.spec.ts` only when pairing with the dedicated cart job.
That fourth job sets the flag during the Vite build too, enabling the extra HTML
entry in `dump/cart-review/`. It serves that folder on port 4175. Pages and
portable candidates reject the `e2e/` directory. Coastal review retains its own
server, build and namespace.

## Reproduce CI before diagnosing CI

Historical maintainer reference. Apply the [Codex limits](#codex-verification-policy) first.

**Four failures in a row were diagnosed by reading a log**, because the suite passed locally every
time. Three commits went out against a failure nobody could reproduce and one of them broke `main`.
An attempt to stand in for CI with 4× CPU throttling *disproved itself*: the version that had just
failed CI passed under the throttle in 84 seconds, faster than the fix did at 99. Throttling a CPU
does not emulate a software renderer.

```bash
npm run test:ci                            # the whole suite, the way CI runs it
npm run test:ci e2e/playthrough.spec.ts    # one spec
CI_CPUS=2 CI_MEMORY=7g npm run test:ci     # a private repo's smaller runner
```

`tools/ci-local.sh` runs the browser suite in `mcr.microsoft.com/playwright` at the version the
repo pins, constrained to **4 CPUs and 16 GB**. Two things make it work, and the second is the one
that gets skipped:

**The image**, because a developer machine draws through a real GPU and the runner falls back to
SwiftShader. **The size**, because the first run of this handed the container sixteen cores and
everything passed comfortably — which proves only that a sixteen-core Linux box is not a GitHub
runner.

**Getting the size right cuts both ways.** Two CPUs was tried first and fails three of the four
tests in `hours.spec.ts` — tests CI passes every time. A reproduction harsher than the thing it
reproduces invents failures nobody has. Calibrate by running a spec CI passes and tightening until
it stops: four is where local behaviour matches CI's.

The number that came out of it settled a fortnight of guessing: **at a correctly sized runner the
map crossing takes 4.3 minutes, and its budget was four.** Not a flake, not the renderer, not new
sprites — a test that needed more time than it had.

Two things to know before reading a duration off it. Linux dependencies live in a named Docker
volume rather than the checkout, because `rolldown` and `esbuild` ship per-platform binaries and a
Windows `node_modules` dies on the first import inside Linux. Run from Bash or Windows Git Bash.
The container reuses a verified install only while the complete lockfile hash, image,
Node, npm, platform and architecture match. A failed install leaves no valid marker.
To check cache reuse without running browser tests, run
`npm run test:ci -- --list e2e/bow-and-hearth.spec.ts` twice and look for
`Using verified container dependencies` on the second run. If Docker exposes
fewer than four CPUs, set `CI_CPUS` to the available count for this installation
check only. Record the mismatch before comparing any browser timings.

Docker Desktop on Windows adds real filesystem overhead — a full suite that
CI does in 17 minutes has taken 31 here. **It reproduces behaviour, not timings.**

## Seeding a save from a spec: write it into the next load

Putting a collection into `localStorage` and reading it back in the same page **does not work**. The
page is live, the step's arrival settles a moment later, and the game saves its own in-memory state
straight over the edit — the album then opens on whatever was actually met and the failure looks
like the feature is broken.

`page.addInitScript` writes into the *next* load, before any application code runs. So: boot, take
one step so the game writes a save, read what it wrote, edit it, hand it to an init script, reload.

Reading the save back is also how `SAVE_VERSION` is obtained. Importing it from `src/save.ts` drags
`collection.ts`, `satchel.ts` and `nodes.ts` into Playwright's Node runtime, where their JSON
imports need an attribute Node will not infer — and the spec does not fail an assertion, it never
loads at all, reported as "No tests found". Hard-coding the number instead goes stale the next time
the ground moves under a save, which `save.ts` says happens for two different reasons.

## A test that passes because something vanished

Two browser assertions read `overlap('.place', '.journal') === 0` — the two panels divide the bottom
of the screen, so their rectangles must not intersect. The dock made them take turns in one slot, so
`.journal` is simply not on the page while a place is open, and the helper returns `0` when either
element is missing. **Both assertions would have gone on passing, against an arrangement they no
longer describe.**

The general form: an assertion phrased as *"these two things do not collide"* is satisfied by one of
them not existing. When the shape changes, re-read what the old assertion was protecting rather than
checking whether it still goes green — here it was *leaving a place reveals the notes rather than
clearing the screen*, which is now the reducer's and tested there, plus a browser test that walks
the controls a player actually has.

## Name a fixture that cannot change category

`test/specimen.test.tsx` needs one species with a painted plate and one without. Naming them —
`river-otter` and `sweet-indigo` — is a suite that fails the day somebody paints a sweet indigo, on
a feature working perfectly. Both are found from the data now, so the tests follow the folder.

Where the data cannot be imported, as in the browser spec, **name the half that only grows**: a
plate is added and never taken away, so a painted species is a safe constant and an unpainted one is
not.

## Future continuity checks

Use the [phase criteria](roadmap.md) and [persistence comparisons](persistence.md#proposed-continuity-checks)
when implementing a slice. Reuse the nearest browser scenario and add focused rule
coverage for a demonstrated gap. Keep a normal entry check alongside fixtures.
Documentation edits alone do not require a local replay of the browser matrix.

## Developer Test Lab

Run `npm run lab -- --list` for the scenario names. For example, use
`npm run lab -- dialogue --device=phone --time=sunset`. Close the tab to discard
the session. Each launch uses a loopback Vite server and each scenario gets a
fresh nonpersistent Chromium context. Reload within that context to inspect
the real save reader. Never point the fixtures at a player's browser profile.
The launcher and fixtures are outside the production entry graph.

- `lothal` opens the new traveller door. `railway` starts at the passenger station.
  `dialogue` boards public service and walks to a passenger in Coach A.
- `caravan` opens travel at the Gorur Gari camp. `soma` starts after invitation
  acceptance. Neither fixture issues supplies or departs for you.
- `dwarka` starts at Tide Market and `twins` at Harappa Court. Use `territorial`
  to approach a defending animal and `camp` to pitch at West Path Clearing.
- `legacy` exercises the retired v21 reset, not a migration. `recovery` loads an
  invalid foot checkpoint and leaves the regroup decision to the tester.

Choose desktop (default), tablet or phone for viewport and touch emulation.
Choose dawn, daylight (default), sunset or night for the starting hour.
Schedules and elapsed time still apply. Field shortcuts suppress incidental
events, firsts and chatter. Use the full journey specs for those behaviours.
Append `--check` to stop headlessly at the entry condition or run
`npm run lab -- all --check` for every entry in sequence. These are setup
checks. Use the regression suite to verify outcomes.

## Battle verification

- Run `npm run test:battle` first. Exercise production projectile math, AI, scoring,
  three rounds, ceasefire and withdrawal with fixed inputs. Inspect frame bounds,
  alpha and feet in the decoded sheets. Keep weapon overhang separate from body
  measurements. Add future battle cases to these tests or the command.
- Set `BATTLE_LOG=1` for a single JSON record of targets, scores, pending shots
  and round outcomes. Reproduce rules failures here before opening a browser.
- GitHub Actions runs the field bow and friendly watch integration specs. Tag new
  essential interactions `@battle-smoke` and reuse isolated Developer Test Lab saves
  via `openScenario`. The focused command `npm run test:battle:ui` groups them in
  one Chromium worker for maintainers. Skip separate lab and walkthrough runs.
- Keep failure screenshots and retry traces. Use `BATTLE_CAPTURE=1` only for requested
  visual evidence. For cost comparisons record matching scenarios, browser launches,
  wall time and peak summed Chromium RSS at a fixed sampling interval.

## Meru walking checkpoints

Use `npm test -- meruCommission meruAscent meruFoothills somaFoot` for travel
and permissions. The watch checkpoint starts after permission. Hosted
`meru-passage.spec.ts` covers the physical approach, return and withdrawal.
