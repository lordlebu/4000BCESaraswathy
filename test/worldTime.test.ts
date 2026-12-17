import { expect, it } from 'vitest';
import { daylightName, duration, nextVisit, practiceOpen } from '../src/game/worldTime';
import { DAY_MS, hoursToPhase, phaseAt, stationClockMinutes } from '../src/game/dayNight';
import { hoursFor, placedCircuit, travellerState, travellersOn, whereabouts } from '../src/content/travellers';
import { fieldMaps } from '../src/content/places';
import { offers, unavailable } from '../src/content/interregional';
import { worldFor } from '../src/world/bake';
import { journeyFixture } from '../e2e/journey-fixture';
import { decodeJourney } from '../src/save';

it('uses one set of daylight boundaries without rounding the railway clock', () => {
  const boundaries = [270, 360, 480, 660, 840, 1020, 1140, 1260];
  expect(boundaries.map(daylightName)).toEqual(['Before dawn','First light','Morning','High sun','Afternoon','Evening','Dusk','Night']);
  expect([359.999,360,1259.999,1260,1440,1800].map(practiceOpen)).toEqual([false,true,true,false,false,true]);
  expect(stationClockMinutes(hoursToPhase(6), DAY_MS * (2 + 7.5 / 1440))).toBeCloseTo(367.5);
  expect(duration(600, 1200)).toBe('overnight');
  expect([8,720,2880].map(duration)).toEqual(['a short while','half a day','two days']);
});

it('preserves an absolute wait checkpoint and accepts a legacy save', () => {
  const checkpoint = { travelled: DAY_MS * 2, lastWait: 'camp', worldClockOrigin: .45 };
  expect(decodeJourney(JSON.stringify(journeyFixture(checkpoint)))).toMatchObject(checkpoint);
  expect(decodeJourney(JSON.stringify(journeyFixture()))!.lastWait).toBeUndefined();
});

it('finds the first valid later leg even if the requested stop is several days away', () => {
  const hours = { out: .1, in: .5 };
  expect(nextVisit(0, 0, 4, hours, day => day === 3)).toBe(3 * DAY_MS + 1);
  expect(nextVisit(0, 0, 4, hours, () => false)).toBeUndefined();
  expect(nextVisit(0, 0, 4, hours, () => true)).toBe(0);
});

for (const map of fieldMaps) for (const offer of offers(map.id)) {
  it(offer.organizer + ' ' + offer.from + ' to ' + offer.to + ' checks preparation separately from departure', () => {
    expect(unavailable(offer, null, [], true, false, true)).toBeTruthy();
    expect(unavailable(offer, offer.origin, [], true, false)).toBeTruthy();
    expect(unavailable(offer, offer.origin, [offer.organizer], true, false)).toBeUndefined();
    const person = travellersOn(map.id).find(t => t.npcId === offer.organizer);
    if (!person) return;
    expect(unavailable(offer, offer.origin, [], true, false, true)).toBeUndefined();
    expect(unavailable(offer, offer.origin, [], false, false, true)).toBeTruthy();
    const built = worldFor(map, 'departure-time');
    const circuit = placedCircuit(person, built.placed);
    const hours = hoursFor(person.id);
    const present = (day: number, phase: number) => {
      const position = whereabouts(built.world, circuit.map(s => s.at), day, phase, hours, map.id);
      return travellerState(circuit, position)?.atPoi === offer.origin;
    };
    const origin = hoursToPhase(12);
    const delta = nextVisit(0, origin, circuit.length, hours, present)!;
    expect(delta).toBeGreaterThan(0);
    expect(present(Math.floor(delta / DAY_MS), phaseAt(delta, origin))).toBe(true);
  });
}
