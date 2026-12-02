import { RANGE_GATES, type RangeId } from '../content/archeryGround';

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
export type TargetId = typeof targets[number]['id'];

export type RangeArt = { key: string; frame?: number };
export type GroundArt = RangeArt | { biome: 'plains' | 'wetland' | 'settlement' | 'coast' };
type Scenery = GroundPoint & {
  art: RangeArt | { plant: 'reeds-wetland' | 'saltgrass-coast'; variant: number }; width: number; solid?: Box;
};
type Target = Position & { id: TargetId; name: string };
type Station = GroundPoint & { id: string; name: string };
export interface RangeLayout {
  id: RangeId;
  map: string;
  title: string;
  tile: number;
  width: number;
  depth: number;
  gate: { row: number; columns: readonly number[] };
  bounds: { min: GroundPoint; max: GroundPoint };
  spawns: { varuna: GroundPoint; mithra: GroundPoint; instructor: GroundPoint; trainees: readonly GroundPoint[] };
  targets: readonly Target[];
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
    boundary: 'brick' | 'timber';
    paving?: RangeArt & { patches: readonly { firstColumn: number; lastColumn: number; firstRow: number; lastRow: number }[] };
    cover: RangeArt | { fence: true };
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
  id: 'harappa', map: RANGE_GATES.harappa.map, title: 'Archery Ground',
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
  id: 'lothal', map: RANGE_GATES.lothal.map, title: 'Lothal Archery Ground',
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

export const ARCHERY_RANGES: Readonly<Record<RangeId, RangeLayout>> = { harappa: HARAPPA_RANGE, lothal: LOTHAL_RANGE };
