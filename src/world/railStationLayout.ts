import stationLayouts from '../../data/rail-station-layouts.json';
import { findPath } from './pathfind';
import type { Point } from './types';

export const STATION_WIDTH = 288;
export const STATION_HEIGHT = 271;
export const STATION_STEP = 8;
const cols = STATION_WIDTH / STATION_STEP;
const rows = Math.floor(STATION_HEIGHT / STATION_STEP);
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
  const walkable = (cell: Point) => {
    if (cell.x <= 0 || cell.x >= cols - 1 || cell.y < 0 || cell.y >= rows) return false;
    const { x, y } = stationPixel(cell);
    return y >= layout.trackEdge + footClearance && !layout.props.some(({ base: [left, top, width, height] }) =>
      x >= left! - footClearance && x <= left! + width! + footClearance &&
      y >= top! - footClearance && y <= top! + height! + footClearance);
  };
  const cells = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => ({ x, y })));
  return {
    entrance, boarding, walkable,
    path: (from: Point, to: Point) => findPath(cells, cols, rows, from, to, walkable)
  };
}
