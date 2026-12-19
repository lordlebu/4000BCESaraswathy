import { kiteAt, straitOn } from '../src/content/strait';
import { patrolAt, wanderersOn } from '../src/content/wanderers';
import { appendFileSync } from 'node:fs';
import { coastPlan, replacedLayer, surface } from '../src/game/coastPlan';
import { sow } from '../src/game/coastDetails';
import { describe, expect, it } from 'vitest';
import { fieldMap, poisOn } from '../src/content/places';
import { buildFieldMap } from '../src/world/fieldMap';
import { BASIN, DELTA, saltProfile } from '../src/world/saltAndSilt';
import { bakeWorld, restoreWorld } from '../src/world/bake';
import { pointKey, routeDistances } from '../src/world/pathfind';
import { isWalkable } from '../src/world/generate';
import { crossingCost } from '../src/world/routes';

for (const id of [DELTA, BASIN]) describe(id, () => {
  const map = fieldMap(id)!;
  const seeds = [id, 'jambhudweepa-evening', 'return-by-the-bank', ...Array.from({ length: 17 }, (_, i) => 'survey-' + i)];
  for (const size of [undefined, 'compact', 'expanded'] as const) it('survey ' + (size ?? 'production'), () => {
    const totals: Record<string, number> = {};
    const add = (key: string, value: number) => { totals[key] = (totals[key] ?? 0) + value; };
    for (const seed of seeds) {
      const built = buildFieldMap(map, { seed, coast: size });
      const { world, placed } = built;
      const { tiles, width, height } = world;
      const start = placed.find(p => p.poi.id === (id === DELTA ? 'poi_lothal_camp' : 'poi_tide_market'))!.at;
      const walk = routeDistances(tiles, width, height, start, isWalkable, crossingCost);
      const stops = placed.filter(p => pointKey(p.at) !== pointKey(start)).map(p => walk.get(pointKey(p.at)));
      add('reached', stops.filter(Boolean).length);
      add('steps', stops.reduce((n, d) => n + (d?.steps ?? 0), 0) / stops.length);
      add('cost', stops.reduce((n, d) => n + (d?.cost ?? 0), 0) / stops.length);
      const counts = new Map<string, number>();
      const cells = tiles.flat();
      for (const flag of ['road','bridge','ford'] as const) add(flag, cells.filter(t => t[flag]).length);
      for (const t of cells) counts.set(t.biome, (counts.get(t.biome) ?? 0) + 1);
      for (const [key, n] of counts) add(key, n);
      const water = cells.filter(t => t.biome === 'river' || t.biome === 'sea');
      const connected = water.length ? routeDistances(tiles, width, height, water[0]!,
        t => t.biome === 'river' || t.biome === 'sea').size : 0;
      add('connectedWater', connected);
      if (!size) {
        expect([width, height]).toEqual([id === DELTA ? 64 : 48, 48]);
        expect(placed.some(p => pointKey(p.at) === pointKey(world.start))).toBe(false);
        expect(tiles[world.start.y]![world.start.x]!.biome).toBe('settlement');
        continue;
      }
      const profile = saltProfile(id, size);
      expect(placed.length).toBe(poisOn(id).length);
      for (const p of placed) expect(p.at).toEqual(profile.anchors[p.poi.id]);
      expect(stops.every(Boolean)).toBe(true);
      expect(connected).toBe(water.length);
      for (const biome of map.seedBiomes) expect(counts.has(biome), biome).toBe(true);
      if (id === DELTA) expect(counts.get('wetland')).toBe(Math.max(...counts.values()));
      else {
        expect(cells.some(t => t.biome === 'sea' || t.biome === 'wetland')).toBe(false);
        for (const { at, poi } of placed) {
          if (poi.terrain[0] === 'lava_field') expect(tiles[at.y]![at.x]!.biome, poi.id).toBe('lava_field');
        }
      }
      if (seed === id) {
        const saved = bakeWorld(built);
        expect(bakeWorld(buildFieldMap(map, { seed, coast: size }))).toEqual(saved);
        const restored = restoreWorld(saved, map)!;
        expect(bakeWorld(restored)).toEqual(saved);
        const plan = coastPlan(built);
        expect(coastPlan(restored)).toEqual(plan);
        const all = plan.flat();
        expect(all.some(c => c.road && c.district && c.district !== 'saline')).toBe(false);
        if (id === DELTA) {
          const bare = all.filter(c => c.district === 'saline');
          expect(bare.length).toBe(15);
          expect(bare.every(c => replacedLayer(c, 'flora', true))).toBe(true);
          expect(all.some(c => c.district === 'paddy')).toBe(true);
          expect(all.some(c => c.road === 'ford')).toBe(true);
          const marks: number[][] = [];
          sow({ fillRect: (x: number, y: number) => marks.push([x,y]) } as unknown as CanvasRenderingContext2D, plan);
          expect(marks.length).toBeGreaterThan(0);
          expect(marks.every(([x, y]) => plan[y >> 5]![x >> 5]!.district === 'saline')).toBe(true);
        }
      }
    }
    const means = Object.fromEntries(Object.entries(totals).map(([k, n]) => [k, +(n / seeds.length).toFixed(1)]));
    if (process.env.COAST_REPORT) appendFileSync(process.env.COAST_REPORT,
      JSON.stringify({ id, size: size ?? 'production', means }) + '\n');
  });
});

it('keeps bridge decks and fords distinct from the material of a dry route', () => {
  const t = { x: 0, y: 0, elevation: 0, moisture: 0, temperature: 0, riverBias: 0, road: true };
  expect(surface({ ...t, biome: 'river', bridge: true, ford: true }, true)).toBe('deck');
  expect(surface({ ...t, biome: 'wetland', ford: true }, true)).toBe('ford');
  expect(surface({ ...t, biome: 'wetland' }, true)).toBe('pebbles');
  expect(surface({ ...t, biome: 'coast' }, false)).toBe('salt');
  expect(surface({ ...t, biome: 'lava_field' }, false)).toBe('paving');
});

it('connects firing yards, residential courts and sunken galleries without building over the delta roads', () => {
  const plan = coastPlan(buildFieldMap(fieldMap(DELTA)!, { seed: 'jambhudweepa-evening', coast: 'expanded' }));
  const cells = plan.flat();
  for (const [y, row] of plan.entries()) for (const [x, cell] of row.entries()) {
    if (cell.district === 'kiln') expect(plan[y - 1]![x]!.district).toBe('yard');
    if (cell.site || cell.road) expect([null, 'saline']).toContain(cell.district);
  }
  for (const kind of ['kiln', 'workshop', 'house', 'court', 'gallery', 'ghost', 'quay', 'basin']) {
    expect(cells.some(c => c.district === kind), kind).toBe(true);
  }
  expect(plan[21]!.slice(36, 39).every(c => c.road === 'deck')).toBe(true);
});

it('keeps the three seawall lines clear of crossings and gives each gate a different precinct', () => {
  const plan = coastPlan(buildFieldMap(fieldMap(BASIN)!, { seed: 'jambhudweepa-evening', coast: 'compact' }));
  for (const y of [29, 31, 33]) {
    const wall = plan[y]!.slice(28, 37);
    expect(wall.some(c => c.district === 'buttress')).toBe(true);
    expect(wall.some(c => c.district === 'wall')).toBe(true);
    expect(wall.every(c => !c.road || !c.district)).toBe(true);
  }
  expect(plan[15]!.some(c => c.district === 'gate')).toBe(true);
  expect(plan[36]!.some(c => c.district === 'brokenGate')).toBe(true);
  expect(plan[21]!.slice(20, 24).every(c => c.district === 'arcade')).toBe(true);
  expect(plan[31]!.slice(37, 39).every(c => c.road === 'deck')).toBe(true);
});

it('keeps local scenery off all 18 entrances, with inhabited yards and distinct outlying ground', () => {
  for (const id of [DELTA, BASIN]) {
    const built = buildFieldMap(fieldMap(id)!, { seed: 'jambhudweepa-evening', coast: id === DELTA ? 'expanded' : 'compact' });
    const plan = coastPlan(built);
    const cells = plan.flat();
    expect(cells.filter(c => c.site)).toHaveLength(id === DELTA ? 6 : 12);
    const types = new Set(cells.map(c => c.district));
    for (const kind of id === DELTA
      ? ['cottage', 'upper', 'reed', 'leanTo', 'repair', 'potter', 'vacant', 'jetty', 'column']
      : ['stoneHut', 'lodge', 'patched', 'windbreak', 'debris', 'saltTree', 'furrow', 'trackway', 'outcrop', 'shard']) {
      expect([...types], kind).toContain(kind);
    }
    for (const { at, poi } of built.placed) {
      expect(plan[at.y]![at.x]!.site).toBe(poi.id);
      const nearby = plan.slice(at.y - 2, at.y + 3).flatMap(row => row.slice(at.x - 2, at.x + 3));
      expect(nearby.some(c => c.district && c.district !== 'joints' && !c.site && !c.road), poi.id).toBe(true);
    }
    expect(cells.every(c => !(c.site || c.road) || !c.district || c.district === 'saline')).toBe(true);
  }
});

it('keeps the flight lines, Vasuki circuit and moving Sinauli patrol on fresh and restored Dwarka', () => {
  const map = fieldMap(BASIN)!;
  for (const seed of ['review-dwarka', 'jambhudweepa-evening']) {
    const fresh = buildFieldMap(map, { seed, coast: 'compact' });
    const life = (built: typeof fresh) => {
      coastPlan(built);
      const { world, placed } = built;
      const places = placed.map(({ poi, at }) => ({ poiId: poi.id, at }));
      const traffic = straitOn(world, BASIN, places)!;
      expect(traffic.kites.map(k => k.id)).toEqual(['kite-turmeric', 'kite-striped']);
      for (const k of traffic.kites) {
        expect(k.anchor).toEqual(places.find(p => p.poiId === 'poi_caravan_camp')!.at);
        expect(kiteAt(k, 0)).not.toEqual(kiteAt(k, 1));
      }
      const actors = wanderersOn(BASIN, world, places);
      expect(actors.map(a => a.id)).toEqual(['vasuki-indicus', 'sinauli-wagon']);
      expect(actors.every(a => a.circuit.length >= 2)).toBe(true);
      const roll = Array.from({ length: 60 }, (_, i) => patrolAt(world, actors[1]!, i)!.exact);
      expect(new Set(roll.map(p => p.x + ',' + p.y)).size).toBeGreaterThan(1);
      return { traffic, circuits: actors.map(a => a.circuit), roll };
    };
    expect(life(fresh)).toEqual(life(restoreWorld(bakeWorld(fresh), map)!));
  }
});
