import type { DiaryEventEntry } from './diaryEvents';
import { fieldMap, npc, poi, railServiceRecord, roadBetween } from './places';
import { MERU_RAIL_SERVICE } from './railJourneyState';

export interface Offer {
  from: string;
  to: string;
  origin: string;
  landing: string;
  organizer: string;
  vehicle: string;
  mode: 'overland' | 'maritime' | 'rail';
}

export interface Passage extends Offer {
  id: string;
  version: 1;
  phase: 'departure' | 'active' | 'arrival' | 'return';
  started: number;
}

// Permissions and both ends are read from the same exported graph on every validation.
export function offers(from: string): Offer[] {
  const result: Offer[] = [];
  for (const road of fieldMap(from)?.roads ?? []) {
    const back = roadBetween(road.to, from);
    if (!back || road.to === from || !back.departures.some(s => s.poi === road.arrival_poi)) continue;
    for (const site of road.departures) for (const organizer of site.organizers) {
      if (!npc(organizer)?.foundAt.includes(site.poi)) continue;
      for (const vehicle of [road.by, ...road.private_expedition_vehicles ?? []]) {
        if (vehicle !== back.by && !back.private_expedition_vehicles?.includes(vehicle)) continue;
        result.push({ from, to: road.to, origin: site.poi, landing: road.arrival_poi, organizer, vehicle,
          mode: vehicle === 'vehicle_coastal_dhow' ? 'maritime' : 'overland' });
      }
    }
  }
  const rail = railServiceRecord(MERU_RAIL_SERVICE);
  if (rail) for (const station of rail.stations) {
    if (poi(station.platform)?.fieldMap !== from || !npc(station.master)?.foundAt.includes(station.platform)) continue;
    for (const stop of rail.stations) {
      const to = poi(stop.platform)?.fieldMap;
      if (to && to !== from) result.push({ from, to, origin: station.platform, landing: stop.platform,
        organizer: station.master, vehicle: rail.vehicle, mode: 'rail' });
    }
  }
  return result;
}

export function railPlatform(map: string) {
  return offers(map).find(o => o.mode === 'rail')?.origin;
}

function sameService(a: Offer, b: Offer) {
  return a.origin === b.origin && a.organizer === b.organizer && a.vehicle === b.vehicle;
}

export function authorized(o: Offer) {
  return offers(o.from).some(r => sameService(r, o) && r.to === o.to && r.landing === o.landing && r.mode === o.mode);
}

export function unavailable(o: Offer, at: string | null, present: readonly string[], transport: boolean, busy: boolean, preparing = false) {
  if (busy) return 'Finish the current journey first.';
  if (!authorized(o)) return 'This service is unavailable.';
  if (at !== o.origin) return 'Go to ' + poi(o.origin)!.name + '.';
  if (!preparing && !present.includes(o.organizer)) return 'Return when ' + npc(o.organizer)!.name + ' is here.';
  if (!transport && o.vehicle !== 'foot') return 'Wait for the transport to be ready.';
}

export function depart(o: Offer, started: number, id: string): Passage {
  return { ...o, started, id, version: 1, phase: 'departure' };
}

export function readPassage(raw: unknown): Passage | undefined {
  const p = raw as Passage | undefined;
  if (p?.version === 1 && typeof p.id === 'string' && p.id && Number.isFinite(p.started) && p.started >= 0 &&
      ['departure','active','arrival','return'].includes(p.phase) && authorized(p)) return p;
}

export function acknowledge(p: Passage): Passage | undefined {
  if (p.phase === 'departure') return { ...p, phase: 'active' };
  if (p.phase === 'active') return p;
}

// Called only by the mode's validated landing transaction. A platform visit never comes here.
export function landed(p: Passage | undefined, map: string, anchor: string): Passage | undefined {
  if (!p || p.phase !== 'active') return p;
  if (map === p.from && anchor === p.origin) return { ...p, phase: 'return' };
  const actual = offers(p.from).find(o => sameService(o, p) && o.to === map && o.landing === anchor &&
    (p.mode === 'rail' || o.to === p.to));
  return actual ? { ...p, ...actual, phase: 'arrival' } : p;
}

// Caravan settlement already owns its diary summary. Passenger modes append in the same
// transaction that clears the transport checkpoint and publishes the pending card.
export function passengerDiary(p: Passage, entries: readonly DiaryEventEntry[], now: number, dayMs: number): DiaryEventEntry[] {
  const id = 'passage/' + p.id;
  if (p.phase !== 'arrival' || entries.some(e => e.id === id)) return [...entries];
  const hours = Math.round(24 * Math.max(0, now - p.started) / dayMs * 10) / 10;
  const title = fieldMap(p.from)!.name + ' → ' + fieldMap(p.to)!.name;
  return [...entries, {
    id, eventId: [p.mode, p.from, p.to].join('/'), origin: 'woven', title,
    prose: npc(p.organizer)!.name + ' saw us off at ' + poi(p.origin)!.name + '.',
    choiceId: 'arrived', choiceLabel: 'Arrive', outcome: poi(p.landing)!.name + ' · ' + hours + ' hours',
    day: Math.floor(now / dayMs), fieldMapId: p.to, poiId: p.landing, art: null
  }];
}

// Reject a mismatched active landing before either the card or diary can advance.
// Rail recovery and legacy trips without a card keep the existing diary untouched.
export function passengerLanding(current: Passage | undefined, map: string, anchor: string,
  entries: readonly DiaryEventEntry[] | undefined, now: number, dayMs: number) {
  const passage = landed(current, map, anchor);
  if (passage?.phase === 'active') return;
  return { passage, diaryEvents: passage ? passengerDiary(passage, entries ?? [], now, dayMs) : entries?.slice() };
}

type Position = { x: number; y: number };
export interface TransportStand { vehicle: string; site: string; at: Position }

export function servicePresent(o: Offer, player: Position | undefined,
  places: readonly { poiId: string; at: Position }[], stands: readonly TransportStand[],
  station?: { id: string; at: Position }) {
  const site = places.find(p => p.poiId === o.origin);
  if (!site || !player) return false;
  const same = (a: Position, b: Position) => a.x === b.x && a.y === b.y;
  if (o.mode === 'rail') {
    const service = railServiceRecord(MERU_RAIL_SERVICE);
    return !!station && (same(player, station.at) || same(player, site.at)) &&
      service?.vehicle === o.vehicle &&
      service.stations.some(s => s.id === station.id && s.platform === site.poiId && s.master === o.organizer) &&
      service.stations.some(s => s.platform === o.landing);
  }
  return same(player, site.at) && stands.some(s => s.site === o.origin &&
    s.vehicle === o.vehicle && same(s.at, player));
}
