// The content layer: turns `data/*.json` into per-tile lookups.
//
// Ported from `src/species.js`, with two changes:
//
//   * the JSON is **imported** rather than fetched. Vite inlines it at build time, so there is no
//     network round-trip on first paint, no relative-path fragility, and a malformed data file is
//     a build failure rather than a blank journal panel;
//   * everything is typed against `world/types.ts`, so a renamed field in the generated data —
//     the class of bug that once printed "its undefined presence" to the player — cannot compile.
//
// Free of React and Phaser, so the tests exercise exactly what ships.

import biomesData from '../../data/biomes.json';
import { creatures as canonCreatures, flora as canonFlora } from './canon';
import { weightedPickFor } from '../world/rng';
import { landmassAt, livesOn } from '../world/landmass';
import type { Biome, BiomeId, Creature, Flora, Landmass, Placement, Rarity, Tile } from '../world/types';

// Biome presentation -- colour, symbol, walkability, travel cost, journal description --
// is authored here. Canon says which biomes exist; it has no opinion on what they look like.
export const biomes = biomesData as Biome[];

// Species come from canon through the adapter, which is the only place that knows how to
// turn canon's shape into this one.
export const creatures: Creature[] = canonCreatures;
export const flora: Flora[] = canonFlora;

function indexByBiome<T extends { biomes: BiomeId[]; placement: Placement }>(
  entries: T[],
  placements: readonly Placement[]
): Partial<Record<BiomeId, T[]>> {
  const index: Partial<Record<BiomeId, T[]>> = {};
  for (const entry of entries) {
    if (!placements.includes(entry.placement)) continue;
    for (const biome of entry.biomes) {
      (index[biome] ??= []).push(entry);
    }
  }
  return index;
}

/**
 * How much of a biome's pool each species occupies.
 *
 * `rarity` sat in the data and in `types.ts` for a long time without anything reading it, so a
 * mythic Asura conjuration was exactly as likely as a heron. That is fine while every species in a
 * biome is ordinary wildlife and actively wrong once they are not: half the settlement pool is
 * Asura-tainted, and uniform picking put a horror in every second village.
 *
 * Weights are relative, not percentages. A biome of 6 common and 6 mythic species yields a mythic
 * about 8% of the time — seen occasionally, never routine.
 */
const RARITY_WEIGHT: Record<Rarity, number> = { common: 12, rare: 4, mythic: 1 };

/**
 * The pools used to be built by *repeating* each species by its weight, so that a plain modulo
 * over the expanded array came out weighted. `weightedPickFor` takes the weight directly, so the
 * expansion is gone and with it the last reason a per-biome list's length or order mattered.
 */
function rarityWeight(species: { rarity: Rarity }): number {
  return RARITY_WEIGHT[species.rarity];
}

const biomesById = new Map<BiomeId, Biome>(biomes.map((biome) => [biome.id, biome]));
// `lore` species — sky beings held for a future sky mode — are authored but never placed in play.
const creaturesByBiome = indexByBiome(creatures, ['encounter']);
// **A plant grows if canon says it can be met at all**: `flavour` and `encounter` both. Only
// `flavour` was read here, which is backwards against canon's own schema -- `encounter` is "can be
// met" -- and it left 27 plants growing nowhere: ginger, mustard, mango, jackfruit, kuchla,
// ashwagandha, guggul and the rest of the spice and medicine plants, with 13 materials and 10
// recipes that no seed could ever offer. Rendezvous hashing means adding them takes only the
// tiles they win; nothing already growing moves anywhere else.
const floraByBiome = indexByBiome(flora.filter(plant => !plant.encounterSites), ['flavour', 'encounter']);
// Picking weights by rarity as it goes; `creaturesIn`/`floraIn` return the plain per-biome
// lists, which is what callers asking "what lives here?" mean.


// Keep colour, walkability and travel cost on the original biome.
const basinText: Partial<Record<BiomeId, Pick<Biome, 'name' | 'description'>>> = {
  coast: { name: 'Exposed Seabed', description: 'Salt dries in the ripples left by the retreating sea. Old timbers and dried reeds lie buried along the waterline.' },
  lava_field: { name: 'Ancient Basalt', description: 'The wind has scoured the dark stone clean. Fine grit lies between the cold, many-sided columns.' },
  plains: { name: 'Dry Steppe', description: 'Short grasses bend in the wind. The caravan track runs between patches of bare earth.' },
  desert: { name: 'Cold Desert', description: 'A cold wind lifts dust from the gravel and carries it across the salt flats.' }
};

export function biomeFor(biome: BiomeId, habitat?: Tile['habitat']): Biome | null {
  const base = biomesById.get(biome);
  const text = habitat === 'dry-basin' && basinText[biome];
  return base && text ? { ...base, ...text } : base ?? null;
}

/**
 * Every species by its game id, flora and fauna together.
 *
 * Named `metSpecies` rather than `speciesFor` because `content/investigate.ts` already has a
 * `speciesFor`, and it looks things up in the *other* namespace -- canon ids like
 * `fauna_saltreed` rather than the bundle's `saltreed`. Two functions with one name differing
 * only in which id space they accept is exactly the confusion this phase exists to remove.
 */
const speciesById = new Map<string, Creature | Flora>(
  [...creatures, ...flora].map((s) => [s.id, s])
);

export function metSpecies(id: string): Creature | Flora | null {
  return speciesById.get(id) ?? null;
}

/**
 * Whether this species id is an animal rather than a plant.
 *
 * Here rather than in `gestures.ts` because this is a fact about the species tables, and that
 * module must be able to answer a question about a *material* without importing them. A set
 * lookup on the ids canon already exported -- no new data, no new field.
 */
const animalIds = new Set(creatures.map((c) => c.id));

/** The clades a person fishes for. See `isWaterSpecies`. */
const WATER_CLADES = new Set(['fish', 'mollusc', 'crustacean']);

export function isAnimal(speciesId: string): boolean {
  return animalIds.has(speciesId);
}

/**
 * Whether this species is taken out of water rather than followed across ground.
 *
 * Read off canon's `clade`, which the bundle already carries for all 256 fauna and which
 * `docs/bestiary.md` records was authored precisely because deriving it from names got it wrong
 * six times. Three clades, and they are the whole of what a person wades or casts for: **fish**
 * (19 in canon), **mollusc** (12) and **crustacean** (11). Between them they yield river fish,
 * fish bone, oyster shell, crayfish carapace, ammonite shell and beedu bladder oil.
 *
 * Crocodilians are deliberately **not** here, though ten of them live in water and two give hide.
 * You do not fish for a croc. The clade list is the line between "something you take out of the
 * water" and "something in the water that would rather you did not" -- and this game has no
 * combat, so the second one stays a stalk, which is a thing you can be seen doing and walk away
 * from.
 *
 * Here rather than in `gestures.ts` for the same reason `isAnimal` is: it is a fact about the
 * species tables, and that module must answer a question about a *material* without importing
 * them.
 */
const waterCladeIds = new Set(
  creatures.filter((c) => WATER_CLADES.has(c.clade)).map((c) => c.id)
);

export function isWaterSpecies(speciesId: string): boolean {
  return waterCladeIds.has(speciesId);
}

// Narrow canon's biome candidates before rendezvous scoring. A second dry
// habitat qualifies a shore species for the former strand. Only the channel
// supports river life. The basalt has cooled, with no vents or lava pools.
const cooledRock = new Set(['soot-grass', 'crimson-leaved-ash-banyan', 'ash-plains-cricket',
  'lava-basalt-centipede', 'ash-valley-scorpion']);
// River-only sightings stay on the narrow channel. The stepwell koi is
// explicitly native to Dwarka; bronze fish, not koi, supply river fish.
const channel = new Set(['river-otter', 'sacred-stepwell-koi', 'deep-river-bronze', 'narmada-mud-eel', 'muria-river-otter',
  'tethyan-blue-crayfish', 'delta-kingfisher', 'reed-python', 'stepwell-shadow', 'indus-unicorn',
  'saltreed', 'brahmi', 'shushni', 'hinche', 'keot-taro', 'bamboo-grove', 'shaluk-lily']);
function basinPool<T extends Creature | Flora>(pool: T[], biome: BiomeId): T[] {
  if (biome === 'lava_field') return pool.filter(s => cooledRock.has(s.id));
  return pool.filter(s => {
    const dry = s.biomes.includes('plains') || s.biomes.includes('desert');
    if (biome === 'coast') return dry;
    if (biome === 'river') return channel.has(s.id);
    // Cultivated pond crops belong in irrigated settlements, never on the salt flats.
    if (biome === 'settlement' && s.id === 'lotus-root-taro') return true;
    return dry || (!s.biomes.includes('coast') && !s.biomes.includes('sea') && !s.biomes.includes('wetland'));
  });
}

export function creaturesIn(biome: BiomeId, habitat?: Tile['habitat']): Creature[] {
  const pool = creaturesByBiome[biome] ?? [];
  return habitat === 'dry-basin' ? basinPool(pool, biome) : pool;
}

export function floraIn(biome: BiomeId, habitat?: Tile['habitat']): Flora[] {
  const pool = floraByBiome[biome] ?? [];
  return habitat === 'dry-basin' ? basinPool(pool, biome) : pool;
}

type HabitatTile = Pick<Tile, 'x' | 'y' | 'biome' | 'habitat'>;

/**
 * The one creature that lives on a tile.
 *
 * Keyed by tile coordinates and the world seed rather than by a stream position, so the answer is
 * the same however the player arrives — walk away, come back, reload the page, and it is still the
 * same crane. `main.js` and `journal.js` used to disagree here (one indexed by `(x + y) % n`, the
 * other took the first match), so the player could read about a crane and sketch an otter. Both
 * the journal and the observe button call this.
 */
export function creatureFor(tile: HabitatTile, seed: string): Creature | null {
  return weightedPickFor(
    regionalHabitat(onLandmass(creaturesByBiome, tile.biome, landmassAt(seed, tile)), tile, seed),
    seed,
    tile,
    'creature',
    (c) => c.id,
    rarityWeight
  );
}

export function floraFor(tile: HabitatTile, seed: string): Flora | null {
  return weightedPickFor(
    regionalHabitat(onLandmass(floraByBiome, tile.biome, landmassAt(seed, tile)), tile, seed),
    seed,
    tile,
    'flora',
    (f) => f.id,
    rarityWeight
  );
}

/**
 * The species of this biome that live on this landmass.
 *
 * **A filter before the pick, so the pick itself is unchanged.** Rendezvous hashing scores each
 * candidate on its own, so taking the elephant out of Jambhudweep's plains moves only the tiles it
 * had won, and those go to whatever scored second -- the same bargain adding a species makes. A
 * species with no `landmasses` stands anywhere its biomes are, which is still most of them.
 *
 * Cached per biome and landmass: four landmasses by a dozen biomes, filtered once.
 */
const landPools = new Map<string, readonly (Creature | Flora)[]>();
function onLandmass<T extends Creature | Flora>(
  byBiome: Partial<Record<BiomeId, T[]>>,
  biome: BiomeId,
  here: Landmass | null
): T[] {
  const all = byBiome[biome] ?? [];
  if (!here) return all;
  const key = `${byBiome === (creaturesByBiome as unknown) ? 'c' : 'f'}:${biome}:${here}`;
  let pool = landPools.get(key);
  if (!pool) {
    pool = all.filter((s) => livesOn(s.landmasses, here));
    landPools.set(key, pool);
  }
  return pool as T[];
}

/** Travel cost in "beats". `null` means impassable. Used by the scene to pace movement. */
export function travelCost(biome: BiomeId): number | null {
  return biomeFor(biome)?.travelCost ?? null;
}

/**
 * What a step costs on ground that is only walkable because something was built over it.
 *
 * **Three, the same as wading the sky pool, and for the same reason.** The pool was given
 * `travelCost: 3` so that going into water is felt rather than merely permitted. A rope ladder over
 * open sea and a railway crossed on foot are the same kind of going: slow, deliberate, hands
 * occupied. Charging the plains rate made the most precarious stretch on the map the fastest
 * walking on it.
 *
 * It is a constant rather than a column in `data/biomes.json` because it is not a fact about the
 * ground. `sea` has no travel cost and should not gain one -- the sea is impassable, and what is
 * being priced here is the *structure*, which the biome knows nothing about.
 */
export const CROSSING_ON_FOOT = 3;

/**
 * What one step onto this tile costs, including the ground a walker can only reach by structure.
 *
 * **The `null` case is not a missing number, it is the crossing**, which is what makes one function
 * safe to share. `travelCost` is null for exactly `sea`, `sky_underside` and `open_sky` -- the three
 * biomes in `UNWALKABLE` -- so the only way a walker is ever standing on one is `Tile.track`. The
 * fallback therefore fires on the rope and the rail and nowhere else, and it used to be `?? 1`
 * written out twice in `WorldScene`.
 */
export function stepCost(biome: BiomeId): number {
  return travelCost(biome) ?? CROSSING_ON_FOOT;
}

/**
 * What a step costs on a worn road, whatever the road runs over.
 *
 * **A flat cost rather than a discount on the ground**, which is how roads work in the games that
 * made roads matter -- Civilization prices a road the same across plain and hill. A discount would
 * leave a road through marsh slower than open grass beside it, and the ask was that paths be the
 * most easily walked ground on every map. Three quarters of the plains rate: quicker than any open
 * ground, not so quick that leaving the road for a flower is a chore.
 */
export const ROAD_STEP = 0.75;

/**
 * What one step onto this tile costs, reading the road as well as the ground.
 *
 * `stepCost` answers for the biome alone and stays, because weather, fatigue tables and tests ask
 * about ground. This is the question the walker actually asks: the scene times its steps by it, and
 * tap-to-walk routes by it -- so a click across country prefers the road, the way a person would.
 */
export function stepCostOn(tile: Pick<Tile, 'biome' | 'road' | 'bridge'>): number {
  // A bridge is road over water: priced as the road, never as the wading underneath it.
  return tile.road || tile.bridge ? ROAD_STEP : stepCost(tile.biome);
}

/** Apply a confirmed habitat before the legacy Twin Cities seed convention. */
function regionalHabitat<T extends Creature | Flora>(pool:T[], tile:HabitatTile, seed:string):T[] {
  if (tile.habitat === 'dry-basin') return basinPool(pool, tile.biome);
  if(seed!=='field_map_twins'&&!seed.startsWith('twins:'))return pool;
  const floraIds=['desert-saltbush','sand-dune-gourd','spiny-acacia','tawny-sagebrush','frankincense-scrub','date-palm','neem','sacred-tulsi','sweet-indigo','river-bamboo','bamboo-grove','hinche','healing-silver-root','saraswati-reed','ghost-mangrove','iron-root-mangrove','golden-sun-barley','wayside-knotgrass','bethua'];
  const faunaIds=['desert-fox','desert-jerboa-rat','sand-skink','gedrosian-sand-grouse','gedrosian-spiny-tailed-lizard','desert-falcon','desert-horned-owl','highland-ibex','river-otter','monsoon-crane','delta-kingfisher','shell-turtle','sacred-stepwell-koi','deep-river-bronze','tethyan-blue-crayfish','saraswati-reed-warbler','marsh-dwelling-terrapin','delta-fiddler-crab','tethys-pelican','saraswati-delta-heron','estuary-archer-fish','zebu'];
  const ids=new Set([...floraIds,...faunaIds]);
  return pool.filter(s=>ids.has(s.id) && !(tile.y<45 && s.id.includes('mangrove')));
}
