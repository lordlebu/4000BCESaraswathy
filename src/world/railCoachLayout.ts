import layouts from '../../data/rail-coach-layouts.json';
import { MERU_COACH_A, MERU_COACH_B, type MeruCoachId, type RailInteriorPosition, type RailPassengerAssignment } from '../content/railJourneyState';
import { atStationCell, railWalkingGround, stationCell, stationPixel } from './railStationLayout';
import type { Point } from './types';

export const COACH_WIDTH = 264;
export const COACH_HEIGHT = 112;
export const COACH_ZOOM = 2;

export interface RailSeat extends Point {
  facing: 'up' | 'down' | 'left' | 'right';
  depth: number;
}

// Render anchors only. Saved place IDs, approach cells and the walkable floor stay independent.
const bench = (x: number, y: number, depth: number): RailSeat => ({ x, y, depth, facing: y < COACH_HEIGHT / 2 ? 'down' : 'up' });
const dining = (x: number, facing: 'left' | 'right', y: number): RailSeat => ({ x, y, facing, depth: 59 + y / 100 });
const cushions: Record<MeruCoachId, RailSeat[]> = {
  [MERU_COACH_A]: [93, 114, 146, 167, 201, 223].map(x => bench(x, 37, 38))
    .concat([72, 96, 152, 174, 201, 225].map(x => bench(x, 94, 96))),
  [MERU_COACH_B]: [40, 154].flatMap(x => [dining(x + 9, 'right', 42), dining(x + 9, 'right', 55),
    dining(x + 46, 'left', 42), dining(x + 46, 'left', 55)])
    .concat([58, 99, 141, 182].map(x => bench(x, 94, 98)))
};

const cell = ([x, y]: readonly number[]): Point => ({ x: x!, y: y! });

function groundFor(id: MeruCoachId) {
  const data = layouts[id];
  return railWalkingGround(COACH_WIDTH, COACH_HEIGHT, data.props,
    ({ x, y }) => data.floor.some(([left, top, width, height]) =>
      x >= left! && x < left! + width! && y >= top! && y < top! + height!));
}

export const coachLayout = (id: MeruCoachId) => {
  const data = layouts[id];
  return {
    ...data,
    cushions: cushions[id],
    places: data.props.flatMap(prop => Array.from({ length: prop.places ?? 0 }, (_, index) => ({
      x: Math.round(prop.base[0]! + prop.base[2]! * (index + .5) / prop.places!),
      y: prop.base[1]! + prop.base[3]!
    }))),
    ground: groundFor(id),
    entry: cell(data.entry),
    gangway: cell(data.gangway),
    fromGangway: cell(data.fromGangway),
    vendorBay: 'vendorBay' in data ? cell(data.vendorBay) : undefined
  };
};

/** Interactions are measured from a settled floor cell to the existing furniture anchors. */
export function nearbyCoachPlaces(layout: ReturnType<typeof coachLayout>, coach: MeruCoachId, at: Point,
  onboard: readonly RailPassengerAssignment[], leader: string, reserved: boolean) {
  const pixel = stationPixel(at);
  const occupants = onboard.filter(p => p.coachId === coach);
  const nearby = layout.places.map((seat, index) => ({
    index, distance: Math.hypot(seat.x - pixel.x, seat.y - pixel.y),
    occupant: occupants.find(p => p.place === index)
  })).filter(p => p.distance <= 28).sort((a, b) => a.distance - b.distance);
  // The interaction is reachable from the table edge. Choose its nearest free
  // cushion in two dimensions, including front/back chairs sharing an x position.
  const available = nearby.filter(p => (!p.occupant || p.occupant.id === leader) &&
    !(reserved && coach === MERU_COACH_B && p.index === 11));
  const cushionDistance = (index: number) => {
    const cushion = layout.cushions[index]!;
    return Math.hypot(cushion.x - pixel.x, cushion.y - pixel.y);
  };
  return {
    seat: occupants.some(p => p.place === undefined) ? undefined :
      available.sort((a, b) => cushionDistance(a.index) - cushionDistance(b.index))[0]?.index,
    neighbour: nearby.find(p => p.occupant && (p.occupant.role === 'vendor' || p.occupant.role === 'passenger') && p.occupant.id !== leader)?.occupant,
    table: coach === MERU_COACH_B && nearby.some(p => p.index < 8),
    window: pixel.y <= 72 && layout.windows.some(([left, , width]) => Math.abs(pixel.x - (left! + width! / 2)) <= 12)
  };
}

export function restoreCoachPosition(runId: string, saved?: RailInteriorPosition): RailInteriorPosition {
  if (saved?.runId === runId && groundFor(saved.coachId).walkable(saved.at)) return saved;
  return { runId, coachId: MERU_COACH_A, at: cell(layouts[MERU_COACH_A].entry) };
}

export function crossCoachGangway(position: RailInteriorPosition): RailInteriorPosition | undefined {
  if (!atStationCell(position.at, cell(layouts[position.coachId].gangway))) return;
  const coachId = position.coachId === MERU_COACH_A ? MERU_COACH_B : MERU_COACH_A;
  return { ...position, coachId, at: cell(layouts[coachId].fromGangway) };
}

export function canLeaveCoach(position: RailInteriorPosition) {
  return position.coachId === MERU_COACH_A && atStationCell(position.at, cell(layouts[MERU_COACH_A].entry));
}

/** Step off the seat toward the central aisle, stopping at the first clear floor cell. */
export function passengerWaypoint(seat: Point, walkable: (at: Point) => boolean, clearance: readonly Point[]) {
  const from = stationCell(seat);
  const dy = seat.y > COACH_HEIGHT / 2 + 4 ? -1 : 1;
  for (let step = 1; step <= 3; step++) {
    const cell = { x: from.x, y: from.y + dy * step };
    if (!walkable(cell)) continue;
    if (!clearance.some(at => atStationCell(at, cell))) return cell;
    break;
  }
}

/** Pixel path from the assigned place to the public door, or the visible part of a gangway transfer. */
export function passengerExitPath(layout: ReturnType<typeof coachLayout>, coach: MeruCoachId,
  assigned: string, place: number): Point[] {
  const exit = coach === MERU_COACH_A ? layout.entry : layout.gangway;
  const seat = coach === assigned ? layout.places[place] : undefined;
  if (!seat && !(coach === MERU_COACH_A && assigned === MERU_COACH_B)) return [];
  const from = seat ? passengerWaypoint(seat, layout.ground.walkable, []) : layout.gangway;
  if (!from) return [];
  const path = layout.ground.path(from, exit);
  if (!path.length && !atStationCell(from, exit)) return [];
  return [...(seat ? [seat] : []), stationPixel(from), ...path.map(stationPixel)];
}
