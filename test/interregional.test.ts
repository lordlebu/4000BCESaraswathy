import { expect, it } from 'vitest';
import { acknowledge, authorized, depart, landed, passengerLanding, passengerDiary, offers, readPassage, unavailable } from '../src/content/interregional';
import { passengerRoads } from '../src/content/expeditionDefinitions';
import { prepareExpedition } from '../src/content/expedition';
import { caravanRoad } from '../src/world/caravan';
import { fieldMaps } from '../src/content/places';
import { MERU_MAP } from '../src/content/meru';

const routes = [...fieldMaps.map(m => m.id), MERU_MAP].flatMap(offers);
it('validates every directed permission and binds the actual keeper', () => {
  expect(routes.map(r => r.mode).sort()).toEqual([...Array(4).fill('maritime'), ...Array(10).fill('overland'), ...Array(6).fill('rail')]);
  for (const o of routes) {
    expect(authorized({...o, to:o.from})).toBe(false);
    expect(authorized({...o, vehicle:'foot'})).toBe(false);
    expect(unavailable(o,null,[o.organizer],true,false)).toBeTruthy();
    expect(unavailable(o,o.origin,[],true,false)).toBeTruthy();
    expect(unavailable(o,o.origin,[o.organizer],false,false)).toBeTruthy();
    expect(unavailable(o,o.origin,[o.organizer],true,true)).toBeTruthy();
    expect(unavailable(o,o.origin,[o.organizer],true,false)).toBeUndefined();
    const start = depart(o,100,'test');
    expect(readPassage(JSON.parse(JSON.stringify(start)))).toEqual(start);
    expect(landed(start,o.to,o.landing)).toBe(start);
    const active = acknowledge(start)!;
    expect(passengerLanding(active, o.to, 'missing', [], 500, 1000)).toBeUndefined();
    const outcome = passengerLanding(active, o.to, o.landing, [], 500, 1000)!;
    expect(outcome.passage?.phase).toBe('arrival');
    expect(outcome.diaryEvents).toHaveLength(1);
    expect(passengerLanding(active, o.to, o.landing, outcome.diaryEvents, 700, 1000)).toEqual(outcome);
    expect(passengerLanding(undefined, o.to, o.landing, undefined, 500, 1000)).toStrictEqual({
      passage: undefined, diaryEvents: undefined
    });
    expect(landed(active,o.to,o.origin)).toBe(active);
    expect(landed(active,o.from,o.origin)?.phase).toBe('return');
    const end = landed(active,o.to,o.landing)!;
    const diary = passengerDiary(end,[],500,1000);
    expect(diary).toHaveLength(1);
    expect(passengerDiary(end,diary,500,1000)).toEqual(diary);
    expect(end.phase).toBe('arrival');
    expect(landed(end,o.to,o.landing)).toBe(end);
    expect(acknowledge(end)).toBeUndefined();
  }
});
it('settles the chosen intermediate railway stop only on landing', () => {
  const stops = offers('field_map_aravali').filter(o => o.mode === 'rail');
  const p = acknowledge(depart(stops.find(o => o.to === MERU_MAP)!,0,'train'))!;
  const midway = stops.find(o => o.to !== MERU_MAP)!;
  expect(landed(p,midway.to,midway.landing)).toMatchObject({phase:'arrival',to:midway.to,id:'train'});
});
it('has eight reciprocal public cart definitions', () => expect(passengerRoads).toHaveLength(8));
for (const forward of passengerRoads.filter(d => !d.corridor!.westbound)) {
  const back = passengerRoads.find(d => d.destination.map === forward.origin.map && d.origin.map === forward.destination.map)!;
  for(let i=0;i<100;i++) it(forward.name+' reverse seed '+i, () => {
    const [a,b] = [forward,back].map(def => caravanRoad(prepareExpedition(def,def.vehicles[0]!,[]),'profile-'+i));
    expect(a!.map(s => s.signature)).toEqual(b!.reverse().map(s => s.signature));
    for(const [j,part] of a!.entries()) expect(part.route).toEqual([...b![j]!.route].reverse());
  });
}
