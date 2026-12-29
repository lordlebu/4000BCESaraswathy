import { describe, expect, it } from 'vitest';
import { HARAPPA_WORKSHOP, SOMA_EXPEDITION, resolveExpedition } from '../src/content/expeditionDefinitions';
import { issueExpeditionSupplies, prepareExpedition } from '../src/content/expedition';
import { fieldMap, npc, poi } from '../src/content/places';
import { stationsAt } from '../src/content/stations';
import { readExpeditionRecord, resolveRegionalExpedition, somaController, somaResumePlace } from '../src/content/somaExpedition';
import { emptyProgress } from '../src/journey';
import { fillSomaSupplies, somaStationObjective, cancelSomaLeg, confirmSomaLeg, finishSomaLeg, issueSomaSupplies, prepareSoma, settleSoma, somaLeg, somaReady,
  transferSomaSupplies } from '../src/content/somaTransactions';
import { DAY_MS } from '../src/game/dayNight';
import { buildFieldMap } from '../src/world/fieldMap';
import { inMeruStationReserve } from '../src/world/meruFoothills';
import { pointKey } from '../src/world/pathfind';
import { somaGatheringSpots } from '../src/world/somaGathering';

const { origin, destination } = SOMA_EXPEDITION;
const elapsed = 5 * DAY_MS;

describe('Soma expedition', () => {
  it('packs missing essentials once, preserves optional stock and refunds original stacks', () => {
    const stock = { item_dried_fish: 3, item_water_skin: 2, item_reed_mat: 1 };
    const first = fillSomaSupplies(prepareSoma()!, stock, 2)!;
    expect(first.trip.cargo).toEqual({ item_dried_fish: 2, item_water_skin: 1 });
    expect(fillSomaSupplies(first.trip, first.satchel, 2)).toEqual(first);
    const more = fillSomaSupplies(first.trip, first.satchel, 4)!;
    expect(more.trip.cargo.item_dried_fish).toBe(3);
    expect(somaReady(more.trip, 4)).toBe(false);
    expect(settleSoma(more.trip, more.satchel)?.satchel).toEqual(stock);
    expect(fillSomaSupplies({ ...first.trip, phase: 'arrived' }, stock, 2)).toBeNull();
  });

  it('only offers fieldwork at the actual foothill stop after an expedition arrival', () => {
    const state = { activeExpedition: prepareSoma()!, progress: emptyProgress(), satchel: {} };
    expect(somaStationObjective('station_meru_foothills', state)).toContain('Rail-Head');
    state.activeExpedition.phase = 'arrived';
    expect(somaStationObjective('station_meru_foothills', state)).toContain('both habitats');
    expect(somaStationObjective('station_narmada_plateau', state)).toBeUndefined();
    expect(somaStationObjective('station_aravali_rail_head', state)).toContain('on foot');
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

  it('shares the one starter issue across both definitions and retains old road saves', () => {
    const road = prepareExpedition(HARAPPA_WORKSHOP, 'vehicle_ox_cart', [{ x: 4, y: 4 }]);
    expect(readExpeditionRecord(road)).toMatchObject({ phase: 'preparing', vehicle: 'vehicle_ox_cart' });
    expect(prepareSoma(road)).toBeUndefined();
    const issued = issueSomaSupplies(prepareSoma()!, {}, 3)!;
    expect(issued.satchel).toEqual({ item_prepared_food: 3, item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 });
    expect(transferSomaSupplies(issued.trip, issued.satchel, 'material_river_clay', 1)).toBeNull();
    const nextRoad = prepareExpedition(HARAPPA_WORKSHOP, 'vehicle_ox_cart', [], settleSoma(issued.trip, issued.satchel)!.trip);
    expect(issueExpeditionSupplies(nextRoad, {}, 3)).toBeNull();
    const issuedRoad = issueExpeditionSupplies(road, {}, 2)!;
    expect(issueSomaSupplies(prepareSoma({ ...issuedRoad.trip, phase: 'returned' })!, {}, 2)).toBeNull();
  });

  it.each([2, 3, 4])('checks readiness, pending leg recovery and exact settlement for %i members', members => {
    const before = { item_prepared_food: members, item_water_skin: 1, item_reed_mat: 1 };
    const partial = transferSomaSupplies(prepareSoma()!, before, 'item_prepared_food', members)!;
    expect(readExpeditionRecord(partial.trip)).toEqual(partial.trip);
    expect(somaReady(partial.trip, members)).toBe(false);
    expect(confirmSomaLeg(partial.trip, origin.map, origin.poi, members, elapsed)).toBeUndefined();
    const ready = transferSomaSupplies(partial.trip, partial.satchel, 'item_water_skin', 1)!;
    expect(somaReady(ready.trip, members)).toBe(true);
    expect(readExpeditionRecord(ready.trip)).toEqual(ready.trip);
    expect(confirmSomaLeg(ready.trip, origin.map, 'poi_quiet_atelier', members, elapsed)).toBeUndefined();
    const outbound = confirmSomaLeg(ready.trip, origin.map, origin.poi, members, elapsed)!;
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
    const inbound = confirmSomaLeg(arrived.trip, destination.map, destination.poi, members, elapsed)!;
    expect(somaResumePlace(inbound)).toEqual(destination);
    expect(readExpeditionRecord(inbound)).toEqual(inbound);
    const returned = finishSomaLeg(inbound, { revision: inbound.revision, map: origin.map, poi: origin.poi }, ready.satchel)!;
    expect(returned).toMatchObject({ satchel: before, incomplete: true, elapsed, trip: { phase: 'returned', cargo: {} } });
    expect(settleSoma(returned.trip, returned.satchel)).toBeNull();
    expect(settleSoma(ready.trip, ready.satchel)?.satchel).toEqual(before);
  });

  it('preserves legitimate cargo when a trip can no longer be resolved', () => {
    const unknown = readExpeditionRecord({ ...prepareSoma(), id: 'retired-region', phase: 'returning',
      cargo: { item_water_skin: 1, imaginary: 2, item_prepared_food: -1 } });
    expect(unknown).toMatchObject({ phase: 'recovery', cargo: { item_water_skin: 1 } });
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

  it('removes Slip only from the dry foothill clearings', () => {
    for (const id of ['poi_meru_east_clearing', 'poi_meru_west_clearing']) {
      expect(stationsAt(poi(id)!).map(station => station.id)).toEqual(['bench', 'hearth']);
    }
    expect(stationsAt(poi(origin.poi)!).map(station => station.id)).toContain('slip');
  });
});
