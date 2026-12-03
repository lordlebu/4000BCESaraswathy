import { cartGround } from '../content/expedition';
import type { GroundPoint } from './archeryLayout';
import { tileHash } from './rng';
import type { Point, Tile, World } from './types';
import { fitExpeditionCamp, type CampSite } from './expeditionCampLayout';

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
  kind: 'home' | 'workshop' | 'tree' | 'vessels' | 'garden' | 'shade' | 'grasses';
  variant: number;
  solid: boolean;
}

export interface ExpeditionLayout {
  terrain: World;
  checkpoints: readonly GroundPoint[];
  road: ReadonlySet<string>;
  scenery: readonly TravelScenery[];
  layBy: { checkpoint: number; area: TravelFootprint } | undefined;
  campSite?: CampSite;
}

export const ROAD_SCALE = 3;
const VERGE = 6;
const tileId = (x: number, y: number) => `${x},${y}`;
export const footprintsOverlap = (a: TravelFootprint, b: TravelFootprint, gap = 0) =>
  Math.abs(a.x - b.x) < a.halfX + b.halfX + gap && Math.abs(a.d - b.d) < a.halfD + b.halfD + gap;

export function cartGroundUnder(tiles: World['tiles'], area: TravelFootprint): boolean {
  const east = Math.ceil(area.x + area.halfX);
  const south = Math.ceil(area.d + area.halfD);
  for (let y = Math.floor(area.d - area.halfD); y < south; y++) {
    for (let x = Math.floor(area.x - area.halfX); x < east; x++) {
      if (!cartGround(tiles[y]?.[x])) return false;
    }
  }
  return true;
}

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
  let layBy: ExpeditionLayout['layBy'];
  let campSite: CampSite | undefined;
  const stops = checkpoints.map((_, i) => i).slice(1, -1)
    .sort((a, b) => Math.abs(a - checkpoints.length / 2) - Math.abs(b - checkpoints.length / 2));
  for (const across of [3.4, 3.75, 4.1]) {
    for (const checkpoint of stops) {
      const at = checkpoints[checkpoint]!;
      const before = checkpoints[checkpoint - 1]!;
      const facing = before.x === at.x ? 'down' : 'right';
      for (const side of [-1, 1]) {
        const area = { ...offsetTravel(at, facing, 0, side * across), halfX: 1.65, halfD: 1.35 };
        if (!cartGroundUnder(tiles, area) || roadPoints.some(road => footprintsOverlap(area, road, .38))) continue;
        layBy ??= { checkpoint, area };
        const candidate = fitExpeditionCamp(terrain, checkpoint, at, area, ['up', 'down', 'left', 'right']);
        if (!candidate) continue;
        layBy = { checkpoint, area };
        campSite = candidate;
        break;
      }
      if (campSite) break;
    }
    if (campSite) break;
  }

  const scenery: TravelScenery[] = [];
  const add = (prop: TravelScenery) => {
    if (!cartGroundUnder(tiles, prop) || roadPoints.some(road => footprintsOverlap(prop, road, prop.solid ? 1.28 : .24)) ||
        (layBy && footprintsOverlap(prop, layBy.area, .45)) ||
        scenery.some(other => footprintsOverlap(prop, other, prop.solid && other.solid ? .25 : .08))) return false;
    scenery.push(prop);
    return true;
  };
  const workshop = checkpoints.at(-1)!;
  const sites = [[-2.65, -.35], [.2, -2.65], [-.2, 2.65], [2.65, .35]];
  for (const [x, d] of sites) {
    const yard = { x: workshop.x + x!, d: workshop.d + d! };
    if (!add({ ...yard, kind: 'workshop', halfX: .58, halfD: .37, variant: 0, solid: true })) continue;
    // Leave the workshop forecourt clear and dress the sides with existing market props.
    const outside = Math.sign(Math.abs(x!) > Math.abs(d!) ? x! : d!);
    const yardProps = [
      { kind: 'vessels', halfX: .29, halfD: .22, offsets: [[outside * 1.02, .4], [outside * .8, -.9], [.3, -1.02]] },
      { kind: 'shade', halfX: .39, halfD: .23, offsets: [[.08, -1.8], [outside * 1.45, -.85], [outside * .29, 1.85]] },
      { kind: 'garden', halfX: .36, halfD: .25, offsets: [[outside * .95, 1.2], [outside * 1.2, -1.6], [outside * .75, 2.2]] }
    ] as const;
    for (const { offsets, ...prop } of yardProps) {
      offsets.some(([dx, dy]) => add({ ...prop, x: yard.x + dx, d: yard.d + dy, variant: 0, solid: true }));
    }
    break;
  }
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const tile = tiles[y]![x]!;
    const hash = tileHash(world.seed, x, y, 'expedition:scenery');
    if (tile.road) continue;
    const village = tile.biome === 'settlement';
    const grove = tileHash(world.seed, Math.floor(x / 3), Math.floor(y / 3), 'expedition:groves') % 3 === 0;
    if (hash % (village || grove ? 3 : 9) !== 0) continue;
    const nearWorkshop = Math.hypot(x + .5 - workshop.x, y + .5 - workshop.d) < 4.5;
    const choices = village ? nearWorkshop ? ['vessels', 'garden', 'tree', 'home'] as const
      : ['home', 'garden', 'tree'] as const : ['tree', 'grasses', 'grasses'] as const;
    const kind = choices[(hash >>> 8) % choices.length]!;
    const size = kind === 'home' ? [.49, .35] : kind === 'tree' ? [.16, .17] : [.28, .21];
    add({ x: x + .53 + ((hash >>> 16) % 5 - 2) * .08, d: y + .59,
      halfX: size[0]!, halfD: size[1]!, variant: (hash >>> 24) % 3, solid: kind !== 'grasses', kind });
  }
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const hash = tileHash(world.seed, x, y, 'expedition:scrub');
    if (hash % 4 !== 0 || road.has(tileId(x, y))) continue;
    add({ x: x + .38 + ((hash >>> 8) % 5) * .09, d: y + .7,
      halfX: .14, halfD: .12, kind: 'grasses', variant: (hash >>> 16) % 3, solid: false });
  }
  return { terrain, checkpoints, road, scenery, layBy, campSite };
}
