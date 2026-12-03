import { readExpeditionCamp, type CampHistory, type ExpeditionCamp } from './expeditionCamp';
import { ARCHERY_POI } from './archeryGround';
import { add, count, remove, type Satchel } from './satchel';
import { crosses } from './vehicles';
import { findPath, pointKey } from '../world/pathfind';
import { crossingCost } from '../world/routes';
import type { Point, Tile, World } from '../world/types';

export const FIRST_EXPEDITION = {
  id: 'harappa-workshop',
  origin: ARCHERY_POI,
  destination: 'poi_earthen_workshop',
  vehicle: 'vehicle_ox_cart',
  name: 'Gorur Gari'
} as const;

export const EXPEDITION_GOODS = [
  ['item_prepared_food', 'Prepared food'], ['item_water_skin', 'Water skin'],
  ['item_reed_mat', 'Reed mat'], ['material_river_clay', 'Delivery clay']
] as const;

export type CargoId = typeof EXPEDITION_GOODS[number][0];
export const DELIVERY: CargoId = 'material_river_clay';
const phases = ['preparing', 'outbound', 'arrived', 'returning', 'returned'] as const;
export interface ActiveExpedition {
  id: typeof FIRST_EXPEDITION.id;
  origin: typeof FIRST_EXPEDITION.origin;
  destination: typeof FIRST_EXPEDITION.destination;
  vehicle: typeof FIRST_EXPEDITION.vehicle;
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
}

export const underway = (trip?: ActiveExpedition): trip is ActiveExpedition & { phase: 'outbound' | 'arrived' | 'returning' } =>
  trip?.phase === 'outbound' || trip?.phase === 'arrived' || trip?.phase === 'returning';

export const cartGround = (tile: Tile | undefined) =>
  Boolean(tile && !tile.track && crosses(FIRST_EXPEDITION.vehicle, tile.biome));

type Placed = { poiId: string; at: Point };
function endpoints(places: readonly Placed[]) {
  return {
    origin: places.find(({ poiId }) => poiId === FIRST_EXPEDITION.origin)?.at,
    destination: places.find(({ poiId }) => poiId === FIRST_EXPEDITION.destination)?.at
  };
}

const adjacent = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const MAX_ROUTE = 64;

function legalTile(tile: Tile | undefined, first: Point, last: Point): boolean {
  return Boolean(tile && cartGround(tile) && (tile.road || same(tile, first) || same(tile, last)));
}

export function expeditionRoute(world: World, places: readonly Placed[]): Point[] {
  const { origin, destination } = endpoints(places);
  if (!origin || !destination || !cartGround(world.tiles[origin.y]?.[origin.x])) return [];
  const steps = findPath(world.tiles, world.width, world.height, origin, destination,
    tile => legalTile(tile, origin, destination), crossingCost);
  return steps.length && steps.length < MAX_ROUTE ? [origin, ...steps] : [];
}

export function validExpeditionRoute(world: World, places: readonly Placed[], route: readonly Point[]) {
  const { origin, destination } = endpoints(places);
  const last = route.at(-1);
  return Boolean(origin && destination && route.length >= 2 && route.length <= MAX_ROUTE &&
    same(origin, route[0]!) && last && same(destination, last) &&
    new Set(route.map(pointKey)).size === route.length &&
    route.every((p, i) => legalTile(world.tiles[p.y]?.[p.x], origin, destination) &&
      (i === 0 || adjacent(route[i - 1]!, p))));
}

export function requiredCargo(members: number): Record<CargoId, number> {
  return { item_prepared_food: members, item_water_skin: 1, item_reed_mat: 1, material_river_clay: 1 };
}

export function provisioned(cargo: Satchel, members: number) {
  return EXPEDITION_GOODS.every(([id]) => count(cargo, id) >= requiredCargo(members)[id]);
}

export function prepareExpedition(route: readonly Point[], previous?: ActiveExpedition): ActiveExpedition {
  return { id: FIRST_EXPEDITION.id, origin: FIRST_EXPEDITION.origin, destination: FIRST_EXPEDITION.destination,
    vehicle: FIRST_EXPEDITION.vehicle, phase: 'preparing', route, checkpoint: 0, cargo: {},
    issued: previous?.issued ?? false, delivered: false };
}

export function issueExpeditionSupplies(trip: ActiveExpedition, satchel: Satchel, members: number) {
  if (trip.phase !== 'preparing' || trip.issued) return null;
  const supply = requiredCargo(members);
  for (const [id] of EXPEDITION_GOODS) satchel = add(satchel, id, supply[id]);
  return { trip: { ...trip, issued: true }, satchel };
}

export function transferCargo(trip: ActiveExpedition, satchel: Satchel, id: CargoId, amount: number) {
  if (trip.phase !== 'preparing' || !EXPEDITION_GOODS.some(([candidate]) => candidate === id) ||
      !Number.isSafeInteger(amount) || amount === 0) return null;
  const from = amount > 0 ? satchel : trip.cargo;
  const to = amount > 0 ? trip.cargo : satchel;
  const quantity = Math.abs(amount);
  if (count(from, id) < quantity || !Number.isSafeInteger(count(to, id) + quantity)) return null;
  const source = remove(from, id, quantity);
  const destination = add(to, id, quantity);
  return { trip: { ...trip, cargo: amount > 0 ? destination : source }, satchel: amount > 0 ? source : destination };
}

export function deliverCargo(trip: ActiveExpedition): ActiveExpedition {
  if (trip.phase !== 'arrived' || trip.delivered || count(trip.cargo, DELIVERY) < 1) return trip;
  return { ...trip, delivered: true, cargo: remove(trip.cargo, DELIVERY) };
}

export function settleExpedition(trip: ActiveExpedition, satchel: Satchel) {
  for (const [id] of EXPEDITION_GOODS) satchel = add(satchel, id, count(trip.cargo, id));
  return { trip: { ...trip, phase: 'returned' as const, checkpoint: 0, route: [], cargo: {}, camp: undefined }, satchel };
}

export function readActiveExpedition(value: unknown): ActiveExpedition | undefined {
  if (!value || typeof value !== 'object') return;
  const saved = value as Partial<ActiveExpedition>;
  if (saved.id !== FIRST_EXPEDITION.id || saved.origin !== FIRST_EXPEDITION.origin ||
      saved.destination !== FIRST_EXPEDITION.destination || saved.vehicle !== FIRST_EXPEDITION.vehicle ||
      !saved.phase || !phases.includes(saved.phase)) return;
  const route = Array.isArray(saved.route) && saved.route.length <= MAX_ROUTE &&
    saved.route.every(p => p && Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y)) ? saved.route : [];
  const checkpoint = Number.isSafeInteger(saved.checkpoint) ? saved.checkpoint! : 0;
  const checkedRoute = checkpoint >= 0 && checkpoint < route.length ? route : [];
  const cargo: Satchel = {};
  if (saved.phase !== 'returned') for (const [id] of EXPEDITION_GOODS) {
    const quantity = saved.cargo?.[id];
    if (typeof quantity === 'number' && Number.isSafeInteger(quantity) && quantity > 0) cargo[id] = quantity;
  }
  const camp = readExpeditionCamp(saved.camp);
  const active = underway(saved as ActiveExpedition);
  const usableRoute = active && saved.camp !== undefined && (!camp || camp.checkpoint !== checkpoint ||
    checkpoint <= 0 || checkpoint >= checkedRoute.length - 1) ? [] : checkedRoute;
  const history = saved.campHistory;
  return { ...prepareExpedition(usableRoute), phase: saved.phase, checkpoint: usableRoute.length ? checkpoint : 0,
    camp: active ? camp : undefined,
    campHistory: history ? { pitched: history.pitched === true, ate: history.ate === true, rested: history.rested === true } : undefined,
    revision: Number.isSafeInteger(saved.revision) && saved.revision! >= 0 ? saved.revision : undefined,
    cargo, visited: (saved.visited === true || saved.phase === 'arrived' || saved.delivered === true) || undefined, issued: saved.issued === true, delivered: saved.delivered === true };
}
