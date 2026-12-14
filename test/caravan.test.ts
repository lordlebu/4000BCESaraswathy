import { expect, it } from 'vitest';
import { expeditionAt } from '../src/content/expeditionDefinitions';
import { prepareExpedition } from '../src/content/expedition';
import { caravanRoad } from '../src/world/caravan';
import { ExpeditionTravel } from '../src/world/expeditionTravel';

const definition = expeditionAt('field_map_lothal','poi_lothal_camp')!;
const trip = prepareExpedition(definition, 'vehicle_ox_cart', []);
it('traverses the old river in both directions', () => {
  for (const part of caravanRoad(trip, 'reed')) {
    for (const reverse of [true,false]) {
      const route = part.route;
      const sim = new ExpeditionTravel({...trip,route,checkpoint:reverse?route.length-1:0,phase:reverse?'returning':'outbound'},part.world,
        (['leadership','archery','supplies','scouting'] as const).map(duty=>({id:duty,duty,name:duty,art:''})),()=>{});
      sim.command({type:'continue'});
      for(let i=0;i<5000 && !['arrived','returned'].includes(sim.trip.phase);i++) sim.step();
      expect(sim.trip.phase).toBe(reverse?'returned':'arrived');
    }
  }
});

import { readActiveExpedition, settleExpedition, type ActiveExpedition } from '../src/content/expedition';
import { roadside, reserveId } from '../src/content/roadside';
import { verifyRoad } from '../src/world/caravan';
import { roadBetween } from '../src/content/places';
const reverse = prepareExpedition(expeditionAt('field_map_dwarka','poi_caravan_camp')!, 'vehicle_ox_cart', []);
it('keeps the public service and enforces distinct endpoints', () => {
  expect(roadBetween('field_map_lothal','field_map_dwarka')?.by).toBe('vehicle_elephantbird_cart');
  expect(reverse.origin).toBe(trip.destination);
  expect(reverse.destination).toBe(trip.origin);
});
for (let i=0;i<100;i++) it('preserves connected terrain, signatures and road on seed '+i, () => {
  const seed = 'river-'+i;
  const a = caravanRoad(trip, seed);
  const b = caravanRoad(reverse,seed).reverse();
  for (const [j,s] of a.entries()) {
    expect(s.signature).toBe(b[j]!.signature);
    expect(s.route).toEqual([...b[j]!.route].reverse());
    if (j===0) continue;
    const prev = a[j-1]!;
    const last = prev.route.at(-1)!;
    expect(s.route[0]!.y).toBe(last.y);
    for(const row of s.world.tiles) {
      const {biome,elevation,moisture} = row[s.route[0]!.x]!;
      expect(prev.world.tiles[row[0]!.y]![last.x]).toMatchObject({biome,elevation,moisture});
    }
  }
});
it('preserves spent stocks and visited stations across reversal and recovery',()=>{
  const road = caravanRoad(trip,'river');
  const c: ActiveExpedition = {...trip,phase:'outbound', route:road[1]!.route,checkpoint:3,
    caravan:{version:1,seed:'river',signatures:road.map(s=>s.signature),segment:1,visited:[],quivers:{}}};
  const supply = roadside(c,{type:'supplies'})!;
  const loaded = roadside(supply,{type:'transfer',actor:'mithra'})!;
  const after = roadside(loaded,{type:'spend',actor:'mithra'})!;
  const returned = readActiveExpedition(JSON.parse(JSON.stringify({...after,phase:'returning'})))!;
  expect(verifyRoad(returned,road)).toBe(true);
  expect(roadside(returned,{type:'supplies'})).toBeUndefined();
  expect(roadside(returned,{type:'spend',actor:'varuna'})).toBeUndefined();
  const damaged = readActiveExpedition({...after,caravan:{...after.caravan,version:2}})!;
  expect(damaged.phase).toBe('recovery');
  const result = settleExpedition(damaged,{})!;
  expect(result.satchel[reserveId]).toBe(4);
  expect(result.trip.caravan).toBeUndefined();
});

import { crossSegment } from '../src/world/caravan';
it('uses the shared checkpoint and ledger when turning around across a segment boundary',()=>{
  const road = caravanRoad(trip,'turn');
  const first = road[0]!.route;
  const edge: ActiveExpedition = { ...trip, phase:'arrived', route:first, checkpoint:first.length-1,
    cargo:{item_prepared_food:2},revision:19,caravan:{version:1,seed:'turn',segment:0,
      signatures:road.map(s=>s.signature),quivers:{varuna:2},visited:['0/observe']} };
  const outward = crossSegment(edge,road);
  expect(outward.checkpoint).toBe(0);
  expect(outward.caravan?.segment).toBe(1);
  const back = crossSegment({...outward,phase:'returned'},road);
  expect(back).toEqual({...edge,phase:'returning'});
  expect(verifyRoad(back,road)).toBe(true);
  expect(verifyRoad({...back,route:[...first].reverse()},road)).toBe(false);
  expect(crossSegment(back,road)).toBe(back);
});

it('drives back through the same supply stop without refreshing the claim or the terrain', () => {
  const seed = 'return-by-the-bank';
  const road = caravanRoad(reverse, seed);
  const signatures = road.map(part => part.signature);
  const party = (['leadership','scouting','archery','supplies'] as const)
    .map(duty => ({id:duty, name:duty, duty, art:''}));
  let steps = 0;
  function enter(record: ActiveExpedition) {
    const saved = readActiveExpedition(JSON.parse(JSON.stringify(record)))!;
    const restored = caravanRoad(saved, saved.caravan!.seed);
    expect(verifyRoad(saved, restored)).toBe(true);
    expect(restored.map(part => part.signature)).toEqual(signatures);
    return new ExpeditionTravel(saved, restored[saved.caravan!.segment]!.world, party,
      (_, crossed) => { if (crossed) steps++; });
  }
  function drive(sim: ExpeditionTravel, stop: 'station' | 'arrived' | 'returned') {
    sim.command({ type: stop === 'station' ? 'halt-at-campsite' : 'continue' });
    const reached = () => stop === 'station' ? sim.view().campsite?.canPitch : sim.trip.phase === stop;
    for (let tick = 0; tick < 5000 && !reached(); tick++) sim.step();
    expect(reached()).toBe(true);
  }
  const outward = enter({ ...reverse, phase:'outbound', route:road[1]!.route,
    caravan:{version:1,seed,segment:1,signatures,visited:[],quivers:{}} });
  drive(outward,'station');
  const station = outward.trip.checkpoint;
  const claim = { type:'roadside', action:{ type:'supplies' } } as const;
  outward.command(claim);
  expect(outward.trip.cargo[reserveId]).toBe(5);
  drive(outward,'arrived');
  const beyond = enter(crossSegment(outward.trip, road));
  expect(beyond.trip.caravan!.segment).toBe(2);
  drive(beyond,'station');
  beyond.command(claim);
  expect(beyond.trip.cargo[reserveId]).toBe(5);
  const distance = steps;
  beyond.command({ type:'return' });
  drive(beyond,'returned');
  const back = enter(crossSegment(beyond.trip,road));
  expect(back.trip.phase).toBe('returning');
  drive(back,'station');
  expect(back.trip.checkpoint).toBe(station);
  expect(back.trip.caravan!.visited).toEqual(['1/supplies']);
  const prior = back.trip;
  back.command(claim);
  expect(back.trip).toBe(prior);
  expect(back.trip.cargo[reserveId]).toBe(5);
  expect(steps).toBe(2*distance - station);
});
