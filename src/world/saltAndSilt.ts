import { BASIN } from './habitat';
import { placeName, riverName } from './names';
import type { FieldMap, PointOfInterest } from '../content/places';
import { band } from './classify';
import type { FieldMapWorld } from './fieldMap';
import { isWalkable } from './generate';
import { generateFromProfile, type MapProfile } from './mapProfile';
import { pointKey, routeDistances } from './pathfind';
import { tileHash } from './rng';
import type { BiomeId, Point, Tile, World } from './types';

export type ReviewSize = 'compact' | 'expanded';
export const DELTA = 'field_map_lothal';
export { BASIN };

// Approved dimensions and corresponding anchors. Alternative sizes are survey fixtures only.
export const approvedSizes = { [DELTA]: 'expanded', [BASIN]: 'compact' } as const;

export function saltProfile(id: string, size: ReviewSize): MapProfile {
  if (id !== DELTA && id !== BASIN) throw new Error('Unknown coastal profile');
  const wet = id === DELTA;
  const width = size === 'expanded' ? 64 : 48;
  const height = wet ? 48 : width;
  const positions: Record<string, [number, number]> = wet ? {
    lothal_camp: [19, 21], kavik_tower: [24, 14], silted_granary: [12, 14],
    drowned_dockyard: [26, 36], marsh_shrine: [8, 29], eastern_field: [36, 21]
  } : {
    tide_market: [22, 23], gate_court: [17, 17], drowned_seawall: [34, 31],
    bone_midden: [33, 19], salt_orchard: [38, 12], watch_stair: [12, 12],
    glass_scar: [27, 27], caravan_camp: [10, 28], black_pavement: [15, 24],
    fang_bed: [9, 19], scale_shore: [21, 34], second_gate: [43, 37]
  };
  const anchors: Record<string, Point> = {};
  for (const [name, [x, y]] of Object.entries(positions)) {
    anchors['poi_' + name] = { x: x + (width - 48) / 2, y: y + (height - 48) / 2 };
  }
  return { id, generation: 1, width, height, anchors, palette: wet ? 'silt' : 'salt' };
}

function delta(x: number, y: number, ripple: number): BiomeId {
  const shore = 37 + 2 * Math.sin(x / 5);
  const trunk = 30 + 1.6 * Math.sin(y / 4);
  const fork = 30 - Math.max(0, y - 22) * .81 + Math.sin(y / 3);
  if (y > shore + 2) return 'sea';
  if (Math.abs(x - trunk) < 1.6 || (y >= 22 && Math.abs(x - fork) < 1.25)
    || (y >= 24 && Math.abs(x - 30 - (y - 24) * .87) < 1.3)) return 'river';
  if (y >= shore || Math.hypot(x - 26, y - 36) < 2.5) return 'coast';
  if (Math.hypot((x - 19) / 6, (y - 21) / 5) < 1 ||
    Math.hypot(x - 24, y - 14) < 3 || Math.hypot(x - 12, y - 14) < 2.5) return 'settlement';
  const upland = y + 2 * Math.sin(x / 4) + ripple;
  if (upland < 4) return 'hills';
  if (upland < 8 || Math.abs(x - 1 - 2 * Math.cos(y / 4)) < 2 + ripple || Math.abs(x - 46) < 2 + ripple) return 'forest';
  if (Math.abs(x - trunk) < 3 || Math.hypot((x - 16) / 8, (y - 10) / 3) < 1) return 'plains';
  return 'wetland';
}

function base(fieldMap: FieldMap, seed: string, profile: MapProfile, pois: PointOfInterest[]): FieldMapWorld {
  const { width, height, anchors } = profile;
  const wet = fieldMap.id === DELTA;
  const phase = tileHash(seed, 0, 0, 'coast:fringe') % 628 / 100;
  const tiles = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x): Tile => {
    const ripple = Math.sin(x * .7 + phase) * .65 + Math.cos(y * .6 - phase) * .55;
    const biome = (wet ? delta : basin)(x - (width - 48) / 2, y - (height - 48) / 2, ripple);
    const fang = anchors.poi_fang_bed;
    const high = biome === 'hills' || (fang && Math.hypot(x - fang.x, y - fang.y) < 2.6);
    return { x, y, biome, elevation: high ? .74 : .45, moisture: 0, riverBias: 0, temperature: 0 };
  }));
  const start = { ...anchors[wet ? 'poi_lothal_camp' : 'poi_tide_market']! };
  const marker = { x: width / 2 + (wet ? -14 : 5), y: height / 2 + (wet ? 8 : 17) };
  const terrain = wet ? 'wetland' : 'desert';
  tiles[marker.y]![marker.x]!.biome = 'landmark';
  const path = tiles.flat().filter(t => t.biome === 'river').map(({ x, y }) => ({ x, y }));
  const world: World = {
    tiles, seed, width, height, start, camp: null, rivers: [{ name: riverName(seed, path[0]!), path }],
    settlement: { ...start, name: placeName(seed, 'settlement', start) },
    landmark: { ...marker, terrain, name: placeName(seed, 'landmark', marker) }
  };
  return { world, fieldMap, unplaced: [], placed: pois.map(poi => ({ poi, at: { ...anchors[poi.id]! } })) };
}

function valid({ world, placed }: FieldMapWorld): boolean {
  const { tiles, width, height, start } = world;
  const walk = routeDistances(tiles, width, height, start, isWalkable);
  const roads = routeDistances(tiles, width, height, start, t => !!(t.road || t.bridge || t.ford));
  if (tiles.some(row => row.some(t => (t.road || t.bridge || t.ford) &&
    (!roads.has(pointKey(t)) || !isWalkable(t))))) return false;
  return placed.every(({ poi, at }) => {
    const t = tiles[at.y]?.[at.x];
    return t && walk.has(pointKey(at)) && poi.terrain.includes(t.biome)
      && (poi.stands === 'either' || (poi.stands === 'high') === (band(t.elevation) > 0));
  });
}

export function buildSaltMap(map: FieldMap, seed: string, pois: PointOfInterest[], size: ReviewSize,
  connect: (built: FieldMapWorld) => void): FieldMapWorld {
  const profile = saltProfile(map.id, size);
  const built = generateFromProfile(profile, p => base(map, seed, p, pois), [
    b => { connect(b); return true; }, valid
  ]);
  if (!built) throw new Error('Invalid coastal layout: ' + map.id + ' ' + seed);
  // Keep the free-walk opening on the settlement road, clear of the camp or market's
  // automatic Talk panel. Explicit arrivals still land on the original POI.
  const { start, settlement } = built.world;
  start.x += 2;
  if (settlement) settlement.x = start.x;
  return built;
}

function basin(x: number, y: number, ripple: number): BiomeId {
  // A curved scarp backs the basalt shelf. The old strand drops into the salt pan.
  const shelf = Math.hypot((x - 17) / 13, (y - 21) / 14);
  if (Math.hypot(x - 12, y - 12) < 3.2) return 'hills';
  if (Math.hypot(x - 17, y - 17) < 3.6 || Math.hypot(x - 22, y - 23) < 4.1) return 'settlement';
  if (Math.hypot(x - 10, y - 28) < 3.5) return 'plains';
  if (Math.abs(x - y) < 1.2 && x >= 25 && x < 31) return 'desert';
  if (Math.hypot(x - 43, y - 37) < 2.3 || Math.hypot(x - 21, y - 34) < 2.5) return 'lava_field';
  if (shelf < .92) return 'lava_field';
  if (x > 14 && y >= 24 && shelf < 1.45) return 'coast';
  if (Math.abs(x - 38 - 2 * Math.sin(y / 5)) < 1.1 && y > 17 && y < 43) return 'river';
  if (x < 2 + ripple + 2 * Math.cos(y / 4) || y < 5 + ripple + 2 * Math.sin(x / 4)) return 'hills';
  if (y > 37 + 2 * Math.sin(x / 4) + ripple && x < 19 + ripple) return 'plains';
  return 'desert';
}
