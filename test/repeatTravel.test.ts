import { roadside } from '../src/content/roadside';
import { expect,it } from 'vitest';
import { offers } from '../src/content/interregional';
import { fieldMaps } from '../src/content/places';
import { journeyRoad } from '../src/content/expeditionDefinitions';
import { issueExpeditionSupplies, prepareExpedition, provisioned, readActiveExpedition,
  requiredCargo, settleExpedition, transferCargo, type ActiveExpedition } from '../src/content/expedition';
import { prepare, tasks, FOOD } from '../src/content/provisions';
import { yieldsAt } from '../src/content/gathering';
import { buildFieldMap } from '../src/world/fieldMap';
import { caravanRoad, verifyRoad } from '../src/world/caravan';
import { ExpeditionTravel } from '../src/world/expeditionTravel';
import type { Satchel } from '../src/content/satchel';

const seed='second-trip';
function harvest(map:string) {
  const {world}=buildFieldMap(fieldMaps.find(m=>m.id===map)!,{seed});
  return world.tiles.flat().flatMap(t=>yieldsAt(seed,t,t.biome))
    .map(m=>m.id).filter(id=>tasks['Prepare food'].inputs.includes(id));
}
for (const m of fieldMaps.filter(m=>offers(m.id).some(o=>journeyRoad(o)))) {
  it('has local food for four at '+m.id,()=>expect(harvest(m.id).length).toBeGreaterThanOrEqual(4));
}

const services=offers('field_map_lothal').filter(o=>o.organizer==='npc_kunch' && o.vehicle==='vehicle_elephantbird_cart');
const roadTo=(to:string)=>journeyRoad(services.find(o=>o.to===to)!)!;
const first=roadTo('field_map_narmada'), second=roadTo('field_map_dwarka');
it.each([2,3,4])('feeds %i, packs, reverses and reloads for Kunch without another issue',n=>{
  const party=(['leadership','scouting','archery','supplies'] as const).slice(0,n)
    .map(duty=>({id:duty,duty,name:duty,art:''}));
  function load(def:typeof first,trip:ActiveExpedition,satchel:Satchel){
    for(const [id,q] of Object.entries(requiredCargo(def,n))) {
      if(q) ({trip,satchel}=transferCargo(trip,satchel,id,q)!);
    }
    expect(provisioned(def,trip.cargo,n)).toBe(true);
    return {trip,satchel};
  }
  const kit=issueExpeditionSupplies(prepareExpedition(first,first.vehicles[0]!,[]),{},n)!;
  const {trip,satchel}=load(first,kit.trip,kit.satchel);
  const road=caravanRoad(trip,seed);
  const enter=(record:ActiveExpedition)=>{
    const saved=readActiveExpedition(JSON.parse(JSON.stringify(record)))!;
    expect(verifyRoad(saved,road)).toBe(true);
    return new ExpeditionTravel(saved,road[0]!.world,party,()=>{});
  };
  let sim=enter({...trip,phase:'outbound',route:road[0]!.route,
    caravan:{version:1,seed,segment:0,signatures:road.map(r=>r.signature),visited:[],quivers:{}}});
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
  expect(sim.trip.cargo[FOOD]).toBeUndefined();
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
  expect(issueExpeditionSupplies(again,home.satchel,n)).toBeNull();
  let stock=home.satchel;
  for(const id of harvest('field_map_lothal').slice(0,n)) stock=prepare({...stock,[id]:1},'Prepare food');
  const next=load(second,again,stock);
  expect(next.trip.cargo).toEqual(trip.cargo);
  expect(next.satchel).toEqual(satchel);
  expect(settleExpedition(next.trip,next.satchel)!.satchel).toEqual(stock);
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
    caravan:{version:1,seed,segment:0,signatures:road.map(r=>r.signature),visited:[],quivers:{varuna:1}}},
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
  sim.command({type:'roadside',action:{type:'spend',actor:'varuna'}});
  expect(sim.trip.caravan?.quivers.varuna).toBe(0);
  expect(commits).toBe(before.commits+1);
});

it('loads optional Kunch ammunition and returns just the unspent arrows from the plateau',()=>{
  const issued=issueExpeditionSupplies(prepareExpedition(first,first.vehicles[0]!,[]),{},2)!;
  expect(requiredCargo(first,2).item_practice_arrow).toBe(0);
  const loaded=transferCargo(issued.trip,issued.satchel,'item_practice_arrow',2)!;
  expect(loaded.satchel.item_practice_arrow).toBe(8);
  const road=caravanRoad(loaded.trip,seed);
  const outbound: ActiveExpedition={...loaded.trip,phase:'outbound',route:road[1]!.route,
    caravan:{version:1,segment:1,seed,signatures:road.map(r=>r.signature),visited:[],quivers:{}}};
  const armed=roadside(outbound,{type:'transfer',actor:'varuna'})!;
  expect(armed.caravan?.quivers.varuna).toBe(2);
  const spent=roadside(armed,{type:'spend',actor:'varuna'})!;
  expect(settleExpedition(spent,loaded.satchel)!.satchel.item_practice_arrow).toBe(9);
});
