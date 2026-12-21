# Instructions for Codex and repository agents

## Read at the start of every session

This file is mandatory policy. Read [orientation](CLAUDE.md) and
[session-craft](.claude/skills/session-craft/SKILL.md) before planning or changing the game.
Use [the index](docs/README.md) for relevant design and testing guidance. Consult historical
evidence for the specific ruling or incident only. Current explicit user instructions take
precedence. The sibling SouthOfTethys repository has its own policy.

## Mandatory branch and merge checks

Before starting and immediately before **every commit and push**, including connector writes,
check for a merge during the session. Inspect the working tree, remotes, local commits and
unpublished changes. Fetch main and the working branch. Check GitHub for the exact head repo,
branch and base including closed PRs and the last session link. Distinguish reused branches
by SHA. Record URL, state, reviewed head, merge timestamp and merge commit when available.
Connector-only sessions must inspect remote equivalents and disclose local uncertainty.

Verify ancestry with `git merge-base --is-ancestor <commit> origin/main` and patch equivalence
with `git cherry origin/main <branch>`. Squashes can match neither. Compare the actual merged
PR diff and resulting tree, including commits pushed after review. Use GitHub commit and
compare endpoints for remote checks. Green CI, branch deletion, closure or push success
alone never proves a merge. The Claude push hook cannot protect Codex or detect every squash.

- Open and compatible → update the existing branch and PR. One branch and PR per repository.
  Split only for genuine dependency, reversal, urgency or repository boundary.
- Merged → branch from refreshed main. Carry only verified missing changes into a new PR.
- Closed unmerged → investigate and preserve work. Never revive rejected changes without approval.
- No PR → inspect branch commits before continuing. Unknown state → report it, continue
  independent inspection and avoid uncertain pushes, discards or replays.

Feature branches only. Never push to main or relax protections. Preserve local work before
recovery. Before any necessary force push inspect remote-only commits and patch equivalence
and use force-with-lease. Push approved work, then open or update its PR with GitHub tools.
Use a compare link only if creation is unavailable and the branch exists remotely.
Never merge without authorization. Repeat verification at the next session.

## Implementation handoff integrity

Reconcile approved changes and required assets against modified, staged, untracked and
relevant ignored files and the actual PR diff. Reuse approved art. Verify every required
production asset is tracked. Distinguish standalone preview, local and published integration.
Never leave approved work local while recommending merge.

Report PR URL and state, exact local, remote and PR SHAs, working tree, asset coverage,
unpublished changes, both CI events and a merge verdict. **NOT READY TO MERGE** if heads differ,
work is unpublished, or either push or PR CI on that head is pending, failed or unverified.
After owner merge verify approved changes in main even after squash. Confirm main CI and
applicable deployment before the next milestone. See [Meru](docs/archive/retrospective.md#meru-implementation-handoff).

## Engineering quality and fallback review

Correctness, immersion, regional authenticity, coherent presentation, deterministic behaviour
and architectural integrity are acceptance criteria. Passing CI is necessary. Verify the intended
player experience at the real caller, including what happens when data or a dependency is absent.

- Trace significant fallback chains to the final player-visible result. Inspect nullish and OR
  defaults, switch defaults, catches, registries, asset retries, caches, legacy saves, route and
  queue recovery, loading placeholders, responsive omissions and test timing workarounds.
  Distinguish missing content, invalid state and intentional design. Never hide a degraded result.
- Use the active world and its confirmed region for events, people, dialogue and art. Preserve
  genuinely global content. Prefer appropriate local procedural content or deliberate silence
  over importing another region's scene. Preserve earned history when correcting stale context.
- Order transport, arrival, applicable journey events and automatic conversations using explicit
  readiness. Keep blocked encounters eligible. Never use delay, retry or suppression as proof
  of readiness. Expose unexpected paths through bounded developer-only diagnostics where useful.
- Classify each significant finding in the [fallback register](docs/fallback-register.md).
  F0 is intentional and appropriate. Justify retention. F1 is necessary but temporary. Record
  limitations and a resolution. Fix F2 substitutions or concealed defects in scope before merge.
  F3 risks saves, progression, regional identity, sequencing or gameplay state and blocks merge.
  Record unrelated findings for follow-up without widening the change.
- Every implementation handoff states confirmed causes, intended behaviour achieved, fallbacks
  introduced, discovered, eliminated and retained, intentional exceptions, remaining debt and
  verification evidence. Distinguish reproduced defects from plausible explanations.

## Preserve the game's decisions

- Mixed art forms are deliberate. Inspect the actual element and its approved references before
  creating or replacing art. Follow the established style where it is clear; ask the owner when
  uncertain. Show representative samples of new/replacement art and get the owner's selection
  before applying it, including code-drawn art. A request for options is review-only until chosen.
  Preserve accepted exceptions; never flatten the whole map into one style. See the current art guide.

- Art forms are element-specific: read [the current guide](docs/art-direction.md#current-element-by-element-direction--17-november-2026).
  New overworld people, wandering animals and trams explicitly use “nes jrpg sprite”; accepted
  Beedu alone keeps small SNES art. Portraits/events/place views use their separate painted styles.
  New delivery preserves colours/alpha through crop/resize only; older quantized briefs are history.

- Keep the peaceful naturalist game: no general combat or XP. Preserve [practice and field encounters](docs/archery.md). The diary is progression;
  observation, understanding, relationships and settling are its core. Read recorded rulings
  before proposing systems or reviving declined ideas.
- Keep deterministic rules in world/ and content/, with no React or Phaser imports, wall-clock
  randomness or Math.random(). Preserve seeded call ordering and the world's seed contract.
- Phaser belongs in game/; React owns the surrounding DOM. Communicate through EventBus,
  not scene references or direct React state calls from a scene.
- Never hand-edit data/canon/. Edit canon in its repository and use its exporter.
  data/making/ belongs to the game. Keep the adapter boundary and cross-repository ID checks.
  When both repositories change, verify the actual exported bundle against canon; its local
  lock alone does not prove the two repositories agree.
- Preserve accepted art and its manifest. Read the art handover and relevant briefs before
  touching it; inspect source and built images visually, retain reproducible build inputs,
  and prove the game loads the intended asset rather than a fallback.
- Respect the existing dock, modal, accessibility and map-space budgets. Measure at the
  affected device sizes before changing layout thresholds. Guidance pointers must respect fog.
- Use one current journey schema and a versioned bake. Plan any release reset with the owner
  and keep display preferences in `preferences.ts`.
- Give each gameplay behavior one implementation and reuse it for new content. For new field
  maps, follow the [Twin Cities profile](docs/twin-cities-uplift.md#add-a-profile), including
  seeded generation stages, protected anchors and reachability checks.
- Pages is deployed only by pages.yml. An itch.io release or tag is a separate, explicitly
  requested action; pushing ordinary work is not a release request.

## Verification and environment translation

When asked to run the game on this Windows desktop, use host network permission and
`powershell.exe -NoProfile -File tools/start-local-game.ps1 -NoBrowser` for a persistent
server with ignored logs. Open the page with the available browser tool. A sandboxed Vite
"ready" banner does not prove the desktop can reach it: loopback can fail with `EACCES`.
Confirm host HTTP availability before claiming it runs; report permission-review timeouts
as unverified access, never as successful browser opening. See [desktop launch notes](docs/testing.md#windows-desktop-manual-review).

Read [docs/testing.md](docs/testing.md) before changing tests. Verify real callers and the
player-visible path: a pure function passing its own tests does not prove gameplay uses it.
For visual changes, inspect actual images/screenshots as well as runtime loading and console
errors. Never claim a playthrough, screenshot or test that was not performed.

Use current package.json and CI workflows as the command authority. Typical checks are
`npm run typecheck`, `npm test`, `npm run build`, `npm run check:data` and
`npm run check:size` (after building). Run relevant browser tests for gameplay/UI wiring;
local fast subsets do not replace required CI checks. Check both push and pull-request
runs for the exact head SHA; a passing PR run can coexist with a failed push run. Documentation-only changes need link,
command and policy consistency checks rather than new gameplay tests.

Measure a failure before changing a threshold. When adding a meaningful regression guard,
verify it fails for the defect it claims to catch, then restore the implementation. For
CI-only browser failures, use the repository's CI reproduction guidance with the current
pinned browser version and runner resources; do not weaken tests based on speculation.
For deployment checks, build and preview with the same DEPLOY_BASE.

Session-craft contains lessons from a different runtime. Keep the lessons, but recheck the
environment before applying its commands:
- Discover available GitHub tools and prefer them for repository/PR operations. Do not assume
  gh is missing, GraphQL is blocked, or branch deletion/artifact downloads are forbidden here.
- Inspect installed browser versions and executables; use a compatible browser or install
  through the current environment's supported process. Do not blindly symlink a different
  build into the version Playwright expects.
- Inspect Docker availability and current runtime instructions before reproducing CI.
- Use available image-viewing and browser tools instead of assuming Claude's Read tool exists.
- Browser automation changes some game defaults. Explicitly enable the documented front-door,
  first-event and conversation options when reviewing those player experiences. A narrow
  viewport alone is not touch emulation; use touch capability when testing touch behavior.

Keep durable new owner decisions in the appropriate repository document and link them here
when needed. Avoid duplicating historical counts, machine paths, tool names or version numbers
as permanent facts.

Desktop review screenshots and machine-specific performance samples belong in the already ignored
`dump/twin-city-art-review/`, not tracked docs. See [the twin-city art plan](docs/twin-cities-art-plan.md).
Preserve runtime assets and required visual-test baselines.
