import stationLayouts from '../../data/rail-station-layouts.json';
import { findPath } from './pathfind';
import type { Point } from './types';

export const STATION_WIDTH = 288;
export const STATION_HEIGHT = 271;
export const STATION_STEP = 8;
// Keep at least 25 by 16 cells in view before stepping closer on large surfaces.
export function stationZoom(width: number, height: number) {
  return width >= 800 && height >= 512 ? 4 : 3;
}

const footClearance = 3;

export type RailStationId = keyof typeof stationLayouts;
type StationLayout = typeof stationLayouts[RailStationId];

export const stationPixel = (cell: Point): Point =>
  ({ x: (cell.x + .5) * STATION_STEP, y: (cell.y + .5) * STATION_STEP });

export const stationCell = (pixel: Point): Point =>
  ({ x: Math.floor(pixel.x / STATION_STEP), y: Math.floor(pixel.y / STATION_STEP) });

const anchor = ([x, y]: number[]): Point => ({ x: x!, y: y! });

export const atStationCell = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function stationLayout(id: string): StationLayout | undefined {
  return Object.hasOwn(stationLayouts, id) ? stationLayouts[id as RailStationId] : undefined;
}

export function stationGround(layout: StationLayout) {
  const entrance = anchor(layout.entrance);
  const boarding = anchor(layout.boarding);
  const ground = railWalkingGround(STATION_WIDTH, STATION_HEIGHT, layout.props,
    ({ x, y }) => x >= 12 && x <= STATION_WIDTH - 12 && y >= layout.trackEdge + footClearance);
  return { entrance, boarding, ...ground };
}

export interface RailWalkProp { base: readonly number[]; outline: readonly (readonly number[])[] }

export function railWalkingGround(width: number, height: number, props: readonly RailWalkProp[],
  inside: (pixel: Point) => boolean) {
  const cols = Math.floor(width / STATION_STEP);
  const rows = Math.floor(height / STATION_STEP);
  const walkable = (cell: Point) => {
    if (!Number.isInteger(cell.x) || !Number.isInteger(cell.y) ||
      cell.x < 0 || cell.x >= cols || cell.y < 0 || cell.y >= rows) return false;
    const { x, y } = stationPixel(cell);
    return inside({ x, y }) && !props.some(({ base: [left, top, width, height] }) =>
      x >= left! - footClearance && x <= left! + width! + footClearance &&
      y >= top! - footClearance && y <= top! + height! + footClearance);
  };
  const cells = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => ({ x, y })));
  return {
    walkable,
    path: (from: Point, to: Point) => findPath(cells, cols, rows, from, to, walkable)
  };
}

/** Place companions only on the leader's connected ground, with room to read four figures. */
export function railPartyCells(leader: Point, count: number, walkable: (cell: Point) => boolean): Point[] {
  if (count <= 1) return count ? [leader] : [];
  const reachable = [leader];
  const visited = new Set([`${leader.x},${leader.y}`]);
  const spread = [leader];
  for (const cell of reachable) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      const key = `${next.x},${next.y}`;
      if (visited.has(key) || !walkable(next)) continue;
      visited.add(key);
      reachable.push(next);
      if (spread.every(other => Math.hypot(other.x - next.x, other.y - next.y) >= 2.5)) spread.push(next);
      if (spread.length === count) return spread;
    }
  }
  return reachable.slice(0, count);
}
