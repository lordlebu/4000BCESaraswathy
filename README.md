<p align="center">
  <img src="docs/images/field-diary/journey.gif" width="720" alt="A journey through Lothal and the caravan grounds, past a campfire under the stars to the passenger railway at Meru">
</p>

<h1 align="center">South of Tethys<br><em>Varuna's Field Diary</em></h1>

<p align="center">
  <strong>A naturalist RPG set in Jambhudweepa, an imagined ancient South Asia</strong><br>
  Free · Single player · Desktop and mobile browsers
</p>

<h2 align="center">
  <a href="https://lordlebu.github.io/4000BCESaraswathy/">▶ Play Now</a>
  &nbsp; · &nbsp;
  <a href="https://south-of-tethys-canon.vercel.app/">📖 Explore Lore</a>
</h2>

Start among the kilns of Lothal. Spend a morning watching the wetlands, or pack a reed mat
and enough food for the road north. A question in your diary might take you all the way
to the foothills of Meru.

<h2 align="center">🌿 Discover</h2>

Return to a familiar place at a different hour to see which creatures are out. Ask a
neighbour about a local custom, follow a clue and watch an earlier interpretation change
in your **Diary**. Open **Records** to check **Goals**, revisit **Met** or find **People**.
What you learn and the relationships you build drive progress without experience points.

<h2 align="center">🚂 Travel</h2>

Ride the ostrich tram between Harappa and Mohenjodaro. Take a coastal dhow or walk
through the coaches of a passenger train to meet fellow travellers. Join a public
Elephantbird caravan or load a private **Gorur Gari** for the road to North Dwarka.

For the **Soma expedition**, speak to Ila and prepare at the Rail-Head in Aravali.
A public train ride to Meru alone won’t complete the expedition.

<h2 align="center">🏕️ Live</h2>

Gather reeds, make rope and cook a meal for your companions. At a caravan halt,
explore the clearing, make camp or rest until dawn. Earn local support to build a
home in Lothal, North Dwarka or Narmada.

<h2 align="center">🏹 Defend</h2>

Practise with Varuna or Mithra at regional archery grounds. In the field, **Bow & Hearth**
offers charging-target drills. You can also choose to approach a territorial Frilled
Shringasaurus in Narmada or Aravali. Driving it off can record it in your collection.

You can retreat. Spent field arrows stay spent, and a hit can cause injury.
Food and medicine help you recover.

<h2 align="center">Scenes from the journey</h2>

The slideshow mixes game art and gameplay, with a railway montage at Meru.
Select a framed screenshot below for a closer look.

| The Camp in the Kilns | The Caravan Ground |
| :---: | :---: |
| ![Lantern light around the Lothal camp with its illustrated location panel](docs/images/field-diary/kilns.jpg) | ![A yoked ox and Gorur Gari beside a winding dirt road](docs/images/field-diary/road.jpg) |
| **Expedition camp** | **Aravali Archery Ground** |
| ![Companions gathered around the fire near a loaded cart](docs/images/field-diary/camp.jpg) | ![An archer facing a row of practice targets in Aravali](docs/images/field-diary/archery.jpg) |

## World and canon

Part of **The Ark of South Tethys: A Solarpunk Odyssey**. The
[canon project](https://github.com/lordlebu/SouthOfTethys) supplies **235 creatures and 114 plants**
(235 fauna and 114 flora) among 633 entities in export 3.16.0. That's 349 species across ten
canon regions. Seven field maps are exported, including both Meru commissions. The game defines
**Eighteen kinds of ground** and **Seven kinds of landmark**. These are data totals,
not a checklist for a single journey.

Each seed gives a repeatable landscape within a generator version. A different seed has its own journey.

## Controls, installation and saves

Walk with **WASD**, the **arrow keys** or a tap on the map. Use the nearby action
buttons to interact. Zoom with the wheel, pinch or +/−. Press 0 to restore automatic fit.
On a phone, use touch controls and adjust reading size in Records.

Journeys stay in this browser on this site. Changing devices, clearing site data or
opening a different host can leave you without your save.

**Release note for v22 ([#331](https://github.com/lordlebu/4000BCESaraswathy/pull/331)).**
[Deployed to Pages](https://github.com/lordlebu/4000BCESaraswathy/actions/runs/50994840391) on 22 December 2026. Other hosts update separately. The first v22 visit clears older
journeys, cached worlds and the last seed without migration. Display preferences survive.
The game requires a connection. Where supported, install from the browser menu for
fullscreen launch with standalone fallback, or use the fullscreen control in Records.
Installation doesn't provide offline play.

## Run locally

Use Node 22 and run `npm ci`, then `npm run dev`. Open the URL Vite prints.
Run `npm run check:data` to check the canon bundle, `npm run typecheck` for types and
`npm run build` followed by `npm run preview` for a production preview.

[Documentation](docs/README.md) · [Source guide](src/README.md) · [Playtest](src/PLAYTEST.md)
· [MIT licence](LICENSE) · [Contact](https://x.com/landofmyst)
