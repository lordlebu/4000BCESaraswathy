import { expect, it } from 'vitest';
import { whoIsHere } from '../src/content/presence';
import { surroundingsAt } from '../src/content/happenings';
import { fieldMap, fieldMaps, poi } from '../src/content/places';
import { canHappen, events } from '../src/content/events';
import { bindingRefs } from '../src/ui/visualBinding';
import { eventArtBinding, outcomeArtBinding } from '../src/ui/eventArt';
import { journeyEdgeBinding } from '../src/ui/journeyArt';
import type { World } from '../src/world/types';

const court = 'poi_harappa_court';
const twins = 'field_map_twins';
const maps = [...fieldMaps, fieldMap('field_map_meru_foothills')!];

it('does not populate a stale Harappa place with residents on a different map', () => {
  expect(whoIsHere(court, twins, 1, []).here.length).toBeGreaterThan(0);
  for (const map of maps.filter(m => m.id !== twins)) {
    expect(whoIsHere(court, map.id, 1, [])).toMatchObject({ here: [], away: [] });
  }
});

it('rejects foreign places before weaving local company and place prose', () => {
  const world = { seed: 'regional', tiles: [[{ biome: 'plains', x: 0, y: 0 }]] } as World;
  expect(surroundingsAt(world, { x: 0, y: 0 }, 'field_map_lothal', null, () => 0, { poiId: court })).toBeNull();
});

it('checks the origin and destination of a journey, including a stale same-map arrival', () => {
  const song = events.find(e => e.id === 'happening_the_ferry_song')!;
  const [a, b] = song.conditions.fieldMaps;
  const eligible = (from: string, to: string) => canHappen(song, {
    fieldMapId: to, cameFrom: from, day: 4, occasion: 'journey', seen: [], holds: [], shelter: null
  });
  expect(eligible(a!, b!)).toBe(true);
  expect(eligible(b!, a!)).toBe(true);
  expect(eligible(a!, a!)).toBe(false);
});

it('keeps authored local events, opening and outcome plates and arrival artwork in their regions', () => {
  for (const map of maps) {
    const arrival = bindingRefs(journeyEdgeBinding('arrive', map.id));
    expect(arrival.some(r => r.key.includes('twin_arrival'))).toBe(map.id === twins);
    for (const event of events) {
      const c = event.conditions;
      const at = c.pois[0];
      const local = (!c.fieldMaps.length || c.fieldMaps.includes(map.id)) && (!at || poi(at)?.fieldMap === map.id);
      const allowed = canHappen(event, { fieldMapId: map.id, occasion: event.occasion,
        poiId: at ?? null, flags: c.flags ?? [], day: 9, holds: c.requires, completed: c.requires,
        seen: [], shelter: null, campKind: c.camps[0] ?? null, cameFrom: c.fieldMaps.find(m => m !== map.id) ?? null });
      expect(allowed, map.id + ' ' + event.id).toBe(local);
      if (!allowed || map.id === twins) continue;
      const plates = [eventArtBinding(event), ...event.choices.map(choice => outcomeArtBinding(event, choice))];
      for (const ref of plates.flatMap(bindingRefs)) expect(ref.key).not.toMatch(/happening_(twin|valley)_/);
    }
  }
});
