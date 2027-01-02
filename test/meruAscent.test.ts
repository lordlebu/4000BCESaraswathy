import { discoveryEvent } from '../src/content/contextEvents';
import { emptyProgress, hear, isFirstMeeting } from '../src/journey';
import { travellersOn } from '../src/content/travellers';
import { expect, it } from 'vitest';
import { ASCENT_MAP, MERU_MAP, custodialGround, overnightAllowed } from '../src/content/meru';
import { fieldMap, fieldMaps, npc, poi } from '../src/content/places';
import { bakeWorld, restoreWorld } from '../src/world/bake';
import { buildFieldMap } from '../src/world/fieldMap';
import { ascentSites, onSlope } from '../src/world/meruAscent';
import { pointKey, routeDistances } from '../src/world/pathfind';
import { ascentCustodians, ascentScenery } from '../src/game/ascentArt';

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

it('records testimony only after a conversation and never grants goods or facilities', () => {
  let progress = emptyProgress();
  for (const role of ['sentinel', 'gardener', 'keeper']) {
    const person = npc('npc_meru_' + role)!;
    const here = poi(person.foundAt[0]!)!;
    const subject = person.lines[0]!.gives[0]!;
    expect(isFirstMeeting(progress, person.id)).toBe(true);
    expect(discoveryEvent(progress, subject, here.id)).toBeNull();
    const heard = hear(progress, person.id, 0);
    expect(heard.satchel).toEqual({});
    expect(heard.paid).toBeNull();
    progress = heard.progress;
    expect(isFirstMeeting(progress, person.id)).toBe(false);
    expect(discoveryEvent(progress, subject, here.id)?.subjectId).toBe(subject);
    expect(custodialGround(ASCENT_MAP, here.id)).toBe(true);
    expect(overnightAllowed(ASCENT_MAP, here.id)).toBe(false);
  }
  expect(overnightAllowed(ASCENT_MAP, 'poi_meru_high_cave')).toBe(true);
  expect(custodialGround(MERU_MAP, 'poi_meru_east_habitat')).toBe(true);
  expect(custodialGround(MERU_MAP, 'poi_meru_east_clearing')).toBe(false);
});

it('keeps the trail clear of architecture and the lake beds separate from specimen targets', () => {
  const { world } = buildFieldMap(map, { seed: 'shore' });
  const art = ascentScenery(world);
  expect(art.filter(p => p.sheet === 'meruSoma')).toHaveLength(3);
  expect(art.filter(p => p.sheet === 'meruLotus')).toHaveLength(3);
  expect(art.filter(p => p.sheet === 'meruBrahma')).toHaveLength(4);
  for (const prop of art) {
    if (prop.sheet === 'meruLotus' || prop.sheet === 'meruBrahma') {
      const tile = world.tiles[prop.y]![prop.x]!;
      expect(tile.ford).toBe(prop.sheet === 'meruLotus');
      expect(onSlope(tile)).toBe(true);
      expect(tile.road).not.toBe(true);
    }
    expect(prop.heightTiles).toBeUndefined();
    if (prop.sheet !== 'meruSoma' && prop.twinShadow !== 'house' && prop.twinShadow !== 'wall') continue;
    expect(prop.name).not.toMatch(/^poi:/);
    expect(world.tiles[prop.y]![prop.x]!.road, prop.name).not.toBe(true);
    expect(prop.twinShadow).toBeDefined();
  }
});

it('keeps the custodians in sight beside the approach, clear of the party on the trail', () => {
  const { world } = buildFieldMap(map, { seed: 'meru-acceptance' });
  const sites = { sentinel: ascentSites.threshold, gardener: ascentSites.lake, keeper: ascentSites.terrace };
  for (const [role, x, y] of ascentCustodians) {
    const site = sites[role];
    expect(onSlope({ x, y }), role).toBe(true);
    expect(world.tiles[y]![x]!.road, role).not.toBe(true);
    expect(Math.max(Math.abs(x - site.x), Math.abs(y - site.y)), role).toBe(1);
    if (role === 'sentinel') expect(y).toBeGreaterThan(site.y);
  }
});
