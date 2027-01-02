import type { SomaFootState, SomaOrder } from '../content/somaFoot';
import { isWalkable } from './generate';
import { inMeruStationReserve } from './meruFoothills';
import { meruEdgeAllowed } from './meruTraversal';
import { pointKey, routeDistances } from './pathfind';
import type { Point, Tile, World } from './types';

export const footDistance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function clearSomaFoot(tile: Tile, scenery: ReadonlySet<string>): boolean {
  return isWalkable(tile) && !tile.track && (tile.biome !== 'river' || !!tile.ford) && tile.biome !== 'sea' &&
    !inMeruStationReserve(tile) && !scenery.has(pointKey(tile));
}

export function validateSomaFoot(world: World, scenery: ReadonlySet<string>, base: Point,
  saved: SomaFootState, members: readonly string[], stationAccess: readonly Point[] = []): boolean {
  if (!members.includes(saved.controller) || saved.companions.length !== members.length - 1 ||
      saved.companions.some(member => !members.includes(member.id))) return false;
  // The leader may wait on the station path. Companions stay off the protected reserve.
  const access = new Set(stationAccess.map(pointKey));
  const reach = routeDistances(world.tiles, world.width, world.height, base,
    tile => access.has(pointKey(tile)) || clearSomaFoot(tile, scenery), undefined, meruEdgeAllowed);
  const leader = pointKey(saved.at);
  const companions = saved.companions.map(member => pointKey(member.at));
  return reach.has(leader) && new Set([leader, ...companions]).size === companions.length + 1 &&
    companions.every(key => !access.has(key) && reach.has(key));
}

export function connectedFootArea(world: World, scenery: ReadonlySet<string>, anchor: Point, radius: number) {
  const links = routeDistances(world.tiles, world.width, world.height, anchor,
    tile => footDistance(tile, anchor) <= radius && clearSomaFoot(tile, scenery), undefined, meruEdgeAllowed);
  return new Set([...links].filter(([, path]) => path.steps <= radius).map(([key]) => key));
}

/** Choose a free tile on the reachable side of the leader, including at a narrow trail. */
export function somaFootStep(world: World, scenery: ReadonlySet<string>, occupied: ReadonlySet<string>,
  from: Point, anchor: Point, order: SomaOrder, exact = false): Point | undefined {
  if (order === 'hold') return;
  const radius = exact ? 0 : order === 'regroup' ? 1 : 2;
  const goal = connectedFootArea(world, scenery, anchor, radius);
  if (goal.has(pointKey(from))) return;
  const passable = (tile: Tile) => clearSomaFoot(tile, scenery) && !occupied.has(pointKey(tile));
  const reach = routeDistances(world.tiles, world.width, world.height, from, passable, undefined, meruEdgeAllowed);
  const choices = [...goal].filter(key => reach.has(key));
  if (!choices.length && !exact) for (const key of connectedFootArea(world, scenery, anchor, 4)) {
    if (reach.has(key)) choices.push(key);
  }
  choices.sort((a, b) => reach.get(a)!.steps - reach.get(b)!.steps);
  let next = choices[0];
  const origin = pointKey(from);
  for (let parent = next && reach.get(next)?.previous; parent; parent = reach.get(next!)?.previous) {
    if (pointKey(parent) === origin) {
      const [x, y] = next!.split(',').map(Number);
      return { x: x!, y: y! };
    }
    next = pointKey(parent);
  }
}
