# Illustrated parchment and Harappan decoration

V0 records the visual rules. V1 offers samples for selection. Neither changes the running game.
Run `npm run dev` and open `/ornaments.html` on the development server. The separate HTML entry
uses the real CSS, fonts, SVG symbols and notebook marks. The workshop controls are live.
The game buttons only demonstrate appearance. Nothing is saved or loaded by the production entry.

## Comparing papers

Compare the four samples side by side, then select one to apply it to every composition.
**Reset papers** restores the suggested pairing while preserving adjustments. **Reset all**
also restores the sliders, engraved corners and etched rings. Reloading clears the workshop.

| Paper | Default composition | What to inspect |
| --- | --- | --- |
| Current diary | Compact | Existing warm paper, plain centre, thin edge, rounded corners and diary shadow |
| Fine-fibre parchment | Conversation | Faint fibres near the margins fading under the text |
| Layered manuscript | Journey | Shaded spine and separate lower edges inside the frame |
| Lightly ruled ledger | Party orders | Quiet horizontal rules with a clear reading area |

Page count includes the top sheet. One page removes the stack entirely. Depth sets the separation
between leaves. Texture controls fibres and ruling without affecting the diary baseline. The
binding size is independent of the remaining marks. The paper border leaves button edges alone.
The two prose excerpts come from the Soma expedition dialogue in the game's places data.

## What to preserve

- [Art direction](art-direction.md) distinguishes painted plates, portraits, map art, sprites and
  small ink marks. Keep approved artwork, including railway interiors and textile details, intact.
  Let existing woven accents provide secondary colour where present. The UI stylesheet has no
  shared textile border to extend. Avoid introducing a competing pattern.
- [The notebook](compact-notebook.md) supplies Caladea prose, Carlito controls and three saved
  reading sizes. Keep its book, leaf, people, section and lens marks. Match their rounded
  1.4-unit strokes and external SVG symbol loading. Use a 24-unit grid for simple corners,
  32 for rings, 36 for engraved corners and stamps and 96 × 16 for horizontal rules.
- [The UI plan](archive/ui-streamline-plan.md) protects the visible scene. The dock, sheet and arrival
  share translucent parchment. The dock and full rail panel already have grain at 101° and 7°.
  Reuse those angles and periods on new paper. Never double the grain or extend a binding
  through a deckled mask. Leave shared selectors, especially `.diary`, alone.
- Use the owner's Conversation, Party orders, Field records and Journey references for ornament
  placement only. The images were unavailable for V1 comparison. The approved motifs make no
  claim of archaeological accuracy. Keep real game content, projection and camera.

## Four treatments

| Treatment | Sample | Placement rule |
| --- | --- | --- |
| Bound manuscript | Journey | Inset paper leaves and three bronze rings in a clear spine margin. Omit rings before taking space from text. |
| Framed narrative parchment | Conversation | Double inset edge, engraved corners and one animal stamp. Never cover a portrait or choice. |
| Practical field ledger | Party orders | Narrow ruled margin and a mineral divider. Keep dense rows clear. |
| Compact gameplay furniture | Look closer | Thin edge, shallow bevel and existing ink mark. No grain or binding over the map. |

Combine `.folio` with one of `.folio-bound`, `.folio-framed`, `.folio-ledger` or `.folio-compact`.
Set `data-paper` to `diary`, `fibre`, `layered` or `ruled`. The review grid alone sets spacing and positions ornaments. Keep those placements out of game
layouts until each surface has been measured. Use `Ornament` with the selected kind for purely
decorative marks. The SVG ignores input and assistive technology. Keep the accessible label
on the existing control. Apply `.folio-stone` and `data-stone` to a button inside a folio.

| Independent control | Default |
| --- | --- |
| Line, bronze and stud | `--folio-line`, `--folio-bronze`, `--folio-stud` |
| Button material and lettering | `--stone`, `--letter` on the button |
| Ink stroke and ornament scale | `--folio-stroke: 1.4px`, `--folio-scale: 1` |
| Page count and layer depth | `--page-count: 4`, `--page-depth: 3px` |
| Paper border and ring size | `--paper-border: 1px`, `--binding-size: 32px` |
| Texture intensity | `--texture: 0.5` |

## Palette provenance

Existing UI values from `src/ui/styles.css` include paper `#fff6df`, ink `#34263a`, accent
`#a45c40`, muted ink `#6d5a68` and the night reference `#2a3568`.
The Twin Cities terrain palette in `src/game/twinTerrain.ts` includes sand `#bea77a`, clay
`#b08255`, sage stone `#9c9e8b`, lichen rock `#818d8a`, stone `#9aa49c` and snow `#cbd4cf`.
Keep terrain rendering independent of UI styles.

### Proposed material assignments

The owner likes all seven button colours. Retain their lettering, bevels and state treatments.
The bronze ring and carnelian stud assignments remain open for review.

| Sample | Colour | Source | Lettering |
| --- | --- | --- | --- |
| Sandstone | `#bea77a` | Sand | Ink |
| Soapstone | `#cbd4cf` | Lichen snow | Ink |
| Steatite | `#9aa49c` | Lichen stone | Ink |
| Lapis | `#2a3568` | Night | Paper |
| Bronze | `#b08255` | Clay | Ring fill only |

### Proposed new colours

| Sample | Colour | Lettering |
| --- | --- | --- |
| Slate | `#495661` | Paper |
| Basalt | `#39363f` | Paper |
| Carnelian and studs | `#913f2d` | Paper |

## Owner selection checklist

The owner accepted the V0/V1 artwork, papers, SVG marks and seven stone finishes on
[PR #319](https://github.com/lordlebu/4000BCESaraswathy/pull/319) at
`cdb36cd318318a27f063d535fa53a32dfda10eb2`, including the four compositions and the
adjusted comparison. Main received the approved toolkit at `df844ab9`.

- [x] Seal — bull, elephant, rhino
- [x] Paper for each composition — current diary, fine-fibre, layered or ruled
- [x] Page count, layer depth, border thickness and texture intensity
- [x] Corner — steps, lozenge, cross or engraved
- [x] Ornament scale and ink stroke
- [x] Bronze ring — plain or etched, binding size and bronze finish
- [x] Divider — diamond, studded, double
- [x] Preserve button finishes — sandstone, soapstone, steatite, slate, basalt, carnelian, lapis
- [x] Approve the four compositions or record adjustments to relief, line weight and texture
- [x] Confirm visual acceptance on the reviewed PR head before merging

## Integration gates and sequence

The proof workshop stays isolated. Run TypeScript, the stylesheet guard and directly affected unit tests.
Use existing push and PR CI for integration, browser coverage, production build and bundle budgets.
A green game run cannot establish how the separate proof page looks. Review it independently.

For each subsequent batch compare existing CI evidence and integrated screens at 1280×800,
390×844, 360×800 and 844×390 in all reading sizes. Check 44px targets, 4.5:1 text contrast,
visible focus, keyboard navigation, Escape and focus restoration, modal inertness and live scene
input. Reject clipping, overflow, obscured map pixels, changed dock heights or page geometry.
Preserve gameplay, preferences, saves and artwork. Require owner acceptance before each merge.

| Batch | Review surfaces |
| --- | --- |
| V2 | Merged in [#320](https://github.com/lordlebu/4000BCESaraswathy/pull/320) at `602b6fb`. Main CI and Pages passed. |
| V3–V4 | Owner approved and merged in [#321](https://github.com/lordlebu/4000BCESaraswathy/pull/321) at `8b85e09`. Main CI and Pages passed. |
| V5 | Compact controls and roster spacing accepted in #322. |
| V6 | Narrative transitions accepted in #322. |
| V7 | Production audit and owner visual acceptance complete. Merge and deployment checks remain. |

### V2 migration

Named residents, wandering NPCs, quest conversations, railway passengers and vendors, archery
instructors, expedition roster contacts, settlement negotiation and modal event cards use the
same fine-fibre narrative frame. Existing art stays in its original slot. The paper uses a 2px
inset edge and engraved corners. Modal events add the approved bull seal and diamond divider.

Lapis marks commitment and dialogue continuation. Sandstone marks peer choices and questions,
steatite marks the selected topic, slate marks back navigation and carnelian marks explicit
cancellation. The remaining finishes stay available for later batches.

Dock examinations retain their compact layout and shared event body. Camp orders, expedition
preparation, written permissions and the Three Pressings retain their dedicated interfaces.

### V3 and V4 production integration

Records uses stone tabs with the existing notebook marks. The Diary (including discoveries,
questions and road notes), Goals, People, Collection and Field Kit use layered paper. The lower
edges scroll with the page behind the text. Etched rings fit the page gutter on wide, tall
screens. Smaller screens retain the double rule. Profiles, specimens and diary memories use
paper below the original art without rings.

Journey, manifests, station information and departures, live orders, camp, Soma fieldwork,
expedition preparation, supplies, Satchel and Workshop use ruled ledgers. The shared sheet
also covers the people selector. The Soma orders scrollport stays inside its existing shell.
Stone controls keep V2 meanings, with soapstone for native selectors. Portrait and plate
triggers, inline journal entries and illustrated inventory rows keep their original artwork.

### V7 production migration matrix

| Treatment | Production consumers | Boundaries |
| --- | --- | --- |
| Bound manuscript | Diary, RecordTabs, GoalsPanel, PeoplePanel, CollectionPanel, FieldKit, Profile, Specimen | Record tabs retain notebook marks. Small entries and illustrated plates omit rings. |
| Framed narrative | ConversationWindow callers, Negotiation, EventCard, ActivityModal, App arrival page, Ending, SomaVigilPanel including all Three Pressings | Paper surrounds the words. The ritual keeps its dedicated modal, botanical plate and stages. |
| Framed narrative, full screen | FrontDoor, Opening, Journey, Soma expedition transfer | The fixed canvas takes the fibre and inset edge. Paintings, prologue lettering and travel timing stay intact. |
| Practical ledger | SheetPanel, railway Journey and station information, ExpeditionRoster, expedition and Soma preparation, live orders, camp, SatchelPanel, WorkshopPanel | The roster keeps its height cap and scrollport. Names and statuses align at the top with tighter row gaps. |
| Compact furniture | Controls and map menu, Overworld, SatchelStrip, DiscoveryNotice, Here, PlacePanel, ExamineWindow, Fallback | The location and sky dial share the dock header. The grab handle, portrait triggers and inline marks keep their own hit areas. |
| Compact furniture | ActionDock and TileActions, ArcheryControls, expedition and Soma rails, RailDock, station and coach headers and markers | Shallow bevels retain the existing control boxes. Railway scenery, canvas, movement and aim stay separate. The travel montage only changes its skip button. |

The production entry imports furniture paint. The ornament proof entry remains separate.
V5 uses basalt for ceasefire and soapstone for selectors. Explicit cancellations keep carnelian.
Live settlement arrival text stays inside the compact place panel.

### Ornament use and visual evidence

The approved workshop offers all alternatives below. Production selects one principal seal per
panel. Component tests check rendered SVG references, heading roles and decorative attributes.
They cannot establish painted size, contrast or clearance.

| Toolkit | Production placement | Responsive exception | Evidence and inspection gap |
| --- | --- | --- | --- |
| Bull | Conversation names, framed EventCard titles including rail passengers, negotiation, instructor and roster contacts | 24–30px inline with the name. Compact examinations omit the stamp. | Event and negotiation tests. Passenger captures show the bull. Long resident names lack capture coverage. |
| Elephant | Journey departure and arrival, RailCoach Journey and RailStation information sheets | Omitted on the painted road card and persistent railway HUD | Journey and sheet tests. Platform images alone do not show the sheets. |
| Rhino | Expedition preparation, Soma preparation, recovery, details and fieldwork | No stamp on cargo rows, live orders or the recruitment roster | Sheet test. No preparation or fieldwork capture. |
| Diamond | Conversation rule, framed event passage, negotiation and activity heading | Inline rules shrink with available width | Event and negotiation tests. Passenger captures show the divider on desktop and phone. |
| Studded | LedgerHeading in SheetPanel, camp, preparation, Satchel and Workshop | Short rule for live orders. Title takes priority. | Sheet tests. Camp orders captured. Dense tables and crafting lack captures. |
| Double | Diary, Goals, People, Collection, Field Kit and Road notes | Tabs keep their original notebook marks. The active record page owns the rule. | Diary and Road notes tests. No retained manuscript capture. |
| Engraved, steps, lozenge, cross | NarrativeCorners uses engraved. Other cuts remain workshop options. | Four corners when the inner frame is at least 25rem wide and 10rem high, two otherwise | Event rendering test. Passenger captures show four desktop corners and two on the phone. |
| Etched and plain bronze | Three etched rings in the manuscript gutter. Plain remains a workshop option. | Gutter requires 56rem viewport width and 30rem height. Below 10rem of spine space show two, below 4rem omit all. | Diary test. No retained capture of the spine or lower page edges. |

### Phase II closure

The owner accepted the integrated V5–V7 visuals on 13 December 2026 for
[PR #322](https://github.com/lordlebu/4000BCESaraswathy/pull/322) at
[`f6d345df79eff6cc3e06d8631bdfdb42e4a30959`](https://github.com/lordlebu/4000BCESaraswathy/commit/f6d345df79eff6cc3e06d8631bdfdb42e4a30959).
[Push CI](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/49114355472) and
[PR CI](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/49114360724) passed on that implementation.
The [passenger report](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/49114360724/artifacts/16676731005)
and [expedition report](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/49114355472/artifacts/16677081663)
cover the examples above. The screenshot gaps remain part of the evidence record.

- [x] Owner accepted the integrated theme and responsive exceptions.
- [ ] Confirm both CI workflows pass on the final PR head before owner merge.
- [ ] Verify the merged main tree contains the accepted implementation.
- [ ] Confirm main CI and Pages deployment pass on the merge commit.
- [ ] Verify the deployed theme and SVG assets, then record Phase II as closed.
