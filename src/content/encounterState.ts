import type { Point } from '../world/types';
import { fieldMap, poi, roadBetween } from './places';
import { APPROACHES } from './visitors';

export interface EncounterState {
  map: string;
  arrival: Point;
  leftArrival: boolean;
  roadDay?: number;
  pending: PendingSighting[];
  /** Undelivered local sightings wait for a return to their own map. */
  away?: { map: string; pending: PendingSighting[] }[];
  /** The cards may be skipped or the destination reloaded before the road event is offered. */
  road?: { from: string; to: string };
}

export type PendingSighting =
  | { kind: 'wagon'; id: string; vehicle: string; at: Point }
  | { kind: 'caravan'; id: string; moment: 'arrival' | 'departure' }
  | { kind: 'beedu' | 'approach'; id: string }
  | { kind: 'camp'; id: string; at: Point; day: number }
  | { kind: 'place'; id: string; at: Point; returning: boolean };

export function belongsToMap(item: PendingSighting, map: string): boolean {
  switch (item.kind) {
    case 'place': return poi(item.id)?.fieldMap === map;
    case 'camp': return item.id.startsWith(map + ':');
    case 'approach': return APPROACHES.some(a => a.npcId === item.id && poi(a.at)?.fieldMap === map);
    case 'wagon': return map === 'field_map_dwarka';
    case 'caravan':
    case 'beedu': return map === 'field_map_twins';
  }
}

export function enterMap(previous: EncounterState | undefined, map: string, arrival: Point): EncounterState {
  if (previous?.map === map) return previous;
  const parked = previous?.away ?? [];
  const away = parked.filter(item => item.map !== map);
  if (previous?.pending.length) away.push({ map: previous.map, pending: previous.pending });
  return {
    map, arrival, leftArrival: false, roadDay: previous?.roadDay,
    pending: parked.find(item => item.map === map)?.pending ?? [],
    ...(away.length && { away }),
    ...(previous?.road?.to === map && { road: previous.road })
  };
}

const point = (p: Point | undefined) => p && Number.isInteger(p.x) && Number.isInteger(p.y);

function readPending(items: PendingSighting[], map: string): PendingSighting[] {
  return items.filter(item => item && typeof item.id === 'string' && belongsToMap(item, map) &&
    (item.kind === 'beedu' || item.kind === 'approach' ||
     (item.kind === 'caravan' && (item.moment === 'arrival' || item.moment === 'departure')) ||
     (item.kind === 'wagon' && typeof item.vehicle === 'string' && point(item.at)) ||
     (item.kind === 'camp' && point(item.at) && Number.isInteger(item.day)) ||
     (item.kind === 'place' && point(item.at) && typeof item.returning === 'boolean')));
}

export function readEncounters(value: unknown): EncounterState | undefined {
  if (!value || typeof value !== 'object') return;
  const state = value as Partial<EncounterState>;
  if (typeof state.map !== 'string' || !fieldMap(state.map) || !point(state.arrival) ||
      typeof state.leftArrival !== 'boolean' || !Array.isArray(state.pending)) return;
  const away = Array.isArray(state.away) ? state.away.flatMap(entry =>
    entry && entry.map !== state.map && fieldMap(entry.map) && Array.isArray(entry.pending)
      ? [{ map: entry.map, pending: readPending(entry.pending, entry.map) }] : []) : [];
  const road = state.road;
  return {
    map: state.map, arrival: state.arrival!, leftArrival: state.leftArrival,
    roadDay: Number.isInteger(state.roadDay) ? state.roadDay : undefined,
    pending: readPending(state.pending, state.map),
    ...(away.length && { away }),
    ...(road && road.to === state.map && roadBetween(road.from, road.to) && { road })
  };
}

export function hasLeftArrival(arrival: Point, at: Point): boolean {
  return Math.max(Math.abs(at.x - arrival.x), Math.abs(at.y - arrival.y)) >= 3;
}
