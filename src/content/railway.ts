import { EXPEDITION_TRAINEES, EXPEDITION_WALKERS, type ExpeditionParty } from './expeditionParty';
import { isRailRider, RAIL_VENDOR, stationPassengers } from './railPassengers';
import { vehicles } from './making';
import { fieldMap, poi, railServiceRecord } from './places';
import { MERU_RAIL_SERVICE, type RailAnchor, type RailDirection, type RailJourney, type RailPassenger,
  type RailPassengerAssignment } from './railJourneyState';

export { MERU_RAIL_SERVICE } from './railJourneyState';
export const RAIL_DAWN_MINUTE = 6 * 60;
const DAY_MINUTES = 24 * 60;

interface RailProfile {
  version: number;
  segmentMinutes: readonly number[];
  dwellMinutes: readonly number[];
  coaches: readonly { id: string; capacity: number }[];
  outboundVendor?: { from: string; to: string; coachId: string };
}

const legacyProfile: RailProfile = {
  version: 2, segmentMinutes: [600, 720], dwellMinutes: [120],
  coaches: [{ id: 'meru-coach-a', capacity: 12 }, { id: 'meru-coach-b', capacity: 12 }],
  outboundVendor: { from: 'station_narmada_plateau', to: 'station_meru_foothills', coachId: 'meru-coach-b' }
};
const continentalProfile: RailProfile = { ...legacyProfile, version: 3, segmentMinutes: [1440, 1320] };

export function railwayService(id: string, version = continentalProfile.version) {
  const record = railServiceRecord(id);
  if (id !== MERU_RAIL_SERVICE) return;
  const profile = [continentalProfile, legacyProfile].find(candidate => candidate.version === version);
  if (!record || !profile || record.stations.length !== profile.segmentMinutes.length + 1 ||
    profile.dwellMinutes.length !== record.stations.length - 2 ||
    new Set(record.stations.map(station => station.id)).size !== record.stations.length) return;
  const vehicle = vehicles.find(candidate => candidate.id === record.vehicle);
  const { coaches, outboundVendor } = profile;
  if (!vehicle?.capacity || coaches.some(({ capacity }) => !Number.isSafeInteger(capacity) || capacity < 1) ||
    coaches.reduce((total, coach) => total + coach.capacity, 0) !== vehicle.capacity ||
    new Set(coaches.map(coach => coach.id)).size !== coaches.length ||
    (outboundVendor && !coaches.some(coach => coach.id === outboundVendor.coachId))) return;
  const stations = [];
  for (const { id, name, anchor, description } of record.stations) {
    const place = poi(anchor);
    if (!place || !fieldMap(place.fieldMap)?.pointsOfInterest.includes(anchor)) return;
    stations.push({ id, name, map: place.fieldMap, poi: anchor, description });
  }
  return { id, name: record.name, description: record.description, vehicle, capacity: vehicle.capacity, coaches, stations, profile };
}

type RailService = NonNullable<ReturnType<typeof railwayService>>;
interface RailEvent {
  event: 'arrival' | 'departure';
  station: RailAnchor;
  offset: number;
}

function stationsFor(service: RailService, direction: RailDirection) {
  return direction === 'outbound' ? service.stations : [...service.stations].reverse();
}

export function railTimetable(service: RailService, direction: RailDirection): RailEvent[] {
  const stations = stationsFor(service, direction).map(({ id, map, poi }) => ({ id, map, poi }));
  const { segmentMinutes, dwellMinutes } = service.profile;
  const segments = direction === 'outbound' ? segmentMinutes : [...segmentMinutes].reverse();
  const dwells = direction === 'outbound' ? dwellMinutes : [...dwellMinutes].reverse();
  const events: RailEvent[] = [{ event: 'departure', station: stations[0], offset: 0 }];
  let offset = 0;
  for (let i = 1; i < stations.length; i++) {
    offset += segments[i - 1];
    events.push({ event: 'arrival', station: stations[i], offset });
    if (i < stations.length - 1) {
      offset += dwells[i - 1];
      events.push({ event: 'departure', station: stations[i], offset });
    }
  }
  return events;
}

export function waitForRailDawn(minuteOfDay: number): number | undefined {
  return minutesUntil(minuteOfDay, RAIL_DAWN_MINUTE);
}

const sameStation = (a: RailAnchor, b: RailAnchor) => a.id === b.id && a.map === b.map && a.poi === b.poi;

function minutesUntil(minute: number, departure: number) {
  if (!Number.isFinite(minute) || minute < 0 || minute >= DAY_MINUTES) return;
  return (departure < minute ? DAY_MINUTES + departure : departure) - minute;
}

function boardingRoute(service: RailService, direction: RailDirection, boarding: RailAnchor) {
  const timetable = railTimetable(service, direction);
  const index = timetable.findIndex(stop => stop.event === 'departure' && sameStation(stop.station, boarding));
  if (index < 0) return;
  const offset = timetable[index].offset;
  return {
    minute: (RAIL_DAWN_MINUTE + offset) % DAY_MINUTES,
    events: timetable.slice(index).map(stop => ({ ...stop, offset: stop.offset - offset }))
  };
}

/** Quote the same departure that the transaction will validate, including intermediate stops. */
export function railBoardingOptions(service: RailService, station: RailAnchor, localMinute: number) {
  return (['outbound', 'returning'] as const).flatMap(direction => {
    const route = boardingRoute(service, direction, station);
    if (!route) return [];
    const wait = minutesUntil(localMinute, route.minute);
    if (wait === undefined) return [];
    const { station: destination, offset: duration } = route.events.at(-1)!;
    const departure = localMinute + wait;
    return [{
      direction, wait, stops: route.events, minute: route.minute, destination, duration,
      departureDay: Math.floor(departure / DAY_MINUTES),
      arrivalDay: Math.floor((departure + duration) / DAY_MINUTES)
    }];
  });
}

function manifestFits(service: RailService, direction: RailDirection, manifest: readonly RailPassengerAssignment[]) {
  const order = stationsFor(service, direction).map(({ id }) => id);
  const seats = new Map(service.coaches.map(({ id, capacity }) => [id, {
    capacity, used: Array<number>(order.length - 1).fill(0)
  }]));
  const reservation = direction === 'outbound' ? service.profile.outboundVendor : undefined;
  const reservedFrom = reservation ? order.indexOf(reservation.from) : -1;
  const reservedTo = reservation ? order.indexOf(reservation.to) : -1;
  const occupied = new Set<string>();
  let vendorAssigned = false;
  const ids = new Set<string>();
  for (const passenger of manifest) {
    const from = order.indexOf(passenger.boardAt);
    const to = order.indexOf(passenger.destination);
    const coach = seats.get(passenger.coachId);
    if (!coach || !passenger.id || ids.has(passenger.id) || from < 0 || to <= from) return false;
    ids.add(passenger.id);
    if (passenger.place !== undefined) {
      if (!Number.isInteger(passenger.place) || passenger.place < 0 || passenger.place >= coach.capacity) return false;
      for (let segment = from; segment < to; segment++) {
        const key = [passenger.coachId, passenger.place, segment].join('/');
        if (occupied.has(key)) return false;
        occupied.add(key);
        if (reservation?.coachId === passenger.coachId && segment >= reservedFrom && segment < reservedTo &&
          passenger.place === coach.capacity - 1 && passenger.role !== 'vendor') return false;
      }
    }
    if (reservation && passenger.role === 'vendor' && passenger.boardAt === reservation.from &&
      passenger.destination === reservation.to) {
      if (vendorAssigned || passenger.coachId !== reservation.coachId) return false;
      vendorAssigned = true;
      continue;
    }
    for (let i = from; i < to; i++) {
      const reserved = passenger.coachId === reservation?.coachId && i >= reservedFrom && i < reservedTo;
      if (++coach.used[i] > coach.capacity - Number(reserved)) return false;
    }
  }
  return true;
}

function assignCoaches(service: RailService, direction: RailDirection, manifest: readonly RailPassengerAssignment[],
  boarding: readonly RailPassenger[]): RailPassengerAssignment[] | undefined {
  const stations = stationsFor(service, direction).map(({ id }) => id);
  const assigned = [...manifest];
  const newAssignments = Array<RailPassengerAssignment>(boarding.length);
  // Give through passengers first choice at a stop so shorter trips cannot strand them in the reserved coach.
  const ordered = boarding.map((passenger, index) => ({ passenger, index, to: stations.indexOf(passenger.destination) }))
    .sort((a, b) => b.to - a.to);
  for (const { passenger, index } of ordered) {
    const coaches = isRailRider(passenger.id) && Number(passenger.id.split('/').at(-1)) % 2
      ? [...service.coaches].reverse() : service.coaches;
    let allocation: RailPassengerAssignment | undefined;
    for (const coach of coaches) {
      for (let seat = 0; seat < coach.capacity; seat++) {
        const place = passenger.role === 'vendor' ? coach.capacity - 1 - seat : seat;
        const candidate = { ...passenger, coachId: coach.id, place };
        if (manifestFits(service, direction, [...assigned, candidate])) {
          allocation = candidate;
          break;
        }
      }
      if (allocation) break;
    }
    if (!allocation) return;
    assigned.push(allocation);
    newAssignments[index] = allocation;
  }
  return [...manifest, ...newAssignments];
}

function publicBoarders(service: RailService, direction: RailDirection, station: RailAnchor, seed: string, runId: string) {
  const riders = stationPassengers(seed, runId, stationsFor(service, direction), station);
  const vendor = service.profile.outboundVendor;
  if (service.profile.version === 3 && direction === 'outbound' && station.id === vendor?.from) {
    riders.push({ id: RAIL_VENDOR, role: 'vendor', boardAt: station.id, destination: vendor.to });
  }
  return riders;
}

/** The same patch supplies the journey writer with the committed clock and cursor. */
export interface RailSave {
  travelled: number;
  railJourney?: RailJourney;
}

export function beginRailJourney(save: RailSave, service: RailService, request: {
  runId: string; direction: RailDirection; boarding: RailAnchor; localMinute: number;
  intendedStop?: string; passengerSeed?: string; passengers: readonly RailPassenger[]; expedition?: { id: string; party: ExpeditionParty };
}, dayMs: number): RailSave | undefined {
  const route = boardingRoute(service, request.direction, request.boarding);
  if (!route) return;
  const wait = minutesUntil(request.localMinute, route.minute);
  const origin = route.events[0].station;
  const { offset } = route.events.at(-1)!;
  const destination = request.intendedStop === undefined ? route.events.at(-1)!.station :
    route.events.find(e => e.event === 'arrival' && e.station.id === request.intendedStop)?.station;
  if (!destination) return;
  if (save.railJourney || !request.runId || wait === undefined ||
    request.passengers.some(p => p.role === 'party' || p.boardAt !== origin.id)) return;
  const departure = Math.ceil(save.travelled + wait * dayMs / DAY_MINUTES);
  const terminal = departure + offset * dayMs / DAY_MINUTES;
  if (save.travelled < 0 || departure < save.travelled || !Number.isSafeInteger(terminal) ||
      !Number.isSafeInteger(dayMs) || dayMs <= 0) return;
  const members = request.expedition ? [...EXPEDITION_WALKERS, ...request.expedition.party.recruits.map(recruit => recruit.id)] : [];
  if (members.length > 4 || (request.expedition && !request.expedition.id)) return;
  const party = members.map(id => ({ id, role: 'party' as const, boardAt: origin.id, destination: destination.id }));
  const riders = request.passengerSeed === undefined ? [] : publicBoarders(service, request.direction, origin, request.passengerSeed, request.runId);
  const manifest = assignCoaches(service, request.direction, [], [...party, ...request.passengers, ...riders]);
  if (!manifest || !Number.isSafeInteger(departure)) return;
  return { travelled: departure, railJourney: { serviceId: service.id, serviceVersion: service.profile.version,
    runId: request.runId, direction: request.direction, checkpoint: 0, departure, origin, lastStop: origin, manifest,
    expeditionId: request.expedition?.id } };
}

export function railProgress(save: RailSave, dayMs: number) {
  const journey = save.railJourney;
  if (!journey) return;
  const service = railwayService(journey.serviceId, journey.serviceVersion);
  if (!service || journey.needsRecovery || service.profile.version !== journey.serviceVersion) return;
  const events = boardingRoute(service, journey.direction, journey.origin)?.events;
  if (!events) return;
  const current = events[journey.checkpoint];
  if (!current || !Number.isSafeInteger(dayMs) || dayMs <= 0 ||
    !sameStation(journey.lastStop, current.station) ||
    save.travelled !== journey.departure + current.offset * dayMs / DAY_MINUTES ||
    journey.manifest.some(passenger => !events.slice(0, journey.checkpoint + 1).some(({ event, station }) =>
      event === 'departure' && station.id === passenger.boardAt)) ||
    !manifestFits(service, journey.direction, journey.manifest)) return;
  const party = journey.manifest.filter(passenger => passenger.role === 'party');
  const terminal = party[0]?.destination;
  if (terminal && !events.some(e => e.event === 'arrival' && e.station.id === terminal)) return;
  if (journey.expeditionId ?
    !EXPEDITION_WALKERS.every(id => party.some(member => member.id === id)) || party.some(member =>
      member.boardAt !== journey.origin.id || member.destination !== terminal ||
      (!EXPEDITION_WALKERS.some(id => id === member.id) && !EXPEDITION_TRAINEES.some(({ id }) => id === member.id))) :
    party.length > 0) return;
  const onboard = journey.manifest.filter(passenger =>
    events.some(({ event, station }, i) => i <= journey.checkpoint && event === 'departure' && station.id === passenger.boardAt) &&
    !events.some(({ event, station }, i) => i <= journey.checkpoint && event === 'arrival' && station.id === passenger.destination));
  return { service, current, next: events[journey.checkpoint + 1], terminal: events.at(-1)!, onboard };
}

/** Arrival identity comes from the station handoff, never from visual progress or real time. */
export function advanceRailJourney(save: RailSave, request: {
  runId: string; checkpoint: number; arrival?: RailAnchor; passengerSeed?: string; boarding?: readonly RailPassenger[];
}, dayMs: number): RailSave | undefined {
  const journey = save.railJourney;
  if (!journey || journey.onPlatform || request.runId !== journey.runId || request.checkpoint !== journey.checkpoint) return;
  const progress = railProgress(save, dayMs);
  const next = progress?.next;
  if (!progress || !next) return;
  const riders = next.event === 'departure' && request.passengerSeed !== undefined &&
    journey.manifest.some(p => isRailRider(p.id))
    ? publicBoarders(progress.service, journey.direction, next.station, request.passengerSeed, journey.runId) : [];
  const boarding = [...(request.boarding ?? []), ...riders];
  if (next.event === 'arrival') {
    if (!request.arrival || !sameStation(request.arrival, next.station) || boarding.length) return;
  } else if (request.arrival || boarding.some(p => p.role === 'party' || p.boardAt !== next.station.id)) return;
  const manifest = assignCoaches(progress.service, journey.direction, journey.manifest, boarding);
  if (!manifest) return;
  return { travelled: journey.departure + next.offset * dayMs / DAY_MINUTES,
    railJourney: { ...journey, checkpoint: journey.checkpoint + 1, lastStop: next.station, manifest } };
}

/** Stage one or all remaining verified checkpoints. The public writer commits the resulting patch atomically. */
export function travelRailCheckpoints(save: RailSave, runId: string, checkpoint: number, seed: string,
  canLand: (anchor: RailAnchor) => boolean, dayMs: number, toTerminal = false): RailSave | undefined {
  let state = save;
  do {
    const progress = railProgress(state, dayMs);
    if (!progress?.next || !canLand(progress.next.station)) return;
    const { event, station } = progress.next;
    const advanced = advanceRailJourney(state, { runId, checkpoint, passengerSeed: seed,
      arrival: event === 'arrival' ? station : undefined }, dayMs);
    if (!advanced) return;
    state = advanced;
    if (!toTerminal || progress.next.offset === progress.terminal.offset) return state;
    checkpoint++;
  } while (true);
}

/** Clear the rail checkpoint after the caller confirms a safe landing. Cargo belongs to its caller. */
export function leaveRailJourney(save: RailSave, runId: string, canLand: (anchor: RailAnchor) => boolean,
  dayMs: number, recover = false): { travelled: number; railJourney: undefined; arrival: RailAnchor } | undefined {
  const journey = save.railJourney;
  if (!journey || journey.runId !== runId) return;
  const progress = railProgress(save, dayMs);
  if (!recover && (!progress || progress.current.event !== 'arrival')) return;
  const arrival = [journey.lastStop, ...(recover ? [journey.origin] : [])].find(canLand);
  if (arrival) return { travelled: save.travelled, railJourney: undefined, arrival };
}

/** The carriage review may step back onto its own platform before any travel is committed. */
export function returnToBoardingPlatform(save: RailSave, runId: string, station: RailAnchor, dayMs: number) {
  const journey = save.railJourney;
  if (journey?.checkpoint !== 0 || !sameStation(station, journey.origin) ||
      !sameStation(station, journey.lastStop) || !railProgress(save, dayMs)) return;
  return leaveRailJourney(save, runId, landing => sameStation(landing, station), dayMs, true);
}
