# Store kit

> **Current art forms (17 November 2026):** Follow [the element-by-element guide](../art-direction.md#current-element-by-element-direction--17-november-2026). New overworld people, wandering animals and trams use **“nes jrpg sprite”**; Beedu alone keeps its accepted small SNES art. Terrain/buildings remain simple NES; off-map portraits/events/places/plates remain painted, with the two Denisovan portrait exceptions. Older prompts below are production history where they conflict; new delivery uses resize only, without colour reduction.

Everything a listing asks for, written once. Paste from here into itch.io, Newgrounds, IndieDB or
any other page, so that every place describes the same game in the same words.

Written for the audience in [publishing.md](../publishing.md): teens and adults who like to read a
world in layers. Nothing here should make the game sound like an action game or a game for children.

## Name

**South of Tethys — Varuna's Field Diary**

## One line

Follow field questions from the wetlands of Lothal to the foothills of Meru.

## Short description

A naturalist RPG in an imagined ancient South Asia. Watch wildlife, learn from neighbours
and keep a field diary as you travel by tram, railway, dhow and caravan.

## Full description

Start in Lothal. Visit North Dwarka, Narmada and Aravali, ride the tram between
Harappa and Mohenjodaro and prepare for the Soma expedition to Meru. Walk the coaches
of a passenger train or load your own Gorur Gari. The day changes as you travel.
Check departure times, provision your party, cook at camp and earn a place to settle.

Follow discoveries and relationships in Records. Practise archery on regional ranges
or face optional charging targets in Bow & Hearth. Retreat is possible. Field arrows
are spent and recovery takes supplies. In a separate optional encounter, shoot to drive off a territorial Frilled Shringasaurus or retreat. You can be injured.

## Controls

Walk with WASD, arrows or a tap. Pinch or use the wheel to zoom. Use nearby actions
and Records on desktop or mobile. Saves are browser-local. Verify the host build before
advertising fullscreen installation or announcing the v22 reset.

## Classification

| Field | Value |
|---|---|
| Genre | Adventure |
| Tags | exploration, worldbuilding, story-rich, atmospheric, relaxing, cozy, crafting, procedural-generation, 2d, singleplayer |
| Audience | Teens and adults |
| Rating | Teen (owner's ruling, 1 October 2026) |
| Content notes | Owner review required before publishing for archery, charging targets, territorial wildlife, injury and recovery. The wider canon holds wars and a massacre; say so if a release brings any of it into play. |
| Generative AI | Yes: graphics, text and dialogue, code. No audio. |
| Price | Free (owner's ruling, 1 October 2026) |
| Contact | <https://x.com/landofmyst> |
| Lore portal | <https://south-of-tethys-canon.vercel.app/> |

## Screenshots

Taken from the built game by `node tools/store-shots.js`, at 1280 × 720. Retake them after a
release that changes how the game looks.

| File | What it shows |
|---|---|
| `01-lothal-morning.jpg` | The Lothal delta by day: coast, wetland, river and a bridge |
| `02-narmada-noon.jpg` | The Narmada plateau: plains under forested high ground |
| `03-dwarka-evening.jpg` | Dwarka after dark, the road lit by its lamps |
| `04-collection.jpg` | The collection, with written entries for what has been met |
| `05-map-and-travellers.jpg` | The map panel: controls, who you can walk as, and the legend |

Order them as numbered. The first is the one most listings show beside the title.

## Cover image

**Made 30 September 2026, and on the itch.io page.** `cover.jpg` is 630 x 500, the size itch.io
asks for and shows wherever the game is listed; `cover@2x.jpg` is 1260 x 1000 for anywhere that
wants a larger one. The same picture, cropped, serves as the thumbnail everywhere else.

The raw is 1408 x 1117 and 2.6 MB, kept untracked at `assets/source/dump/cover.png`. Its shape is
already 630:500, so the two here are a plain resize with nothing cropped:

```bash
python -c "from PIL import Image; im=Image.open('assets/source/dump/cover.png').convert('RGB'); im.resize((630,500),Image.LANCZOS).save('docs/store-kit/cover.jpg',quality=92,optimize=True); im.resize((1260,1000),Image.LANCZOS).save('docs/store-kit/cover@2x.jpg',quality=90,optimize=True)"
```

The prompt card it was made from, in the direction `docs/art-direction.md` sets for new art:

```text
Cover illustration for a slow exploration game, 16-bit SNES-era painterly pixel art with soft
watercolour washes. An old naturalist with a white beard, a blue robe and a gold headdress stands
small in the lower third with his back half-turned, a notebook in his hand, looking out over a wide
river delta at first light. Reed beds and lotus in the foreground, a wooden footbridge, a low
harbour town of brick and thatch in the middle distance with a small wind pump turning, a basalt
plateau and snow far behind. A kingfisher on a reed near him. Calm, warm, earthy palette: ochre,
reed green, river blue, no neon. Quiet and spacious, nothing threatening. No text, no lettering,
no border. Landscape, 630x500 composition with the upper-left third kept plain for a title.
```

The title is set in type afterwards; do not ask the image model for lettering.
