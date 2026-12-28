import { fitCampFrame } from '../src/game/expeditionFraming';
import { describe, expect, it, vi } from 'vitest';
import {
  deliverCargo, fillExpeditionCargo, issueExpeditionSupplies, prepareExpedition, provisioned, readActiveExpedition, settleExpedition,
  transferCargo, partyFitsTransport, expeditionLocksParty, type ActiveExpedition
} from '../src/content/expedition';
import { expeditionAt, expeditionDefinitions, HARAPPA_WORKSHOP as definition, resolveExpedition } from '../src/content/expeditionDefinitions';
import { finishExpeditionJourney } from '../src/content/expeditionDiary';
import { expeditionRoute, routeFitsVehicle, validExpeditionRoute } from '../src/world/expeditionRoute';
import { roadExpedition, roadGround, type RoadTransport } from '../src/world/expeditionTransport';
import { vehicles } from '../src/content/making';
import type { Point } from '../src/world/types';
import { acceptsExpeditionCommit, finishCampActivity } from '../src/content/expeditionCamp';
import { fitExpeditionCamp } from '../src/world/expeditionCampLayout';
import { fieldMap } from '../src/content/places';
import { buildFieldMap } from '../src/world/fieldMap';
import { ExpeditionTravel, type TravelMember } from '../src/world/expeditionTravel';
import * as layoutModule from '../src/world/expeditionLayout';
import { buildExpeditionLayout, roadGroundUnder, footprintsOverlap, offsetTravel, overlapsFootprint, PARTY_SPACING, ROAD_SCALE,
  vehicleFootprints, WALKER_CLEARANCE } from '../src/world/expeditionLayout';
import { separation } from '../src/world/encounterMovement';
import { findPath } from '../src/world/pathfind';
import { rangePeople } from '../src/content/archeryPeople';

const map = definition.origin.map;
const vehicle = definition.vehicles[0];
const DELIVERY = definition.objective.cargo;

function prepare(route: readonly Point[], previous?: ActiveExpedition) {
  return prepareExpedition(definition, vehicle, route, previous);
}

const { transport } = roadExpedition(prepare([]))!;

function fixture(seed = 'expedition-travel') {
  const { world, placed } = buildFieldMap(fieldMap(map)!, { seed });
  const places = placed.map(({ poi, at }) => ({ poiId: poi.id, at }));
  return { world, places, route: expeditionRoute(definition, transport, map, world, places) };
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
  it('resolves registered origins and only offers the supported canonical transport', () => {
    const { world, places, route } = fixture();
    const trip = prepare(route);
    expect(new Set(expeditionDefinitions.map(candidate => candidate.id)).size).toBe(expeditionDefinitions.length);
    expect(expeditionAt(map, definition.origin.poi)).toBe(definition);
    expect(expeditionAt('field_map_lothal', definition.origin.poi)).toBeUndefined();
    expect(resolveExpedition(trip)?.transport.vehicle).toBe(vehicles.find(candidate => candidate.id === vehicle));
    expect(partyFitsTransport(4, transport)).toBe(true);
    expect(partyFitsTransport(5, transport)).toBe(false);
    expect(resolveExpedition({ ...trip, vehicle: 'vehicle_ostrich_tram' })).toBeUndefined();
    expect(validExpeditionRoute(trip, 'field_map_lothal', world, places)).toBe(false);
    expect(validExpeditionRoute({ ...trip, phase: 'arrived', checkpoint: 0 }, map, world, places)).toBe(false);
  });

  it('checks the selected terrain permissions and sweeps its footprint away from the road centres', () => {
    const { world, route } = fixture();
    const layout = buildExpeditionLayout(world, route, definition, transport);
    expect(routeFitsVehicle(layout, transport)).toBe(true);
    const first = layout.checkpoints[0]!;
    const next = layout.checkpoints[1]!;
    const facing = first.x < next.x ? 'right' : first.x > next.x ? 'left' : first.d < next.d ? 'down' : 'up';
    const verge = offsetTravel(first, facing, 1, .8);
    const tile = layout.terrain.tiles[Math.floor(verge.d)]![Math.floor(verge.x)]!;
    expect(tile.road).toBe(false);
    tile.biome = 'coast';
    const coastal: RoadTransport = { ...transport, vehicle: vehicles.find(v => v.id === 'vehicle_elephantbird_cart')! };
    expect(roadGround(transport, tile)).toBe(false);
    expect(roadGround(coastal, tile)).toBe(true);
    expect(routeFitsVehicle(layout, transport)).toBe(false);
    expect(routeFitsVehicle(layout, coastal)).toBe(true);
    expect(routeFitsVehicle(layout, { ...coastal, parts: { ...coastal.parts,
      cart: { ...coastal.parts.cart!, halfWidth: .8, halfLength: 10 } } })).toBe(false);
  });

  it('recovers incompatible expeditions once and keeps the journey-wide starter entitlement', () => {
    const saved = { ...prepare(fixture().route), id: 'missing-definition', vehicle: 'vehicle_ostrich_tram',
      phase: 'returning', issued: true, delivered: true, cargo: { material_reed_fibre: 2, item_prepared_food: 0 } };
    const current = readActiveExpedition(saved)!;
    expect(current).toMatchObject({ phase: 'recovery', route: [], cargo: { material_reed_fibre: 2 } });
    expect(expeditionLocksParty(current)).toBe(true);
    expect(resolveExpedition(current)).toBeUndefined();
    const finished = finishExpeditionJourney(current, current, { material_reed_fibre: 1 }, [], 2, map, ['Varuna', 'Mithra'], true)!;
    expect(finished.satchel).toEqual({ material_reed_fibre: 3 });
    expect(finished.entries).toEqual([expect.objectContaining({ eventId: 'expedition-recovery', choiceId: 'recovered' })]);
    const reloaded = readActiveExpedition(JSON.parse(JSON.stringify(finished.trip)))!;
    expect(reloaded).toMatchObject({ phase: 'returned', issued: true, cargo: {} });
    expect(finishExpeditionJourney(reloaded, current, finished.satchel, finished.entries!, 2, map, [], true)).toBeNull();
    expect(issueExpeditionSupplies(prepare(fixture().route, reloaded), finished.satchel, 2)).toBeNull();
  });

  it('takes a short cart-compatible road to the workshop across seeded layouts', () => {
    for (const seed of ['expedition-party-playtest', 'expedition-travel', 'a', 'b', 'c', 'd', 'e', 'f']) {
      const { world, places, route } = fixture(seed);
      expect(route[0]).toEqual({ x: 19, y: 17 });
      expect(route.at(-1)).toEqual({ x: 15, y: 19 });
      expect(route.length).toBeGreaterThan(3);
      expect(route.length).toBeLessThanOrEqual(13);
      expect(validExpeditionRoute(prepare(route), map, world, places)).toBe(true);
      const layout = buildExpeditionLayout(world, route, definition, transport);
      expect(layout.checkpoints).toHaveLength(route.length);
      for (let index = 1; index < route.length; index++) {
        const from = layout.checkpoints[index - 1]!;
        const to = layout.checkpoints[index]!;
        expect(to.x - from.x).toBe((route[index]!.x - route[index - 1]!.x) * ROAD_SCALE);
        expect(to.d - from.d).toBe((route[index]!.y - route[index - 1]!.y) * ROAD_SCALE);
      }
      expect(layout.campSite, `camp on seed ${seed}`).toBeDefined();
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
        tile => roadGround(transport, tile) && !layout.scenery.some(prop => prop.solid &&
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
      expect(roadGround(transport, tile)).toBe(false);
      world.tiles[target.y]![target.x] = tile;
      expect(expeditionRoute(definition, transport, map, world, places)).toEqual([]);
      expect(validExpeditionRoute(prepare(route), map, world, places)).toBe(false);
    }
  });

  it('fills only missing cargo and charges the same stock as manual transfers', () => {
    const { route } = fixture();
    const issued = issueExpeditionSupplies(prepare(route), { keep: 3 }, 3)!;
    const partial = transferCargo(issued.trip, issued.satchel, DELIVERY, 1)!;
    const filled = fillExpeditionCargo(partial.trip, partial.satchel, 3)!;
    expect(filled.satchel).toEqual({ keep: 3 });
    expect(filled.trip.cargo).toEqual(Object.fromEntries(definition.supplies.map(({ id }) => [id, issued.satchel[id]])));
    expect(fillExpeditionCargo(filled.trip, issued.satchel, 3)).toEqual({ trip: filled.trip, satchel: issued.satchel });
    expect(fillExpeditionCargo({ ...filled.trip, phase: 'outbound' }, issued.satchel, 3)).toBeUndefined();
  });

  it('issues supplies once and conserves quantities on loading, cancellation, delivery and refund', () => {
    const { route } = fixture();
    const issued = issueExpeditionSupplies(prepare(route), { keep: 3 }, 3)!;
    expect(issueExpeditionSupplies(issued.trip, issued.satchel, 3)).toBeNull();
    let { trip, satchel } = issued;
    expect(transferCargo(trip, satchel, DELIVERY, 2)).toBeNull();
    expect(transferCargo(trip, satchel, DELIVERY, -1)).toBeNull();
    expect(transferCargo(trip, satchel, DELIVERY, .5)).toBeNull();
    for (const { id } of definition.supplies) {
      ({ trip, satchel } = transferCargo(trip, satchel, id, issued.satchel[id]!)!);
    }
    expect(provisioned(definition, trip.cargo, 3)).toBe(true);
    expect(satchel).toEqual({ keep: 3 });
    const cancelled = settleExpedition(trip, satchel)!;
    expect(cancelled.satchel).toEqual(issued.satchel);
    expect(issueExpeditionSupplies(prepare(route, cancelled.trip), cancelled.satchel, 3)).toBeNull();

    trip = deliverCargo({ ...trip, phase: 'arrived' });
    expect(trip.delivered).toBe(true);
    expect(deliverCargo(trip)).toBe(trip);
    const returned = settleExpedition(trip, satchel)!;
    expect(returned.satchel[DELIVERY]).toBeUndefined();
    expect(returned.satchel.item_prepared_food).toBe(3);
    expect(settleExpedition(returned.trip, returned.satchel)).toEqual(returned);
  });

  it('rotates separate cart, yoke and ox footprints around the wagon anchor', () => {
    const at = { x: 4, d: 4 };
    const right = vehicleFootprints(transport, at, 'right');
    const down = vehicleFootprints(transport, at, 'down');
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
    const trip = { ...prepare(route), phase: 'arrived' as const, checkpoint: route.length - 1 };
    const travel = new ExpeditionTravel(trip, world, party, () => {});
    const walker = travel.walkers[0]!;
    travel.command({ type: 'control', id: 'varuna' });
    const parts = vehicleFootprints(transport, travel.cart, travel.cartFacing);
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
    const travel = new ExpeditionTravel({ ...prepare(route), phase: 'outbound' }, world, [], () => {});
    const next = travel.layout.checkpoints[1]!;
    const at = offsetTravel(next, travel.cartFacing, -.9, .7);
    const tile = travel.layout.terrain.tiles[Math.floor(at.d)]![Math.floor(at.x)]!;
    if (hazard === 'railway') tile.track = true;
    else tile.biome = hazard;
    expect(roadGround(transport, world.tiles[route[1]!.y]?.[route[1]!.x])).toBe(true);
    expect(vehicleFootprints(transport, travel.cart, travel.cartFacing)
      .every(part => roadGroundUnder(transport, travel.layout.terrain.tiles, part))).toBe(true);
    travel.command({ type: 'continue' });
    for (let frame = 0; frame < 180; frame++) travel.step();
    expect(travel.state).toBe('Route blocked');
    expect(travel.trip.checkpoint).toBe(0);
    expect(vehicleFootprints(transport, travel.cart, travel.cartFacing)
      .every(part => roadGroundUnder(transport, travel.layout.terrain.tiles, part))).toBe(true);
  });

  it('reserves safe positions on reload when the preferred formation is obstructed', () => {
    const seed = 'expedition-travel';
    const { world, route } = fixture(seed);
    const layout = buildExpeditionLayout(world, route, definition, transport);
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
      const travel = new ExpeditionTravel({ ...prepare(route), phase: 'outbound' }, world, members, () => {});
      expect(travel.state).toBe('Halted');
      expect(travel.walkers.map(walker => walker.id)).toEqual(members.map(member => member.id));
      const solids = [...vehicleFootprints(transport, travel.cart, travel.cartFacing), ...obstacles];
      for (const [index, walker] of travel.walkers.entries()) {
        expect(solids.some(part => overlapsFootprint(walker, part, WALKER_CLEARANCE))).toBe(false);
        expect(travel.walkers.slice(index + 1).every(other => separation(walker, other) >= PARTY_SPACING)).toBe(true);
      }
    } finally {
      mock.mockRestore();
    }
  });

  it('rejects a camp when railway cuts through the planned hearth', () => {
    const { world, route } = fixture();
    const layout = buildExpeditionLayout(world, route, definition, transport);
    const site = layout.campSite!;
    const hearth = site.props.find(prop => prop.kind === 'hearth')!;
    layout.terrain.tiles[Math.floor(hearth.d)]![Math.floor(hearth.x)]!.track = true;
    expect(fitExpeditionCamp(layout.terrain, site.checkpoint, layout.checkpoints[site.checkpoint]!, site.area,
      ['up', 'down', 'left', 'right'], transport)).toBeUndefined();
  });

  it('guides a halted convoy back to the campsite without deciding its travel direction', () => {
    const { world, route } = fixture();
    const site = buildExpeditionLayout(world, route, definition, transport).campSite!;
    const checkpoint = site.checkpoint + 1;
    const travel = new ExpeditionTravel({ ...prepare(route), checkpoint, phase: 'outbound' },
      world, partyFor('expedition-travel'), () => {});
    travel.command({ type: 'continue' });
    for (let frame = 0; frame < 30; frame++) travel.step();
    travel.command({ type: 'halt' });
    expect(travel.view().campsite?.atStop).toBe(false);
    travel.command({ type: 'halt-at-campsite' });
    for (let frame = 0; frame < 1200 && !travel.view().campsite?.atStop; frame++) travel.step();
    expect(travel.view().campsite?.atStop).toBe(true);
    expect(travel.trip.checkpoint).toBe(site.checkpoint);
    expect(travel.trip.phase).toBe('outbound');
  });

  it('revalidates a saved camp without replacing its route or restoring consumed food', () => {
    const { world, route } = fixture();
    const site = buildExpeditionLayout(world, route, definition, transport).campSite!;
    const before = { ...prepare(route), phase: 'returning' as const,
      checkpoint: site.checkpoint, cargo: { item_reed_mat: 1 }, issued: true,
      camp: { siteId: 'previous-clearing', checkpoint: site.checkpoint, facing: 'up' as const,
        stage: 'established' as const, ate: true } };
    const loaded = readActiveExpedition(JSON.parse(JSON.stringify(before)))!;
    expect(loaded.route).toEqual(route);
    expect(loaded.camp).toMatchObject({ ate: true });
    const travel = new ExpeditionTravel(loaded, world, partyFor('expedition-travel'), () => {});
    expect(travel.state).toBe('Route blocked');
    expect(travel.campRoutine).toBeUndefined();
    const settled = settleExpedition(travel.trip, {})!;
    expect(settled.satchel).toEqual({ item_reed_mat: 1 });
    expect(settled.trip.issued).toBe(true);
    expect(settled.trip.camp).toBeUndefined();
    expect(readActiveExpedition({ ...before, camp: { ...before.camp, checkpoint: 0 } })?.route).toEqual([]);
  });

  it('cancels held setup and recovers packing with an occupied work station', () => {
    const { world, route } = fixture();
    const site = buildExpeditionLayout(world, route, definition, transport).campSite!;
    const times: (number | 'overnight')[] = [];
    const party = partyFor('expedition-travel').slice(0, 2);
    const cargo = { item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 };
    const travel = new ExpeditionTravel({ ...prepare(route), phase: 'returning', checkpoint: site.checkpoint,
      cargo, campHistory: { ate: true } }, world, party, (_trip, _tile, time) => {
      if (time !== undefined) times.push(time);
    });
    const frames = (count: number) => { for (let i = 0; i < count; i++) travel.step(); };
    travel.command({ type: 'make-camp' });
    travel.command({ type: 'order', order: 'hold', recipient: { type: 'all' } });
    frames(180);
    expect(travel.trip.camp?.stage).toBe('establishing');
    travel.command({ type: 'cancel-camp-setup' });
    expect(travel.trip.camp?.stage).toBe('ready');
    expect(travel.walkers.every(walker => !walker.order)).toBe(true);
    expect(times).toEqual([]);
    expect(travel.trip.campHistory).toEqual({ ate: true });
    expect(travel.trip.cargo).toBe(cargo);

    travel.command({ type: 'make-camp' });
    frames(900);
    expect(travel.trip.camp?.stage).toBe('established');
    travel.command({ type: 'control', id: 'varuna' });
    Object.assign(travel.walkers[0]!, site.work.hearth);
    travel.command({ type: 'pack-camp' });
    frames(180);
    expect(travel.trip.camp?.stage).toBe('packing');
    expect(travel.walkers[1]?.activity).toBe('Waiting for a clear path');
    const stopped = travel.walkers.map(({ x, d }) => ({ x, d }));
    travel.command({ type: 'pack-and-regroup' });
    travel.command({ type: 'pack-and-regroup' });
    expect(travel.trip.camp?.stage).toBe('ready');
    expect(travel.controlled).toBeNull();
    expect(travel.walkers.map(({ x, d }) => ({ x, d }))).toEqual(stopped);
    expect(travel.trip.phase).toBe('returning');
    expect(travel.trip.cargo).toBe(cargo);
    expect(times).toEqual([30, 30]);
    frames(900);
    expect(travel.view().formedUp).toBe(true);
    travel.command({ type: 'continue' });
    frames(2600);
    expect(travel.trip.phase).toBe('returned');
  });

  it.each([
    { width: 1280, height: 720, top: 46, bottom: 170 },
    { width: 390, height: 844, top: 38, bottom: 360 }
  ])('fits the camp above the dock on a $width-pixel viewport', viewport => {
    const bounds = { x: 912, y: 1040, width: 678, height: 608 };
    const frame = fitCampFrame(bounds, viewport, .85);
    const screenX = (x: number) => (x - frame.x) * frame.zoom + viewport.width / 2;
    const screenY = (y: number) => (y - frame.y) * frame.zoom + viewport.height / 2;
    expect(frame.zoom).toBeLessThanOrEqual(.85);
    expect(screenX(bounds.x)).toBeGreaterThan(11.9);
    expect(screenX(bounds.x + bounds.width)).toBeLessThan(viewport.width - 11.9);
    expect(screenY(bounds.y)).toBeGreaterThan(viewport.top + 11.9);
    expect(screenY(bounds.y + bounds.height)).toBeLessThan(viewport.height - viewport.bottom - 11.9);
    expect(fitCampFrame(bounds, { ...viewport, bottom: viewport.bottom - 60 }, .85).zoom).toBeGreaterThanOrEqual(frame.zoom);
  });

  it.each([2, 3, 4])('pitches, meals, rests and packs with %i companions sharing the same duty', members => {
    const seed = 'expedition-travel';
    const { world, route } = fixture(seed);
    const roster = partyFor(seed).slice(0, members).map(actor => ({ ...actor, duty: 'leadership' as const }));
    const commits: { revision: number | undefined; time: number | 'overnight' | undefined }[] = [];
    const commit = (trip: ReturnType<typeof prepareExpedition>, _crossed: unknown, time?: number | 'overnight') =>
      commits.push({ revision: trip.revision, time });
    const camp = buildExpeditionLayout(world, route, definition, transport).campSite!;
    let travel = new ExpeditionTravel({ ...prepare(route), phase: 'outbound', checkpoint: camp.checkpoint,
      cargo: { item_prepared_food: members, item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 } },
      world, roster, commit);
    const step = (until: () => boolean, limit = 1600) => {
      for (let frame = 0; !until() && frame < limit; frame++) {
        travel.step();
        if (travel.trip.camp && travel.trip.camp.stage !== 'ready') for (const walker of travel.walkers) {
          if (camp.props.some(prop => prop.solid && overlapsFootprint(walker, prop, WALKER_CLEARANCE - .001)))
            throw new Error(`Walker inside camp equipment: ${walker.id}`);
        }
      }
      expect(until(), JSON.stringify(travel.view())).toBe(true);
    };
    expect(travel.view().campsite?.canPitch).toBe(true);
    travel.command({ type: 'make-camp' });
    travel.command({ type: 'control', id: 'varuna' });
    travel.command({ type: 'order', order: 'hold', recipient: { type: 'all' } });
    expect(travel.walkers[0]!.order).toBeNull();
    expect(travel.walkers.slice(1).every(walker => walker.order === 'hold')).toBe(true);
    travel.command({ type: 'order', order: 'resume-duties', recipient: { type: 'all' } });
    travel.command({ type: 'control', id: null });
    step(() => travel.trip.camp?.stage === 'established');
    travel.command({ type: 'camp-activity', activity: 'meal' });
    travel.command({ type: 'camp-activity', activity: 'meal' });
    const queued = travel.trip;
    travel = new ExpeditionTravel(readActiveExpedition(JSON.parse(JSON.stringify(queued)))!, world, roster, commit);
    step(() => travel.trip.camp?.ate === true);
    const fed = travel.trip;
    expect(fed.cargo.item_prepared_food).toBeUndefined();
    expect(finishCampActivity(fed, 'meal', members)).toBeUndefined();
    expect(acceptsExpeditionCommit(queued, fed, 75_000)).toBe(true);
    expect(acceptsExpeditionCommit(fed, fed, 75_000)).toBe(false);
    expect(acceptsExpeditionCommit(queued, { ...fed, vehicle: 'vehicle_ostrich_tram' }, 75_000)).toBe(false);
    travel.command({ type: 'camp-activity', activity: 'meal' });
    expect(travel.trip).toBe(fed);
    travel.command({ type: 'camp-activity', activity: 'overnight' });
    travel.command({ type: 'cancel-activity' });
    expect(commits.some(commit => commit.time === 'overnight')).toBe(false);
    travel.command({ type: 'camp-activity', activity: 'short-rest' });
    step(() => travel.trip.campHistory?.rested === true);
    travel.command({ type: 'pack-camp' });
    step(() => travel.trip.camp?.stage === 'ready');
    expect(travel.campRoutine!.site.props.every(prop => !travel.campRoutine!.visible(prop.kind, travel.trip))).toBe(true);
    expect(commits.flatMap(commit => commit.time === undefined ? [] : [commit.time])).toEqual([30, 30, 60, 30]);
    expect(travel.trip.cargo).toEqual({ item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 });
    step(() => travel.view().campsite?.canPitch === true);
    travel.command({ type: 'make-camp' });
    step(() => travel.trip.camp?.stage === 'established');
    travel.command({ type: 'camp-activity', activity: 'meal' });
    expect(travel.trip.camp?.activity).toBeUndefined();
    if (members === 2) {
      travel.command({ type: 'camp-activity', activity: 'overnight' });
      step(() => commits.some(commit => commit.time === 'overnight'));
      expect(commits.filter(commit => commit.time === 'overnight')).toHaveLength(1);
    }
    travel.command({ type: 'pack-camp' });
    step(() => travel.trip.camp?.stage === 'ready');
    step(() => travel.view().formedUp);
    travel.command({ type: 'return' });
    step(() => travel.trip.phase === 'returned', 3400);
    const settled = settleExpedition(travel.trip, {})!;
    expect(settled.satchel).toEqual({ item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 });
    expect(settled.trip.camp).toBeUndefined();
  });

  const convoySeeds = ['expedition-travel', 'expedition-party-playtest', 'a', 'b', 'c', 'd', 'e', 'f'];
  it.each(convoySeeds)('retains convoy clearance on travel, halt, regroup, reload and return for %s', seed => {
    const { world, route } = fixture(seed);
    const members = partyFor(seed);
    const seen: number[] = [];
    let travel = new ExpeditionTravel({ ...prepare(route), phase: 'outbound' }, world, members,
      trip => seen.push(trip.checkpoint));
    const facings = new Set<string>();
    const run = (frames: number) => {
      const solids = travel.layout.scenery.filter(prop => prop.solid);
      for (let i = 0; i < frames; i++) {
        travel.step();
        facings.add(travel.cartFacing);
        const footprints = vehicleFootprints(transport, travel.cart, travel.cartFacing);
        if (footprints.some(part => !roadGroundUnder(transport, travel.layout.terrain.tiles, part) ||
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
