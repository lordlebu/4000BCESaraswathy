// Who can be walked.
//
// **Deliberately free of Phaser**, unlike the rest of `game/`. This is a list of five people and a
// lookup, and putting it beside `player.ts` made it untestable: importing that file pulls in
// Phaser, which reaches for a real 2D canvas context on load and so runs under neither Node nor
// jsdom. The rule the project already keeps for `world/` and `content/` -- import neither React nor
// Phaser, so the tests exercise the code the game ships -- is worth keeping here for the same
// reason, because the interesting part is what happens when the id is nonsense.
//
// The sheets are imported rather than named as strings so the bundler fingerprints them, emits
// them, and fails the build if one is missing. A string path would go wrong silently at runtime,
// which is exactly how Mithra's sheet shipped unloaded for a month.

import { ELAMITE_APPEARANCES } from '../content/elamitePeople';
import varunaUrl from '../../assets/varuna-overworld.png';
import guyukUrl from '../../assets/guyuk-overworld.png';
import mithraUrl from '../../assets/mithra-overworld.png';
import malaciteUrl from '../../assets/malacite-overworld.png';
import mehtarUrl from '../../assets/mehtar-overworld.png';
import carrierUrl from '../../assets/traveller-carrier-overworld.png';
import droverUrl from '../../assets/traveller-drover-overworld.png';
import pilgrimUrl from '../../assets/traveller-pilgrim-overworld.png';
import nomadUrl from '../../assets/traveller-nomad-overworld.png';
import asuraUrl from '../../assets/traveller-asura-overworld.png';
import adultManUrl from '../../assets/traveller-adult-m-overworld.png?no-inline';
import adultWomanUrl from '../../assets/traveller-adult-f-overworld.png?no-inline';
import elderManUrl from '../../assets/traveller-elder-m-overworld.png?no-inline';
import elderWomanUrl from '../../assets/traveller-elder-f-overworld.png?no-inline';
import princessUrl from '../../assets/asura-princess-overworld.png';
import twinMasonUrl from '../../assets/twin-mason-overworld.png?no-inline';
import twinGardenerUrl from '../../assets/twin-gardener-overworld.png?no-inline';
import twinWaterkeeperUrl from '../../assets/twin-waterkeeper-overworld.png?no-inline';
import twinStationkeeperUrl from '../../assets/twin-stationkeeper-overworld.png?no-inline';
import twinHandlerUrl from '../../assets/twin-handler-overworld.png?no-inline';
import twinBrickworkerUrl from '../../assets/twin-brickworker-overworld.png?no-inline';
import twinLandingkeeperUrl from '../../assets/twin-landingkeeper-overworld.png?no-inline';
import twinMaintainerUrl from '../../assets/twin-maintainer-overworld.png?no-inline';
import irekhaUrl from '../../assets/reedwright-irekha-overworld.png?no-inline';
import ulennaUrl from '../../assets/cove-watcher-ulenna-overworld.png?no-inline';
import kangUrl from '../../assets/priest-kang-overworld.png?no-inline';
import mirlepaUrl from '../../assets/mirlepa-overworld.png?no-inline';
import yamantakaUrl from '../../assets/yamantaka-overworld.png?no-inline';
import enkiduUrl from '../../assets/enkidu-overworld.png?no-inline';
import caveCookUrl from '../../assets/cave-cook-overworld.png?no-inline';
import caveHerderUrl from '../../assets/cave-herder-overworld.png?no-inline';

export interface CharacterArt {
  /** Texture key, also the prefix for its animation keys. */
  key: string;
  /** Human name, for the journal and for debugging. */
  name: string;
  /** The built sheet, imported so the bundler fingerprints it and emits it. */
  url: string;
  /**
   * The cell this sheet was built at, when it is not the shared 26x40.
   *
   * **A wide figure gets a wide cell, a tall one a tall cell** -- `tools/characters.json` says which,
   * and `test/characters.test.ts` holds the two to each other. At the shared cell the builder fits a
   * wide figure by its width, so it shrinks every time it turns to face you; and the asuras stand
   * taller than everybody, which a whole-number scale can only draw with more rows of art.
   */
  frame?: { width: number; height: number };
}

/** The shared cell every sheet is built at unless it says otherwise. `player.ts` re-exports it. */
export const SHARED_FRAME = { width: 26, height: 40 } as const;

/**
 * Everybody who can be walked, in the order they are offered.
 *
 * **The URL belongs here, not in the scene.** It used to be a lone `import varunaUrl` in
 * `WorldScene.ts`, which is how the scene came to name `CHARACTERS.varuna` in four places -- and
 * why Mithra's sheet shipped for a month with nothing able to load it. The map said there were two
 * characters and the import said there was one.
 *
 * Kept in step with `tools/characters.json` by hand: that manifest builds the art and this loads
 * it, and neither knows about the other. `test/characters.test.ts` guards the join.
 */
export const CHARACTERS = {
  varuna: { key: 'varuna', name: 'Varuna', url: varunaUrl },
  guyuk: { key: 'guyuk', name: 'Guyuk', url: guyukUrl },
  mithra: { key: 'mithra', name: 'Mithra', url: mithraUrl },
  malacite: { key: 'malacite', name: 'Malacite', url: malaciteUrl },
  mehtar: { key: 'mehtar', name: 'Mehtar', url: mehtarUrl }
} as const satisfies Record<string, CharacterArt>;

export type CharacterId = keyof typeof CHARACTERS;

/**
 * Sheets that draw somebody met on the road, and are never offered as the player.
 *
 * **Separate from `CHARACTERS` rather than a flag on it**, because the two lists answer different
 * questions and only one of them is a menu. `characterFor` must never return one of these: a `?as=`
 * naming a traveller would put the player in a figure with no sitting art and no name worth showing.
 *
 * `TRAVELLER_SHEETS` in `content/travellers.ts` decides which of these actually get dealt to a map,
 * and holds back until it has enough to cover one -- so a sheet can land here and sit inert until
 * its two companions arrive. That is deliberate staging rather than the usual fault: the join is
 * asserted by `test/characters.test.ts`, which fails if a name is dealt with no art behind it.
 */
export const TRAVELLER_ART = {
  'traveller-carrier': { key: 'traveller-carrier', name: 'A carrier', url: carrierUrl },
  'traveller-adult-m': { key: 'traveller-adult-m', name: 'A bareheaded man', url: adultManUrl },
  'traveller-adult-f': { key: 'traveller-adult-f', name: 'A bareheaded woman', url: adultWomanUrl },
  'traveller-elder-m': { key: 'traveller-elder-m', name: 'An elder man', url: elderManUrl },
  'traveller-elder-f': { key: 'traveller-elder-f', name: 'An elder woman', url: elderWomanUrl },
  'traveller-drover': { key: 'traveller-drover', name: 'A drover', url: droverUrl },
  'traveller-pilgrim': { key: 'traveller-pilgrim', name: 'A pilgrim', url: pilgrimUrl },
  // Asset 9: the upland Maru nomad, for every Maru drover. Built in a wider cell -- see `frame`.
  'traveller-nomad': {
    key: 'traveller-nomad',
    name: 'A nomad',
    url: nomadUrl,
    frame: { width: 31, height: 40 }
  },
  // Asset 9's horned nomad, for the Violet-Horned Clan who walk beside the Maru. A head taller than
  // everybody, built with more rows of art rather than scaled -- see `frame`.
  'traveller-asura': {
    key: 'traveller-asura',
    name: 'A dolmen-keeper',
    url: asuraUrl,
    frame: { width: 28, height: 44 }
  }
} as const satisfies Record<string, CharacterArt>;

/**
 * Sheets that draw one named person, never dealt at random and never re-dyed.
 *
 * **Separate from `TRAVELLER_ART`** because that list is the road's bodies: every one of them has
 * colours in `assets/looks.json` and can be dealt to anybody. A named person is only drawn when
 * something of theirs puts them on the map -- `content/visitors.ts`, for the princess.
 */
const elamiteSheets = import.meta.glob<string>('../../assets/elamite-*-overworld.png', {
  eager: true, query: '?no-inline&url', import: 'default'
});

const elamiteArt = Object.values(ELAMITE_APPEARANCES).map((kit): CharacterArt => ({
  key: kit.spriteId,
  name: kit.title,
  url: elamiteSheets[`../../assets/${kit.spriteId}-overworld.png`]!
}));

export const NAMED_ART = {
  ...Object.fromEntries(elamiteArt.map((kit) => [kit.key, kit])),
  enkidu: { key: 'enkidu', name: 'Enkidu', url: enkiduUrl, frame: { width: 40, height: 40 } },
  'priest-kang': {key:'priest-kang',name:'Priest Kang',url:kangUrl},
  mirlepa: {key:'mirlepa',name:'Mirlepa',url:mirlepaUrl},
  yamantaka: {key:'yamantaka',name:'Yamantaka',url:yamantakaUrl,frame:{width:34,height:40}},
  'cave-cook': {key:'cave-cook',name:'The visiting cook',url:caveCookUrl},
  'cave-herder': {key:'cave-herder',name:'The visiting herder',url:caveHerderUrl},
  'twin-mason': { key: 'twin-mason', name: 'Eru', url: twinMasonUrl },
  'twin-gardener': { key: 'twin-gardener', name: 'Nemi', url: twinGardenerUrl },
  'twin-waterkeeper': { key: 'twin-waterkeeper', name: 'Seli', url: twinWaterkeeperUrl },
  'twin-stationkeeper': { key: 'twin-stationkeeper', name: 'Tavra', url: twinStationkeeperUrl },
  'twin-handler': { key: 'twin-handler', name: 'Pavi', url: twinHandlerUrl },
  'twin-brickworker': { key: 'twin-brickworker', name: 'Renu', url: twinBrickworkerUrl },
  'twin-landingkeeper': { key: 'twin-landingkeeper', name: 'Hutel', url: twinLandingkeeperUrl },
  'twin-maintainer': { key: 'twin-maintainer', name: 'Denu', url: twinMaintainerUrl },
  'reedwright-irekha': { key: 'reedwright-irekha', name: 'Irekha', url: irekhaUrl },
  'cove-watcher-ulenna': { key: 'cove-watcher-ulenna', name: 'Ulenna', url: ulennaUrl },
  'asura-princess': {
    key: 'asura-princess',
    name: 'The Asura-Tainted Princess',
    url: princessUrl,
    frame: { width: 28, height: 44 }
  }
} as const satisfies Record<string, CharacterArt>;

/** The cell a sheet was built at, by texture key. The shared one for anything that does not say. */
export function frameOf(key: string): { width: number; height: number } {
  const art = (everySheet() as CharacterArt[]).find((a) => a.key === key);
  return art?.frame ?? SHARED_FRAME;
}

/**
 * Every sheet the scene has to load and animate, playable or not.
 *
 * The scene iterated `everyCharacter()` for both, which is how a traveller sheet would have been
 * built, committed, and drawn by nothing -- this codebase's signature fault, at eight instances.
 */
export function everySheet(): CharacterArt[] {
  return [...Object.values(CHARACTERS), ...Object.values(TRAVELLER_ART), ...Object.values(NAMED_ART)];
}

/** Every character, in the order they are offered. */
export function everyCharacter(): CharacterArt[] {
  return Object.values(CHARACTERS);
}

/**
 * Who the player may walk as: the menu, as distinct from the cast.
 *
 * **Malacite and Mehtar are out of it, by the owner's word of 2 October 2026 -- "for now".** Their
 * sheets stay built and loaded: `content/travellers.ts` still dresses strangers in the playable
 * sheets until there are traveller sheets enough for a map, and taking the art away would take
 * those strangers' figures with it. Putting either back is one word in this list.
 *
 * Guyuk is here until her requests at the Quiet Atelier exist; then she is offered only once they
 * are met, and only from the Aravali (the owner's storyline of the same day).
 */
export const PLAYABLE: readonly CharacterId[] = ['varuna', 'mithra', 'guyuk'];

/**
 * Who is walking: the roster. **Varuna and Mithra from the first morning**, and anybody whose arc
 * ended with them joining -- `walker:<person>` in the save's flags (`content/storylines.ts`). The
 * owner, 2 October 2026: "two walkers become three". They walk together in the story, and the
 * player may lead as any of them at will. **Only the leader is drawn on the map** -- the owner's
 * word: there is no need to show the others.
 */
const FIRST_WALKERS: readonly CharacterId[] = ['varuna', 'mithra'];
const WALKER_OF: Readonly<Record<string, CharacterId>> = { npc_guyuk_seed_gleaner: 'guyuk' };

export function walkers(flags: readonly string[]): CharacterId[] {
  const joined = flags
    .filter((f) => f.startsWith('walker:'))
    .map((f) => WALKER_OF[f.slice('walker:'.length)])
    .filter((id): id is CharacterId => id !== undefined);
  return [...FIRST_WALKERS, ...joined.filter((id) => !FIRST_WALKERS.includes(id))];
}

/** The menu: everybody playable, or only those walking when a roster is given. */
export function playableCharacters(roster?: readonly string[]): CharacterArt[] {
  return PLAYABLE.filter((id) => !roster || roster.includes(id)).map((id) => CHARACTERS[id]);
}

/**
 * The character an id names, or Varuna.
 *
 * **Never throws.** The id arrives from `?as=` or from a save, so it can be stale, mistyped, or
 * name somebody since retired; a bad one should hand you Varuna and a working game rather than a
 * blank page. Same rule `fieldMapFromUrl` follows for `?map=`.
 *
 * `Object.hasOwn` rather than a bare index, because a plain object also answers `toString` and
 * `constructor` -- and this id comes out of parsed JSON, so `?as=constructor` would otherwise
 * return a function where a character is expected.
 */
export function characterFor(id: string | null | undefined): CharacterArt {
  // Only somebody on the menu: a save or a `?as=` naming Malacite now walks as Varuna, as an id
  // the build no longer knows always has.
  if (id && (PLAYABLE as readonly string[]).includes(id) && Object.hasOwn(CHARACTERS, id)) {
    return (CHARACTERS as Record<string, CharacterArt>)[id]!;
  }
  return CHARACTERS.varuna;
}
