# Endgame plan — getting the game to look like `endgame.png`

> Historical evidence. See the [archive index](README.md) for current guidance.

> **Published, illustrated version:** [Repainting South of Tethys](https://claude.ai/code/artifact/2ee2b8c5-e1e5-429a-ba41-334576ce8ba0)
>
> Same content, laid out to be read rather than diffed — the phase table, the effort ledger against
> the original estimate, and the two corrections the programme had to make to its own premises. It
> is the better thing to hand someone who is picking up the art. Start there, come here for detail.
>
> It is a **private** artifact: it opens for the repository owner and for anyone they have shared it
> with, and 404s for everyone else. If you are reading this and the link is dead, ask — or just read
> on, because nothing below depends on it.

`endgame.png` (in `dump/`, git-ignored) is the target frame: a painted wetland seen from above, a
figure standing in it, five parchment chips along the top, and a torn field-notebook page across
the bottom carrying a species plate.

This is what it would take to get there from where the game actually is today. The current frame
this was read against was captured from a dev server on `feat/solarpunk-spoken`, not from
`docs/images/screenshot.png`, which is two art generations out of date.

## Closed — 2026-08-24

**This programme is finished and parked.** All six phases shipped; the frame does not look like
`endgame.png` in every particular and never will, because two of its particulars were measured and
declined. What follows is the record, not a plan: read the *Parked* section for what was left
undone deliberately, and do not treat it as a backlog.

The successor work is a different problem — canon's data quality, and the linter that failed to
catch three duplicate species — and gets its own plan rather than an extension of this one.

## Where this stands

| Phase | State |
|---|---|
| 00 · the direction call | Settled — painterly, and worth reopening (above) |
| 01 · resolution and the grid | **Shipped** — PR 66, 67 |
| 02 · density, water, fog | **Shipped** — PR 68 |
| 03 · the notebook page | **Shipped** — PR 69, 71 |
| 04a · the plate work queue | **Shipped** — PR 70 |
| 04b · plate intake | **Shipped** — PR 78, `tools/build-plates.js` |
| 05 · painting the plates | **Tier one complete** — PR 78, 79 and one open branch: 20 of 20 |
| 06 · a guard against slow frames | **Shipped** — PR 76, 77, `npm run perf` |

**Every phase in the original programme has landed.** 11.4 sessions against an estimate of 11–16,
and that range did not include two of the things in it — the plate intake and the performance
guard, both of which were added after the plan was written because the work asked for them.

### Parked, not pending

Three items are genuinely undone. They are parked rather than queued: none blocks anything, and
each is a fresh decision whenever somebody wants it, not a debt this programme owes.

| Item | Where it came from | What it needs |
|---|---|---|
| **Five chip icons** | item 7 | `src/ui/Controls.tsx` still renders `✒ ◇ ✎ ❧ ☰`. Five drawn marks and some CSS. |
| **The shoreline pass** | item 4 | Reeds and foam on the *land* side of every water edge. Code, no art. |
| **Fauna 21–40** | the plate queue | 20 painted of the 40 listed. Worth about 16% more encounters. Pure art, and the intake takes them whenever they arrive. |

The shoreline pass has since been picked up: `docs/archive/shoreline-plan.md` plans it as one stage of an
embossed bank, and states why an emboss is not the dissolve this programme declined.

### Closed by a decision rather than by work

Both of these were in the plan and are now settled the other way, which is not the same as being
outstanding:

- **The vignette is withdrawn.** Item 7 asked for a slight vignette over the sky layer. It was
  built, measured at **24% of the frame** on CI's software rasteriser, and removed. See
  `docs/rendering.md`. The warm paper grain it was paired with never landed either and has no
  advocate; the grain that *did* ship is on the notebook page, which is item 5.
- **Nothing unpainted is drawn any more; it is marked.** The queue listed eight flora. A plant is
  scenery being named as you pass, not the thing you walked out to see, so it gets an emoji on the
  line — and so does every animal without a plate. Keyed on canon's own `growth_form` and `clade`,
  thirty entries covering all 346 species. (Originally derived from names here; canon states it now.)

  This deleted all twenty-six hand-built SVG marks. They were good, and the argument for them —
  that a drawn mark can be tinted with the biome's ink where an emoji cannot — was true and beside
  the point. The mark is punctuation beside a name; the plate is the picture. `git log` has the
  paths.
- **Water edges stay hard.** Item 4 wanted land dissolving into water. `blends()` in
  `src/game/frames.ts` deliberately excludes every land/water boundary — *"a shore is a line, and
  should stay one"* — so the dissolve is off the table. The shoreline **pass** above is the half of
  that item still live: props on the land side, not a blended edge.

### What this programme found in canon

Not part of the plan, and the reason there is a next one. Painting twenty species and then choosing
a mark for the other 277 meant reading canon's fauna closely for the first time, which turned up
four things `utils/lint_story.py` does not check:

- **Three species are entered twice**, each pair sharing a binomial: *Vulpes gedrosiana*,
  *Sarasvatimanta gedrosii*, *Vrkshasmara griseus*. One of each pair is hand-authored, the other
  bestiary-imported. All six are reachable, so a player meets the same animal under two names — and
  it is now visible, because Desert Fox is the most-encountered species in the game and has a
  painted plate while its twin shows 🐾.
- **One genus is spelled two ways**: `Silvanus gigas` and `Sylvianus cristatus` are the same kind of
  animal, and `Silvanus` is also a real-world beetle genus, which is why the Iridescent Lothal
  Silvanus was being drawn as a cricket.
- **Eight fauna have no `scientific` at all**, including four that now have painted plates.
- **`taxonomy` exists in the schema and is unused** — `{"type": "object"}` with no shape, populated
  on 8 of 257, spelled `note` in some and `notes` in others. So the game derives clades from name
  strings, which is why an `asuricus` epithet could turn an owl into a ghost and `camel` could turn
  a crocodile into a mammal.

The lint passes green on all of it.

---

## Phase 06 — a guard, so this class of mistake fails in seconds

Not in the original plan. It is here because the same failure has now happened three times, and
each time it cost a twenty-minute round trip to find out.

**The pattern.** A change is free on the GPU it was built on and expensive on CI's software
rasteriser, so it passes typecheck, 520 unit tests and a local browser run — then four walk-heavy
specs time out at ninety seconds each and the browser job goes red. It happened with the decor
layer, with the vignette, and with the vignette's own fix. The failure never names its cause: it
says `Test timeout of 90000ms exceeded`, which reads as a flaky test rather than as a frame that
got 24% more expensive.

**What it should be.** `npm run perf` serves the build, launches headless Chromium — the same
SwiftShader rasteriser CI uses — measures the median frame on the largest map, and fails above a
threshold. Thirty seconds instead of twenty minutes, and the message names the number.

- **6a. Measure the median frame headless**, largest map, fixed viewport. Discard the first twenty
  frames and take the median of the rest. **Print the renderer string**, so a run that happens to
  get hardware acceleration is obvious rather than silently reassuring.
- **6b. Fail above a threshold.** The floor is 67 ms and the failures began at 83, so something
  near **75 ms** catches a regression while leaving room for an ordinary loaded machine. Set it
  from a measured quiet run rather than choosing it.
- **6c. Say what to do about it.** On failure, print the four levers from `docs/rendering.md` in
  order: shrink the cell, cull, avoid full-screen passes, bake combinations. A threshold with no
  advice just moves the guessing earlier.
- **6d. Leave it out of CI, at least at first.** A runner's speed varies far more than a developer
  machine's, and a flaky performance gate is worse than none. This is something to run before
  pushing, like `npm run typecheck`.

**The threshold is the whole risk.** Too tight and it cries wolf on a loaded laptop; too loose and
it passes the next vignette. It wants revisiting whenever the floor moves — which it will, every
time a layer is added.

**Gate:** reintroducing the vignette makes `npm run perf` fail locally in under a minute. That is
the exact regression that reached CI twice.

Two companion documents came out of building it, and both hold things this plan got wrong:
`docs/rendering.md` for how the map is drawn and how to measure it, and `docs/art-direction.md` for
which art rules have actually been tested.

## The good news first

**The information architecture is already right.** Every element in the target exists in the
shipped game: Notes / Travel / Diary / Met / Map chips top-left, `+` and `−` top-right, a bottom
surface with the place name, an ambient "you can make out …" line, a letterspaced `CREATURES`
heading, an italic sighting line, and a plant section. Nothing in the target implies a mechanic
this game does not have. **The gap is entirely presentational**, and it is entirely on this side
of the repository line — canon owns the nouns, and none of the work below touches one.

That is worth stating plainly because it changes the shape of the plan. This is not "design the
game we meant to make". It is a rendering and styling programme against a design that is done.

---

## The decision that has to come first

`docs/art-brief.md` commits this project, in writing, to **cozy colour e-ink**: crisp pixel art,
flat colours per pixel, no gradients, **no drop shadows**, muted and matte, dithering welcome.
`tools/build-terrain.js` and `tools/build-sprite-sheet.js` exist to *enforce* that — they resample
painted source art down to a 32-pixel cell and quantise it onto a 40–48 colour palette.

`endgame.png` is the opposite of that brief. It is watercolour: soft gradients inside every shape,
ambient shading under every mass, a contact shadow under the figure, and no grid anywhere.

These cannot both be the direction. **Pick one, and amend `docs/art-brief.md` in the same commit**,
because every asset generated after this point is prompted from that file.

The recommendation here is to **take the painterly direction**, because `endgame.png` is the frame
this game is trying to be and there is no version of reaching it that keeps flat colour per pixel.

**An earlier draft of this plan justified that differently, and was wrong.** It claimed the painted
originals already existed in `assets/source/` and that the pipeline was throwing them away — that
the art had been paid for and only the build step stood between it and the screen. It had not.
Those files are 2048×2048 and 1–3 MB, which reads like painting; opening them shows pixel art drawn
large. `wetland.png` is a flat `#8fada8` field with hard-edged eight-pixel reed glyphs, and a
400×400 sample of most of the set finds only 439–1,400 distinct colours, from PNG noise rather than
gradients.

The consequence is a real cost, and it lands on the largest item in Phase 01: **eleven terrain
textures have to be generated**, which moves that work out of the code column and into the
art-bound one this plan calls unschedulable. The resolution raise was still worth doing on its own
— tiles now carry their real detail instead of a 2.5× upscale — but it buys sharpness, not paint.

**And with Phases 01 and 02 shipped, the recommendation above is worth reopening.** What has
actually closed the gap to the target frame is sharper tiles, blended edges, a scatter layer and
better points of interest — none of which required painted terrain. The eleven generations remain
the most expensive item on the board for the least certain gain, and the thing that fixed the
forest was a better canopy rather than a different medium. The direction is defensible on the
target frame alone; it is not defensible on cost, and it should be chosen deliberately rather than
drifted into. See `docs/art-direction.md`.

The one thing to keep from the old brief is the **palette**. The target frame sits comfortably
inside the existing paper/ink/biome swatches: muted, warm, low-saturation. That part was right.

---

## What is actually different, item by item

Read against the current frame, in rough order of what each one costs and what it buys.

### 1. The grid is visible, and in the target there is no grid at all

The loudest difference. Every tile in the current frame is a hard-edged opaque square with a seam on
all four sides, and where two biomes meet the boundary is a staircase. In the target, water becomes
bank becomes meadow with no straight line anywhere.

Three separate causes, needing three separate fixes:

**1a. The art is being upscaled 2.5× with bilinear filtering.** `TILES_ACROSS` is 16, so on a
1280-wide viewport a 32-pixel tile is drawn at roughly 80 pixels. `PhaserGame.tsx` sets no
`pixelArt` and no `roundPixels`, so Phaser 4's default linear filter smears every tile. This is the
muddiness in the current frame and it is a **one-line finding**: as shipped, the art is neither
crisp pixel art nor painted, but a blur of both. Under the pixel-art brief the fix is
`pixelArt: true`. Under the painterly brief the fix is to stop shipping 32-pixel art.

**1b. Raise `TILE_SIZE` from 32 to 96 or 128** and re-run `tools/build-terrain.js` at the new cell
size with the `quantise` step dropped for terrain. The source resolution is there — 2048² down to
128² is still a 16× reduction. Mechanically this is contained: `TILE_SIZE` is one exported constant
in `src/game/tileTextures.ts`, and the other cell sizes (`places` 32×40, `huts` 20×22, overdraw and
features 32×32) scale with it in `loadTileSheets` and `frames.ts`. Expect to fix the tests that
assert frame geometry; that is the contract being renegotiated, the same way `THRESHOLDS` is.

**1c. Blend the biome edges.** This is the real work and the thing that actually removes the grid.
Draw the ground as it is drawn now, then add **one layer above it** in which each tile draws its
*neighbours'* materials through a soft, irregular alpha mask. Where wetland meets plains, plains
bleeds into the wetland cell along a torn edge instead of stopping at it.

The mask set is generated, not painted — a handful of soft-edged noise masks per edge configuration,
built in `tools/` exactly the way `build-overdraw.js` generates grass, because a soft irregular
gradient is something a loop states precisely and an image model does not. What varies is *which*
neighbour, and that is data the plan already holds.

This belongs in **`src/game/scenePlan.ts`**, which is already the pure, Node-testable function from
a world to a list of placements. A blend layer is more placements. The rule holds: what to draw is
tested under Node, how to draw it is a dozen lines in the scene.

**1d. Tile variants.** Three or four per biome, so a field of plains does not repeat on an 80-pixel
beat. Cheap once 1b is done — crop four different regions out of the same 2048² source.

### 2. There is no fog in the target, and the current fog is the least finished thing on screen

`FOG_UNKNOWN` is 0.92 — near-opaque dark quads, hard-edged, one per tile, over roughly two thirds of
the current frame. It does more to make the game look unfinished than any missing asset.

The target shows a fully painted, fully visible scene. Two ways to reconcile that, and the choice is
a design one:

- **Drop fog on authored field maps.** The maps are hand-made, six points of interest each; the
  thing being discovered here is the *diary*, not the terrain. Fog is a procedural-world idea that
  arrived with the landmark loop.
- **Keep it, but as light rather than as tiles.** One soft radial mask centred on the traveller
  instead of 4,096 quads: unexplored ground reads as beyond the lamp, not behind a wall.

Either is a small change to `setFog` / the reveal path. Keeping the per-tile quads and merely
lowering the alpha is the option that will not work — the hard square edges are the problem, not
the darkness.

### 3. The scene is empty where the target is dense

Count the discrete objects in the target frame: lily pads, lotus flowers, reed clumps at three
scales, scattered rocks, a snail, a heron, low bushes, a shrine post, a chest, a pot. Around forty,
none centred in a cell, none on the same beat.

The current frame has generated grass blades (`build-overdraw.js`) and rare trees
(`build-features.js`, about one tile in twelve), all centred or offset by a fixed constant, all on
the grid.

This wants a **decor layer**:

- A new sheet, and a `decorPlan` alongside the existing plan in `scenePlan.ts`.
- **One to four props per tile, with sub-tile jitter.** The jitter is the whole point — it is what
  breaks the beat. Deterministic, from `tileHash`, so the seed contract holds.
- Depth-sorted by row, into the band `depthFor` already manages.
- Per-biome prop tables in **`data/biomes.json`**, already the one place per-biome art data lives.
  No hardcoded tables in TypeScript (rule 4).
- The occlusion bargain from `build-features.js` extends here and is the test: a prop may not hide
  the traveller. Props are small and sit low; anything tall stays rare and offset.

Art cost: roughly six to ten props across eleven biomes, so 60–80 small alpha sprites. They are
simple masses — a lily pad, a rock, a reed clump — which is the category that has generated cleanly
in this project every time. Trees and the bee colony are the category that has not.

### 4. Water

In the target, water is a painted teal with lily pads on it, reeds standing at its edge, and land
dissolving into it. In the current frame it is a flat blue speckle with a hard border.

Mostly falls out of 1c and 3. What it additionally wants is a **shoreline pass** — reeds and foam
placed on the *land* side of every water edge — and a slow shimmer, which the existing two-frame
`swayFrame` mechanism already supports without new machinery.

### 5. The notebook page

The best ratio of effort to result in the whole plan, because it is CSS and one component.

Deltas, read straight off the two frames:

| Target | Today |
|---|---|
| torn deckled edge, paper texture | flat rounded rectangle |
| a tab on the right edge | none |
| flower dingbat before the title | none |
| heavy serif title, strong weight contrast | light, low contrast |
| a bordered **species plate** with a painted illustration | text only |
| small leaf / creature glyphs beside names | none |
| italic ambient line, letterspaced small-caps heading | **already correct** |

The deckle is a `mask-image`; the grain is a repeating overlay; the tab and the dingbat are markup.
`src/ui/styles.css` and `JournalPanel.tsx`, and nothing in `src/game/` moves.

### 6. Species plates, and how not to drown in them

The plate is the element that most makes the target look like a finished game. It also has a long
tail behind it: the canon bundle holds **219 encounter fauna and 78 flora** that can appear in play.

Do not attempt 297 illustrations.

- **Ship the fallback first.** *(As planned at the time. `bodyPlanOf` and `growthFormOf` no longer
  exist — canon states the clade and the growth form, and `SpeciesIcon` reads them.)*
  `SpeciesIcon.tsx` already draws a derived silhouette for every plant,
  coloured by the ground it grows on. Extend that to fauna via `bodyPlanOf`, and the plate slot is
  never empty. Every real plate that arrives afterwards improves something that already reads as
  finished — which is the only way a long tail is survivable.
- **Tiering by reachability does not work, and the script now says so.** This was the plan's idea
  and it is wrong: between them Dwarka, Lothal and the Narmada Plateau cover **ten of the eleven**
  biomes — everything but `landmark` — so all 297 placeable species are reachable and the filter
  removes nobody.

  `tools/reachable-species.js` therefore ranks by **how often** a player meets one instead: each
  biome's share of a map, divided by the competition for that ground, weighted by rarity. The
  weighting is not optional — the engine expands each species by `RARITY_WEIGHT`, so a mythic holds
  one pool slot where a common holds twelve, and the first unweighted version put nine Asura
  conjurations in the top twenty-five fauna. `test/adapterCoverage.test.ts` pins the copied
  constant.

  What that buys, as a share of all encounters:

  | Plates painted | Fauna covered | Flora covered |
  |---|---|---|
  | top 20 of each half | 47% | 33% |
  | top 40 | 63% | 55% |
  | top 60 | 73% | 74% |
  | top 100 | 85% | 90% |

  **Forty fauna and sixteen flora covers roughly half of everything a player will ever meet.** That
  is the tier-one list, and it is a work queue rather than a guess.
- **Plates are game assets, keyed by the *engine* id.** Canon gains no `illustration` field: a
  picture is a view, and views belong here. That is the noun/verb test from the canon repo, applied.

  The id is the part worth writing down, because getting it wrong fails silently and did. Canon
  calls the animal `fauna_scythian_wild_ass`; `canon.ts` rewrites that to `scythian-wild-ass` on the
  way in, and that is the name a plate must carry. A file under the canon id matches nothing, throws
  nothing, and simply keeps drawing the silhouette.

  Built plates live in **`src/ui/plates/`**, not `assets/`, because `src/ui/plates.ts` finds them
  with `import.meta.glob` and Vite only globs under `src/`. That is what makes adding one take no
  code — no list to register, nothing to drift out of date.

- **Intake is a build step, not a chore.** Three image models are generating in parallel and they
  agree on nothing: 1254px square PNG, 2048px 8 MB RGBA, 788×1176 JPEG with a watermark.
  `tools/build-plates.js` takes any of it — drop the file in `assets/source/plates/` under whatever
  name the tool gave it — and writes the ~100 KB, 384px plate that ships. It reads the species from
  the file name, squares the image, takes the bottom edge off a portrait where the signatures sit,
  and refuses rather than guessing when two files claim one subject.

  Getting a plate down to 100 KB mattered more than it looks: the first attempt wrote 595 KB, which
  is 33 MB across the queue for the decorative half of a side panel. Per-row filter selection took
  it to 251 KB and a 256-colour median-cut palette with Floyd–Steinberg took it to 101 KB, at a
  measured cost of 2.3/255 mean error — invisible at the 120 pixels it is displayed at. The raws
  stay out of git, like `dump/`.

### 7. Chips, figure, and light

- **Chips.** The target's are parchment-filled with a brown border and *drawn* icons — a book, a
  compass rose in a diamond, a closed book, a heart-shaped pouch, a folded map. Today they are cream
  pills with Unicode glyphs (`✒ ◇ ✎ ❧ ☰`). Five small icons and some CSS.
- **The figure.** In the target he is larger relative to the tile and has a soft contact shadow that
  sits him on the ground. Today he stands on a square. A contact shadow is an ellipse — and also
  explicitly forbidden by the current art brief, which is the decision above arriving again.
- **Light.** `WorldScene` already draws a `sky` rectangle above the fog and the player for the hour
  tint. That is the seam for a warm paper grain and a slight vignette: one more layer at the same
  depth, and the frame stops looking like flat sprites.

---

## Phases, as branches

`CLAUDE.md` is explicit that this repo batches — the browser suite is slow, so one branch, one PR,
several commits. These are five PRs, not twenty.

**PR 1 — Direction and the grid.** Amend `docs/art-brief.md`. Fix the filtering. Raise `TILE_SIZE`,
rebuild the sheets, fix the geometry tests. Land the edge-blend layer and its masks. *This is the PR
that changes what the game looks like; everything after it is refinement on top.*

**PR 2 — Emptiness.** Decor layer, sub-tile jitter, per-biome prop tables, shoreline pass, water
shimmer. Plus the fog decision, whichever way it goes.

**PR 3 — The page.** Notebook styling, chip icons, the species plate slot with the derived-silhouette
fallback, contact shadow, grain and vignette. All DOM and one scene layer; cheap, and it is what
makes a screenshot look like the target.

**PR 4 — Plates, tier one.** The reachability script, and the first batch of real illustrations.

**PR 5 onward — Plates, rolling.** Batched, because each browser run is expensive and a plate drop
breaks nothing.

---

## Two things that will bite

**Performance — settled, and not where this expected.** Written as a warning that the sprite count
would bite. It did not. The largest map carries 17,650 objects and runs at **7.0 ms a frame — about
143 fps — on real hardware**. There is no performance problem and no `RenderTexture` rewrite is
needed.

Getting to that answer cost a strategic detour worth recording. Frame time was measured in headless
Chromium, which renders WebGL through SwiftShader in software: it reported 67 ms, a crisis was
declared on that number, and a renderer rewrite onto Phaser tilemaps was recommended. The game had
been running at 143 fps throughout. **Launch headed to measure rendering, and print the renderer
string to prove which one you got** — see `docs/rendering.md`.

The useful half is the inverse: **CI is software-rendered**, so it does experience the 67 ms frame.
That is why walk-heavy specs began missing their 90-second budget when the decor layer landed. Read
a CI browser failure as *the scene got heavier*, not as *the game is slow*. Culling and the
half-tile decor cell earn their place on that basis alone.

And the lever, when one is needed, is **fill rate rather than object count**: frame cost tracks
canvas area almost linearly and is nearly flat against zoom. Ask what fraction of a new layer's cell
is actually opaque.

**The e2e suite is on your side here, once.** `e2e/game.spec.ts` asserts the composited PNG does not
compress like a flat fill — more detail can only help it. But `layout.spec.ts` and the zoom specs
reason about tile geometry, and `TILE_SIZE` moving will break them honestly rather than quietly. Fix
them inside PR 1 rather than deferring.

## What this plan does not touch

Canon. Not one entity, not one schema, not `data/canon/`. Every item above is a verb or a view. Also
untouched: `journey.ts` and every rule in it, the save payload and `SAVE_VERSION`, the landmark loop
(kept deliberately), and `feat/react-upgrade`, which stays abandoned.
