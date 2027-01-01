import { expect, it } from 'vitest';
import { buildFieldMap } from '../src/world/fieldMap';
import { fieldMaps } from '../src/content/places';
import { departureSuggestions, explorationSuggestions, newsSuggestion, type GuidanceFacts } from '../src/content/actionable';
const built = buildFieldMap(fieldMaps.find(m => m.id === 'field_map_lothal')!, {});
const facts = (over: Partial<GuidanceFacts> = {}): GuidanceFacts => ({
  world: built.world, mapId: 'field_map_lothal', from: built.world.start,
  day: 0, seen: new Set(), routes: new Map(), places: built.placed.map(p => ({ poiId: p.poi.id, at: p.at })),
  flags: [],
  reported: [], nearby: [], ...over
});
it('gives unexplored places only bearings and lets a nearby person use the existing talk control', () => {
  const all = explorationSuggestions(facts());
  expect(all.length).toBeGreaterThan(0);
  expect(all.every(s => s.target?.knowledge === 'unexplored' && s.target.steps === null)).toBe(true);
  expect(newsSuggestion('npc_uma', facts({ nearby: [{ npcId: 'npc_uma' } as GuidanceFacts['nearby'][number]] })).line).toContain('talk control');
});
it('offers return directions only for discovered departure points', () => {
  const f = facts();
  const { poiId, at } = f.places[0]!;
  expect(departureSuggestions(f, [poiId])).toEqual([]);
  const seen = new Set([`${at.x},${at.y}`]);
  const known = { ...f, seen, from: { x: at.x + 1, y: at.y } };
  expect(departureSuggestions(known, [poiId])[0]?.target?.route).toBe('unknown');
  expect(departureSuggestions({ ...known, from: at }, [poiId])).toEqual([]);
});

it('locates Meru sites only on sight and offers markers only along discovered routes', () => {
  const mapId = 'field_map_meru_foothills';
  const places = [
    { poiId: 'poi_meru_base_camp', at: { x: 24, y: 28 } },
    { poiId: 'poi_meru_west_clearing', at: { x: 13, y: 24 } },
    { poiId: 'poi_meru_west_habitat', at: { x: 9, y: 14 } }
  ];
  const seen = new Set(['24,28']);
  const routes: GuidanceFacts['routes'] = new Map();
  const f = facts({ mapId, from: places[0]!.at, places, seen, routes });
  expect(explorationSuggestions(f)).toEqual([]);
  seen.add('13,24');
  expect(explorationSuggestions(f)).toEqual([]);
  const reachable = new Map([['13,24', { steps: 15, cost: 15, previous: null }]]);
  expect(explorationSuggestions({ ...f, routes: reachable }).map(s => s.target?.at))
    .toEqual([places[1]!.at]);
});
