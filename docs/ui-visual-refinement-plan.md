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
- [The UI plan](ui-streamline-plan.md) protects the visible scene. The dock, sheet and arrival
  share translucent parchment. The dock and full rail panel already have grain at 101° and 7°.
  Reuse those angles and periods on new paper. Never double the grain or extend a binding
  through a deckled mask. Leave shared selectors, especially `.diary`, alone.
- Use the owner's Conversation, Party orders, Field records and Journey references for ornament
  placement only. The images were unavailable for V1 comparison. All motifs here are proposals,
  with no claim of archaeological accuracy. Keep real game content, projection and camera.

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
| V3 | Manuscripts implemented. Integrated review pending. |
| V4 | Management ledgers implemented. Integrated review pending. |
| V5 | Navigation, action docks, location labels and archery |
| V6 | Opening, arrival, travel, ritual and ending screens |
| V7 | Cross-screen visual acceptance and closure |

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
edges scroll with the page behind the text. Etched rings fit the header gutter on wide, tall
screens. Smaller screens retain the diamond rule. Profiles, specimens and diary memories use
paper below the original art without rings.

Journey, manifests, station information and departures, live orders, camp, Soma fieldwork,
expedition preparation, supplies, Satchel and Workshop use ruled ledgers. The shared sheet
also covers the people selector. The Soma orders scrollport stays inside its existing shell.
Stone controls keep V2 meanings, with soapstone for native selectors. Portrait and plate
triggers, inline journal entries and illustrated inventory rows keep their original artwork.

Integrated owner acceptance and both CI runs are required before merge. Persistent docks,
the satchel strip, station scenery, journey transitions and the vigil remain for V5–V6.
