import type { SomaFootState, SomaOrder } from '../content/somaFoot';
import { isWalkable } from './generate';
import { inMeruStationReserve } from './meruFoothills';
import { meruEdgeAllowed } from './meruTraversal';
import { pointKey, routeDistances } from './pathfind';
import type { Point, Tile, World } from './types';

export const footDistance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function clearSomaFoot(tile: Tile, scenery: ReadonlySet<string>): boolean {
  return isWalkable(tile) && !tile.track && tile.biome !== 'river' && tile.biome !== 'sea' &&
    !inMeruStationReserve(tile) && !scenery.has(pointKey(tile));
}

export function validateSomaFoot(world: World, scenery: ReadonlySet<string>, base: Point,
  saved: SomaFootState, members: readonly string[]): boolean {
  if (!members.includes(saved.controller) || saved.companions.length !== members.length - 1 ||
      saved.companions.some(member => !members.includes(member.id))) return false;
  const reach = routeDistances(world.tiles, world.width, world.height, base,
    tile => clearSomaFoot(tile, scenery), undefined, meruEdgeAllowed);
  const keys = [saved.at, ...saved.companions.map(member => member.at)].map(pointKey);
  return new Set(keys).size === keys.length && keys.every(key => reach.has(key));
}

/** Move towards a free position near the requested anchor, using the same edges as the leader. */
export function somaFootStep(world: World, scenery: ReadonlySet<string>, occupied: ReadonlySet<string>,
  from: Point, anchor: Point, order: SomaOrder, exact = false): Point | undefined {
  if (order === 'hold' || footDistance(from, anchor) <= (exact ? 0 : order === 'regroup' ? 1 : 2)) return;
  const passable = (tile: Tile) => clearSomaFoot(tile, scenery) && !occupied.has(pointKey(tile));
  const reach = routeDistances(world.tiles, world.width, world.height, from, passable, undefined, meruEdgeAllowed);
  let best = from;
  let priority = footDistance(from, anchor);
  let bestSteps = 0;
  for (const route of reach.keys()) {
    const [x, y] = route.split(',').map(Number);
    const candidate = { x: x!, y: y! };
    const distance = footDistance(candidate, anchor);
    const steps = reach.get(route)!.steps;
    if (distance < priority || distance === priority && steps < bestSteps) {
      best = candidate;
      priority = distance;
      bestSteps = steps;
    }
  }
  let next = best;
  for (let parent = reach.get(pointKey(next))?.previous; parent; parent = reach.get(pointKey(next))?.previous) {
    if (!footDistance(parent, from)) return next;
    next = parent;
  }
}
