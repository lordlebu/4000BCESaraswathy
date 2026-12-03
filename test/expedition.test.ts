import { describe, expect, it, vi } from 'vitest';
import {
  DELIVERY, EXPEDITION_GOODS, cartGround, deliverCargo, expeditionRoute, issueExpeditionSupplies, prepareExpedition,
  provisioned, readActiveExpedition, settleExpedition, transferCargo, validExpeditionRoute
} from '../src/content/expedition';
import { fieldMap } from '../src/content/places';
import { buildFieldMap } from '../src/world/fieldMap';
import { ExpeditionTravel, type TravelMember } from '../src/world/expeditionTravel';
import * as layoutModule from '../src/world/expeditionLayout';
import { buildExpeditionLayout, cartGroundUnder, footprintsOverlap, offsetTravel, overlapsFootprint, PARTY_SPACING, ROAD_SCALE,
  vehicleFootprints, WALKER_CLEARANCE } from '../src/world/expeditionLayout';
import { separation } from '../src/world/encounterMovement';
import { findPath } from '../src/world/pathfind';
import { rangePeople } from '../src/content/archeryPeople';

function fixture(seed = 'expedition-travel') {
  const { world, placed } = buildFieldMap(fieldMap('field_map_twins')!, { seed });
  const places = placed.map(({ poi, at }) => ({ poiId: poi.id, at }));
  return { world, places, route: expeditionRoute(world, places) };
}

function partyFor(seed: string): TravelMember[] {
  return [
    { id: 'varuna', name: 'Varuna', art: 'varuna', duty: 'leadership' },
    { id: 'mithra', name: 'Mithra', art: 'mithra', duty: 'scouting' },
    ...rangePeople(seed).slice(1).map(({ actor, profile }, i): TravelMember =>
      ({ ...actor, id: profile.key, duty: i ? 'supplies' : 'archery' }))
  ];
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
      const layout = buildExpeditionLayout(world, route);
      expect(layout.checkpoints).toHaveLength(route.length);
      for (let index = 1; index < route.length; index++) {
        const from = layout.checkpoints[index - 1]!;
        const to = layout.checkpoints[index]!;
        expect(to.x - from.x).toBe((route[index]!.x - route[index - 1]!.x) * ROAD_SCALE);
        expect(to.d - from.d).toBe((route[index]!.y - route[index - 1]!.y) * ROAD_SCALE);
      }
      const stop = layout.layBy!;
      expect(stop).toBeDefined();
      expect(stop.checkpoint).toBeGreaterThan(0);
      expect(stop.checkpoint).toBeLessThan(route.length - 1);
      expect(stop.area.halfX * stop.area.halfD * 4).toBeGreaterThan(8);
      expect(layout.scenery.some(prop => prop.kind === 'workshop')).toBe(true);
      expect(layout.scenery.every(prop =>
        Math.abs(prop.x - stop.area.x) >= prop.halfX + stop.area.halfX ||
        Math.abs(prop.d - stop.area.d) >= prop.halfD + stop.area.halfD
      )).toBe(true);
      const road = layout.checkpoints[stop.checkpoint]!;
      const { terrain } = layout;
      const sidePath = findPath(terrain.tiles, terrain.width, terrain.height,
        { x: Math.floor(road.x), y: Math.floor(road.d) },
        { x: Math.floor(stop.area.x), y: Math.floor(stop.area.d) },
        tile => cartGround(tile) && !layout.scenery.some(prop => prop.solid &&
          overlapsFootprint({ x: tile.x + .5, d: tile.y + .5 }, prop, WALKER_CLEARANCE)));
      expect(sidePath.length).toBeGreaterThanOrEqual(3);
      expect(sidePath.length).toBeLessThanOrEqual(6);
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

  it('rotates separate cart, yoke and ox footprints around the wagon anchor', () => {
    const at = { x: 4, d: 4 };
    const right = vehicleFootprints(at, 'right');
    const down = vehicleFootprints(at, 'down');
    expect(right).toHaveLength(3);
    for (const [index, part] of right.entries()) {
      const turned = down[index]!;
      expect(part.x - at.x).toBeCloseTo(turned.d - at.d);
      expect(part.halfX).toBe(turned.halfD);
      expect(part.halfD).toBe(turned.halfX);
      expect(overlapsFootprint(part, part)).toBe(true);
    }
    expect(overlapsFootprint({ x: 5.3, d: 4 }, right[2]!, WALKER_CLEARANCE)).toBe(true);
    expect(overlapsFootprint({ x: 5.3, d: 4 }, down[2]!, WALKER_CLEARANCE)).toBe(false);
  });

  it('blocks direct movement into wagon parts and solid workshop scenery', () => {
    const { world, route } = fixture();
    const party: TravelMember[] = [{ id: 'varuna', name: 'Varuna', art: 'varuna', duty: 'leadership' }];
    const trip = { ...prepareExpedition(route), phase: 'arrived' as const, checkpoint: route.length - 1 };
    const travel = new ExpeditionTravel(trip, world, party, () => {});
    const walker = travel.walkers[0]!;
    travel.command({ type: 'control', id: 'varuna' });
    const parts = vehicleFootprints(travel.cart, travel.cartFacing);
    for (const part of parts) {
      const sideways = offsetTravel(part, travel.cartFacing, 0, .82);
      Object.assign(walker, sideways);
      travel.command({ type: 'move', vector: { x: part.x - sideways.x, d: part.d - sideways.d } });
      for (let frame = 0; frame < 60; frame++) travel.step();
      expect(separation(walker, sideways)).toBeGreaterThan(.08);
      expect(overlapsFootprint(walker, part, WALKER_CLEARANCE)).toBe(false);
      expect(separation(walker, part)).toBeLessThan(.81);
    }
    const workshop = travel.layout.scenery.find(prop => prop.kind === 'workshop')!;
    const start = { x: workshop.x, d: workshop.d + workshop.halfD + .41 };
    Object.assign(walker, start);
    travel.command({ type: 'move', vector: { x: 0, d: -1 } });
    for (let frame = 0; frame < 60; frame++) travel.step();
    expect(walker.d).toBeLessThan(start.d);
    expect(walker.d).toBeGreaterThanOrEqual(workshop.d + workshop.halfD + WALKER_CLEARANCE - .00001);
  });

  it.each(['river', 'mountains', 'railway'] as const)('halts before an outer footprint reaches %s off the waypoints', hazard => {
    const { world, route } = fixture();
    const travel = new ExpeditionTravel({ ...prepareExpedition(route), phase: 'outbound' }, world, [], () => {});
    const next = travel.layout.checkpoints[1]!;
    const at = offsetTravel(next, travel.cartFacing, -.9, .7);
    const tile = travel.layout.terrain.tiles[Math.floor(at.d)]![Math.floor(at.x)]!;
    if (hazard === 'railway') tile.track = true;
    else tile.biome = hazard;
    expect(cartGround(world.tiles[route[1]!.y]?.[route[1]!.x])).toBe(true);
    expect(vehicleFootprints(travel.cart, travel.cartFacing)
      .every(part => cartGroundUnder(travel.layout.terrain.tiles, part))).toBe(true);
    travel.command({ type: 'continue' });
    for (let frame = 0; frame < 180; frame++) travel.step();
    expect(travel.state).toBe('Route blocked');
    expect(travel.trip.checkpoint).toBe(0);
    expect(vehicleFootprints(travel.cart, travel.cartFacing)
      .every(part => cartGroundUnder(travel.layout.terrain.tiles, part))).toBe(true);
  });

  it('reserves safe positions on reload when the preferred formation is obstructed', () => {
    const seed = 'expedition-travel';
    const { world, route } = fixture(seed);
    const layout = buildExpeditionLayout(world, route);
    const parked = layout.checkpoints[0]!;
    const next = layout.checkpoints[1]!;
    const facing = parked.x < next.x ? 'right' : parked.x > next.x ? 'left' : parked.d < next.d ? 'down' : 'up';
    const horizontal = facing === 'left' || facing === 'right';
    const obstacles = [-1, 1].map(side => ({
      ...offsetTravel(parked, facing, .1, side * 1.25),
      halfX: horizontal ? 1.95 : .45, halfD: horizontal ? .45 : 1.95,
      kind: 'garden' as const, variant: 0, solid: true
    }));
    const mock = vi.spyOn(layoutModule, 'buildExpeditionLayout').mockReturnValue({ ...layout, scenery: obstacles });
    try {
      const members = partyFor(seed);
      const travel = new ExpeditionTravel({ ...prepareExpedition(route), phase: 'outbound' }, world, members, () => {});
      expect(travel.state).toBe('Halted');
      expect(travel.walkers.map(walker => walker.id)).toEqual(members.map(member => member.id));
      const solids = [...vehicleFootprints(travel.cart, travel.cartFacing), ...obstacles];
      for (const [index, walker] of travel.walkers.entries()) {
        expect(solids.some(part => overlapsFootprint(walker, part, WALKER_CLEARANCE))).toBe(false);
        expect(travel.walkers.slice(index + 1).every(other => separation(walker, other) >= PARTY_SPACING)).toBe(true);
      }
    } finally {
      mock.mockRestore();
    }
  });

  const convoySeeds = ['expedition-travel', 'expedition-party-playtest', 'a', 'b', 'c', 'd', 'e', 'f'];
  it.each(convoySeeds)('retains convoy clearance on travel, halt, regroup, reload and return for %s', seed => {
    const { world, route } = fixture(seed);
    const members = partyFor(seed);
    const seen: number[] = [];
    let travel = new ExpeditionTravel({ ...prepareExpedition(route), phase: 'outbound' }, world, members,
      trip => seen.push(trip.checkpoint));
    const facings = new Set<string>();
    const run = (frames: number) => {
      const solids = travel.layout.scenery.filter(prop => prop.solid);
      for (let i = 0; i < frames; i++) {
        travel.step();
        facings.add(travel.cartFacing);
        const footprints = vehicleFootprints(travel.cart, travel.cartFacing);
        if (footprints.some(part => !cartGroundUnder(travel.layout.terrain.tiles, part) ||
          solids.some(prop => footprintsOverlap(prop, part)))) {
          throw new Error(`Left cart-compatible road at checkpoint ${travel.trip.checkpoint}`);
        }
        for (const [index, walker] of travel.walkers.entries()) {
          if (footprints.some(part => overlapsFootprint(walker, part, WALKER_CLEARANCE - .001)) ||
              solids.some(prop => overlapsFootprint(walker, prop, WALKER_CLEARANCE - .001)) ||
              travel.walkers.slice(index + 1).some(other => separation(walker, other) < PARTY_SPACING - .001)) {
            throw new Error(`Lost convoy clearance at road checkpoint ${travel.trip.checkpoint}`);
          }
        }
      }
    };
    expect(travel.walkers.map(actor => actor.id)).toEqual(members.map(actor => actor.id));
    travel.command({ type: 'control', id: 'mithra' });
    travel.command({ type: 'order', order: 'hold', recipient: { type: 'individual', actorId: 'outside-party' } });
    expect(travel.walkers.every(actor => actor.order === null)).toBe(true);
    travel.command({ type: 'order', order: 'regroup', recipient: { type: 'all' } });
    expect(travel.walkers.find(actor => actor.id === 'mithra')?.order).toBeNull();
    travel.command({ type: 'control', id: null });
    travel.command({ type: 'continue' });
    run(170);
    expect(travel.trip.checkpoint).toBeGreaterThan(0);
    travel.command({ type: 'halt' });
    const halted = { ...travel.cart };
    travel.command({ type: 'order', order: 'regroup', recipient: { type: 'all' } });
    run(30);
    expect(travel.cart).toEqual(halted);

    const loaded = readActiveExpedition(JSON.parse(JSON.stringify(travel.trip)))!;
    travel = new ExpeditionTravel(loaded, world, members, trip => seen.push(trip.checkpoint));
    run(30);
    expect(travel.state).toBe('Halted');
    expect(travel.trip.checkpoint).toBe(loaded.checkpoint);
    travel.command({ type: 'continue' });
    run(2600);
    expect(travel.trip.phase).toBe('arrived');
    travel.command({ type: 'return' });
    run(2600);
    expect(travel.trip.phase).toBe('returned');
    expect(seen.at(-1)).toBe(0);
    if (seed === 'expedition-travel') expect(facings).toEqual(new Set(['up', 'down', 'left', 'right']));
  });
});
