import { expect,it } from 'vitest';
import { offers } from '../src/content/interregional';
import { journeyRoad } from '../src/content/expeditionDefinitions';
import { prepareExpedition, readActiveExpedition,
  settleExpedition, type ActiveExpedition } from '../src/content/expedition';
import { caravanRoad, verifyRoad } from '../src/world/caravan';
import { ExpeditionTravel } from '../src/world/expeditionTravel';

const seed='second-trip';
const services=offers('field_map_lothal').filter(o=>o.organizer==='npc_kunch' && o.vehicle==='vehicle_elephantbird_cart');
const roadTo=(to:string)=>journeyRoad(services.find(o=>o.to===to)!)!;
const first=roadTo('field_map_narmada'), second=roadTo('field_map_dwarka');
it.each([2,3,4])('carries %i, reverses and reloads for Kunch without supplies',n=>{
  const party=(['leadership','scouting','archery','supplies'] as const).slice(0,n)
    .map(duty=>({id:duty,duty,name:duty,art:''}));
  const trip=prepareExpedition(first,first.vehicles[0]!,[]);
  const satchel = {};
  const road=caravanRoad(trip,seed);
  const enter=(record:ActiveExpedition)=>{
    const saved=readActiveExpedition(JSON.parse(JSON.stringify(record)))!;
    expect(verifyRoad(saved,road)).toBe(true);
    return new ExpeditionTravel(saved,road[0]!.world,party,()=>{});
  };
  let sim=enter({...trip,phase:'outbound',route:road[0]!.route,
    caravan:{version:1,seed,segment:0,signatures:road.map(r=>r.signature),visited:[]}});
  for(const type of ['halt-at-campsite','make-camp','camp-activity','pack-camp'] as const){
    sim.command(type==='camp-activity'?{type,activity:'meal'}:{type});
    const finished=()=>type==='halt-at-campsite' ? sim.view().campsite?.canPitch
      : type==='make-camp' ? sim.trip.camp?.stage==='established'
      : type==='camp-activity' ? sim.trip.camp?.ate
      : sim.trip.camp?.stage==='ready' && sim.view().formedUp;
    for(let i=0;i<5000 && !finished();i++) sim.step();
    expect(finished()).toBe(true);
  }
  expect(sim.trip.checkpoint).toBeGreaterThan(0);
  expect(sim.trip.camp).toMatchObject({stage:'ready',ate:true});
  sim=enter(sim.trip);
  const lead=sim.walkers[0]!;
  expect(sim.clearShot(lead)).toBe(true);
  expect(sim.clearShot({x:-1,d:lead.d})).toBe(false);
  sim.command({type:'return'});
  for(let i=0;i<5000 && sim.trip.phase!=='returned';i++) sim.step();
  expect(sim.trip.phase).toBe('returned');
  const home=settleExpedition(sim.trip,satchel)!;
  const again=prepareExpedition(second,second.vehicles[0]!,[],home.trip);
  expect(settleExpedition(again,home.satchel).satchel).toEqual({});
});

it('sidesteps at a clearing without moving the cart, spending time or replacing the road',()=>{
  const seed='road-company/old-river/0';
  const offer=offers('field_map_lothal').find(o=>o.vehicle==='vehicle_ox_cart'&&o.to==='field_map_dwarka')!;
  const trip=prepareExpedition(journeyRoad(offer)!,offer.vehicle,[]);
  const road=caravanRoad(trip,seed);
  const members=(['leadership','scouting'] as const).map((duty,i)=>({
    id:i?'mithra':'varuna',duty,name:duty,art:''
  }));
  let commits=0;
  const sim=new ExpeditionTravel({...trip,phase:'outbound',route:road[0]!.route,
    caravan:{version:1,seed,segment:0,signatures:road.map(r=>r.signature),visited:[]}},
    road[0]!.world,members,()=>commits++);
  sim.command({type:'halt-at-campsite'});
  for(let i=0;i<5000&&!sim.view().campsite?.canPitch;i++)sim.step();
  expect(sim.view().campsite?.canPitch).toBe(true);
  const before={trip:sim.trip,cart:{...sim.cart},commits,d:sim.walkers[0]!.d};
  for(let i=0;i<10;i++)sim.drillStep({x:0,d:1});
  expect(sim.walkers[0]!.d).toBeGreaterThan(before.d);
  expect(sim.cart).toEqual(before.cart);
  expect(sim.trip).toBe(before.trip);
  expect(commits).toBe(before.commits);
});
