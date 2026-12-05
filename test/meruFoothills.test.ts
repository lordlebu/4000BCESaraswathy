import { describe, expect, it } from 'vitest';
import { encampmentOn, campable } from '../src/content/encampments';
import { MERU_BASE_CAMP, MERU_MAP, meruReviewSeed } from '../src/content/meru';
import { fieldMap, fieldMaps, poisOn } from '../src/content/places';
import { flora } from '../src/content/species';
import { travellersOn } from '../src/content/travellers';
import { bakeWorld, restoreWorld } from '../src/world/bake';
import { buildFieldMap } from '../src/world/fieldMap';
import { clearingGround, MERU_CLEARINGS, MERU_PROFILE } from '../src/world/meruFoothills';
import { pointKey, routeDistances } from '../src/world/pathfind';

const map = fieldMap(MERU_MAP)!;
const base = MERU_PROFILE.anchors[MERU_BASE_CAMP];

describe('Meru foothills review', () => {
  it('resolves canon while keeping the map and live Soma out of ordinary travel', () => {
    expect(fieldMaps.some(candidate => candidate.id === MERU_MAP)).toBe(false);
    expect(map.neighbours).toEqual([]);
    expect(map.coordinates).toBeNull();
    expect(poisOn(map.id)).toHaveLength(6);
    expect(flora.some(plant => plant.id === 'flora_soma')).toBe(false);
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

  it('keeps two distinct trails, two protected camp clearings and the headquarters across seeds', () => {
    const fingerprints = new Set<string>();
    for (const seed of ['foothills', 'first-light', 'high-sage', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']) {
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
      expect(tiles.some(tile => tile.track || tile.biome === 'sea')).toBe(false);
      expect(tiles.filter(tile => tile.biome === 'hills').length / tiles.length).toBeGreaterThan(.38);
      expect(tiles.filter(tile => tile.biome === 'mountains').length / tiles.length).toBeGreaterThan(.27);
      expect(tiles.filter(tile => tile.biome === 'forest').length / tiles.length).toBeLessThanOrEqual(.055);
      expect(encampmentOn(world, MERU_MAP, [], 6)).toBeNull();
      const baked = bakeWorld(built);
      fingerprints.add(JSON.stringify(baked.biomes));
      expect(bakeWorld(restoreWorld(JSON.parse(JSON.stringify(baked)), map)!)).toEqual(baked);
      expect(bakeWorld(buildFieldMap(map, { seed }))).toEqual(baked);
    }
    expect(fingerprints.size).toBeGreaterThan(1);
  });
});
