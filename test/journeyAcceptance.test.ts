import { it, expect } from 'vitest';
import { fieldMaps, poi, roadBetween } from '../src/content/places';
import { MERU_MAP } from '../src/content/meru';
import { journeyRoad } from '../src/content/expeditionDefinitions';
import { acknowledge, depart, landed, offers, passengerDiary, servicePresent } from '../src/content/interregional';
import { issueExpeditionSupplies, prepareExpedition, provisioned, readActiveExpedition, requiredCargo, transferCargo, type ActiveExpedition } from '../src/content/expedition';
import { finishExpeditionJourney } from '../src/content/expeditionDiary';
import { roadStory, roadside } from '../src/content/roadside';
import { caravanRoad, crossSegment, verifyRoad } from '../src/world/caravan';
import { ExpeditionTravel } from '../src/world/expeditionTravel';
import { beginRailJourney, leaveRailJourney, railwayService, travelRailCheckpoints } from '../src/content/railway';
import { MERU_RAIL_SERVICE } from '../src/content/railJourneyState';
import { DAY_MS } from '../src/game/dayNight';
import { decodeJourney } from '../src/save';
import { journeyFixture } from '../e2e/journey-fixture';

const crew = (['leadership','scouting','supplies','scouting'] as const).map((duty,i) =>
  ({ id: ['varuna','mithra','one','two'][i]!, duty, name: duty, art: '' }));
const all = [...new Set([...fieldMaps.map(m => m.id), MERU_MAP])].flatMap(offers);
const reload = (value: Parameters<typeof journeyFixture>[0]) => decodeJourney(JSON.stringify(journeyFixture(value)))!;
for (const o of all) it(o.from + ' to ' + o.to + ' via ' + o.vehicle, () => {
  const at = { x: 5, y: 3 };
  const places = [{ poiId: o.origin, at }];
  const stands = poi(o.origin)!.stationedVehicles!.map(vehicle => ({ vehicle, site: o.origin, at }));
  const service = railwayService(MERU_RAIL_SERVICE)!;
  const station = service.stations.find(s => s.map === o.from);
  const platform = station && { id: station.id, at };
  expect(servicePresent(o, at, places, stands, platform)).toBe(true);
  expect(servicePresent(o, at, places, [], undefined)).toBe(false);
  expect(servicePresent(o, { x: 4, y: 3 }, places, stands, platform)).toBe(false);
  expect(servicePresent(o, at, [], stands, platform)).toBe(false);
  const seed = 'acceptance';
  const start = depart(o, 0, 'journey');
  const active = acknowledge(start)!;
  if (o.mode === 'overland') {
    const d = journeyRoad(o)!;
    const draft = prepareExpedition(d, o.vehicle, []);
    const road = caravanRoad(draft, seed);
    const grant = issueExpeditionSupplies(draft, {}, crew.length)!;
    let trip: ActiveExpedition = { ...grant.trip, route: road[0]!.route, caravan: {
      version: 1, seed, segment: 0, signatures: road.map(s => s.signature), visited: [], quivers: {}
    }};
    let stock = grant.satchel;
    for (const [id, amount] of Object.entries(requiredCargo(d, crew.length))) {
      for (let i = 0; i < amount; i++) {
        const next = transferCargo(trip, stock, id, 1)!;
        stock = next.satchel;
        trip = next.trip;
      }
    }
    expect(provisioned(d, trip.cargo, crew.length)).toBe(true);
    trip = { ...trip, phase: 'outbound' };
    for (const [index, segment] of road.entries()) {
      expect(trip.caravan!.segment).toBe(index);
      const persisted = reload({ fieldMapId: o.from, passage: active, activeExpedition: trip });
      expect(persisted.passage).toEqual(active);
      trip = persisted.activeExpedition as ActiveExpedition;
      expect(verifyRoad(trip, road)).toBe(true);
      expect(verifyRoad({ ...trip, caravan: { ...trip.caravan!, signatures: [] } }, road)).toBe(false);
      const seen = roadside(trip, { type: 'observe' })!;
      expect(roadStory(seen, false).prose).toBeTruthy();
      expect(roadside(readActiveExpedition(seen)!, { type: 'observe' })).toBeUndefined();
      const travel = new ExpeditionTravel(seen, segment.world, crew, () => {});
      travel.command({ type: 'continue' });
      for (let tick = 0; tick < 5000 && travel.trip.phase !== 'arrived'; tick++) travel.step();
      expect(travel.trip.phase).toBe('arrived');
      trip = crossSegment(travel.trip, road);
    }
    expect(verifyRoad(trip, road)).toBe(true);
    const result = finishExpeditionJourney(trip, trip, stock, [], 0, o.to, ['Varuna','Mithra'], false)!;
    expect(result.entries).toMatchObject([{ choiceId:'arrived', poiId:o.landing, fieldMapId:o.to }]);
    expect(result.satchel).toEqual(grant.satchel);
    expect(finishExpeditionJourney(result.trip, trip, result.satchel, [], 0, o.to, [], false)).toBeNull();
  } else if (o.mode === 'rail') {
    const dest = service.stations.find(s => s.map === o.to)!;
    const direction = service.stations.indexOf(station!) < service.stations.indexOf(dest) ? 'outbound' : 'returning';
    let state = beginRailJourney({ travelled: 0 }, service, { runId: start.id, direction,
      boarding: station!, intendedStop: dest.id, localMinute: 360, passengerSeed: seed,
      passengers: [{ role:'passenger', id:'varuna', boardAt:station!.id, destination:dest.id }] }, DAY_MS)!;
    expect(leaveRailJourney(state, start.id, () => true, DAY_MS)).toBeUndefined();
    for (let i=0; i<4 && state.railJourney!.lastStop.map !== o.to; i++) {
      const restored = reload({ ...state, fieldMapId:o.from, passage:active });
      expect(restored.passage?.phase).toBe('active');
      state = travelRailCheckpoints(restored, start.id, i, seed, () => true, DAY_MS)!;
    }
    expect(leaveRailJourney(state, start.id, () => false, DAY_MS)).toBeUndefined();
    expect(leaveRailJourney(state, start.id, () => true, DAY_MS)?.arrival.map).toBe(o.to);
  }
  const end = landed(active, o.to, o.landing)!;
  const result = reload({ fieldMapId:o.to, passage:end });
  expect(result.passage?.phase).toBe('arrival');
  expect(acknowledge(result.passage!)).toBeUndefined();
  if (o.mode !== 'overland') {
    const diary = passengerDiary(end, [], DAY_MS, DAY_MS);
    expect(passengerDiary(end, diary, DAY_MS, DAY_MS)).toHaveLength(1);
  }
});

it('drops orphaned cards without consuming supplies or losing a damaged checkpoint', () => {
  const offer = all.find(o => o.mode === 'overland')!;
  const passage = depart(offer,0,'stale');
  const satchel = {item_water_skin:2};
  const original = prepareExpedition(journeyRoad(offer)!,offer.vehicle,[]);
  const broken = reload({ passage, satchel, fieldMapId:offer.from, activeExpedition:{
    ...original, issued:true, phase:'outbound', cargo:{item_prepared_food:3}
  }});
  expect(broken.passage).toBeUndefined();
  expect(broken.activeExpedition).toMatchObject({phase:'recovery', issued:true, cargo:{item_prepared_food:3}});
  const trip = broken.activeExpedition as ActiveExpedition;
  const home = finishExpeditionJourney(trip,trip,broken.satchel,[],0,offer.from,['Varuna'],true)!;
  expect(home.entries).toMatchObject([{choiceId:'recovered'}]);
  expect(home.satchel).toEqual({...satchel,item_prepared_food:3});
  expect(issueExpeditionSupplies(prepareExpedition(journeyRoad(offer)!,offer.vehicle,[],home.trip),home.satchel,2)).toBeNull();
  expect(reload({fieldMapId:offer.from,passage:{...passage,phase:'arrival'}}).passage).toBeUndefined();
  expect(reload({fieldMapId:offer.from,passage:{...passage,to:offer.from}}).passage).toBeUndefined();
});

it('never replays boarding at a temporary stop or turns a public ride into a Soma transfer', () => {
  const service = railwayService(MERU_RAIL_SERVICE)!;
  const [from,,to] = service.stations;
  const o = offers(from!.map).find(o => o.mode === 'rail' && o.to === to!.map)!;
  const start = depart(o,0,'public');
  const rail = beginRailJourney({travelled:0},service,{runId:start.id,direction:'outbound',boarding:from!,
    localMinute:360,passengers:[{id:'varuna',role:'passenger',boardAt:from!.id,destination:to!.id}]},DAY_MS)!;
  const stopped = travelRailCheckpoints(rail,start.id,0,'public',()=>true,DAY_MS)!;
  const soma = {kind:'regional' as const,id:'meru-soma',phase:'preparing' as const,revision:4,
    cargo:{item_prepared_food:3},issued:true};
  const restored = reload({...stopped,fieldMapId:o.from,passage:start,activeExpedition:soma});
  expect(restored.passage?.phase).toBe('active');
  expect(restored.activeExpedition).toMatchObject(soma);
  expect(restored.railJourney?.manifest).toEqual(stopped.railJourney?.manifest);
  expect(reload({...rail,passage:{...start,id:'obsolete'}}).passage).toBeUndefined();
  expect(reload({...rail,passage:start,railJourney:{...rail.railJourney!,needsRecovery:true}}).passage).toBeUndefined();
  expect(leaveRailJourney(stopped,start.id,()=>false,DAY_MS,true)).toBeUndefined();
  expect(leaveRailJourney(stopped,start.id,s=>s.id===from!.id,DAY_MS,true)?.arrival).toMatchObject({id:from!.id,map:from!.map,poi:from!.poi});
});

it('keeps Hesh and both Narmada directions on the landward approach', () => {
  const out = roadBetween('field_map_aravali', 'field_map_narmada')!;
  const back = roadBetween('field_map_narmada', 'field_map_aravali')!;
  expect(out.departures).toContainEqual({ poi: 'poi_rail_head', organizers: ['npc_hesh'] });
  expect(out.keeper.npc).toBe('npc_hesh');
  expect(out.keeper.line).toMatch(/here at the Rail-Head.*landward/);
  expect(out.prose[0]).toContain('south from the landward Rail-Head');
  expect(out.prose.at(-1)).toContain('High Camp');
  expect(back.prose[0]).toContain('North off the plateau');
  expect(back.prose.at(-1)).toContain('Rail-Head');
  for (const map of fieldMaps) for (const road of map.roads) {
    const reverse = roadBetween(road.to, map.id);
    if (reverse) expect(road.prose, map.id + ' to ' + road.to).not.toEqual(reverse.prose);
  }
});
