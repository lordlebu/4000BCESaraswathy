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

type Scenery = GroundPoint & {
  art: 'houses' | 'neem' | 'shrubs' | 'lamp'; frame: number; width: number; solid?: Box;
};
const house = (x: number, d: number, frame: number): Scenery =>
  ({ x, d, art: 'houses', frame, width: 55, solid: box({ x, d: d - 9 }, 20, 9, 0, 48) });
const neem = (x: number, d: number, width: number): Scenery =>
  ({ x, d, art: 'neem', frame: 0, width, solid: box({ x, d: d - 7 }, 8, 7, 0, 40) });
const scenery: readonly Scenery[] = [
  house(72, 41, 0), house(136, 38, 2), house(430, 38, 1), house(498, 40, 3), house(73, 462, 1), house(506, 460, 0),
  neem(174, 50, 65), neem(563, 80, 68),
  ...[[26, 142, 0], [32, 345, 1], [538, 162, 0], [550, 349, 1], [225, 34, 0], [175, 444, 0], [418, 446, 0]]
    .map(([x, d, frame]): Scenery => ({ x: x!, d: d!, art: 'shrubs', frame: frame!, width: 37 })),
  { x: 248, d: 438, art: 'lamp', frame: 0, width: 16 },
  { x: 328, d: 438, art: 'lamp', frame: 0, width: 16 }
];
const rack = { x: 376, d: 344, radius: 34 };
const cover: Box = { min: { x: 350, d: 181, z: 0 }, max: { x: 386, d: 206, z: 26 } };

export const HARAPPA_RANGE = {
  tile, width, depth, targets, rack, cover, scenery,
  targetFootprints: targets.map(target => box(target, 10, 3, 0, 0)),
  bounds: { min: { x: inset, d: inset }, max: { x: width - inset, d: depth - inset } },
  spawns: {
    varuna: { x: 288, d: 256 }, mithra: { x: 224, d: 304 },
    instructor: { x: 360, d: 115 }, trainees: [{ x: 132, d: 172 }, { x: 442, d: 324 }]
  },
  stations: [
    { id: 'west', name: 'West practice space', x: 166, d: 226 },
    { id: 'east', name: 'East practice space', x: 455, d: 194 },
    { id: 'entrance', name: 'South gate', x: 227, d: 389 }
  ],
  solids: [
    { bounds: cover, depth: cover.max.d, kind: 'cover' as const },
    { bounds: box(rack, 16, 7, 0, 18), depth: rack.d, kind: 'scenery' as const },
    ...scenery.flatMap(prop => prop.solid
      ? [{ bounds: prop.solid, depth: prop.d, kind: 'scenery' as const }] : [])
  ]
};

export type RangeLayout = typeof HARAPPA_RANGE;
