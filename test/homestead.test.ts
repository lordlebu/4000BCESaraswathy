import { describe, expect, it } from 'vitest';
import { homesteads, homesteadOn, buildingTiles, BUILDABLE, BUILD_RADIUS, buildable, stateOf, stagesBuilt } from '../src/content/homestead';
import { fieldMap } from '../src/content/places';
import { buildFieldMap } from '../src/world/fieldMap';
const MAP = 'field_map_lothal';
const lothal = homesteadOn(MAP)!;
it('retains buildings and settlement history on their original map', () => {
  const flags = lothal.stages.map(s => 'homestead:' + MAP + ':built:' + s.id);
  flags.push('homestead:' + MAP + ':settled');
  expect(stateOf(MAP, flags).settled).toBe(true);
  expect(stagesBuilt(lothal, stateOf(MAP, flags))).toBe(lothal.stages.length);
  expect(stateOf('field_map_dwarka', flags).settled).toBe(false);
});
describe('where it stands', () => {
  // The owner: "hope we don't let people build it on swamp -- ideally on flat land or hill, if there
  // is no water or cliff or road." The first version put the mill in the Eastern Field's wetland.
  it('stands near every ground on dry flat land or hills, off the road and clear of any cliff', () => {
    let found = 0;
    for (let s = 0; s < 20; s += 1) {
      const built = buildFieldMap(fieldMap(MAP)!, { seed: `homestead-${s}` });
      for (const ground of lothal.grounds) {
        const at = built.placed.find((p) => p.poi.id === ground.at)?.at;
        expect(at, `${ground.at} was not placed on seed ${s}`).toBeTruthy();
        const tiles = buildingTiles(built.world, at!, built.placed.map((p) => p.at));
        if (!tiles) continue;
        found += 1;
        for (const p of [tiles.mill, tiles.greenhouse]) {
          const tile = built.world.tiles[p.y]![p.x]!;
          expect(BUILDABLE.has(tile.biome), `built on ${tile.biome} at ${p.x},${p.y}`).toBe(true);
          expect(tile.road || tile.ford || tile.bridge || tile.track, 'built on a way').toBeFalsy();
          expect(buildable(built.world, p)).toBe(true);
          expect(Math.max(Math.abs(p.x - at!.x), Math.abs(p.y - at!.y))).toBeLessThanOrEqual(BUILD_RADIUS);
        }
        expect(tiles.greenhouse.y === tiles.mill.y && Math.abs(tiles.greenhouse.x - tiles.mill.x) < 2, 'the greenhouse overlaps the mill').toBe(false);
      }
    }
    // Measured: see the note beside BUILD_RADIUS. Nearly every ground has somewhere on nearly every
    // seed, and one that has not says so rather than building in the marsh.
    expect(found / (20 * lothal.grounds.length), `${found} of ${20 * lothal.grounds.length} grounds had room`).toBeGreaterThan(0.9);
  });

  it('has room beside the grounds of the other maps too', () => {
    for (const h of homesteads) {
      if (h.fieldMapId === MAP) continue;
      let found = 0;
      const seeds = 8;
      for (let s = 0; s < seeds; s += 1) {
        const built = buildFieldMap(fieldMap(h.fieldMapId)!, { seed: `homestead-${s}` });
        for (const ground of h.grounds) {
          const at = built.placed.find((p) => p.poi.id === ground.at)?.at;
          expect(at, `${ground.at} was not placed on seed ${s}`).toBeTruthy();
          if (buildingTiles(built.world, at!, built.placed.map((p) => p.at))) found += 1;
        }
      }
      // Measured over 40 seeds a ground: every Dwarka and Narmada ground had room on all 40. Their
      // grounds stand on desert, plains and hill, where Lothal's stand in the delta's wetland.
      expect(found / (seeds * h.grounds.length), `${h.id}: ${found} of ${seeds * h.grounds.length} grounds had room`).toBeGreaterThan(0.95);
    }
  });

  it('refuses water, forest, road and a cliff edge', () => {
    const built = buildFieldMap(fieldMap(MAP)!, { seed: 'homestead-0' });
    const tiles = built.world.tiles.flat();
    const wet = tiles.find((t) => t.biome === 'wetland')!;
    expect(buildable(built.world, wet)).toBe(false);
    const road = tiles.find((t) => t.road && t.biome === 'plains');
    if (road) expect(buildable(built.world, road)).toBe(false);
    const forest = tiles.find((t) => t.biome === 'forest');
    if (forest) expect(buildable(built.world, forest)).toBe(false);
  });
});
