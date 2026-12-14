import { MAX_EXPEDITION_ROUTE, type ActiveExpedition } from '../content/expedition';
import type { ExpeditionDefinition } from '../content/expeditionDefinitions';
import type { GroundPoint } from './archeryLayout';
import {
  buildExpeditionLayout, facingBetween, offsetTravel, WALKER_CLEARANCE, vehicleFootprints, vehicleAreaClear, type ExpeditionLayout
} from './expeditionLayout';
import { roadExpedition, roadWaypoint, type RoadTransport } from './expeditionTransport';
import { findPath, pointKey } from './pathfind';
import { crossingCost } from './routes';
import type { Point, World } from './types';

type Placed = { poiId: string; at: Point };
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

function endpoints(definition: ExpeditionDefinition, map: string, places: readonly Placed[]) {
  if (definition.mode !== 'road' || definition.origin.map !== map || definition.destination.map !== map) return;
  const origin = places.find(({ poiId }) => poiId === definition.origin.poi)?.at;
  const destination = places.find(({ poiId }) => poiId === definition.destination.poi)?.at;
  if (origin && destination) return { origin, destination };
}

export function expeditionRoute(definition: ExpeditionDefinition, transport: RoadTransport, map: string, world: World,
  places: readonly Placed[]): Point[] {
  const ends = endpoints(definition, map, places);
  if (!ends || !definition.vehicles.includes(transport.vehicle.id)) return [];
  const { origin, destination } = ends;
  if (!roadWaypoint(transport, world.tiles[origin.y]?.[origin.x], true)) return [];
  const steps = findPath(world.tiles, world.width, world.height, origin, destination,
    tile => roadWaypoint(transport, tile, same(tile, origin) || same(tile, destination)), crossingCost);
  return steps.length && steps.length < MAX_EXPEDITION_ROUTE ? [origin, ...steps] : [];
}

export function validExpeditionRoute(trip: ActiveExpedition, map: string, world: World, places: readonly Placed[]) {
  const plan = roadExpedition(trip);
  const ends = plan && endpoints(plan.definition, map, places);
  const { route, checkpoint } = trip;
  const last = route.at(-1);
  if (!plan || !ends || !last || route.length < 2 || route.length > MAX_EXPEDITION_ROUTE ||
      !Number.isInteger(checkpoint) || checkpoint < 0 || checkpoint >= route.length ||
      (trip.phase === 'preparing' && checkpoint !== 0) || (trip.phase === 'arrived' && checkpoint !== route.length - 1) ||
      !same(ends.origin, route[0]!) || !same(ends.destination, last) ||
      new Set(route.map(pointKey)).size !== route.length) return false;
  if (!route.every((point, i) => {
    const before = route[i - 1];
    return roadWaypoint(plan.transport, world.tiles[point.y]?.[point.x], i === 0 || i === route.length - 1) &&
      (!before || Math.abs(point.x - before.x) + Math.abs(point.y - before.y) === 1);
  })) return false;
  const layout = buildExpeditionLayout(world, route, plan.definition, plan.transport);
  return routeFitsVehicle(layout, plan.transport) &&
    (!trip.camp || (layout.campSite?.id === trip.camp.siteId && layout.campSite.checkpoint === checkpoint &&
      vehicleFootprints(plan.transport, layout.checkpoints[checkpoint]!, trip.camp.facing)
        .every(part => vehicleAreaClear(layout, plan.transport, part))));
}

export function routeFitsVehicle(layout: ExpeditionLayout, transport: RoadTransport) {
  const checkpoints = layout.checkpoints;
  // Each leg is cardinal. The union of a part's start and end footprint covers every
  // placement on that leg, including the new orientation at a turn or on starting back.
  const clearLeg = (from: GroundPoint, to: GroundPoint) => {
    const mid = { x: (from.x + to.x) / 2, d: (from.d + to.d) / 2 };
    const facing = facingBetween(from, to);
    const parts = vehicleFootprints(transport, mid, facing);
    // Reserve two files alongside the rig through the entire sweep. At a
    // turn both sets of slots must exist, including on the return leg.
    if (transport.parts.cargo) {
      for (const along of [-.75,.25]) for (const side of [-.94,.94]) {
        parts.push({ ...offsetTravel(mid, facing, along, side), halfX: WALKER_CLEARANCE, halfD: WALKER_CLEARANCE });
      }
    }
    return parts.every(part =>
      vehicleAreaClear(layout, transport, { ...part, halfX: part.halfX + Math.abs(to.x - from.x) / 2,
        halfD: part.halfD + Math.abs(to.d - from.d) / 2 }));
  };
  return checkpoints.slice(1).every((to, index) => {
    const from = checkpoints[index]!;
    return clearLeg(from, to) && clearLeg(to, from);
  });
}
