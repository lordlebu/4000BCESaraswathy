import { SHARED_FRAME } from '../src/game/characters';
import { fieldFit, regionalView, revealGround, trailView } from '../src/game/fieldView';
import { roadAhead } from '../src/game/roadLight';
import { describe, expect, it, vi } from 'vitest';
import { encampmentOn, campable } from '../src/content/encampments';
import { MERU_BASE_CAMP, MERU_MAP, meruReviewSeed } from '../src/content/meru';
import { fieldMap, fieldMaps, poisOn } from '../src/content/places';
import { flora } from '../src/content/species';
import { travellersOn, wayBetween } from '../src/content/travellers';
import { planMeruRelief, westernRunoff } from '../src/game/meruScenery';
import { planScene } from '../src/game/scenePlan';
import { worldStorageKey } from '../src/storageKeys';
import { bakeWorld, restoreWorld, worldFor } from '../src/world/bake';
import { band } from '../src/world/classify';
import { buildFieldMap } from '../src/world/fieldMap';
import { isWalkable } from '../src/world/generate';
import { clearingGround, inMeruStationReserve, MERU_CLEARINGS, MERU_PROFILE, MERU_STATION_RESERVE } from '../src/world/meruFoothills';
import { meruEdgeAllowed, meruGrade } from '../src/world/meruTraversal';
import { findPath, pointKey, routeDistances } from '../src/world/pathfind';
import type { Point, World } from '../src/world/types';

const map = fieldMap(MERU_MAP)!;
const base = MERU_PROFILE.anchors[MERU_BASE_CAMP];

describe('Meru foothills review', () => {
  it('resolves canon while keeping the map and live Soma out of ordinary travel', () => {
    expect(fieldMaps.some(candidate => candidate.id === MERU_MAP)).toBe(false);
    expect(map.neighbours).toEqual([]);
    expect(map.coordinates).toBeNull();
    expect(poisOn(map.id)).toHaveLength(7);
    expect(flora.find(plant => plant.id === 'soma')?.encounterSites?.fieldMap).toBe(MERU_MAP);
    expect(meruReviewSeed('footpath')).toBe('meru-review:footpath');
    expect(meruReviewSeed('meru-review:footpath')).toBe('meru-review:footpath');
  });

  it('deals a stable foot traveller without consuming an existing company name', () => {
    const seed = 'meru-review:travellers';
    const [visitor] = travellersOn(MERU_MAP, seed);
    expect(visitor).toMatchObject({ id: 'company_pilgrim', culture: 'kia', conveyance: null });
    expect(visitor?.givenName).toBeTruthy();
    expect(travellersOn(MERU_MAP, seed)).toEqual([visitor]);
    expect(fieldMaps.flatMap(map => travellersOn(map.id, seed))
      .filter(traveller => traveller.culture === 'kia').map(traveller => traveller.givenName))
      .not.toContain(visitor!.givenName);
  });

  it('keeps both trails, camp clearings and the southern station reserve across seeds', () => {
    const fingerprints = new Set<string>();
    for (const seed of ['meru-review:foothills-review', 'meru-review:first-light', 'meru-review:high-sage', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']) {
      const built = buildFieldMap(map, { seed });
      const { world, placed, unplaced } = built;
      expect([world.width, world.height]).toEqual([48, 36]);
      expect(world.start).toEqual(base);
      expect(world.camp?.at).toEqual(base);
      expect(unplaced).toEqual([]);
      expect(placed.map(({ poi, at }) => [poi.id, at])).toEqual(
        poisOn(map.id).map(poi => [poi.id, MERU_PROFILE.anchors[poi.id as keyof typeof MERU_PROFILE.anchors]])
      );
      const lookout = MERU_PROFILE.anchors.poi_meru_north_lookout;
      for (const [sign, habitat, clearing] of [
        [-1, MERU_PROFILE.anchors.poi_meru_west_habitat, MERU_CLEARINGS[0]],
        [1, MERU_PROFILE.anchors.poi_meru_east_habitat, MERU_CLEARINGS[1]]
      ] as const) {
        const road = routeDistances(world.tiles, world.width, world.height, base, tile =>
          tile.road === true && ((tile.x - base.x) * sign > 0 || pointKey(tile) === pointKey(lookout)));
        expect(road.has(pointKey(habitat)), seed).toBe(true);
        expect(road.has(pointKey(lookout)), seed).toBe(true);
        expect(road.has(pointKey({ x: clearing.x - sign * 3, y: clearing.y })), seed).toBe(true);
        const footprint = clearingGround(world, clearing);
        expect(footprint).toHaveLength(25);
        expect(footprint.every(tile => campable(world, tile))).toBe(true);
      }
      const tiles = world.tiles.flat();
      const reserve = tiles.filter(inMeruStationReserve);
      expect(reserve).toHaveLength(61);
      expect(reserve.every(tile => tile.biome === 'plains' && band(tile.elevation) === 0 && !tile.road && !tile.track)).toBe(true);
      expect(placed.filter(({ at }) => inMeruStationReserve(at)).map(p => p.poi.id)).toEqual(['poi_station_meru_foothills']);
      const approach = routeDistances(world.tiles, world.width, world.height, base, tile => inMeruStationReserve(tile));
      expect(reserve.every(tile => approach.has(pointKey(tile)))).toBe(true);
      const scenery = planScene(built);
      expect(scenery.some(p => p.sheet === 'places' || p.name?.includes('poi_meru_north_lookout') || p.name?.endsWith('_clearing'))).toBe(false);
      expect(scenery.filter(p => inMeruStationReserve(p) && p.sheet !== 'terrain').map(p => [p.name, p.x, p.y]))
        .toEqual([['poi:poi_station_meru_foothills', 24, 30]]);
      const shelter = scenery.find(p => p.name === 'poi:poi_station_meru_foothills')!;
      expect(shelter.sheet).toBe('meruPlatform');
      for (const sheet of ['meruCargo', 'meruKitchen', 'meruRack']) {
        expect(scenery.filter(item => item.sheet === sheet)).toHaveLength(1);
      }
      const brook = westernRunoff(world);
      expect(brook.length).toBeGreaterThan(1);
      for (const [i, tile] of brook.entries()) {
        if (!i) continue;
        const prev = brook[i - 1]!;
        expect(tile.elevation).toBeLessThanOrEqual(prev.elevation);
        expect(meruEdgeAllowed(prev, tile)).toBe(true);
      }
      expect(scenery.filter(p => p.name === 'meru:ford').map(pointKey)).toEqual(brook.filter(t => t.road).map(pointKey));
      const crowns = scenery.filter(p => p.sheet === 'meruShelf');
      expect(crowns.length).toBeLessThanOrEqual(1);
      for (const face of crowns) {
        expect(face.twinShadow).toBe('outcrop');
        expect(face.heightTiles).toBeUndefined();
        const high = world.tiles[face.y - 1]![face.x]!, low = world.tiles[face.y]![face.x]!;
        expect(meruGrade(high, low)).toBe('cliff');
        expect(high.elevation).toBeGreaterThan(low.elevation);
        expect(meruGrade(world.tiles[face.y - 1]![face.x - 1]!, world.tiles[face.y]![face.x - 1]!)).toBe('cliff');
      }
      expect(shelter.offset!.x + shelter.spanTiles! / 2).toBeLessThan(-.25);
      expect(scenery.map(p => p.name)).toEqual(expect.arrayContaining(['meru:headquarters', 'meru:store', 'meru:workbench', 'meru:hearth']));
      expect(tiles.some(tile => tile.track || tile.biome === 'sea')).toBe(false);
      expect(tiles.filter(tile => tile.biome === 'hills').length / tiles.length).toBeGreaterThan(.38);
      expect(tiles.filter(tile => tile.biome === 'mountains').length / tiles.length).toBeGreaterThan(.27);
      expect(tiles.filter(tile => tile.biome === 'forest').length / tiles.length).toBeLessThanOrEqual(.055);
      expect(encampmentOn(world, MERU_MAP, [], 6)).toBeNull();
      const baked = bakeWorld(built);
      fingerprints.add(JSON.stringify(baked.biomes));
      const restored = restoreWorld(JSON.parse(JSON.stringify(baked)), map)!;
      expect(bakeWorld(restored)).toEqual(baked);
      expect(planScene(restored)).toEqual(scenery);
      for (const candidate of [world, restored.world]) {
        for (const { at } of placed) {
          if (pointKey(at) === pointKey(base)) continue;
          expect(path(candidate, base, at).length, `${seed} ${pointKey(at)} outbound`).toBeGreaterThan(0);
          expect(path(candidate, at, base).length, `${seed} ${pointKey(at)} return`).toBeGreaterThan(0);
        }
      }
      expect(bakeWorld(buildFieldMap(map, { seed }))).toEqual(baked);
    }
    expect(fingerprints.size).toBeGreaterThan(1);
  });

  it('lines up the dedicated relief with playable grades after bake restoration', () => {
    const built = buildFieldMap(map, { seed: 'meru-review:foothills-review' });
    const restored = restoreWorld(bakeWorld(built), map)!;
    const relief = planMeruRelief(restored.world);
    expect(relief).toEqual(planMeruRelief(built.world));
    expect(relief.filter(p => p.sheet === 'meruArt' && p.name?.endsWith('-ledge'))
      .every(p => p.heightTiles === undefined)).toBe(true);
    expect(relief.map(item => item.name)).toEqual(expect.arrayContaining(['meru:scar-ledge', 'meru:moss-ledge', 'meru:steps']));
    expect(relief).toContainEqual(expect.objectContaining({ name: 'meru:steps', x: 22, y: 26, sheet: 'meruArt' }));
    const from = restored.world.tiles[26]![22]!;
    const to = restored.world.tiles[25]![22]!;
    expect(meruGrade(from, to)).toBe('ascent');
    expect(path(restored.world, from, to)).toEqual([{ x: to.x, y: to.y }]);
    expect(path(restored.world, to, from)).toEqual([{ x: from.x, y: from.y }]);

    const walls = restored.world.tiles.flat().flatMap(tile => {
      const neighbour = restored.world.tiles[tile.y - 1]?.[tile.x];
      return neighbour && meruGrade(tile, neighbour) === 'cliff' ? [[tile, neighbour] as const] : [];
    });
    expect(walls.length).toBeGreaterThan(0);
    for (const [low, high] of walls) {
      expect(meruEdgeAllowed(low, high)).toBe(false);
      expect(meruEdgeAllowed(high, low)).toBe(false);
    }

    const westClearing = MERU_CLEARINGS[0];
    const pilgrimage = wayBetween(restored.world, base, westClearing, map.id);
    expect(pilgrimage.at(-1)).toEqual(westClearing);
    for (const [index, step] of pilgrimage.slice(1).entries()) {
      const previous = pilgrimage[index]!;
      const tiles = restored.world.tiles;
      expect(meruEdgeAllowed(tiles[previous.y]![previous.x]!, tiles[step.y]![step.x]!)).toBe(true);
    }
  });

  it('clears the old approach tile in place and writes the corrected Meru bake once', () => {
    const seed = 'meru-review:old-reserve';
    const original = buildFieldMap(map, { seed });
    const { x, y } = MERU_STATION_RESERVE.approach;
    const corrected = bakeWorld(original);
    original.world.tiles[y]![x]!.biome = 'settlement';
    const stored = new Map([[worldStorageKey(seed, map.id), JSON.stringify(bakeWorld(original))]]);
    const setItem = vi.fn((key: string, value: string) => stored.set(key, value));
    vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem });
    try {
      expect(bakeWorld(worldFor(map, seed))).toEqual(corrected);
      expect(bakeWorld(worldFor(map, seed))).toEqual(corrected);
      expect(setItem).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

function path(world: World, from: Point, to: Point) {
  return findPath(world.tiles, world.width, world.height, from, to, isWalkable, undefined, meruEdgeAllowed);
}

it('keeps the third tile centre below the walker clear of the resting journal', () => {
  const cell = fieldFit(1280, 720, 128, regionalView) * 128;
  expect(3 * cell).toBeLessThan((720 - 120) / 2);
});

it('fits the walking party on narrow and wide displays without changing ordinary fields', () => {
  // Adjacent rows leave clearance even when the leader sits at the hearth.
  expect(SHARED_FRAME.height * trailView.figureScale).toBeLessThan(128 * (1 - 7 / 32));
  expect(fieldFit(1024, 720, 128)).toBe(.5);
  expect(fieldFit(1024, 720, 128, trailView)).toBeCloseTo(.8);
  expect(fieldFit(390, 780, 128, trailView) * 128).toBe(65);
  expect(fieldFit(844, 390, 128, trailView) * 128).toBeCloseTo(390 / 7);
});

it('reveals the trail in stages, remembers the bend and allows an eastern detour and return', () => {
  const { world } = buildFieldMap(map, { seed: 's3b-foot-camp' });
  const { poi_station_meru_foothills: station, poi_meru_west_clearing: clearing,
    poi_meru_west_habitat: shelf, poi_meru_east_clearing: east } = MERU_PROFILE.anchors;
  const seen = new Set<string>();
  const look = (at: Point) => {
    revealGround(world, at, trailView.sight, (x, y) => seen.add(`${x},${y}`));
    for (const key of roadAhead(world, at)) seen.add(key);
  };
  const walk = (from: Point, to: Point) => {
    const steps = path(world, from, to);
    expect(steps.length).toBeGreaterThan(0);
    steps.forEach(look);
  };
  look(station);
  expect(seen.has(pointKey(base))).toBe(true);
  walk(station, base);
  expect(seen.has('16,24')).toBe(false);
  expect(seen.has(pointKey(clearing))).toBe(false);
  walk(base, { x: 16, y: 24 });
  expect(seen.has(pointKey(clearing))).toBe(true);
  expect(seen.has(pointKey(shelf))).toBe(false);
  walk({ x: 16, y: 24 }, clearing);
  walk(clearing, shelf);
  expect(seen.has(pointKey(east))).toBe(false);
  walk(shelf, east);
  walk(east, station);
  for (const site of [base, clearing, shelf, east]) expect(seen.has(pointKey(site))).toBe(true);
});
