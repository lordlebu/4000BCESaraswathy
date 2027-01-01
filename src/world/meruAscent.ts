import type { FieldMap, PointOfInterest } from '../content/places';
import type { FieldMapWorld } from './fieldMap';
import { generateWorld } from './generate';
import type { Point } from './types';

import { ascentSites, onSlope, section, lake, forkDistance } from './ascentGround';
export * from './ascentGround';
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
    const wet = lake(tile) || forkDistance(x, y) < .5;
    tile.ford = wet;
    tile.biome = !onSlope(tile) ? 'mountains' : wet ? 'river' :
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
