import { MERU_BASE_AT as base, MERU_BASE_CAMP, MERU_MAP } from '../content/meru';
import type { FieldMap, PointOfInterest } from '../content/places';
import { campable } from '../content/encampments';
import { band, THRESHOLDS } from './classify';
import type { FieldMapWorld } from './fieldMap';
import { generateWorld, isWalkable } from './generate';
import { generateFromProfile, type MapProfile } from './mapProfile';
import { findPath, pointKey, routeDistances } from './pathfind';
import { crossingCost } from './routes';
import { stampCamp } from './tableland';
import { meruEdgeAllowed } from './meruTraversal';
import type { BiomeId, Point, World } from './types';

const lookout = { x: 24, y: 10 };
const westHabitat = { x: 9, y: 14 };
const eastHabitat = { x: 38, y: 15 };
const westClearing = { x: 13, y: 24 };
const eastClearing = { x: 35, y: 24 };

export const MERU_CLEARINGS = [westClearing, eastClearing] as const;
export const MERU_STATION_RESERVE = {
  west: 13, east: 24, north: 30, south: 34,
  approach: { x: 24, y: 29 }
} as const;

export function inMeruStationReserve({ x, y }: Point): boolean {
  const { west, east, north, south, approach } = MERU_STATION_RESERVE;
  return (x >= west && x <= east && y >= north && y <= south) || (x === approach.x && y === approach.y);
}

/** Keep an open, level site for a future station, including on existing review bakes. */
export function reserveMeruStation(world: World): boolean {
  let changed = false;
  for (const row of world.tiles) {
    for (const tile of row) {
      if (!inMeruStationReserve(tile) || (tile.biome === 'plains' && band(tile.elevation) === 0)) continue;
      tile.biome = 'plains';
      tile.elevation = THRESHOLDS.HILLS - .07;
      changed = true;
    }
  }
  return changed;
}

export function openMeruApproach(world: World) {
  for (let y = base.y - 2; y < base.y; y++) {
    const approach = atTile(world, { x: base.x, y });
    approach.biome = 'plains';
    approach.elevation = THRESHOLDS.HILLS - .07;
    approach.road = true;
  }
}

export const MERU_PROFILE = {
  id: MERU_MAP, generation: 1, width: 48, height: 36, palette: 'sage',
  anchors: {
    [MERU_BASE_CAMP]: base,
    poi_station_meru_foothills: {x:24,y:30},
    poi_meru_north_lookout: lookout,
    poi_meru_west_habitat: westHabitat,
    poi_meru_east_habitat: eastHabitat,
    poi_meru_west_clearing: westClearing,
    poi_meru_east_clearing: eastClearing
  }
} as const satisfies MapProfile;

const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const atTile = (world: World, { x, y }: Point) => world.tiles[y]![x]!;

/** One low, clear area on either side, with space for future tents and the full party. */
export function clearingGround(world: World, centre: Point) {
  return world.tiles.flat().filter(tile => Math.abs(tile.x - centre.x) <= 2 && Math.abs(tile.y - centre.y) <= 2);
}

function shapeFoothills(world: World): void {
  // Retain the generator's continuous noise. Rank it with a northern rise, so most low
  // ground collects near the approach rather than appearing as disconnected patches.
  const highToLow = world.tiles.flat().map(tile => {
    const rise = 1 - tile.y / (world.height - 1);
    const flank = Math.abs(tile.x - base.x) / base.x;
    return { tile, ridge: rise * .65 + flank * .19 + tile.elevation * .26 };
  }).sort((a, b) => b.ridge - a.ridge);
  const setGround = (tile: World['tiles'][number][number], biome: BiomeId) => {
    tile.biome = biome;
    tile.elevation = biome === 'mountains' ? THRESHOLDS.MOUNTAINS + .06
      : biome === 'hills' ? THRESHOLDS.HILLS + .07 : THRESHOLDS.HILLS - .07;
  };
  for (const [index, { tile }] of highToLow.entries()) {
    const rank = index / highToLow.length;
    setGround(tile, rank < .32 ? 'mountains' : rank < .82 ? 'hills' : 'plains');
  }
  const groves = highToLow.filter(p => p.tile.biome === 'hills' && p.tile.y >= 12)
    .sort((a, b) => b.tile.moisture - a.tile.moisture);
  for (const { tile } of groves.slice(0, Math.round(highToLow.length * .05))) setGround(tile, 'forest');

  for (const centre of [base, ...MERU_CLEARINGS]) {
    for (const tile of clearingGround(world, centre)) setGround(tile, 'plains');
  }
  for (const centre of [lookout, westHabitat, eastHabitat]) {
    for (const tile of world.tiles.flat()) {
      if (distance(tile, centre) <= 1) setGround(tile, 'hills');
    }
  }

  world.start = { ...base };
  world.settlement = null;
  world.rivers = [];
  // Keep the existing ordinary landmark walk on the low approach, apart from expedition POIs.
  world.landmark = { ...world.landmark, x: 25, y: 33, terrain: 'plains' };
  atTile(world, world.landmark).biome = 'landmark';
}

function linkFoothills({ world }: FieldMapWorld): boolean {
  for (const [side, habitat, clearing] of [[-1, westHabitat, westClearing], [1, eastHabitat, eastClearing]] as const) {
    const withinSide = (tile: World['tiles'][number][number]) => tile.y >= lookout.y && isWalkable(tile) &&
      ((tile.x - base.x) * side > 0 || distance(tile, base) === 0 || distance(tile, lookout) === 0);
    const nearClearing = { x: clearing.x - side * 3, y: clearing.y };
    const trail = [base, nearClearing, habitat, lookout];
    const clear = new Set(clearingGround(world, clearing).map(pointKey));
    for (const [index, to] of trail.slice(1).entries()) {
      const from = trail[index]!;
      const path = findPath(world.tiles, world.width, world.height, from, to,
        tile => withinSide(tile) && !clear.has(pointKey(tile)) &&
          tile.y >= Math.min(from.y, to.y) && tile.y <= Math.max(from.y, to.y), crossingCost);
      if (!path.length) return false;
      for (const point of [from, ...path]) atTile(world, point).road = true;
    }
  }
  stampCamp(world, base, tile => tile.biome === 'plains' && !tile.road && !inMeruStationReserve(tile));
  openMeruApproach(world);
  reserveMeruStation(world);
  return true;
}

function validateFoothills({ world, placed, unplaced }: FieldMapWorld): boolean {
  const roadReach = routeDistances(world.tiles, world.width, world.height, base,
    tile => tile.road === true, undefined, meruEdgeAllowed);
  return !unplaced.length &&
    placed.every(({ poi, at }) => poi.terrain.includes(atTile(world, at).biome)) &&
    !inMeruStationReserve(world.landmark) &&
    placed.every(({ poi, at }) => poi.id === 'poi_station_meru_foothills' || !inMeruStationReserve(at)) &&
    world.tiles.every(row => row.every(tile => !inMeruStationReserve(tile) || (!tile.road && !tile.track))) &&
    [westHabitat, eastHabitat, lookout].every(p => roadReach.has(pointKey(p))) &&
    MERU_CLEARINGS.every((centre, index) =>
      roadReach.has(pointKey({ x: centre.x + (index === 0 ? 3 : -3), y: centre.y })) &&
      clearingGround(world, centre).length === 25 &&
      clearingGround(world, centre).every(tile => campable(world, tile)));
}

export function buildMeruFoothills(fieldMap: FieldMap, seed: string, places: readonly PointOfInterest[]): FieldMapWorld {
  const anchors: Readonly<Record<string, Point>> = MERU_PROFILE.anchors;
  const built = generateFromProfile(MERU_PROFILE, profile => {
    const world = generateWorld({ seed, width: profile.width, height: profile.height,
      relief: fieldMap.relief, palette: fieldMap.seedBiomes });
    shapeFoothills(world);
    return {
      fieldMap, world,
      placed: places.flatMap(poi => anchors[poi.id] ? [{ poi, at: { ...anchors[poi.id] } }] : []),
      unplaced: places.filter(poi => !anchors[poi.id])
    };
  }, [linkFoothills, validateFoothills]);
  if (!built || built.placed.length !== Object.keys(anchors).length) {
    throw new Error('Meru foothills layout could not place its protected sites.');
  }
  return built;
}
