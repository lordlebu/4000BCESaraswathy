import { readExpeditionCamp, type CampHistory, type ExpeditionCamp } from './expeditionCamp';
import { resolveExpedition, type ExpeditionDefinition, type ExpeditionTransport } from './expeditionDefinitions';
import { type Satchel } from './satchel';
import type { Point } from '../world/types';

const phases = ['preparing', 'outbound', 'arrived', 'returning', 'returned', 'recovery'] as const;
export const MAX_EXPEDITION_ROUTE = 64;

export interface ActiveExpedition {
  caravan?: import('../world/caravan').Caravan;
  kind?: 'vehicle';
  id: string;
  origin: string;
  destination: string;
  vehicle: string;
  phase: typeof phases[number];
  route: readonly Point[];
  checkpoint: number;
  cargo: Satchel;
  issued: boolean;
  delivered: boolean;
  visited?: boolean;
  revision?: number;
  camp?: ExpeditionCamp;
  campHistory?: CampHistory;
  /** Whether a recovered record had already departed. Preparation cancellation adds no diary entry. */
  recoveryAfterDeparture?: boolean;
}

export const underway = (trip?: ActiveExpedition): trip is ActiveExpedition & { phase: 'outbound' | 'arrived' | 'returning' } =>
  trip?.phase === 'outbound' || trip?.phase === 'arrived' || trip?.phase === 'returning';

export const expeditionLocksParty = (trip?: ActiveExpedition) => underway(trip) || trip?.phase === 'recovery';

export const partyFitsTransport = (members: number, transport: ExpeditionTransport) =>
  members >= 2 && members <= 4 && members <= (transport.vehicle.capacity ?? 0);

export function prepareExpedition(definition: ExpeditionDefinition, vehicle: string, route: readonly Point[],
  previous?: Pick<ActiveExpedition, 'issued'>): ActiveExpedition {
  return { id: definition.id, origin: definition.origin.poi, destination: definition.destination.poi,
    vehicle, phase: 'preparing', route, checkpoint: 0, cargo: {},
    issued: previous?.issued ?? false, delivered: false };
}

export function deliverCargo(trip: ActiveExpedition): ActiveExpedition {
  const objective = resolveExpedition(trip)?.definition.objective;
  if (!objective || !('visit' in objective) || trip.phase !== 'arrived' || trip.delivered) return trip;
  return { ...trip, delivered: true };
}

export function settleExpedition(trip: ActiveExpedition, satchel: Satchel) {
  return { trip: { ...trip, phase: 'returned' as const, caravan: undefined, checkpoint: 0, route: [], cargo: {}, camp: undefined,
    recoveryAfterDeparture: undefined }, satchel };
}

export function readActiveExpedition(value: unknown): ActiveExpedition | undefined {
  if (!value || typeof value !== 'object') return;
  const saved = value as Partial<ActiveExpedition>;
  const { id = '', origin = '', destination = '', vehicle = '' } = saved;
  const identity = { id, origin, destination, vehicle };
  for (const key of ['id', 'origin', 'destination', 'vehicle'] as const) {
    if (typeof identity[key] !== 'string') identity[key] = '';
  }
  const resolved = resolveExpedition(identity);
  let phase: ActiveExpedition['phase'] = saved.phase === 'returned' ? 'returned'
    : resolved && saved.phase && phases.includes(saved.phase) ? saved.phase : 'recovery';
  let caravan: ActiveExpedition['caravan'];
  if (phase !== 'returned' && (resolved?.definition.corridor || saved.caravan)) {
    const c = saved.caravan;
    if (!resolved?.definition.corridor || !c || c.version !== 1 || typeof c.seed !== 'string' ||
        !Array.isArray(c.signatures) || !c.signatures.every(s => typeof s === 'string') ||
        !Number.isInteger(c.segment) || c.segment < 0 || c.segment >= c.signatures.length ||
        !Array.isArray(c.visited) || !c.visited.every(key => typeof key === 'string')) {
      phase = 'recovery';
      caravan = { version: 1, seed: '', segment: 0, signatures: [], visited: [] };
    } else caravan = { version: 1, seed: c.seed, segment: c.segment, signatures: c.signatures, visited: c.visited };
  }
  const cargo = {};
  const issued = saved.issued === true;
  if (phase === 'recovery' && !Object.values(identity).some(Boolean) && !Object.keys(cargo).length && !issued) return;

  const route = Array.isArray(saved.route) && saved.route.length <= MAX_EXPEDITION_ROUTE &&
    saved.route.every(p => p && Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y)) ? saved.route : [];
  const checkpoint = Number.isSafeInteger(saved.checkpoint) ? saved.checkpoint! : 0;
  const checkedRoute = phase !== 'recovery' && phase !== 'returned' && checkpoint >= 0 && checkpoint < route.length ? route : [];
  const active = underway({ phase } as ActiveExpedition);
  const camp = readExpeditionCamp(saved.camp);
  const usableRoute = active && saved.camp !== undefined && (!resolved?.definition.camping || !camp ||
    camp.checkpoint !== checkpoint || checkpoint <= 0 || checkpoint >= checkedRoute.length - 1) ? [] : checkedRoute;
  const history = saved.campHistory;
  return { ...identity, caravan, phase, route: usableRoute, checkpoint: usableRoute.length ? checkpoint : 0,
    camp: active ? camp : undefined,
    campHistory: history ? { pitched: history.pitched === true, ate: history.ate === true, rested: history.rested === true } : undefined,
    revision: Number.isSafeInteger(saved.revision) && saved.revision! >= 0 ? saved.revision : undefined,
    cargo, visited: (saved.visited === true || saved.phase === 'arrived' || saved.delivered === true) || undefined,
    issued, delivered: saved.delivered === true,
    recoveryAfterDeparture: phase === 'recovery' && (saved.recoveryAfterDeparture === true || underway(saved as ActiveExpedition)) || undefined };
}
