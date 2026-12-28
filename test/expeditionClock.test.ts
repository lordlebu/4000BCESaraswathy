import { expect, it } from 'vitest';
import { travelTimeMs } from '../src/game/dayNight';
import { stepCostOn } from '../src/content/species';
import { ExpeditionClock, expeditionLegMs } from '../src/game/expeditionClock';
import { prepareExpedition } from '../src/content/expedition';
import { offers } from '../src/content/interregional';
import { journeyRoad } from '../src/content/expeditionDefinitions';
import { caravanRoad, crossSegment } from '../src/world/caravan';
import { ExpeditionTravel } from '../src/world/expeditionTravel';

it('bounds work, carries fractional time and leaves hidden time behind', () => {
  const clock = new ExpeditionClock();
  expect(clock.advance(500)).toBe(30);
  expect(clock.advance(1200)).toBe(60);
  expect(clock.advance(50)).toBe(15);
  expect(clock.advance(16)).toBe(0);
  expect(clock.advance(1)).toBe(1);
  expect(clock.advance(5000, true)).toBe(0);
  expect(clock.advance(20000)).toBe(0);
  expect(clock.advance(100)).toBe(6);
});

for (const [from, to] of [['lothal', 'narmada'], ['dwarka', 'lothal']]) {
  it('preserves Elephantbird checkpoints and elapsed ticks on slow frames from ' + from, () => {
    const offer = offers('field_map_' + from).find(o => o.to === 'field_map_' + to && o.mode === 'overland')!;
    const draft = prepareExpedition(journeyRoad(offer)!, offer.vehicle, []);
    const seed = 'jambhudweepa-evening';
    const road = caravanRoad(draft, seed);
    const members = (['leadership','scouting','supplies','archery'] as const).map(duty =>
      ({ id: duty, duty, name: duty, art: '' }));
    let trip = { ...draft, route: road[0]!.route, phase: 'outbound' as const,
      caravan: { version: 1 as const, segment: 0, seed, signatures: road.map(s => s.signature), visited: [], quivers: {} }
    } as typeof draft;
    for (const stretch of road) {
      const { world, route } = stretch;
      expect(expeditionLegMs(world, route.slice(0, 1))).toBe(0);
      const elapsed = route.slice(1).reduce((sum, p) =>
        sum + travelTimeMs(stepCostOn(world.tiles[p.y]![p.x]!)), 0);
      expect(expeditionLegMs(world, route)).toBe(elapsed);
      function run(frame: number) {
        const clock = new ExpeditionClock();
        const marks: number[] = [];
        const travel = new ExpeditionTravel(trip, stretch.world, members, t => marks.push(t.checkpoint));
        travel.command({ type: 'continue' });
        let elapsed = 0;
        while (travel.trip.phase !== 'arrived' && elapsed < 90000) {
          elapsed += frame;
          const count = clock.advance(frame);
          for (let j = 0; j < count; j++) {
            travel.step();
            if (travel.state === 'At destination') break;
          }
        }
        expect(travel.trip.phase).toBe('arrived');
        return { marks, elapsed, end: travel.trip };
      }
      const normal = run(1000 / 60), slow = run(400);
      expect(slow.marks).toEqual(normal.marks);
      expect(slow.end).toEqual(normal.end);
      expect(Math.abs(slow.elapsed - normal.elapsed)).toBeLessThanOrEqual(401);
      trip = crossSegment(slow.end, road);
    }
    expect(trip.phase).toBe('arrived');
  });
}
