# Instructions for Codex and repository agents

## Read at the start of every session

Read this policy and [orientation](CLAUDE.md) at startup. Use the [index](docs/README.md)
for the current task. Consult [session craft](.claude/skills/session-craft/SKILL.md) for
UI, CI diagnosis or art intake. Historical evidence is on demand. Explicit user instructions
take precedence. The sibling SouthOfTethys repository has its own policy.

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

- **Before any artwork, open the [authoritative visual style guide](docs/art-direction.md).**
  Inspect the actual category and identity references. Compare one sample visually before
  expanding the study. Get owner selection before a batch, animation sheet or integration,
  including code-drawn assets. Passing CI is never artistic approval.

- Follow [product direction](docs/product-design.md). Preserve knowledge and relationship
  progression. Limit combat to designated threats. No unrestricted attacks or combat XP.
  Check [owner decisions](docs/decision-register.md) before changing scope.
- Keep deterministic rules in world/ and content/, with no React or Phaser imports, wall-clock
  randomness or Math.random(). Preserve seeded call ordering and the world's seed contract.
- Phaser belongs in game/; React owns the surrounding DOM. Communicate through EventBus,
  not scene references or direct React state calls from a scene.
- Never hand-edit data/canon/. Edit canon in its repository and use its exporter.
  data/making/ belongs to the game. Keep the adapter boundary and cross-repository ID checks.
  When both repositories change, verify the actual exported bundle against canon; its local
  lock alone does not prove the two repositories agree.
- Preserve accepted art and its manifest. Use the handover for file placement and provenance only.
  Before changing an asset, inspect source and built images visually, retain reproducible build inputs,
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

For a requested Windows launch follow [desktop verification](docs/testing.md#windows-desktop-manual-review).
Use host permission, confirm host HTTP access and report timeouts as unverified.

### Codex testing and CI policy

- Read the [testing guide](docs/testing.md#codex-verification-policy) before changing tests.
  Limit local verification to typechecking, targeted unit tests, deterministic simulations
  and essential asset validation. Use [battle verification](docs/testing.md#battle-verification)
  for combat. Do not start local Chromium for routine verification.
- Use GitHub Actions for browser suites, battle integration, full regression and production
  artwork checks. Preserve coverage, mandatory push and pull-request CI, branch and release
  protections. Verify actual callers. Never claim a playthrough or result you did not observe.
- Finish a cohesive batch before pushing. Report the exact commit SHA, PR URL and links to
  both workflow runs for that SHA. Look up links once. If unavailable, link the filtered
  Actions view and disclose the gap. The owner monitors CI. Do not wait, poll, repeatedly
  fetch logs, investigate unsolicited failures or push solely to retrigger checks.
- Only on owner request, inspect the reported failure and reproduce just that case.
  Respect the local limits above. Keep browser reproduction hosted unless explicitly
  requested locally, then use one worker and one session. Measure before changing
  thresholds and never weaken a check based on speculation.

For explicitly requested diagnostics only, session-craft contains lessons from a different runtime. Keep the lessons, but recheck the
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

Record owner decisions in the [register](docs/decision-register.md). Link decisions from
the affected guide and reflect approved policy here. Avoid duplicating historical counts, machine paths, tool names or version numbers
as permanent facts.

Desktop review screenshots and machine-specific performance samples belong in the already ignored
`dump/twin-city-art-review/`, not tracked docs. See [the twin-city art plan](docs/twin-cities-art-plan.md).
Preserve runtime assets and required visual-test baselines.
