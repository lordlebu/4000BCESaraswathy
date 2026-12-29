import { available, moveStock } from './provisions';
import { readExpeditionCamp, type CampHistory, type ExpeditionCamp } from './expeditionCamp';
import { resolveExpedition, type ExpeditionDefinition, type ExpeditionTransport } from './expeditionDefinitions';
import { item, material } from './making';
import { add, count, remove, type Satchel } from './satchel';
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

export function requiredCargo(definition: Pick<ExpeditionDefinition, 'supplies'>, members: number): Satchel {
  return Object.fromEntries(definition.supplies.map(({ id, quantity }) => [id, quantity === 'party' ? members : quantity]));
}

export function provisioned(definition: Pick<ExpeditionDefinition, 'supplies'>, cargo: Satchel, members: number) {
  return Object.entries(requiredCargo(definition, members)).every(([id, quantity]) => available(cargo, id) >= quantity);
}

export function prepareExpedition(definition: ExpeditionDefinition, vehicle: string, route: readonly Point[],
  previous?: Pick<ActiveExpedition, 'issued'>): ActiveExpedition {
  return { id: definition.id, origin: definition.origin.poi, destination: definition.destination.poi,
    vehicle, phase: 'preparing', route, checkpoint: 0, cargo: {},
    issued: previous?.issued ?? false, delivered: false };
}

export function issueExpeditionSupplies(trip: ActiveExpedition, satchel: Satchel, members: number) {
  const resolved = resolveExpedition(trip);
  if (trip.phase !== 'preparing' || trip.issued || !resolved || !partyFitsTransport(members, resolved.transport)) return null;
  const stock = requiredCargo(resolved.definition, members);
  if (resolved.definition.corridor) stock.item_practice_arrow = 10;
  return grantExpeditionSupplies(trip, satchel, stock);
}

export function grantExpeditionSupplies<T extends { issued: boolean }>(trip: T, satchel: Satchel, supplies: Satchel) {
  if (trip.issued) return null;
  for (const [id, quantity] of Object.entries(supplies)) {
    if (!Number.isSafeInteger(count(satchel, id) + quantity)) return null;
    satchel = add(satchel, id, quantity);
  }
  return { trip: { ...trip, issued: true }, satchel };
}

/** Explicit caravan fill. Transfer only missing stock, in definition order, as one commit. */
export function fillExpeditionCargo(current: ActiveExpedition, satchel: Satchel, members: number) {
  if (current.phase !== 'preparing') return;
  const plan = resolveExpedition(current);
  if (!plan) return;
  return loadEssentials(current, satchel, plan.definition, members);
}

type PackingList = Pick<ExpeditionDefinition, 'supplies'>;

export function missingEssentials(definition: PackingList, members: number, cargo: Satchel, satchel: Satchel) {
  const required = requiredCargo(definition, members);
  return definition.supplies.flatMap(({ id, label }) => {
    const missing = required[id]! - available(cargo, id);
    if (missing <= 0) return [];
    const amount = Math.min(available(satchel, id), missing);
    return [{ id, label, amount, shortfall: missing - amount }];
  });
}

export function loadEssentials<T extends { cargo: Satchel }>(trip: T, satchel: Satchel, definition: PackingList, members: number) {
  for (const { id, amount } of missingEssentials(definition, members, trip.cargo, satchel)) {
    if (!amount) continue;
    const moved = moveExpeditionSupplies(trip, satchel, id, amount);
    if (!moved) return;
    trip = moved.trip;
    satchel = moved.satchel;
  }
  return { trip, satchel };
}

export function transferCargo(trip: ActiveExpedition, satchel: Satchel, id: string, amount: number) {
  if (trip.phase !== 'preparing' || !resolveExpedition(trip)?.definition.supplies.some(row => row.id === id)) return null;
  return moveExpeditionSupplies(trip, satchel, id, amount);
}

export function moveExpeditionSupplies<T extends { cargo: Satchel }>(trip: T, satchel: Satchel, id: string, amount: number) {
  if (!Number.isSafeInteger(amount) || amount === 0) return null;
  const from = amount > 0 ? satchel : trip.cargo;
  const to = amount > 0 ? trip.cargo : satchel;
  const quantity = Math.abs(amount);
  const moved = moveStock(from,to,id,quantity);
  if (!moved) return null;
  const {from:source,to:destination} = moved;
  return { trip: { ...trip, cargo: amount > 0 ? destination : source }, satchel: amount > 0 ? source : destination };
}

export function deliverCargo(trip: ActiveExpedition): ActiveExpedition {
  const objective = resolveExpedition(trip)?.definition.objective;
  if (!objective || !('cargo' in objective) || trip.phase !== 'arrived' || trip.delivered || count(trip.cargo, objective.cargo) < objective.quantity) return trip;
  return { ...trip, delivered: true, cargo: remove(trip.cargo, objective.cargo, objective.quantity) };
}

export function settleExpedition(trip: ActiveExpedition, satchel: Satchel) {
  const stock = Object.values(trip.caravan?.quivers ?? {}).reduce((a,b) => a+b,0);
  if (!Number.isSafeInteger(stock + count(trip.cargo, 'item_practice_arrow'))) return null;
  const refunded = refundExpeditionSupplies(stock ? add(trip.cargo, 'item_practice_arrow', stock) : trip.cargo, satchel);
  if (!refunded) return null;
  return { trip: { ...trip, phase: 'returned' as const, caravan: undefined, checkpoint: 0, route: [], cargo: {}, camp: undefined,
    recoveryAfterDeparture: undefined }, satchel: refunded };
}

export function refundExpeditionSupplies(cargo: Satchel, satchel: Satchel) {
  for (const [id, quantity] of Object.entries(cargo)) {
    if (!Number.isSafeInteger(count(satchel, id) + quantity)) return null;
    satchel = add(satchel, id, quantity);
  }
  return satchel;
}

export function readExpeditionCargo(value: unknown): Satchel {
  const cargo: Satchel = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return cargo;
  for (const [key, quantity] of Object.entries(value)) {
    if (Number.isSafeInteger(quantity) && quantity > 0 && (item(key) || material(key) || /^(item|material)_[a-z0-9_]+$/.test(key))) cargo[key] = quantity;
  }
  return cargo;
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
    const quivers: Record<string, number> = {};
    for (const [name, n] of Object.entries(c?.quivers ?? {})) {
      if (['varuna', 'mithra'].includes(name) && Number.isInteger(n) && n >= 0 && n <= 5) quivers[name] = n;
      else phase = 'recovery';
    }
    if (!resolved?.definition.corridor || !c || c.version !== 1 || typeof c.seed !== 'string' ||
        !Array.isArray(c.signatures) || !c.signatures.every(s => typeof s === 'string') ||
        !Number.isInteger(c.segment) || c.segment < 0 || c.segment >= c.signatures.length ||
        !Array.isArray(c.visited) || !c.visited.every(key => typeof key === 'string')) {
      phase = 'recovery';
      caravan = { version: 1, seed: '', segment: 0, signatures: [], quivers, visited: [] };
    } else caravan = { version: 1, seed: c.seed, segment: c.segment, signatures: c.signatures, visited: c.visited, quivers };
  }
  const cargo = phase === 'returned' ? {} : readExpeditionCargo(saved.cargo);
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
