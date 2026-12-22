---
name: session-craft
description: Task-specific notes for UI verification, CI diagnosis and art intake in Varuna's Field Diary. Consult the relevant section when performing those tasks.
---

# Session craft

[AGENTS.md](../../../AGENTS.md) owns repository policy. In the canon checkout use its
own instructions. The [original observations](https://github.com/lordlebu/4000BCESaraswathy/blob/1a60388299e66685ebf624fb7bc223290f5f50d8/.claude/skills/session-craft/SKILL.md)
document earlier hosts and incidents. Verify current capabilities before applying old advice.

## Browser and CI diagnosis

Use [testing](../../../docs/testing.md) for environment setup and reproduction.
Check the installed browser against the lock, Docker availability, runner parallelism
and the failing event’s exact head. Do not assume a branch operation, CLI, artifact
download or API is available or blocked from another session’s result.
Start with the failing step and trace. Keep browser imports independent of Vite-only
content modules. Test the public entry and the resulting saved or rendered state.
A fixture that bypasses the broken caller cannot prove a fix.

## UI changes

Check [scene contracts](../../../docs/ui-design.md). Use touch capability alongside
viewport dimensions. Inspect pointer interception, keyboard ownership, focus return,
scroll reachability, fog and clearance after resizing. Measure the visible result,
inspect the actual image, network responses and console. Confirm an assertion detects
the original failure before trusting it.

## Taking art in

Follow [current art direction](../../../docs/art-direction.md) and the approval gate.
The following intake rules apply when art work has been requested and approved.

### Asking for art: ready-to-copy prompts on the plan page

**The owner's standard, 27 September 2026: every art ask arrives as a prompt card on the published
plan page**, not as prose in a reply. The Strangers and Happenings page
(<https://claude.ai/artifact/5pjrkgx3vwTQ1ZTpyFV3B6>) is the model; its `.face-card` markup, the
`Copy prompt` button and the `data-copy` script at the foot of the page are the pattern to reuse.

- **One card per file**: the exact file name, one line on what it is and why the game needs it,
  `Save as assets/source/...`, a *Copy prompt* button, and the whole prompt in a `<details>`.
- **The same prompt goes into the repo's brief** -- `docs/event-prompts.md`, `docs/face-prompts.md`,
  `docs/art-brief.md` -- written by **one script** that renders both, so the page and the brief
  cannot differ. `test/docs.test.ts` holds a brief to the kinds the game has.
- **A prompt is the kind's shared style block word for word, then its frame paragraph, then one
  `Subject:` line.** Only the subject changes between cards; that is what keeps a set coherent.
- **Name the file exactly as the game looks it up**, underscores and all. The builder once
  hyphenated face and event names, and a painting saved under the right name built under a name
  nothing drew (`test/faces.test.ts`, `test/events.test.ts` hold it now).
- **When it arrives** (the owner drops files in `assets/source/dump/`): reject only a technical
  fault -- a frame, a torn edge, text, a broken build -- never a style choice; crop and record the
  crop command; build; add to `src/ui/art-kept.json`; and assert in a browser test that the game
  draws *that* file, not a fallback.

### Never ask a painter for a sequence

A sheet of "six cells, the blades fifteen degrees apart" came back with the tower **pixel-identical
in every cell** and the sails in the same place in all six. Asking again produces the same failure,
because the ask is the problem. Ask for **one** image and rotate it in the builder: fewer things for
the painter to get right, and a source that can be re-stepped at any angle later.

Rotate at **build** time, not run time. Phaser can spin a sprite, but this game draws at integer
scale with `NEAREST` filtering, and an arbitrary runtime rotation resamples straight off that grid
so edges crawl as they turn.

### Verify delivery

Inspect transparency and actual pixels before inferring a background from a preview.
Preserve alpha and colours. Old keying and palette experiments do not authorize
quantizing new art. Keep builder measurements in generated metadata read by runtime.
Locate anchor points visually and verify placement at game scale.
