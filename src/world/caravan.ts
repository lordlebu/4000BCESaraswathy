import type { ActiveExpedition } from '../content/expedition';
import { roadExpedition } from './expeditionTransport';
import { buildExpeditionLayout } from './expeditionLayout';
import { routeFitsVehicle } from './expeditionRoute';
import { generateWorld } from './generate';
import { findPath } from './pathfind';
import { tileHash } from './rng';
import type { Point, World } from './types';

export interface Caravan {
  version: 1;
  seed: string;
  segment: number;
  signatures: string[];
  visited: string[];
  quivers: Record<string, number>;
}
const span = 14;
const margin = 4;
const centre = 10;
export interface Stretch { world: World; route: Point[]; signature: string; profile: number }

// Each segment samples the same longitudinal coordinate system. The two
// boundary columns and their shoulders therefore agree in either direction.
function landscape(seed: string, profile: number, attempt: number, count: number, corridor: string): Stretch {
  const width = span + 2 * margin + 1;
  const world = generateWorld({ seed: seed + '/' + profile + '/' + attempt, width, height: 21 });
  const phase = tileHash(seed, 0, 0, 'river') % 31;
  const bank = (u: number) => centre + 2.5 * Math.sin(u * .29 + phase) + 1.2 * Math.cos(u * .45);
  const offset = (x: number) => profile * span + x - margin;
  for (const row of world.tiles) for (const tile of row) {
    const u = offset(tile.x);
    const aridity = 1 - u / (span * count);
    const d = tile.y - bank(u);
    const shelf = Math.abs(d) + Math.sin(u * .59 + tile.y * .35);
    tile.elevation = .42 + Math.min(8, shelf) * .029 + aridity * .04;
    tile.moisture = Math.max(.05, .72 - aridity * .66 + d * .021);
    tile.temperature = .69 + aridity * .13;
    tile.biome = d > 2.8 && aridity < .27 ? d > 4.2 ? 'river' : 'wetland'
      : shelf > 5.1 ? 'hills' : aridity + Math.cos(tile.y * .75 + u * .2) * .13 > .48 ? 'desert' : 'plains';
    if (corridor === 'journey-lothal-narmada') {
      tile.biome = d > 3 && aridity > .68 ? 'wetland' : shelf > 3 && aridity < .55 ? 'hills' : 'plains';
      tile.moisture = .3 + aridity * .4;
    } else if (corridor.startsWith('journey-aravali-')) {
      tile.biome = d > 3 && aridity > .7 ? 'coast' : shelf > 4 ?
        corridor.endsWith('twins') && aridity < .42 ? 'desert' : 'hills' : 'plains';
      tile.moisture = .38 + .17 * aridity;
    }
    delete tile.bridge;
    delete tile.plank;
    delete tile.track;
    delete tile.road;
  }
  const start = { x: margin, y: Math.round(bank(offset(margin))) };
  const end = { x: margin + span, y: Math.round(bank(offset(margin + span))) };
  const middle = { x: start.x + span / 2, y: Math.round(bank(offset(start.x + span / 2))) +
    tileHash(world.seed, 0, 0, 'bend') % 3 - 1 };
  const route = [start];
  for (const target of [{ ...start, x: start.x + 1 }, middle, { ...end, x: end.x - 1 }, end]) {
    const from = route[route.length - 1]!;
    const path = findPath(world.tiles, width, world.height, from, target,
      t => t.x >= from.x && t.x <= target.x && t.biome !== 'river' && t.biome !== 'wetland' &&
        !route.some(p => p.x === t.x && p.y === t.y),
      t => 1 + Math.abs(t.y - bank(offset(t.x))) * .65 + (t.biome === 'hills' ? 2 : 0));
    if (!path.length) break;
    route.push(...path.map(({x,y}) => ({x,y})));
  }
  for (const p of route) world.tiles[p.y]![p.x]!.road = true;
  return { world, route, profile, signature: '' };
}

export function caravanRoad(trip: ActiveExpedition, seed: string): Stretch[] {
  const plan = roadExpedition(trip);
  if (!plan?.definition.corridor) throw new Error('Private road unavailable');
  const { westbound, segments } = plan.definition.corridor;
  const road: Stretch[] = [];
  for (let profile = 0; profile < segments.length; profile++) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const segment = landscape(seed, profile, attempt, segments.length, plan.definition.corridor.id);
      const { world, route } = segment;
      if (route.at(-1)?.x !== margin + span || route.length > 64) continue;
      const layout = buildExpeditionLayout(world, route, plan.definition, plan.transport);
      if (!layout.campSite || !routeFitsVehicle(layout, plan.transport)) continue;
      segment.signature = String(tileHash(JSON.stringify([world.tiles.map(row => row.map(t =>
        [t.biome,Math.round(t.elevation * 10000),t.road])), route, layout.campSite, layout.scenery, [...layout.trails ?? []]]), profile, attempt, seed));
      road.push(segment);
      break;
    }
    if (!road[profile]) throw new Error('No safe caravan road');
  }
  if (westbound) {
    road.reverse();
    for (const segment of road) segment.route.reverse();
  }
  return road;
}

export function verifyRoad(trip: ActiveExpedition, road: Stretch[]) {
  const c = trip.caravan;
  if (!c || c.version !== 1 || !Number.isSafeInteger(c.segment) || !road[c.segment] ||
      !Array.isArray(c.signatures) || c.signatures.length !== road.length ||
      road.some((s,i) => s.signature !== c.signatures[i])) return false;
  const { route, world } = road[c.segment]!;
  if (trip.phase === 'arrived' && (c.segment !== road.length - 1 || trip.checkpoint !== route.length - 1)) return false;
  if (trip.camp) {
    const plan = roadExpedition(trip);
    const site = plan && buildExpeditionLayout(world, route, plan.definition, plan.transport).campSite;
    if (!site || site.id !== trip.camp.siteId || site.checkpoint !== trip.checkpoint) return false;
  }
  return trip.route.length === route.length && !!route[trip.checkpoint] &&
    route.every((p,i) => p.x === trip.route[i]?.x && p.y === trip.route[i]?.y);
}

/** A boundary has already charged its last step. The next map shares that checkpoint. */
export function crossSegment(trip: ActiveExpedition, road: Stretch[]): ActiveExpedition {
  const c = trip.caravan;
  if (!c || trip.camp || (trip.phase !== 'returned' && trip.phase !== 'arrived')) return trip;
  const back = trip.phase === 'returned';
  if (trip.checkpoint !== (back ? 0 : trip.route.length - 1)) return trip;
  const segment = c.segment + (back ? -1 : 1);
  const stretch = road[segment];
  if (!stretch) return trip;
  return { ...trip, caravan: { ...c, segment }, phase: back ? 'returning' : 'outbound',
    checkpoint: back ? stretch.route.length - 1 : 0, route: stretch.route };
}
