import { describe, expect, it } from 'vitest';
import {
  DELIVERY, EXPEDITION_GOODS, cartGround, deliverCargo, expeditionRoute, issueExpeditionSupplies, prepareExpedition,
  provisioned, readActiveExpedition, settleExpedition, transferCargo, validExpeditionRoute
} from '../src/content/expedition';
import { fieldMap } from '../src/content/places';
import { buildFieldMap } from '../src/world/fieldMap';
import { ExpeditionTravel, type TravelMember } from '../src/world/expeditionTravel';
import { rangePeople } from '../src/content/archeryPeople';

function fixture(seed = 'expedition-travel') {
  const { world, placed } = buildFieldMap(fieldMap('field_map_twins')!, { seed });
  const places = placed.map(({ poi, at }) => ({ poiId: poi.id, at }));
  return { world, places, route: expeditionRoute(world, places) };
}

describe('Harappa workshop expedition', () => {
  it('takes a short cart-compatible road to the workshop across seeded layouts', () => {
    for (const seed of ['expedition-party-playtest', 'expedition-travel', 'a', 'b', 'c', 'd', 'e', 'f']) {
      const { world, places, route } = fixture(seed);
      expect(route[0]).toEqual({ x: 19, y: 17 });
      expect(route.at(-1)).toEqual({ x: 15, y: 19 });
      expect(route.length).toBeGreaterThan(3);
      expect(route.length).toBeLessThanOrEqual(13);
      expect(validExpeditionRoute(world, places, route)).toBe(true);
    }
  });

  it('rejects rail, mountain and water tiles even on a road, and reports a blocked destination', () => {
    const { world, places, route } = fixture();
    const target = route.at(-1)!;
    const end = world.tiles[target.y]![target.x]!;
    for (const tile of [{ ...end, track: true }, { ...end, biome: 'mountains' as const }, { ...end, biome: 'river' as const }]) {
      expect(cartGround(tile)).toBe(false);
      world.tiles[target.y]![target.x] = tile;
      expect(expeditionRoute(world, places)).toEqual([]);
      expect(validExpeditionRoute(world, places, route)).toBe(false);
    }
  });

  it('issues supplies once and conserves quantities on loading, cancellation, delivery and refund', () => {
    const { route } = fixture();
    const issued = issueExpeditionSupplies(prepareExpedition(route), { keep: 3 }, 3)!;
    expect(issueExpeditionSupplies(issued.trip, issued.satchel, 3)).toBeNull();
    let { trip, satchel } = issued;
    expect(transferCargo(trip, satchel, DELIVERY, 2)).toBeNull();
    expect(transferCargo(trip, satchel, DELIVERY, -1)).toBeNull();
    expect(transferCargo(trip, satchel, DELIVERY, .5)).toBeNull();
    for (const [id] of EXPEDITION_GOODS) {
      ({ trip, satchel } = transferCargo(trip, satchel, id, issued.satchel[id]!)!);
    }
    expect(provisioned(trip.cargo, 3)).toBe(true);
    expect(satchel).toEqual({ keep: 3 });
    const cancelled = settleExpedition(trip, satchel);
    expect(cancelled.satchel).toEqual(issued.satchel);
    expect(issueExpeditionSupplies(prepareExpedition(route, cancelled.trip), cancelled.satchel, 3)).toBeNull();

    trip = deliverCargo({ ...trip, phase: 'arrived' });
    expect(trip.delivered).toBe(true);
    expect(deliverCargo(trip)).toBe(trip);
    const returned = settleExpedition(trip, satchel);
    expect(returned.satchel[DELIVERY]).toBeUndefined();
    expect(returned.satchel.item_prepared_food).toBe(3);
    expect(settleExpedition(returned.trip, returned.satchel)).toEqual(returned);
  });

  it('travels with the existing identities, halts, restores a checkpoint and reverses safely', () => {
    const seed = 'expedition-travel';
    const { world, route } = fixture(seed);
    const people = rangePeople(seed).slice(1);
    const members: TravelMember[] = [
      { id: 'varuna', name: 'Varuna', art: 'varuna', duty: 'leadership' },
      { id: 'mithra', name: 'Mithra', art: 'mithra', duty: 'scouting' },
      ...people.map(({ actor, profile }, i): TravelMember =>
        ({ ...actor, id: profile.key, duty: i ? 'supplies' : 'archery' }))
    ];
    const seen: number[] = [];
    let travel = new ExpeditionTravel({ ...prepareExpedition(route), phase: 'outbound' }, world, members,
      trip => seen.push(trip.checkpoint));
    const run = (frames: number) => { for (let i = 0; i < frames; i++) travel.step(); };
    expect(travel.walkers.map(actor => actor.id)).toEqual(members.map(actor => actor.id));
    travel.command({ type: 'control', id: 'mithra' });
    travel.command({ type: 'order', order: 'hold', recipient: { type: 'individual', actorId: 'outside-party' } });
    expect(travel.walkers.every(actor => actor.order === null)).toBe(true);
    travel.command({ type: 'order', order: 'regroup', recipient: { type: 'all' } });
    expect(travel.walkers.find(actor => actor.id === 'mithra')?.order).toBeNull();
    travel.command({ type: 'control', id: null });
    travel.command({ type: 'continue' });
    run(112);
    expect(travel.trip.checkpoint).toBeGreaterThan(0);
    travel.command({ type: 'halt' });
    const halted = { ...travel.cart };
    run(30);
    expect(travel.cart).toEqual(halted);

    const loaded = readActiveExpedition(JSON.parse(JSON.stringify(travel.trip)))!;
    travel = new ExpeditionTravel(loaded, world, members, trip => seen.push(trip.checkpoint));
    run(30);
    expect(travel.state).toBe('Halted');
    expect(travel.trip.checkpoint).toBe(loaded.checkpoint);
    travel.command({ type: 'continue' });
    run(1800);
    expect(travel.trip.phase).toBe('arrived');
    travel.command({ type: 'return' });
    run(1800);
    expect(travel.trip.phase).toBe('returned');
    expect(seen.at(-1)).toBe(0);
  });
});
