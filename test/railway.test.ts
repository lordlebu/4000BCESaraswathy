// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeExpeditionParty, EXPEDITION_TRAINEES } from '../src/content/expeditionParty';
import { exchangeWithRailVendor } from '../src/content/railVendor';
import { rangePeople } from '../src/content/archeryPeople';
import { APPEARANCE_KITS } from '../src/content/npcAppearance';
import { fieldMap, neighboursOf } from '../src/content/places';
import { advanceRailJourney, beginRailJourney, leaveRailJourney, MERU_RAIL_SERVICE, railProgress,
  travelRailCheckpoints, railBoardingOptions, railTimetable, railwayService, returnToBoardingPlatform, waitForRailDawn } from '../src/content/railway';
import { MERU_COACH_A, MERU_COACH_B, type RailAnchor, type RailPassenger } from '../src/content/railJourneyState';
import { vehicles } from '../src/content/vehicles';
import { restUntilMorning } from '../src/game/fatigue';
import { memberName } from '../src/ui/TravelParty';
import { railSceneryDistance, regionBlend, startRailSurroundings } from '../src/game/railExteriorScenery';
import { DAY_MS, hoursToPhase, phaseAt, railDepartureOrigin, stationClockMinutes } from '../src/game/dayNight';
import { loadJourney, saveJourney } from '../src/save';
import { journeyStorageKey, worldStorageKey } from '../src/storageKeys';
import { bakeWorld, restoreWorld, worldFor } from '../src/world/bake';
import { buildFieldMap } from '../src/world/fieldMap';
import { railStationLanding, railStationOn } from '../src/world/railStation';
import { stationZoom, railPartyCells, stationPixel, stationGround, stationLayout } from '../src/world/railStationLayout';
import { nearbyCoachPlaces, passengerExitPath, passengerWaypoint, canLeaveCoach, coachLayout, crossCoachGangway, restoreCoachPosition } from '../src/world/railCoachLayout';
import { RAIL_ARRIVAL_MS, railPreviewFrame, railPreviewJumps, railPreviewTimeline, railPublicArrival, railPublicRide,
  readRailPreviewElapsed } from '../src/world/railPreview';

it('does not animate a parked backdrop and releases the moving view on exit', () => {
  const disconnect = vi.fn();
  const request = vi.fn(() => 17);
  const cancel = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = disconnect; });
  vi.stubGlobal('requestAnimationFrame', request);
  vi.stubGlobal('cancelAnimationFrame', cancel);
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    // The atlas is deliberately still loading when the player leaves.
    const canvas = document.createElement('canvas');
    const frame = vi.fn();
    const leave = startRailSurroundings(canvas, frame, true);
    expect(request).not.toHaveBeenCalled();
    leave();
    const close = startRailSurroundings(canvas, frame);
    expect(request).toHaveBeenCalledOnce();
    close();
    expect(cancel).toHaveBeenCalledWith(17);
    expect(disconnect).toHaveBeenCalledTimes(2);
  } finally {
    context.mockRestore();
    vi.unstubAllGlobals();
  }
});

it('keeps the saved Harappa slot even when the other trainee is absent', () => {
  const roster = rangePeople('party');
  const id = EXPEDITION_TRAINEES[1].id;
  expect(memberName(id, roster)).toBe(roster[2]!.actor.name);
  expect(memberName(id, [])).toBe('Harappa trainee 2');
});

const service = railwayService(MERU_RAIL_SERVICE, 2)!; // Legacy saves and the isolated review.
const [aravali, narmada, meru] = service.stations;
const hour = DAY_MS / 24;
const seed = 'railway-test';
const runId = 'meru-day-12-outbound';
const passenger = (id: string, from: RailAnchor, to: RailAnchor, role: RailPassenger['role'] = 'passenger'): RailPassenger =>
  ({ id, role, boardAt: from.id, destination: to.id });
const request = { runId, direction: 'outbound' as const, boarding: aravali, localMinute: 360, passengers: [] };

it('blends adjacent regional paintings continuously in either travel direction', () => {
  expect(regionBlend(0)).toEqual({ from: 0, to: 1, mix: 0 });
  expect(regionBlend(.5).mix).toBeCloseTo(.5);
  expect(regionBlend(.999).mix).toBe(1);
  expect(regionBlend(1.001)).toEqual({ from: 1, to: 2, mix: 0 });
  expect(regionBlend(1.5)).toMatchObject({ from: 1, to: 2 });
  expect(regionBlend(2)).toEqual({ from: 2, to: 2, mix: 0 });
});

it('maps each saved place to a distinct cushion and faces dining partners across the table', () => {
  for (const coach of [MERU_COACH_A, MERU_COACH_B] as const) {
    const layout = coachLayout(coach);
    expect(layout.cushions).toHaveLength(layout.places.length);
    expect(new Set(layout.cushions.map(p => `${p.x},${p.y}`)).size).toBe(12);
  }
  const benches = [...coachLayout(MERU_COACH_A).cushions, ...coachLayout(MERU_COACH_B).cushions.slice(8)];
  for (const seat of benches) expect(seat.facing).toBe(seat.y < 56 ? 'down' : 'up');
  const dining = coachLayout(MERU_COACH_B).cushions.slice(0, 8);
  for (const i of [0, 1, 4, 5]) {
    expect(dining[i]!.facing).toBe('right');
    expect(dining[i + 2]!).toMatchObject({ y: dining[i]!.y, facing: 'left' });
  }
});

afterEach(() => localStorage.clear());

describe('continental public service', () => {
  const continental = railwayService(MERU_RAIL_SERVICE)!;
  it.each([
    ['outbound', aravali, meru, 24, 26], ['returning', meru, aravali, 22, 24]
  ] as const)('resolves %s checkpoints for manual and accelerated travel', (direction, boarding, destination, first, afterStop) => {
    const baseline = { ...loadJourney(seed), travelled: hour, satchel: { item_prepared_food: 2 },
      flags: ['soma:invitation-accepted'], characterId: 'mithra' };
    const start = beginRailJourney(baseline, continental, { ...request, direction, boarding, passengerSeed: seed,
      localMinute: 345, passengers: [passenger('mithra', boarding, destination)] }, DAY_MS)!;
    expect(start.railJourney?.serviceVersion).toBe(3);
    expect(start.travelled).toBe(hour * 1.25);
    const schedule = railTimetable(continental, direction);
    expect(schedule.map(event => event.offset / 60)).toEqual([0, first, afterStop, 48]);
    const skipped = travelRailCheckpoints(start, runId, 0, seed, () => true, DAY_MS, true)!;
    let manual = start;
    for (const [index, event] of schedule.slice(1).entries()) {
      saveJourney(seed, { ...baseline, ...manual });
      const current = loadJourney(seed);
      expect(current.satchel).toEqual(baseline.satchel);
      expect(current.flags).toEqual(baseline.flags);
      expect(current.railJourney).toEqual(manual.railJourney);
      manual = travelRailCheckpoints(current, runId, index, seed, () => true, DAY_MS)!;
      expect(manual.travelled).toBe(start.travelled + event.offset * hour / 60);
      expect(travelRailCheckpoints(manual, runId, index, seed, () => true, DAY_MS)).toBeUndefined();
    }
    expect(skipped).toEqual(manual);
    expect(skipped.travelled - start.travelled).toBe(7_200_000);
    expect(leaveRailJourney(skipped, runId, () => true, DAY_MS)?.arrival).toEqual(schedule[3]!.station);
    expect(travelRailCheckpoints(start, runId, 0, seed, station => station.id !== destination.id, DAY_MS, true)).toBeUndefined();
    expect(travelRailCheckpoints({ ...start, railJourney: { ...start.railJourney!, onPlatform: true } },
      runId, 0, seed, () => true, DAY_MS, true)).toBeUndefined();
    expect(railProgress({ ...start, railJourney: { ...start.railJourney!, serviceVersion: 99 } }, DAY_MS)).toBeUndefined();
  });

  it('boards one vendor in the reserved place only for the outbound continental segment', () => {
    for (const direction of ['outbound', 'returning'] as const) {
      for (const timetable of [continental, service]) {
        const started = beginRailJourney({ travelled: 0 }, timetable, { ...request, passengerSeed: seed, direction, boarding: narmada }, DAY_MS)!;
        const vendors = railProgress(started, DAY_MS)!.onboard.filter(p => p.role === 'vendor');
        if (direction === 'outbound' && timetable === continental) {
          expect(vendors).toMatchObject([{ boardAt: narmada.id, destination: meru.id, coachId: MERU_COACH_B, place: 11 }]);
        } else expect(vendors).toEqual([]);
        const arrived = travelRailCheckpoints(started, runId, 0, seed, () => true, DAY_MS)!;
        expect(railProgress(arrived, DAY_MS)!.onboard).toEqual([]);
        expect(arrived.railJourney!.manifest.filter(p => p.role === 'vendor')).toEqual(vendors);
      }
    }
  });

  it('commits one satchel exchange with its run receipt and rejects stale or invalid quotes', () => {
    // Test terms only. The live vendor catalog requires an owner-approved offer.
    const offer = { id: 'fixture', limit: 1, payment: { id: 'item_water_skin', quantity: 2 },
      goods: { id: 'item_prepared_food', quantity: 1 } };
    const baseline = { ...loadJourney(seed), travelled: hour, satchel: { item_water_skin: 2 },
      flags: ['soma:invitation-accepted'] };
    const board = (boarding: RailAnchor, id: string) => ({ ...baseline, ...beginRailJourney(baseline, continental,
      { ...request, runId: id, boarding, passengerSeed: seed }, DAY_MS)! });
    expect(exchangeWithRailVendor(board(aravali, runId), offer, 0, DAY_MS)).toBeUndefined();
    const atVendor = board(narmada, runId);
    expect(exchangeWithRailVendor({ ...atVendor, satchel: { item_water_skin: 1 } }, offer, 0, DAY_MS)).toBeUndefined();
    expect(exchangeWithRailVendor(atVendor, { ...offer, payment: { ...offer.payment, quantity: -1 } }, 0, DAY_MS)).toBeUndefined();
    const result = exchangeWithRailVendor(atVendor, offer, 0, DAY_MS)!;
    expect(result).toEqual({ ...atVendor, satchel: { item_prepared_food: 1 },
      railJourney: { ...atVendor.railJourney, vendorSales: { fixture: 1 } } });
    expect(saveJourney(seed, result)).toBe(true);
    const loaded = { ...loadJourney(seed), satchel: baseline.satchel };
    expect(loaded.railJourney!.vendorSales).toEqual({ fixture: 1 });
    expect(exchangeWithRailVendor(loaded, { ...offer, limit: 2 }, 0, DAY_MS)).toBeUndefined();
    expect(exchangeWithRailVendor(loaded, offer, 1, DAY_MS)).toBeUndefined();
    expect(exchangeWithRailVendor({ ...loaded, ...travelRailCheckpoints(loaded, runId, 0, seed, () => true, DAY_MS) }, offer, 1, DAY_MS)).toBeUndefined();
    expect(exchangeWithRailVendor(board(narmada, 'new journey'), offer, 0, DAY_MS)).toBeDefined();
    saveJourney(seed, { ...atVendor, railJourney: { ...atVendor.railJourney!, vendorSales: { fixture: -1 } } });
    const damaged = loadJourney(seed);
    expect(exchangeWithRailVendor(damaged, offer, 0, DAY_MS)).toBeUndefined();
    expect(railProgress(damaged, DAY_MS)).toBeDefined();
  });

  it('offers nearby furniture and excludes occupied, reserved and unknown legacy places', () => {
    const b = coachLayout(MERU_COACH_B);
    const at = { x: 9, y: 8 };
    const occupant = { ...passenger('local', narmada, meru), place: 2, coachId: MERU_COACH_B };
    const nearby = nearbyCoachPlaces(b, MERU_COACH_B, at, [occupant], 'hero', true);
    expect(nearby).toMatchObject({ table: true, window: true, neighbour: occupant });
    expect(nearby.seat).toBe(3); // Near-side chair at the right of the table.
    expect(nearbyCoachPlaces(b, MERU_COACH_B, at, [], 'hero', true).seat).toBe(3);
    expect(nearbyCoachPlaces(b, MERU_COACH_B, at, [{ ...occupant, place: undefined }], 'hero', true).seat).toBeUndefined();
    expect(nearbyCoachPlaces(b, MERU_COACH_B, { x: 22, y: 9 }, [], 'hero', true).seat).not.toBe(11);
  });

  it('routes Coach B turnover through the gangway and the Coach A platform door', () => {
    const a = coachLayout(MERU_COACH_A), b = coachLayout(MERU_COACH_B);
    const transit = passengerExitPath(a, MERU_COACH_A, MERU_COACH_B, 0);
    expect(transit[0]).toEqual(stationPixel(a.gangway));
    expect(transit.at(-1)).toEqual(stationPixel(a.entry));
    const exit = passengerExitPath(b, MERU_COACH_B, MERU_COACH_B, 0);
    expect(exit[0]).toEqual(b.places[0]);
    expect(exit.at(-1)).toEqual(stationPixel(b.gangway));
    expect(passengerExitPath(b, MERU_COACH_B, MERU_COACH_A, 0)).toEqual([]);
  });

  it.each([['outbound', 480, 22], ['returning', 360, 24]] as const)(
    'boards the next %s Plateau service after its scheduled minute', (direction, minute, duration) => {
      const localMinute = minute + 0.5;
      const quote = railBoardingOptions(continental, narmada, localMinute).find(o => o.direction === direction)!;
      expect(quote).toMatchObject({ departureDay: 1, arrivalDay: 2, wait: 1439.5, duration: duration * 60 });
      const run = beginRailJourney({ travelled: 0 }, continental, { ...request, direction, boarding: narmada, localMinute }, DAY_MS)!;
      const landed = travelRailCheckpoints(run, runId, 0, seed, () => true, DAY_MS, true)!;
      expect(landed.travelled - run.travelled).toBe(duration * hour);
      expect(stationClockMinutes(railDepartureOrigin(minute, run.travelled), landed.travelled)).toBe(360);
    });
});

describe('review-only railway animation', () => {
  const stations = service.stations.map(({ id }) => id);
  const preview = (direction: 'outbound' | 'returning', origin: RailAnchor) =>
    railPreviewTimeline(railTimetable(service, direction), stations, direction, origin.id)!;

  it('runs both terminal schedules in 48 seconds and keeps Narmada still for four', () => {
    const outbound = preview('outbound', aravali);
    const returning = preview('returning', meru);
    for (const [run, stopAt, terminal] of [[outbound, 20_000, meru], [returning, 24_000, aravali]] as const) {
      expect(run.duration).toBe(48_000);
      expect(railPreviewFrame(run, stopAt)).toMatchObject({ station: narmada.id, route: 1, platformOffset: 0 });
      expect(railPreviewFrame(run, stopAt + 4_000)).toMatchObject({ phase: 'Station stop', route: 1, platformOffset: 0 });
      expect(railPreviewFrame(run, stopAt + 4_001).phase).toBe('Departing');
      expect(railPreviewFrame(run, 48_000)).toMatchObject({ station: terminal.id, phase: 'Arrived', minute: 1800 });
    }
    expect(railPreviewFrame(outbound, 1000).platformOffset).toBeGreaterThan(0);
    expect(railPreviewFrame(returning, 1000).platformOffset).toBeLessThan(0);
    expect(railPreviewFrame(outbound, 18_000).platformOffset).toBeLessThan(0);
    expect(railPreviewFrame(returning, 22_000).platformOffset).toBeGreaterThan(0);
    const positions = [0, 500, 1000, 1500].map(at => railPreviewFrame(outbound, at).route);
    expect(positions[3]! - positions[2]!).toBeGreaterThan(positions[1]! - positions[0]!);
  });

  it('starts at the boarded Narmada departure and restores only a valid cursor for the same run', () => {
    const outbound = preview('outbound', narmada);
    const returning = preview('returning', narmada);
    expect(outbound).toMatchObject({ duration: 24_000, firstMinute: 1080 });
    expect(returning).toMatchObject({ duration: 20_000, firstMinute: 1200 });
    expect(railPreviewFrame(returning, 0, true)).toMatchObject({ phase: 'Parked', route: 1, reduced: true });
    expect(railPreviewJumps(returning).map(jump => jump.label)).toEqual(['Departure', 'Night', 'Dawn', 'Arrival']);
    const saved = JSON.stringify({ runId, elapsed: 12_345 });
    expect(railPreviewFrame(outbound, readRailPreviewElapsed(saved, runId, outbound.duration)))
      .toEqual(railPreviewFrame(outbound, 12_345));
    expect(readRailPreviewElapsed(saved, 'another-run', outbound.duration)).toBe(0);
    expect(readRailPreviewElapsed('{', runId, outbound.duration)).toBe(0);
    expect(readRailPreviewElapsed(saved, runId, 1_000)).toBe(0);
  });
});

it.each([['outbound', aravali], ['returning', meru]] as const)(
  'keeps %s scenery moving after a long ride and brakes to a stable arrival', (direction, origin) => {
    const timeline = railPreviewTimeline(railTimetable(service, direction), service.stations.map(s => s.id), direction, origin.id)!;
    const [leg, nextLeg] = timeline.legs;
    const twoHours = 2 * 60 * 60 * 1000;
    const ride = railPublicRide(timeline, leg!, twoHours, false);
    const later = railPublicRide(timeline, leg!, twoHours + 2000, false);
    expect(ride.frame.phase).toBe('Travelling');
    expect(later.frame.route).toBe(ride.frame.route);
    expect(later.frame.minute).toBe(ride.frame.minute);
    const sign = timeline.direction;
    expect(sign * (railSceneryDistance(later.frame) - railSceneryDistance(ride.frame))).toBeGreaterThan(50);
    expect(railPublicRide(timeline, leg!, twoHours, true).frame)
      .toEqual(railPublicRide(timeline, leg!, twoHours + 2000, true).frame);

    const motion = { from: later.elapsed, to: leg!.end, position: later.frame.sceneryPosition, speed: later.speed };
    const frame = (time: number) => railPublicArrival(timeline, motion, time);
    expect(frame(0)).toEqual(later.frame);
    const arrival = frame(RAIL_ARRIVAL_MS);
    expect(arrival).toMatchObject({ phase: 'Station stop', station: narmada.id, route: 1 });
    expect(frame(RAIL_ARRIVAL_MS + twoHours)).toEqual(arrival);
    expect(sign * (frame(1000).sceneryPosition - frame(0).sceneryPosition))
      .toBeGreaterThan(sign * (arrival.sceneryPosition - frame(RAIL_ARRIVAL_MS - 1000).sceneryPosition));
    expect(sign * (arrival.sceneryPosition - frame(RAIL_ARRIVAL_MS - 1000).sceneryPosition)).toBeGreaterThan(0);
    const restarted = railPublicRide(timeline, nextLeg!, 0, false, arrival.sceneryPosition);
    expect(railSceneryDistance(restarted.frame)).toBe(railSceneryDistance(arrival));
  });

describe('parked coach interiors', () => {
  it('keeps twelve places per coach with clear aisles and a reachable vendor bay', () => {
    for (const id of [MERU_COACH_A, MERU_COACH_B] as const) {
      const layout = coachLayout(id);
      expect(layout.props.reduce((total, prop) => total + (prop.places ?? 0), 0))
        .toBe(service.coaches.find(coach => coach.id === id)!.capacity);
      expect(layout.ground.path(layout.entry, layout.gangway).at(-1)).toEqual(layout.gangway);
      expect(layout.ground.path(layout.fromGangway, layout.gangway).at(-1)).toEqual(layout.gangway);
      for (const anchor of [layout.entry, layout.gangway, layout.fromGangway]) {
        expect(layout.ground.walkable(anchor)).toBe(true);
        const group = railPartyCells(anchor, 4, layout.ground.walkable);
        expect(new Set(group.map(({ x, y }) => `${x},${y}`)).size).toBe(4);
        expect(group.every(layout.ground.walkable)).toBe(true);
      }
    }
    const a = coachLayout(MERU_COACH_A);
    const b = coachLayout(MERU_COACH_B);
    expect(a.ground.walkable({ x: 12, y: 4 })).toBe(false);
    expect(b.ground.walkable({ x: 9, y: 6 })).toBe(false);
    expect(b.ground.path(b.gangway, b.vendorBay!).at(-1)).toEqual(b.vendorBay);
    expect([7, 8, 9].every(y => b.ground.walkable({ x: 27, y }))).toBe(true);
  });

  it('holds the manifest through both gangways and restores run-bound settled cells in both save scopes', () => {
    const base = loadJourney(seed);
    const boarded = beginRailJourney(base, service, {
      ...request, expedition: { id: 'meru-soma', party: changeExpeditionParty(undefined, { type: 'form' })! }
    }, DAY_MS)!;
    const a = coachLayout(MERU_COACH_A);
    const b = coachLayout(MERU_COACH_B);
    const entry = restoreCoachPosition(runId);
    expect(canLeaveCoach(entry)).toBe(true);
    expect(crossCoachGangway(entry)).toBeUndefined();
    const inB = crossCoachGangway({ ...entry, at: a.gangway })!;
    expect(inB).toMatchObject({ coachId: MERU_COACH_B, at: b.fromGangway });
    expect(canLeaveCoach(inB)).toBe(false);
    expect(crossCoachGangway({ ...inB, at: b.gangway })).toMatchObject({ coachId: MERU_COACH_A, at: a.fromGangway });
    const bay = { ...inB, at: b.vendorBay! };
    const journey = { ...base, ...boarded, satchel: { item_water_skin: 1 }, railInterior: bay };
    expect(saveJourney(seed, journey, 'rail-review')).toBe(true);
    expect(saveJourney(seed, journey)).toBe(true);
    expect(loadJourney(seed).railInterior).toEqual(bay);
    const replay = loadJourney(seed, 'rail-review');
    expect(restoreCoachPosition(runId, replay.railInterior)).toEqual(bay);
    expect(restoreCoachPosition('new-run', bay).coachId).toBe(MERU_COACH_A);
    expect(restoreCoachPosition(runId, { ...bay, at: { x: 9, y: 6 } })).toEqual(entry);
    expect(replay.railJourney?.manifest).toEqual(boarded.railJourney?.manifest);
    expect(replay.travelled).toBe(boarded.travelled);
    expect(replay.satchel).toEqual(journey.satchel);
  });
});

describe('regional passenger railway foundation', () => {
  it('resolves the canon service without adding a road or changing older vehicles', () => {
    expect(service.capacity).toBe(24);
    expect(service.coaches).toEqual([{ id: 'meru-coach-a', capacity: 12 }, { id: 'meru-coach-b', capacity: 12 }]);
    expect(service.vehicle.crosses).toEqual([]);
    expect(service.stations.map(({ map, poi }) => [map, poi])).toEqual([
      ['field_map_aravali', 'poi_rail_head'], ['field_map_narmada', 'poi_narmada_university'],
      ['field_map_meru_foothills', 'poi_meru_base_camp']
    ]);
    expect(neighboursOf(meru.map)).toEqual([]);
    expect(fieldMap(aravali.map)?.roads.find(road => road.to === narmada.map)?.by).toBe('vehicle_elephantbird_cart');
    expect(['vehicle_ostrich_tram', 'vehicle_lodestone_train', 'vehicle_workshop_train', 'vehicle_ox_cart']
      .map(id => vehicles.find(vehicle => vehicle.id === id)?.capacity)).toEqual([6, 12, 60, 4]);
  });

  it.each([359.5, 360, 360.5, 1013, 1439])('waits once from station minute %s and reloads at departure', minute => {
    const baseline = { ...loadJourney(seed), travelled: DAY_MS * 3 };
    const origin = hoursToPhase(minute / 60);
    const localMinute = stationClockMinutes(origin, baseline.travelled);
    const option = railBoardingOptions(service, aravali, localMinute)[0]!;
    const expectedWait = (360 - minute + 1440) % 1440;
    expect(option.wait).toBe(expectedWait);
    const started = beginRailJourney(baseline, service, { ...request, localMinute }, DAY_MS)!;
    expect(started.travelled).toBe(baseline.travelled + expectedWait * hour / 60);
    saveJourney(seed, { ...baseline, ...started, railClockOrigin: railDepartureOrigin(option.minute, started.travelled) });
    const loaded = loadJourney(seed);
    expect(stationClockMinutes(loaded.railClockOrigin!, loaded.travelled)).toBe(360);
    expect(beginRailJourney(loaded, service, request, DAY_MS)).toBeUndefined();
    expect(railProgress(loaded, DAY_MS)?.next?.station.id).toBe(narmada.id);
  });

  it('quotes dawn after resting overnight with elapsed session and travel time', () => {
    const origin = hoursToPhase(20);
    const session = hour / 2;
    const rested = restUntilMorning(2 * hour, origin, session);
    const minute = stationClockMinutes(phaseAt(session, origin), rested.travelledMs);
    expect(minute).toBe(360);
    expect(railBoardingOptions(service, meru, minute)[0]?.wait).toBe(0);
    expect(railBoardingOptions(service, narmada, minute).map(option => option.wait)).toEqual([720, 840]);
  });

  it('runs a day and night in both directions with the Narmada stoppage', () => {
    const schedule = (direction: 'outbound' | 'returning') => railTimetable(service, direction)
      .map(({ station, offset }) => [station.id, offset / 60]);
    expect(schedule('outbound')).toEqual([[aravali.id, 0], [narmada.id, 10], [narmada.id, 12], [meru.id, 24]]);
    expect(schedule('returning')).toEqual([[meru.id, 0], [narmada.id, 12], [narmada.id, 14], [aravali.id, 24]]);
    expect(waitForRailDawn(359)).toBe(1);
    expect(waitForRailDawn(360)).toBe(0);
    expect(waitForRailDawn(361)).toBe(1439);
    expect(waitForRailDawn(1440)).toBeUndefined();
    const passengers = Array.from({ length: 24 }, (_, i) => passenger(`returning-${i}`, meru, aravali));
    const reverse = beginRailJourney({ travelled: 0 }, service, { ...request, direction: 'returning', boarding: meru, passengers }, DAY_MS)!;
    const arrived = advanceRailJourney(reverse, { runId, checkpoint: 0, arrival: narmada }, DAY_MS)!;
    const departed = advanceRailJourney(arrived, { runId, checkpoint: 1 }, DAY_MS)!;
    expect(railProgress(departed, DAY_MS)?.onboard).toHaveLength(24);
    expect(advanceRailJourney(departed, { runId, checkpoint: 2, arrival: aravali }, DAY_MS)?.travelled).toBe(DAY_MS);
  });

  it('boards a whole expedition and turns seats over while holding one outbound vendor place', () => {
    let party = changeExpeditionParty(undefined, { type: 'form' });
    for (const { id } of EXPEDITION_TRAINEES) party = changeExpeditionParty(party, { type: 'invite', id });
    const outbound = Array.from({ length: 20 }, (_, i) => passenger(`outbound-${i}`, aravali, narmada));
    const expedition = { id: 'meru-soma', party: party! };
    expect(beginRailJourney({ travelled: 0 }, service, { ...request, expedition,
      passengers: [...outbound, passenger('extra', aravali, narmada)] }, DAY_MS)).toBeUndefined();
    const started = beginRailJourney({ travelled: 0 }, service, { ...request, expedition, passengers: outbound }, DAY_MS)!;
    expect(railProgress(started, DAY_MS)?.onboard).toHaveLength(24);
    const beforeStop = started.railJourney!.manifest;
    expect(service.coaches.map(({ id }) => beforeStop.filter(passenger => passenger.coachId === id).length)).toEqual([12, 12]);
    const atStop = advanceRailJourney(started, { runId, checkpoint: 0, arrival: narmada }, DAY_MS)!;
    expect(railProgress(atStop, DAY_MS)?.onboard.map(p => p.id)).toEqual(['varuna', 'mithra', ...EXPEDITION_TRAINEES.map(p => p.id)]);
    expect(railProgress(atStop, DAY_MS)?.onboard).toEqual(beforeStop.filter(p => p.role === 'party'));
    const boarding = Array.from({ length: 19 }, (_, i) => passenger(`joining-${i}`, narmada, meru, 'hawker'));
    const vendor = passenger('vendor-fixture', narmada, meru, 'vendor');
    expect(advanceRailJourney(atStop, { runId, checkpoint: 1,
      boarding: [...boarding, passenger('extra', narmada, meru)] }, DAY_MS)).toBeUndefined();
    expect(advanceRailJourney(atStop, { runId, checkpoint: 1,
      boarding: [vendor, { ...vendor, id: 'second-vendor' }] }, DAY_MS)).toBeUndefined();
    const away = advanceRailJourney(atStop, { runId, checkpoint: 1, boarding: [...boarding, vendor] }, DAY_MS)!;
    expect(railProgress(away, DAY_MS)?.onboard).toHaveLength(24);
    expect(railProgress(away, DAY_MS)?.onboard.at(-1)).toEqual({ ...vendor, coachId: 'meru-coach-b', place: 11 });
    const wrongCoach = { ...away, railJourney: { ...away.railJourney!, manifest: away.railJourney!.manifest.map(p =>
      p.id === vendor.id ? { ...p, coachId: 'meru-coach-a' } : p) } };
    expect(railProgress(wrongCoach, DAY_MS)).toBeUndefined();
  });

  it('preserves coach identities on reload and rejects invalid per-coach manifests', () => {
    const local = Array.from({ length: 11 }, (_, i) => passenger(`local-${i}`, aravali, narmada));
    const through = Array.from({ length: 13 }, (_, i) => passenger(`through-${i}`, aravali, meru));
    const started = beginRailJourney({ travelled: 0 }, service, { ...request, passengers: [...local, ...through] }, DAY_MS)!;
    saveJourney(seed, { ...loadJourney(seed), ...started });
    const loaded = loadJourney(seed);
    const manifest = loaded.railJourney!.manifest;
    expect(manifest).toEqual(started.railJourney!.manifest);
    expect(railProgress(loaded, DAY_MS)?.onboard).toEqual(manifest);
    for (const coachId of ['meru-coach-a', 'missing-coach']) {
      const invalid = { ...loaded, railJourney: { ...loaded.railJourney!, manifest: manifest.map(p =>
        p.id === 'through-12' ? { ...p, coachId } : p) } };
      expect(railProgress(invalid, DAY_MS)).toBeUndefined();
    }
    const oldManifest = manifest.map(({ id, role, boardAt, destination }) => ({ id, role, boardAt, destination }));
    localStorage.setItem(journeyStorageKey(seed), JSON.stringify({ ...loaded,
      railJourney: { ...loaded.railJourney, serviceVersion: 1, manifest: oldManifest } }));
    const old = loadJourney(seed);
    expect(railProgress(old, DAY_MS)).toBeUndefined();
    expect(leaveRailJourney(old, runId, () => true, DAY_MS, true))
      .toMatchObject({ travelled: loaded.travelled, arrival: { id: aravali.id } });
  });

  it('commits each clock checkpoint once across real journey loads and recovers safely', () => {
    const baseline = { ...loadJourney(seed), characterId: 'mithra', satchel: { item_prepared_food: 2 },
      discovered: ['12,13'], flags: ['soma:invitation-accepted'], travelled: 12 * DAY_MS };
    expect(baseline.railJourney).toBeUndefined();
    expect(beginRailJourney(baseline, service, { ...request, boarding: meru }, DAY_MS)).toBeUndefined();
    const started = beginRailJourney(baseline, service, { ...request, localMinute: 300 }, DAY_MS)!;
    const departure = baseline.travelled + hour;
    expect(started.travelled).toBe(departure);
    const persist = (state: typeof started) => {
      saveJourney(seed, { ...baseline, ...state });
      return loadJourney(seed);
    };
    const boarding = persist(started);
    expect(beginRailJourney(boarding, service, request, DAY_MS)).toBeUndefined();
    expect(advanceRailJourney(boarding, { runId, checkpoint: 0, arrival: meru }, DAY_MS)).toBeUndefined();
    const arrival = { runId, checkpoint: 0, arrival: narmada };
    const atStop = persist(advanceRailJourney(boarding, arrival, DAY_MS)!);
    expect(leaveRailJourney(atStop, runId, stop => stop.id === narmada.id, DAY_MS))
      .toMatchObject({ travelled: departure + 10 * hour, arrival: { id: narmada.id } });
    expect(atStop.travelled).toBe(departure + 10 * hour);
    expect(advanceRailJourney(atStop, arrival, DAY_MS)).toBeUndefined();
    const away = persist(advanceRailJourney(atStop, { runId, checkpoint: 1 }, DAY_MS)!);
    expect(away.travelled).toBe(departure + 12 * hour);
    const end = persist(advanceRailJourney(away, { runId, checkpoint: 2, arrival: meru }, DAY_MS)!);
    expect(end.travelled).toBe(departure + DAY_MS);
    expect(end.satchel).toEqual(baseline.satchel);
    expect(end.flags).toEqual(baseline.flags);
    expect(end.discovered).toEqual(baseline.discovered);
    const cleared = leaveRailJourney(end, runId, stop => stop.id === meru.id, DAY_MS)!;
    expect(cleared).toMatchObject({ travelled: end.travelled, arrival: { id: meru.id }, railJourney: undefined });
    expect(leaveRailJourney(persist(cleared), runId, () => true, DAY_MS)).toBeUndefined();

    const incompatible = persist({ ...atStop, railJourney: { ...atStop.railJourney!, serviceId: 'retired-service' } });
    expect(railProgress(incompatible, DAY_MS)).toBeUndefined();
    expect(railProgress({ ...atStop, travelled: atStop.travelled + hour }, DAY_MS)).toBeUndefined();
    expect(leaveRailJourney(incompatible, runId, () => true, DAY_MS, true))
      .toMatchObject({ travelled: atStop.travelled, arrival: { id: narmada.id } });
    expect(leaveRailJourney(incompatible, runId, stop => stop.id === aravali.id, DAY_MS, true))
      .toMatchObject({ travelled: atStop.travelled, arrival: { id: aravali.id } });
    expect(leaveRailJourney(incompatible, runId, () => false, DAY_MS, true)).toBeUndefined();
    localStorage.setItem(journeyStorageKey(seed), JSON.stringify({ ...atStop,
      railJourney: { ...atStop.railJourney, checkpoint: 'bad' } }));
    const malformed = loadJourney(seed);
    expect(malformed.railJourney?.needsRecovery).toBe(true);
    expect(railProgress(malformed, DAY_MS)).toBeUndefined();
    expect(leaveRailJourney(malformed, runId, () => true, DAY_MS, true))
      .toMatchObject({ travelled: atStop.travelled, arrival: { id: narmada.id } });
    expect(malformed.satchel).toEqual(baseline.satchel);
  });

  it.each([
    ['outbound', 18, 12, meru, 23],
    ['returning', 20, 10, aravali, 24]
  ] as const)('boards at the %s Plateau departure without settling an earlier leg', (direction, departure, duration, destination, capacity) => {
    const localMinute = departure * 60 - 45;
    const baseline = { ...loadJourney(seed), travelled: 7 * DAY_MS, satchel: { item_water_skin: 1 } };
    const options = railBoardingOptions(service, narmada, localMinute);
    expect(options.find(option => option.direction === direction)).toMatchObject({
      minute: departure * 60, wait: 45, duration: duration * 60, destination: { id: destination.id }
    });
    expect(railBoardingOptions(service, narmada, departure * 60 + 1)
      .find(option => option.direction === direction)?.wait).toBe(1439);
    const passengers = Array.from({ length: capacity }, (_, i) => passenger(`local-${i}`, narmada, destination));
    const boarding = { runId, direction, boarding: narmada, localMinute, passengers };
    expect(beginRailJourney(baseline, service, { ...boarding,
      passengers: [...passengers, passenger('excess', narmada, destination)] }, DAY_MS)).toBeUndefined();
    const started = beginRailJourney(baseline, service, boarding, DAY_MS)!;
    expect(started.travelled).toBe(baseline.travelled + 0.75 * hour);
    saveJourney(seed, { ...baseline, ...started }, 'rail-review');
    const reloaded = loadJourney(seed, 'rail-review');
    expect(railProgress(reloaded, DAY_MS)).toMatchObject({
      current: { offset: 0, station: { id: narmada.id } }, next: { offset: duration * 60, station: { id: destination.id } }
    });
    expect(beginRailJourney(reloaded, service, boarding, DAY_MS)).toBeUndefined();
    expect(returnToBoardingPlatform(reloaded, runId, destination, DAY_MS)).toBeUndefined();
    expect(leaveRailJourney(reloaded, runId, () => true, DAY_MS)).toBeUndefined();
    expect(returnToBoardingPlatform(reloaded, runId, narmada, DAY_MS)).toMatchObject({
      travelled: started.travelled, railJourney: undefined, arrival: { id: narmada.id }
    });
    const arrived = advanceRailJourney(reloaded, { runId, checkpoint: 0, arrival: destination }, DAY_MS)!;
    expect(arrived.travelled).toBe(started.travelled + duration * hour);
    expect(returnToBoardingPlatform(arrived, runId, narmada, DAY_MS)).toBeUndefined();
  });

  it('keeps review saves and world bakes isolated', () => {
    const initial = loadJourney(seed);
    saveJourney(seed, { ...initial, travelled: hour });
    saveJourney(seed, { ...initial, travelled: 2 * hour }, 'rail-review');
    expect(loadJourney(seed, 'rail-review').travelled).toBe(2 * hour);
    expect(loadJourney(seed).travelled).toBe(hour);
    worldFor(fieldMap(narmada.map)!, seed, 'rail-review');
    expect(localStorage.getItem(worldStorageKey(seed, narmada.map))).toBeNull();
    expect(localStorage.getItem(worldStorageKey(seed, narmada.map, 'rail-review'))).not.toBeNull();
  });

  it('resolves station landings on fresh and baked maps without changing placement', () => {
    for (const stop of service.stations) {
      const map = fieldMap(stop.map)!;
      const built = buildFieldMap(map, { seed });
      const initial = bakeWorld(built);
      const restored = restoreWorld(initial, map)!;
      const landing = railStationLanding(stop, built);
      expect(landing).toEqual(stop.map === meru.map ? { x: 24, y: 30 } : built.placed.find(({ poi }) => poi.id === stop.poi)?.at);
      expect(landing).toBeDefined();
      expect(railStationLanding(stop, restored)).toEqual(landing);
      expect(railStationOn(restored)).toEqual({ id: stop.id, at: landing });
      expect(bakeWorld(restored)).toEqual(initial);
    }
  });

  it('keeps the compact platform scale until both dimensions allow a closer view', () => {
    expect(stationZoom(390, 780)).toBe(3);
    expect(stationZoom(844, 390)).toBe(3);
    expect(stationZoom(800, 512)).toBe(4);
    expect(stationZoom(1152, 1084)).toBe(4);
  });

  it('leaves a walkable route from each station entrance to its coach door', () => {
    for (const station of service.stations) {
      const layout = stationLayout(station.id)!;
      const ground = stationGround(layout);
      const route = ground.path(ground.entrance, ground.boarding);
      expect(route.at(-1)).toEqual(ground.boarding);
      expect(ground.walkable({ x: ground.boarding.x, y: ground.boarding.y - 2 })).toBe(false);
      for (const anchor of [ground.entrance, ground.boarding]) {
        for (let i = 0; i < 4; i++) expect(ground.walkable({ x: anchor.x - 3 * i, y: anchor.y })).toBe(true);
      }
      for (const { base: [x, y, width, height] } of layout.props) {
        expect(ground.walkable({ x: Math.floor((x + width / 2) / 8), y: Math.floor((y + height / 2) / 8) })).toBe(false);
      }
    }
  });

  it('quotes both dates relative to the current station day, including overnight waits', () => {
    expect(railBoardingOptions(service, narmada, 17 * 60)[0])
      .toMatchObject({ minute: 18 * 60, wait: 60, departureDay: 0, arrivalDay: 1 });
    expect(railBoardingOptions(service, narmada, 21 * 60)[0])
      .toMatchObject({ minute: 18 * 60, wait: 21 * 60, departureDay: 1, arrivalDay: 2 });
    expect(railBoardingOptions(service, aravali, 6 * 60)[0])
      .toMatchObject({ minute: 6 * 60, wait: 0, departureDay: 0, arrivalDay: 1 });
  });

  it('resolves a recruited member from the review snapshot’s saved appearance kit', () => {
    const member = EXPEDITION_TRAINEES[0];
    const natural = rangePeople(seed).find(({ profile }) => profile.key === member.id)!;
    const kit = APPEARANCE_KITS.find(candidate => candidate.culture === 'harappan' &&
      candidate.look.portraitId !== natural.look.portraitId)!;
    const saved = rangePeople(seed, undefined, { [member.id]: kit.id }).find(({ profile }) => profile.key === member.id)!;
    expect(saved.actor.name).toBe(natural.actor.name);
    expect(saved.actor.art).toBe(kit.look.body);
    expect(saved.look).toEqual(kit.look);
  });
});


it.each(['outbound', 'returning'] as const)('keeps through places and fills vacated places going %s', direction => {
  const boarding = direction === 'outbound' ? aravali : meru;
  const options = { ...request, direction, boarding, passengerSeed: seed };
  const started = beginRailJourney({ travelled: 0 }, service, options, DAY_MS)!;
  expect(beginRailJourney({ travelled: 0 }, service, options, DAY_MS)).toEqual(started);
  const original = started.railJourney!.manifest;
  const placeKey = (p: typeof original[number]) => [p.coachId, p.place].join('/');
  expect(new Set(original.map(p => p.coachId)).size).toBe(2);
  expect(new Set(original.map(placeKey)).size).toBe(original.length);
  const arrived = advanceRailJourney(started, { runId, checkpoint: 0, arrival: narmada }, DAY_MS)!;
  saveJourney(seed, { ...loadJourney(seed), ...arrived });
  const through = railProgress(loadJourney(seed), DAY_MS)!.onboard;
  expect(through).toEqual(original.filter(p => p.destination !== narmada.id));
  const left = advanceRailJourney(loadJourney(seed), { runId, checkpoint: 1, passengerSeed: seed }, DAY_MS)!;
  const onboard = railProgress(left, DAY_MS)!.onboard;
  expect(onboard.filter(p => p.boardAt !== narmada.id)).toEqual(through);
  const joined = onboard.filter(p => p.boardAt === narmada.id);
  const vacant = original.filter(p => p.destination === narmada.id).map(placeKey);
  expect(joined.some(p => vacant.includes(placeKey(p)))).toBe(true);
  expect(new Set(onboard.map(placeKey)).size).toBe(onboard.length);
});


it('keeps carriage excursions on nearby floor cells clear of doors and gangways', () => {
  for (const coach of [MERU_COACH_A, MERU_COACH_B] as const) {
    const layout = coachLayout(coach);
    const markers = [layout.entry, layout.fromGangway, layout.gangway];
    let safePlaces = 0;
    for (const seat of layout.places) {
      const cell = passengerWaypoint(seat, layout.ground.walkable, markers);
      if (!cell) continue; // The first dining place faces the gangway landing.
      safePlaces++;
      expect(layout.ground.walkable(cell)).toBe(true);
      expect(markers).not.toContainEqual(cell);
    }
    expect(safePlaces).toBeGreaterThan(0);
  }
});

it('books every travelling party member through the intended intermediate stop', () => {
  const current = railwayService(MERU_RAIL_SERVICE)!;
  const expedition = { id:'passenger-party', party:changeExpeditionParty(undefined,{type:'form'})! };
  const booked = beginRailJourney({travelled:0}, current, {...request, intendedStop:narmada.id, expedition}, DAY_MS)!;
  expect(booked.railJourney!.manifest.filter(m => m.role === 'party').map(m => m.destination))
    .toEqual([narmada.id, narmada.id]);
  expect(railProgress(booked, DAY_MS)?.next?.station.id).toBe(narmada.id);
  expect(beginRailJourney({travelled:0}, current, {...request, intendedStop:aravali.id, expedition}, DAY_MS)).toBeUndefined();
});
