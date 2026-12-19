import { expect, it } from 'vitest';
import { yieldsAt } from '../src/content/gathering';
import { surroundingsAt } from '../src/content/happenings';
import { describeTile } from '../src/content/journal';
import { fieldMap } from '../src/content/places';
import { whereFrom } from '../src/content/sources';
import { biomeFor, creatureFor, creaturesIn, floraFor, floraIn, stepCostOn } from '../src/content/species';
import { rebake } from '../src/world/bake';
import { buildFieldMap } from '../src/world/fieldMap';
import { BASIN } from '../src/world/habitat';
import type { Tile } from '../src/world/types';

const seed = 'jambhudweepa-evening';
const built = buildFieldMap(fieldMap(BASIN)!, { seed, coast: 'compact' });
const { world } = built;

it('keeps former shoreline, cold rock and river residents distinct on the same seed', () => {
  for (const biome of new Set(world.tiles.flat().map(t => t.biome))) {
    const pool = [...creaturesIn(biome, 'dry-basin'), ...floraIn(biome, 'dry-basin')];
    expect(pool.some(s => /mangrove/i.test(s.name))).toBe(false);
    if (biome === 'coast') expect(pool.every(s => s.biomes.includes('plains') || s.biomes.includes('desert'))).toBe(true);
    if (biome === 'river') expect(pool.some(s => s.id === 'sacred-stepwell-koi')).toBe(true);
  }
  const delta = buildFieldMap(fieldMap('field_map_lothal')!, { seed, coast: 'expanded' });
  expect(delta.world.tiles.flat().every(t => t.habitat === 'delta')).toBe(true);
  expect([...creaturesIn('coast'), ...floraIn('coast')].map(s => s.name)).toEqual(expect.arrayContaining([
    'Mangrove Crab', 'Mangrove Snapping-Turtle', 'Bonewood Mangrove'
  ]));
});

it('describes the basin locally without changing routing or genuine volcanic ground', () => {
  const labels = { coast: 'Exposed Seabed', lava_field: 'Ancient Basalt', plains: 'Dry Steppe', desert: 'Cold Desert' };
  for (const [id, name] of Object.entries(labels)) {
    const tile = world.tiles.flat().find(t => t.biome === id)!;
    expect(biomeFor(tile.biome, tile.habitat)).toMatchObject({ id, name });
    expect(JSON.stringify(describeTile(tile, world))).toContain(name);
    expect(surroundingsAt(world, tile, BASIN, null, () => 0)?.habitat).toBe('dry-basin');
    expect(stepCostOn(tile)).toBe(stepCostOn({ biome: tile.biome, road: tile.road, bridge: tile.bridge }));
  }
  expect(biomeFor('lava_field')?.description).toMatch(/warm|glow/i);
  expect(biomeFor('lava_field', 'dry-basin')?.description).not.toMatch(/warm|glow/i);
});

it('restores identical residents and resources, including seeded shore salvage', () => {
  const snapshot = (t: Tile) => [t.habitat, creatureFor(t, seed)?.id, floraFor(t, seed)?.id,
    ...yieldsAt(seed, t, t.biome).map(m => m.id)];
  expect(rebake(built)!.world.tiles.flat().map(snapshot)).toEqual(world.tiles.flat().map(snapshot));
  const shore = world.tiles.flat().filter(t => t.biome === 'coast');
  for (const id of ['material_mangrove_pole', 'material_reed_fibre']) {
    const deposits = (tiles: Tile[]) => tiles.filter(t => yieldsAt(seed, t, t.biome).some(m => m.id === id))
      .map(t => [t.x, t.y]);
    const original = deposits(shore.map(t => ({ ...t, habitat: undefined })));
    expect(original.length).toBeGreaterThan(0);
    expect(deposits(shore)).toEqual(original);
    expect(whereFrom(id, BASIN)).toContain('exposed seabed');
  }
});
