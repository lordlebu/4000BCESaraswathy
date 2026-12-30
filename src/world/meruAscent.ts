import type { FieldMap, PointOfInterest } from '../content/places';
import type { FieldMapWorld } from './fieldMap';
import { generateWorld } from './generate';
import type { Point } from './types';

export const ascentSites = {
  woodland: { x: 17, y: 65 }, halt: { x: 23, y: 58 }, alpine: { x: 12, y: 45 },
  ridge: { x: 21, y: 33 }, high_cave: { x: 13, y: 22 }, threshold: { x: 18, y: 15 },
  lake: { x: 15, y: 9 }, terrace: { x: 24, y: 6 }
} as const;

// Cross-sections of the same drainage. Pinches can be walked back down in any state.
const sections = [
  [2, 21, 4], [7, 19, 13], [11, 18, 10], [15, 18, 2], [18, 16, 1],
  [22, 13, 7], [26, 15, 2], [32, 21, 9], [38, 16, 1], [45, 12, 10],
  [51, 16, 2], [58, 22, 11], [63, 18, 12], [67, 16, 5]
] as const;
export function section(y: number) {
  const i = sections.findIndex(row => row[0] >= y);
  const [a, x, w] = sections[Math.max(0, i - 1)]!;
  const [b, end, width] = sections[Math.max(0, i)]!;
  const t = b === a ? 0 : (y - a) / (b - a);
  return { centre: Math.round(x + (end - x) * t), radius: w + (width - w) * t };
}
export const lakeRadius = (x: number, y: number) => ((x - 12) / 3.5) ** 2 + ((y - 7) / 2.5) ** 2;
export const lake = ({ x, y }: Point) => lakeRadius(x, y) < 1;

export function onSlope({ x, y }: Point) {
  if (y < 2 || y > 67) return false;
  const { centre, radius } = section(y);
  return Math.abs(x - centre) <= radius + .78 * Math.sin(x * .87 + y) && !lake({ x, y });
}

export function buildAscent(fieldMap: FieldMap, seed: string, places: readonly PointOfInterest[]): FieldMapWorld {
  const world = generateWorld({ seed, width: 36, height: 70, relief: fieldMap.relief, palette: fieldMap.seedBiomes });
  const anchors = new Map<string, Point>(Object.entries(ascentSites).map(([id, at]) => ['poi_meru_' + id, at]));
  const placed = places.map(poi => {
    const at = anchors.get(poi.id);
    if (!at || !onSlope(at)) throw new Error('Missing Meru approach: ' + poi.id);
    return { poi, at: { ...at } };
  });
  world.start = { ...ascentSites.woodland };
  world.settlement = null;
  world.rivers = [];
  world.landmark = { ...world.landmark, ...ascentSites.halt, terrain: 'forest' };
  for (const row of world.tiles) for (const tile of row) {
    const { x, y } = tile;
    delete tile.road;
    tile.biome = lake(tile) ? 'river' : !onSlope(tile) ? 'mountains' :
      y < 16 ? 'plains' : y < 39 ? 'snow' : y < 52 ? 'hills' : 'forest';
    tile.elevation = tile.biome === 'mountains' ? .98 : y < 16 || y >= 52 ? .58 : y < 39 ? .88 : .73;
    if (onSlope(tile) && y >= 6 && y <= 65) {
      const here = section(y).centre, prev = section(y + 1).centre;
      if ((x >= Math.min(here, prev) && x <= Math.max(here, prev)) ||
        (y === 6 && x >= here && x <= 24) || (y === 9 && x >= 15 && x <= here) ||
        (y === 58 && x === 23)) tile.road = true;
    }
  }
  return { fieldMap, world, placed, unplaced: [] };
}
