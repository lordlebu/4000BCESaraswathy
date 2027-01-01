import { describe, expect, it } from 'vitest';
import { HARAPPA_WORKSHOP, SOMA_EXPEDITION, resolveExpedition } from '../src/content/expeditionDefinitions';
import { prepareExpedition } from '../src/content/expedition';
import { fieldMap, npc } from '../src/content/places';
import { readExpeditionRecord, resolveRegionalExpedition, somaController, somaResumePlace } from '../src/content/somaExpedition';
import { emptyProgress } from '../src/journey';
import { somaStationObjective, cancelSomaLeg, finishSomaLeg, prepareSoma, settleSoma, somaLeg } from '../src/content/somaTransactions';
import { DAY_MS } from '../src/game/dayNight';
import { buildFieldMap } from '../src/world/fieldMap';
import { inMeruStationReserve } from '../src/world/meruFoothills';
import { pointKey } from '../src/world/pathfind';
import { somaGatheringSpots } from '../src/world/somaGathering';

const { origin, destination } = SOMA_EXPEDITION;
const elapsed = 5 * DAY_MS;

describe('Soma expedition', () => {
  it('only offers fieldwork at the actual foothill stop after an expedition arrival', () => {
    const state = { activeExpedition: prepareSoma()!, progress: emptyProgress(), satchel: {} };
    expect(somaStationObjective('station_meru_foothills', state)).toContain('Base Camp');
    state.activeExpedition.phase = 'arrived';
    expect(somaStationObjective('station_meru_foothills', state)).toContain('both habitats');
    expect(somaStationObjective('station_narmada_plateau', state)).toBeUndefined();
    expect(somaStationObjective('station_aravali_rail_head', state)).toContain('Meru');
    expect(state.activeExpedition.phase).toBe('arrived');
  });

  it('resolves the narrated expedition without a vehicle or public route', () => {
    expect(resolveRegionalExpedition('meru-soma')).toBe(SOMA_EXPEDITION);
    expect(resolveRegionalExpedition('harappa-workshop')).toBeUndefined();
    expect(resolveExpedition({ id: 'meru-soma', origin: origin.poi, destination: destination.poi,
      vehicle: 'vehicle_ox_cart' })).toBeUndefined();
    expect(fieldMap(origin.map)?.neighbours).not.toContain(destination.map);
    expect(npc('npc_ila')?.somaExpedition?.outbound).toHaveLength(3);
    expect(somaController('guyuk')).toBe('varuna');
    expect(somaController('mithra')).toBe('mithra');
  });

  it('does not replace an active road journey', () => {
    const road = prepareExpedition(HARAPPA_WORKSHOP, 'vehicle_ox_cart', [{ x: 4, y: 4 }]);
    expect(readExpeditionRecord(road)).toMatchObject({ phase: 'preparing', vehicle: 'vehicle_ox_cart' });
    expect(prepareSoma(road)).toBeUndefined();
  });

  it('resumes pending legacy legs and settles them once', () => {
    const before = {};
    const ready = { trip: prepareSoma()!, satchel: before };
    const outbound = { ...ready.trip, phase: 'outbound' as const, elapsed };
    expect(somaLeg(outbound)?.elapsed).toBe(elapsed);
    expect(somaResumePlace(outbound)).toEqual(origin);
    expect(readExpeditionRecord(JSON.parse(JSON.stringify(outbound)))).toEqual(outbound);
    expect(cancelSomaLeg(outbound)).toMatchObject({ phase: 'preparing', cargo: ready.trip.cargo });
    expect(finishSomaLeg(outbound, { revision: outbound.revision - 1, map: destination.map, poi: destination.poi },
      ready.satchel)).toBeUndefined();
    const arrival = { revision: outbound.revision, map: destination.map, poi: destination.poi };
    const arrived = finishSomaLeg(outbound, arrival, ready.satchel)!;
    expect(arrived).toMatchObject({ incomplete: false, elapsed, satchel: ready.satchel });
    expect(somaResumePlace(arrived.trip)).toEqual(destination);
    expect(finishSomaLeg(arrived.trip, arrival, ready.satchel)).toBeUndefined();
    const inbound = { ...arrived.trip, phase: 'returning' as const, elapsed };
    expect(somaResumePlace(inbound)).toEqual(destination);
    expect(readExpeditionRecord(inbound)).toEqual(inbound);
    const returned = finishSomaLeg(inbound, { revision: inbound.revision, map: origin.map, poi: origin.poi }, ready.satchel)!;
    expect(returned).toMatchObject({ satchel: before, incomplete: true, elapsed, trip: { phase: 'returned', cargo: {} } });
    expect(settleSoma(returned.trip, returned.satchel)).toBeNull();
    expect(settleSoma(ready.trip, ready.satchel)?.satchel).toEqual(before);
  });

  it('discards obsolete cargo when a trip can no longer be resolved', () => {
    const unknown = readExpeditionRecord({ ...prepareSoma(), id: 'retired-region', phase: 'returning',
      cargo: { item_water_skin: 1, imaginary: 2, item_prepared_food: -1 } });
    expect(unknown).toMatchObject({ phase: 'recovery', cargo: {} });
    expect(somaResumePlace(unknown)).toEqual(origin);
    expect(readExpeditionRecord({ ...prepareSoma(), phase: 'outbound' })).toMatchObject({ phase: 'recovery' });
  });

  it.each([origin, destination])('stages the party on reachable terrain at $name', place => {
    for (const seed of ['soma-first', 'soma-four', 'foothills-review']) {
      const built = buildFieldMap(fieldMap(place.map)!, { seed });
      const player = built.placed.find(spot => spot.poi.id === place.poi)!.at;
      const spots = somaGatheringSpots(built, place.poi, player, new Set(), 3);
      expect(spots).toHaveLength(3);
      expect(new Set(spots.map(pointKey)).size).toBe(3);
      expect(spots).not.toContainEqual(player);
      expect(spots.every(at => !built.world.tiles[at.y]?.[at.x]?.track &&
        (place.map === origin.map || !inMeruStationReserve(at)))).toBe(true);
      expect(somaGatheringSpots(built, place.poi, player, new Set(), 3)).toEqual(spots);
    }
  });

});
