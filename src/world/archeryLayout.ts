import { RANGE_GATES, type RangeId } from '../content/archeryGround';
import type { GeneratedCulture } from '../content/npcAppearance';
import type { BiomeId } from './types';

export interface GroundPoint { x: number; d: number }
export interface Position extends GroundPoint { z: number }
export interface Box { min: Position; max: Position }

export const box = (at: GroundPoint, halfX: number, halfD: number, bottom: number, top: number): Box => ({
  min: { x: at.x - halfX, d: at.d - halfD, z: bottom },
  max: { x: at.x + halfX, d: at.d + halfD, z: top }
});

const tile = 32;
const width = 18 * tile;
const depth = 14 * tile;
const inset = tile + 9;
const targets = [
  { id: 'north', name: 'North target', x: 288, d: 80, z: 24 },
  { id: 'south', name: 'South target', x: 288, d: 384, z: 24 },
  { id: 'west', name: 'West target', x: 80, d: 256, z: 24 },
  { id: 'east', name: 'East target', x: 496, d: 256, z: 24 }
] as const;
export type TargetId = string;

export type RangeArt = { key: string; frame?: number };
export type GroundArt = RangeArt | { biome: BiomeId };
export type SceneryArt = RangeArt | { plant: 'reeds-wetland' | 'saltgrass-coast'; variant: number }
  | { feature: 'bamboo' | 'pine' | 'boulder' | 'log' | 'driftwood'; variant?: number }
  | { decor: 'desert-stone' | 'dry-brush' | 'pebbles' | 'scree' | 'leaf-litter'; variant: number }
  | { fence: true };
type Scenery = GroundPoint & {
  art: SceneryArt; width: number; solid?: Box;
};
type Target = Position & { id: TargetId; name: string };
type Station = GroundPoint & { id: string; name: string };
export interface RangeLayout {
  id: RangeId;
  map: string;
  region: string;
  poi: string;
  title: string;
  roster: { culture: GeneratedCulture; wardrobe: string };
  tile: number;
  width: number;
  depth: number;
  gate: { row: number; columns: readonly number[] };
  bounds: { min: GroundPoint; max: GroundPoint };
  spawns: { varuna: GroundPoint; mithra: GroundPoint; instructor: GroundPoint; trainees: readonly GroundPoint[] };
  targets: readonly Target[];
  defaultTarget: TargetId;
  traineeTargets: readonly [TargetId, TargetId];
  targetFootprints: readonly Box[];
  rack: GroundPoint & { radius: number };
  cover: Box;
  scenery: readonly Scenery[];
  stations: readonly Station[];
  coverLabel: string;
  solids: readonly { bounds: Box; depth: number; kind: 'cover' | 'scenery' }[];
  art: {
    background: number;
    outside: GroundArt;
    border: GroundArt;
    floor: GroundArt;
    groundPatches?: readonly { columns: readonly number[]; row: number; ground: GroundArt }[];
    boundary?: 'brick' | 'timber';
    paving?: RangeArt & { patches: readonly { firstColumn: number; lastColumn: number; firstRow: number; lastRow: number }[] };
    cover: SceneryArt;
    target: RangeArt;
    rack: RangeArt;
  };
}
const house = (x: number, d: number, frame: number): Scenery =>
  ({ x, d, art: { key: 'twins-houses-detail', frame }, width: 55, solid: box({ x, d: d - 9 }, 20, 9, 0, 48) });
const neem = (x: number, d: number, width: number): Scenery =>
  ({ x, d, art: { key: 'twins-courtyard', frame: 0 }, width, solid: box({ x, d: d - 7 }, 8, 7, 0, 40) });
const scenery: readonly Scenery[] = [
  house(72, 41, 0), house(136, 38, 2), house(430, 38, 1), house(498, 40, 3), house(73, 462, 1), house(506, 460, 0),
  neem(174, 50, 65), neem(563, 80, 68),
  ...[[26, 142, 0], [32, 345, 1], [538, 162, 0], [550, 349, 1], [225, 34, 0], [175, 444, 0], [418, 446, 0]]
    .map(([x, d, frame]): Scenery => ({ x: x!, d: d!, art: { key: 'twins-shrubs', frame: frame! }, width: 37 })),
  { x: 248, d: 438, art: { key: 'twins-covered-lamp', frame: 0 }, width: 16 },
  { x: 328, d: 438, art: { key: 'twins-covered-lamp', frame: 0 }, width: 16 }
];
const rack = { x: 376, d: 344, radius: 34 };
const cover: Box = { min: { x: 350, d: 181, z: 0 }, max: { x: 386, d: 206, z: 26 } };

const equipmentArt = { target: { key: 'range-target' }, rack: { key: 'range-rack' } };
const harappanRoster = { culture: 'harappan', wardrobe: 'traveller-carrier' } as const;
const maruRoster = { culture: 'maru', wardrobe: 'traveller-nomad' } as const;
const fixtures = (targets: readonly Target[], rack: GroundPoint, cover: Box, scenery: readonly Scenery[]) => ({
  targetFootprints: targets.map(target => box(target, 10, 3, 0, 0)),
  solids: [
    { bounds: cover, depth: cover.max.d, kind: 'cover' as const },
    { bounds: box(rack, 16, 7, 0, 18), depth: rack.d, kind: 'scenery' as const },
    ...scenery.flatMap(prop => prop.solid
      ? [{ bounds: prop.solid, depth: prop.d, kind: 'scenery' as const }] : [])
  ]
});

export const HARAPPA_RANGE = {
  id: 'harappa', ...RANGE_GATES.harappa, title: 'Archery Ground',
  roster: harappanRoster, defaultTarget: 'east', traineeTargets: ['west', 'east'],
  coverLabel: 'low brick cover',
  gate: { row: 13, columns: [8, 9] },
  art: {
    background: 0x8f9365, outside: { key: 'twins-ground', frame: 9 },
    border: { key: 'twins-ground', frame: 8 }, floor: { key: 'twins-ground', frame: 28 },
    boundary: 'brick', paving: { key: 'twins-surfaces', frame: 0, patches: [
      { firstColumn: 7, lastColumn: 10, firstRow: 5, lastRow: 8 },
      { firstColumn: 7, lastColumn: 10, firstRow: 10, lastRow: 13 }
    ] },
    cover: { key: 'twins-surfaces', frame: 1 }, ...equipmentArt
  },
  tile, width, depth, targets, rack, cover, scenery,
  ...fixtures(targets, rack, cover, scenery),
  bounds: { min: { x: inset, d: inset }, max: { x: width - inset, d: depth - inset } },
  spawns: {
    varuna: { x: 288, d: 256 }, mithra: { x: 224, d: 304 },
    instructor: { x: 360, d: 115 }, trainees: [{ x: 132, d: 172 }, { x: 442, d: 324 }]
  },
  stations: [
    { id: 'west', name: 'West practice space', x: 166, d: 226 },
    { id: 'east', name: 'East practice space', x: 455, d: 194 },
    { id: 'entrance', name: 'South gate', x: 227, d: 389 }
  ]
} satisfies RangeLayout;


const plants: readonly Scenery[] = [
  ...[[44, 116], [68, 140], [480, 104], [494, 184], [35, 245], [490, 322], [75, 380], [449, 398]]
    .map(([x, d], index): Scenery => ({ x: x!, d: d!, art: { plant: 'reeds-wetland', variant: index % 3 }, width: 36 })),
  ...[[124, 44], [194, 47], [337, 47], [415, 57], [148, 393], [381, 402]]
    .map(([x, d], index): Scenery => ({ x: x!, d: d!, art: { plant: 'saltgrass-coast', variant: index % 3 }, width: 36 }))
];
const lothalTargets = [
  { id: 'north', name: 'North reed target', x: 256, d: 87, z: 24 },
  { id: 'south', name: 'South reed target', x: 256, d: 330, z: 24 },
  { id: 'west', name: 'West reed target', x: 79, d: 200, z: 24 },
  { id: 'east', name: 'East reed target', x: 435, d: 200, z: 24 }
] as const satisfies readonly Target[];
const lothalRack = { x: 340, d: 291, radius: 34 };
const lothalCover = box({ x: 334, d: 157 }, 19, 8, 0, 16);

export const LOTHAL_RANGE = {
  id: 'lothal', ...RANGE_GATES.lothal, title: 'Lothal Archery Ground',
  roster: harappanRoster, defaultTarget: 'east', traineeTargets: ['west', 'east'],
  coverLabel: 'low timber screen',
  tile, width: tile * 16, depth: tile * 13, gate: { row: 12, columns: [7, 8] },
  bounds: { min: { x: inset, d: inset }, max: { x: tile * 16 - inset, d: tile * 13 - inset } },
  art: {
    background: 0x74895c, outside: { biome: 'wetland' }, border: { biome: 'plains' },
    floor: { biome: 'settlement' }, boundary: 'timber', cover: { fence: true }, ...equipmentArt,
    groundPatches: [
      { row: 1, columns: [1, 2, 3, 14], ground: { biome: 'plains' } },
      { row: 2, columns: [1, 2, 14], ground: { biome: 'plains' } },
      { row: 3, columns: [1, 14], ground: { biome: 'plains' } },
      { row: 4, columns: [14], ground: { biome: 'wetland' } },
      { row: 5, columns: [14], ground: { biome: 'plains' } },
      { row: 8, columns: [1], ground: { biome: 'plains' } },
      { row: 9, columns: [1, 2], ground: { biome: 'plains' } },
      { row: 10, columns: [1, 2, 13, 14], ground: { biome: 'plains' } },
      { row: 11, columns: [1, 2, 3, 12, 13, 14], ground: { biome: 'plains' } }
    ]
  },
  spawns: {
    varuna: { x: 256, d: 239 }, mithra: { x: 208, d: 275 },
    instructor: { x: 373, d: 101 }, trainees: [{ x: 125, d: 143 }, { x: 396, d: 260 }]
  },
  targets: lothalTargets, rack: lothalRack, cover: lothalCover, scenery: plants,
  ...fixtures(lothalTargets, lothalRack, lothalCover, plants),
  stations: [
    { id: 'west', name: 'West bank', x: 146, d: 189 },
    { id: 'east', name: 'East bank', x: 405, d: 157 },
    { id: 'entrance', name: 'South gate', x: 214, d: 351 }
  ]
} satisfies RangeLayout;

const dimensions = (columns: number, rows: number) => ({
  tile, width: tile * columns, depth: tile * rows,
  bounds: { min: { x: inset, d: inset }, max: { x: tile * columns - inset, d: tile * rows - inset } }
});

const solid = (x: number, d: number, width: number, art: SceneryArt, halfX: number, halfD: number, height: number): Scenery =>
  ({ x, d, width, art, solid: box({ x, d: d - halfD }, halfX, halfD, 0, height) });
const yurt = (x: number, d: number, frame: 4 | 5): Scenery =>
  solid(x, d, 69, { key: 'huts', frame }, 23, 13, 37);
const groundDetails = (decor: Extract<SceneryArt, { decor: string }>['decor'], width: number,
  spots: readonly (readonly [number, number])[]): Scenery[] => spots.map(([x, d], index) => ({
    x, d, width, art: { decor, variant: index % 3 }
  }));

const dwarkaTargets = [
  { id: 'ridge', name: 'Ridge target', x: 313, d: 73, z: 24 },
  { id: 'roadside', name: 'Roadside target', x: 77, d: 121, z: 24 },
  { id: 'sandbank', name: 'Sandbank target', x: 501, d: 103, z: 24 }
];
const dwarkaRack = { x: 352, d: 281, radius: 34 };
const dwarkaCover = box({ x: 386, d: 218 }, 24, 9, 0, 16);
const dwarkaScenery = [
  solid(148, 83, 96, { key: 'range-parked-wagon' }, 36, 13, 35),
  solid(211, 63, 34, { fence: true }, 14, 3, 12),
  solid(246, 63, 34, { fence: true }, 14, 3, 12),
  solid(438, 69, 34, { fence: true }, 14, 3, 12),
  ...groundDetails('dry-brush', 37, [[40, 87], [67, 186], [117, 263], [162, 310], [461, 290], [524, 234], [547, 160], [468, 42]]),
  ...groundDetails('desert-stone', 28, [[93, 67], [128, 126], [209, 101], [385, 68], [490, 165], [475, 271], [216, 299], [54, 262]])
];
const DWARKA_RANGE = {
  id: 'dwarka', ...RANGE_GATES.dwarka, title: 'North Dwarka Archery Ground', ...dimensions(18, 11),
  roster: { culture: 'kia', wardrobe: 'traveller-carrier' }, defaultTarget: 'ridge', traineeTargets: ['roadside', 'sandbank'],
  coverLabel: 'low timber screen', gate: { row: 10, columns: [8, 9] },
  art: {
    background: 0xc6a273, outside: { biome: 'desert' }, border: { biome: 'desert' }, floor: { biome: 'desert' },
    cover: { fence: true }, ...equipmentArt,
    groundPatches: [
      { row: 1, columns: [1, 2, 3, 15, 16], ground: { biome: 'plains' } },
      { row: 2, columns: [1, 2, 16], ground: { biome: 'plains' } },
      { row: 7, columns: [1, 16], ground: { biome: 'plains' } },
      { row: 8, columns: [1, 2, 3, 14, 15, 16], ground: { biome: 'plains' } },
      { row: 9, columns: [1, 2, 3, 4, 13, 14, 15, 16], ground: { biome: 'plains' } }
    ]
  },
  spawns: { varuna: { x: 288, d: 209 }, mithra: { x: 249, d: 253 },
    instructor: { x: 463, d: 242 }, trainees: [{ x: 134, d: 192 }, { x: 445, d: 154 }] },
  targets: dwarkaTargets, rack: dwarkaRack, cover: dwarkaCover, scenery: dwarkaScenery,
  ...fixtures(dwarkaTargets, dwarkaRack, dwarkaCover, dwarkaScenery),
  stations: [{ id: 'road', name: 'Roadside mark', x: 145, d: 233 }, { id: 'ridge', name: 'Ridge mark', x: 411, d: 130 },
    { id: 'entrance', name: 'Camp path', x: 279, d: 302 }]
} satisfies RangeLayout;

const narmadaTargets = [
  { id: 'glade', name: 'Glade target', x: 249, d: 105, z: 24 },
  { id: 'shade', name: 'Shaded target', x: 82, d: 146, z: 24 },
  { id: 'hurdle', name: 'Hurdle target', x: 401, d: 151, z: 24 }
];
const narmadaRack = { x: 301, d: 356, radius: 34 };
const narmadaCover = box({ x: 318, d: 224 }, 25, 11, 0, 16);
const narmadaScenery = [
  yurt(124, 94, 4), yurt(347, 101, 5),
  solid(50, 112, 71, { feature: 'pine' }, 9, 7, 52),
  solid(84, 230, 90, { feature: 'bamboo' }, 13, 8, 48),
  solid(55, 331, 79, { feature: 'pine', variant: 1 }, 12, 7, 52),
  solid(417, 94, 83, { feature: 'bamboo', variant: 1 }, 13, 8, 48),
  solid(440, 274, 101, { feature: 'pine', variant: 1 }, 14, 8, 54),
  solid(405, 341, 55, { feature: 'boulder' }, 16, 8, 19),
  solid(109, 321, 47, { feature: 'boulder' }, 14, 7, 18),
  solid(207, 69, 34, { fence: true }, 14, 3, 12),
  solid(279, 70, 34, { fence: true }, 14, 3, 12),
  ...groundDetails('leaf-litter', 36, [[88, 102], [153, 128], [64, 196], [102, 244], [143, 315], [69, 373], [361, 116], [416, 197], [430, 313], [395, 380]])
];
const NARMADA_RANGE = {
  id: 'narmada', ...RANGE_GATES.narmada, title: 'Narmada Archery Ground', ...dimensions(15, 14),
  roster: maruRoster, defaultTarget: 'glade', traineeTargets: ['shade', 'hurdle'],
  coverLabel: 'fallen log', gate: { row: 13, columns: [6, 7] },
  art: {
    background: 0x65724a, outside: { biome: 'forest' }, border: { biome: 'forest' }, floor: { biome: 'plains' },
    cover: { feature: 'log' }, ...equipmentArt,
    groundPatches: [
      { row: 1, columns: [1, 2, 3, 4, 10, 11, 12, 13], ground: { biome: 'forest' } },
      { row: 2, columns: [1, 2, 3, 11, 12, 13], ground: { biome: 'forest' } },
      { row: 3, columns: [1, 13], ground: { biome: 'forest' } },
      { row: 6, columns: [1, 2, 13], ground: { biome: 'forest' } },
      { row: 7, columns: [1, 2, 13], ground: { biome: 'forest' } },
      { row: 9, columns: [1, 12, 13], ground: { biome: 'forest' } },
      { row: 10, columns: [1, 2, 3, 11, 12, 13], ground: { biome: 'hills' } },
      { row: 11, columns: [1, 2, 3, 4, 10, 11, 12, 13], ground: { biome: 'forest' } },
      { row: 12, columns: [1, 2, 3, 4, 5, 9, 10, 11, 12, 13], ground: { biome: 'forest' } }
    ]
  },
  spawns: { varuna: { x: 245, d: 263 }, mithra: { x: 194, d: 298 },
    instructor: { x: 372, d: 276 }, trainees: [{ x: 147, d: 181 }, { x: 335, d: 157 }] },
  targets: narmadaTargets, rack: narmadaRack, cover: narmadaCover, scenery: narmadaScenery,
  ...fixtures(narmadaTargets, narmadaRack, narmadaCover, narmadaScenery),
  stations: [{ id: 'canopy', name: 'Canopy mark', x: 132, d: 233 }, { id: 'glade', name: 'Glade mark', x: 370, d: 199 },
    { id: 'entrance', name: 'Woodland path', x: 212, d: 391 }]
} satisfies RangeLayout;

const aravaliTargets = [
  { id: 'rise', name: 'Rise target', x: 369, d: 85, z: 24 },
  { id: 'ford', name: 'Ford target', x: 101, d: 132, z: 24 },
  { id: 'shingle', name: 'Shingle target', x: 463, d: 146, z: 24 }
];
const aravaliRack = { x: 311, d: 305, radius: 34 };
const aravaliCover = box({ x: 347, d: 247 }, 25, 11, 0, 16);
const aravaliScenery = [
  yurt(485, 309, 5), yurt(110, 285, 4),
  solid(116, 69, 77, { feature: 'boulder' }, 22, 9, 23),
  solid(164, 81, 54, { feature: 'boulder' }, 16, 8, 18),
  solid(455, 84, 75, { feature: 'boulder' }, 21, 10, 23),
  solid(490, 100, 51, { feature: 'boulder' }, 15, 7, 18),
  solid(61, 218, 61, { feature: 'boulder' }, 17, 8, 20),
  solid(423, 299, 55, { feature: 'boulder' }, 15, 8, 20),
  ...groundDetails('scree', 41, [[72, 85], [200, 94], [226, 69], [316, 66], [401, 85], [500, 164], [462, 212], [78, 266], [157, 290]]),
  ...groundDetails('pebbles', 29, [[74, 326], [151, 321], [197, 348], [327, 352], [376, 321], [446, 345], [501, 340]])
];
const ARAVALI_RANGE = {
  id: 'aravali', ...RANGE_GATES.aravali, title: 'Aravali Archery Ground', ...dimensions(17, 12),
  roster: maruRoster, defaultTarget: 'rise', traineeTargets: ['ford', 'shingle'],
  coverLabel: 'driftwood screen', gate: { row: 11, columns: [6, 7] },
  art: {
    background: 0x97957a, outside: { biome: 'hills' }, border: { biome: 'hills' }, floor: { biome: 'hills' },
    cover: { feature: 'driftwood' }, ...equipmentArt,
    groundPatches: [
      { row: 2, columns: [7, 8, 9, 10], ground: { biome: 'plains' } },
      { row: 3, columns: [5, 6, 7, 8, 9, 10, 11], ground: { biome: 'plains' } },
      { row: 4, columns: [4, 5, 6, 7, 8, 9, 10, 11, 12], ground: { biome: 'plains' } },
      { row: 5, columns: [4, 5, 6, 7, 8, 9, 10, 11], ground: { biome: 'plains' } },
      { row: 6, columns: [5, 6, 7, 8, 9, 10], ground: { biome: 'plains' } },
      { row: 7, columns: [5, 6, 7, 8, 9], ground: { biome: 'plains' } },
      { row: 8, columns: [1, 2, 3, 14, 15], ground: { biome: 'coast' } },
      { row: 9, columns: [1, 2, 3, 4, 5, 12, 13, 14, 15], ground: { biome: 'coast' } },
      { row: 10, columns: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], ground: { biome: 'coast' } }
    ]
  },
  spawns: { varuna: { x: 281, d: 214 }, mithra: { x: 229, d: 248 },
    instructor: { x: 446, d: 230 }, trainees: [{ x: 148, d: 174 }, { x: 381, d: 156 }] },
  targets: aravaliTargets, rack: aravaliRack, cover: aravaliCover, scenery: aravaliScenery,
  ...fixtures(aravaliTargets, aravaliRack, aravaliCover, aravaliScenery),
  stations: [{ id: 'ford', name: 'Ford mark', x: 169, d: 229 }, { id: 'rise', name: 'Rise mark', x: 401, d: 119 },
    { id: 'entrance', name: 'Ford path', x: 220, d: 331 }]
} satisfies RangeLayout;

export const ARCHERY_RANGES: Readonly<Record<RangeId, RangeLayout>> = {
  harappa: HARAPPA_RANGE, lothal: LOTHAL_RANGE, dwarka: DWARKA_RANGE, narmada: NARMADA_RANGE, aravali: ARAVALI_RANGE
};
