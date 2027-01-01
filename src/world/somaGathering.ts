import { onSlope } from "./ascentGround";
import { ASCENT_MAP, MERU_MAP } from '../content/meru';
import type { FieldMapWorld } from './fieldMap';
import { isWalkable } from './generate';
import { inMeruStationReserve } from './meruFoothills';
import { meruEdgeAllowed } from './meruTraversal';
import { pointKey, routeDistances } from './pathfind';
import type { Point } from './types';

/** Place the waiting party on open ground connected to the assembly point. */
export function somaGatheringSpots(built: FieldMapWorld, poi: string, player: Point,
  scenery: ReadonlySet<string>, members: number) {
  const centre = built.fieldMap.id === ASCENT_MAP ? player : built.placed.find(place => place.poi.id === poi)?.at;
  if (!centre) return [];
  const { world } = built;
  const meru = built.fieldMap.id === MERU_MAP;
  const places = new Set(built.placed.map(place => pointKey(place.at)));
  const distance = (at: Point) => Math.abs(at.x - centre.x) + Math.abs(at.y - centre.y);
  const usable = (at: Point) => {
    const tile = world.tiles[at.y]?.[at.x];
    return Boolean(tile && (built.fieldMap.id !== ASCENT_MAP || onSlope(at)) && distance(at) <= 4 && isWalkable(tile) && !tile.track && tile.biome !== 'river' && tile.biome !== 'sea' &&
      (!meru || !inMeruStationReserve(tile)) && !scenery.has(pointKey(at)));
  };
  const reach = routeDistances(world.tiles, world.width, world.height, centre, usable, undefined,
    meru ? meruEdgeAllowed : undefined);
  const candidates = [];
  for (let y = centre.y - 4; y <= centre.y + 4; y++) for (let x = centre.x - 4; x <= centre.x + 4; x++) {
    const at = { x, y }, key = pointKey(at);
    if (!reach.has(key) || places.has(key) || x === player.x && y === player.y) continue;
    candidates.push(at);
  }
  return candidates.sort((a, b) => distance(a) - distance(b) ||
    Number(Boolean(world.tiles[a.y]?.[a.x]?.road)) - Number(Boolean(world.tiles[b.y]?.[b.x]?.road)) ||
    a.y - b.y || a.x - b.x).slice(0, members);
}
