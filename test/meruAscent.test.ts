import { travellersOn } from '../src/content/travellers';
import { expect, it } from 'vitest';
import { ASCENT_MAP } from '../src/content/meru';
import { fieldMap, fieldMaps } from '../src/content/places';
import { bakeWorld, restoreWorld } from '../src/world/bake';
import { buildFieldMap } from '../src/world/fieldMap';
import { ascentSites, onSlope } from '../src/world/meruAscent';
import { pointKey, routeDistances } from '../src/world/pathfind';
import { ascentScenery } from '../src/game/ascentArt';

const map = fieldMap(ASCENT_MAP)!;

it.each(['winter', 'east', 'valley'])('keeps the second commission off ordinary roads and reversible on %s', seed => {
  expect(fieldMaps).not.toContain(map);
  expect(travellersOn(ASCENT_MAP, seed)).toEqual([]);
  const built = buildFieldMap(map, { seed });
  const restored = restoreWorld(JSON.parse(JSON.stringify(bakeWorld(built))), map)!;
  expect(restored.placed).toHaveLength(8);
  expect(ascentScenery(restored.world)).toEqual(ascentScenery(built.world));
  const { tiles, width, height, start } = restored.world;
  expect(start).toEqual(ascentSites.woodland);
  for (const from of [start, ascentSites.terrace]) {
    const seen = routeDistances(tiles, width, height, from, onSlope);
    for (const site of restored.placed) expect(seen.has(pointKey(site.at)), site.poi.id).toBe(true);
    expect(seen.size).toBe(tiles.flat().filter(onSlope).length);
  }
});
