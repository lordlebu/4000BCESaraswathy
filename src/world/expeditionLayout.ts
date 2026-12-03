import { cartGround } from '../content/expedition';
import type { GroundPoint } from './archeryLayout';
import { tileHash } from './rng';
import type { Point, Tile, World } from './types';

export type TravelFacing = 'up' | 'down' | 'left' | 'right';

export interface TravelFootprint {
  x: number;
  d: number;
  halfX: number;
  halfD: number;
}

export const WALKER_CLEARANCE = .15;
export const PARTY_SPACING = .36;

// Offsets and ground footprints share the anchors used by the vehicle renderer.
export const VEHICLE_PARTS = {
  cart: { along: 0, halfLength: .54, halfWidth: .51 },
  yoke: { along: .61, halfLength: .23, halfWidth: .24 },
  ox: { along: 1.12, halfLength: .48, halfWidth: .34 }
} as const;

export const travelAxis: Record<TravelFacing, GroundPoint> = {
  up: { x: 0, d: -1 }, down: { x: 0, d: 1 }, left: { x: -1, d: 0 }, right: { x: 1, d: 0 }
};

export function offsetTravel(at: GroundPoint, facing: TravelFacing, along: number, across = 0): GroundPoint {
  const axis = travelAxis[facing];
  return { x: at.x + axis.x * along - axis.d * across, d: at.d + axis.d * along + axis.x * across };
}

export function vehicleFootprints(at: GroundPoint, facing: TravelFacing): TravelFootprint[] {
  const lateral = travelAxis[facing].x !== 0;
  return Object.values(VEHICLE_PARTS).map(({ along, halfLength, halfWidth }) =>
    ({ ...offsetTravel(at, facing, along), halfX: lateral ? halfLength : halfWidth, halfD: lateral ? halfWidth : halfLength }));
}

export function overlapsFootprint(at: GroundPoint, footprint: TravelFootprint, radius = 0): boolean {
  const x = Math.max(0, Math.abs(at.x - footprint.x) - footprint.halfX);
  const d = Math.max(0, Math.abs(at.d - footprint.d) - footprint.halfD);
  return (x === 0 && d === 0) || x * x + d * d < radius * radius;
}

export interface TravelScenery extends TravelFootprint {
  kind: 'home' | 'workshop' | 'tree' | 'vessels' | 'garden' | 'scrub';
  variant: number;
  solid: boolean;
}

export interface ExpeditionLayout {
  terrain: World;
  checkpoints: readonly GroundPoint[];
  road: ReadonlySet<string>;
  scenery: readonly TravelScenery[];
  layBy: { checkpoint: number; area: TravelFootprint } | undefined;
}

export const ROAD_SCALE = 3;
const VERGE = 6;
const tileId = (x: number, y: number) => `${x},${y}`;
const overlap = (a: TravelFootprint, b: TravelFootprint, gap = 0) =>
  Math.abs(a.x - b.x) < a.halfX + b.halfX + gap && Math.abs(a.d - b.d) < a.halfD + b.halfD + gap;

export function buildExpeditionLayout(world: World, route: readonly Point[]): ExpeditionLayout {
  const minX = Math.min(...route.map(p => p.x));
  const minY = Math.min(...route.map(p => p.y));
  const maxX = Math.max(...route.map(p => p.x));
  const maxY = Math.max(...route.map(p => p.y));
  const width = (maxX - minX) * ROAD_SCALE + VERGE * 2 + 1;
  const height = (maxY - minY) * ROAD_SCALE + VERGE * 2 + 1;
  const local = (p: Point): GroundPoint =>
    ({ x: (p.x - minX) * ROAD_SCALE + VERGE + .5, d: (p.y - minY) * ROAD_SCALE + VERGE + .5 });
  const checkpoints = route.map(local);
  const road = new Set<string>();
  for (const [index, at] of checkpoints.entries()) {
    const previous = checkpoints[index - 1] ?? at;
    const dx = Math.sign(at.x - previous.x);
    const dy = Math.sign(at.d - previous.d);
    for (let i = 0; i <= (index === 0 ? 0 : ROAD_SCALE); i++) {
      road.add(tileId(Math.floor(previous.x + dx * i), Math.floor(previous.d + dy * i)));
    }
  }
  const tiles: Tile[][] = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const onRoad = road.has(tileId(x, y));
    const variation = tileHash(world.seed, x, y, 'expedition:verge');
    const sampleX = minX + Math.round((x - VERGE + (onRoad ? 0 : (variation % 7 - 3) / 17)) / ROAD_SCALE);
    const sampleY = minY + Math.round((y - VERGE + (onRoad ? 0 : ((variation >>> 4) % 7 - 3) / 17)) / ROAD_SCALE);
    const source = world.tiles[Math.min(world.height - 1, Math.max(0, sampleY))]!
      [Math.min(world.width - 1, Math.max(0, sampleX))]!;
    return { ...source, x, y, road: onRoad };
  }));
  const terrain: World = { ...world, width, height, tiles, twinRegion: undefined };
  const roadPoints = [...road].map(key => {
    const [x, y] = key.split(',').map(Number);
    return { x: x! + .5, d: y! + .5, halfX: .5, halfD: .5 };
  });
  const clearArea = (area: TravelFootprint) => {
    for (let y = Math.floor(area.d - area.halfD); y <= Math.floor(area.d + area.halfD); y++) {
      for (let x = Math.floor(area.x - area.halfX); x <= Math.floor(area.x + area.halfX); x++) {
        if (!cartGround(tiles[y]?.[x])) return false;
      }
    }
    return true;
  };
  let layBy: ExpeditionLayout['layBy'];
  const stops = checkpoints.map((_, i) => i).slice(1, -1)
    .sort((a, b) => Math.abs(a - checkpoints.length / 2) - Math.abs(b - checkpoints.length / 2));
  for (const checkpoint of stops) {
    const at = checkpoints[checkpoint]!;
    const before = checkpoints[checkpoint - 1]!;
    const facing = before.x === at.x ? 'down' : 'right';
    for (const side of [-1, 1]) {
      const area = { ...offsetTravel(at, facing, 0, side * 3.4), halfX: 1.65, halfD: 1.35 };
      if (!clearArea(area) || roadPoints.some(road => overlap(area, road, .38))) continue;
      layBy = { checkpoint, area };
      break;
    }
    if (layBy) break;
  }

  const scenery: TravelScenery[] = [];
  const add = (prop: TravelScenery) => {
    if (!clearArea(prop) || roadPoints.some(road => overlap(prop, road, prop.solid ? 1.28 : .24)) ||
        (layBy && overlap(prop, layBy.area, .45)) || scenery.some(other => overlap(prop, other, .36))) return;
    scenery.push(prop);
  };
  const workshop = checkpoints.at(-1)!;
  for (const [x, d] of [[-2.55, -.35], [.2, -2.65], [-.2, 2.65], [2.55, .35]]) {
    add({ x: workshop.x + x!, d: workshop.d + d!, kind: 'workshop', halfX: .58, halfD: .37, variant: 0, solid: true });
    if (scenery.length) break;
  }
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const tile = tiles[y]![x]!;
    const hash = tileHash(world.seed, x, y, 'expedition:scenery');
    if (hash % 9 !== 0 || tile.road) continue;
    const village = tile.biome === 'settlement';
    const nearWorkshop = Math.hypot(x + .5 - workshop.x, y + .5 - workshop.d) < 4;
    const choices = village ? nearWorkshop ? ['vessels', 'garden', 'tree'] as const : ['home', 'garden', 'tree'] as const
      : ['scrub', 'tree', 'scrub'] as const;
    const kind = choices[(hash >>> 8) % choices.length]!;
    const size = kind === 'home' ? [.44, .34] : kind === 'tree' ? [.16, .19] : [.28, .21];
    add({ x: x + .53 + ((hash >>> 16) % 5 - 2) * .08, d: y + .59,
      halfX: size[0]!, halfD: size[1]!, variant: (hash >>> 24) % 3, solid: kind !== 'scrub', kind });
  }
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const hash = tileHash(world.seed, x, y, 'expedition:scrub');
    if (hash % 5 !== 0 || road.has(tileId(x, y))) continue;
    add({ x: x + .38 + ((hash >>> 8) % 5) * .09, d: y + .7,
      halfX: .14, halfD: .12, kind: 'scrub', variant: (hash >>> 16) % 3, solid: false });
  }
  return { terrain, checkpoints, road, scenery, layBy };
}
