import type { RoadTransport } from './expeditionTransport';
import { campable } from '../content/encampments';
import type { GroundPoint } from './archeryLayout';
import { PARTY_SPACING, WALKER_CLEARANCE, roadGroundUnder, footprintsOverlap, overlapsFootprint,
  vehicleFootprints, type TravelFacing, type TravelFootprint } from './expeditionLayout';
import { pointKey, routeDistances } from './pathfind';
import type { Tile, World } from './types';

export type CampWork = 'shelter' | 'cargo' | 'hearth';
export type CampPropKind = CampWork | 'mat';

export interface CampProp extends TravelFootprint {
  kind: CampPropKind;
  solid: boolean;
}

export interface CampSite {
  id: string;
  checkpoint: number;
  area: TravelFootprint;
  props: CampProp[];
  work: Record<CampWork, GroundPoint>;
  seats: GroundPoint[];
  watch: GroundPoint;
}

export const CAMP_PROP_SIZE: Record<CampPropKind, readonly [number, number]> = {
  shelter: [.51, .35], hearth: [.25, .18], cargo: [.33, .22], mat: [.19, .13]
};

const nav = (p: GroundPoint) => ({ x: Math.floor(p.x * 2), y: Math.floor(p.d * 2) });

export function fitExpeditionCamp(terrain: World, checkpoint: number, parked: GroundPoint, area: TravelFootprint,
  facings: TravelFacing[], transport: RoadTransport): CampSite | undefined {
  const point = (x: number, d: number) => ({ x: area.x + x, d: area.d + d });
  const prop = (kind: CampPropKind, x: number, d: number): CampProp => {
    const [halfX, halfD] = CAMP_PROP_SIZE[kind];
    return { ...point(x, d), halfX, halfD, kind, solid: kind !== 'mat' };
  };
  const props = [
    prop('shelter', -.75, -.72), prop('cargo', -.94, .52), prop('hearth', .45, -.13),
    prop('mat', -.17, .76), prop('mat', .52, .72), prop('mat', 1.06, .22), prop('mat', .93, -.74)
  ];
  const work = { shelter: point(-.72, -.19), cargo: point(-.38, .39), hearth: point(.44, .29) };
  const seats = props.filter(item => item.kind === 'mat').map(({ x, d }) => ({ x, d }));
  const watch = point(1.35, -.21);
  const rigs = facings.flatMap(facing => vehicleFootprints(transport, parked, facing));
  const pitchable = (box: TravelFootprint) => {
    for (let y = Math.floor(box.d - box.halfD); y < Math.ceil(box.d + box.halfD); y++) {
      for (let x = Math.floor(box.x - box.halfX); x < Math.ceil(box.x + box.halfX); x++) {
        if (!campable(terrain, { x, y })) return false;
      }
    }
    return true;
  };
  if (props.some((piece, i) => !pitchable(piece) || rigs.some(part => footprintsOverlap(piece, part, WALKER_CLEARANCE)) ||
    props.slice(i + 1).some(other => footprintsOverlap(piece, other)))) return;
  const clear = (at: GroundPoint) => roadGroundUnder(transport, terrain.tiles, {
    ...at, halfX: WALKER_CLEARANCE, halfD: WALKER_CLEARANCE
  }) && !rigs.some(part => overlapsFootprint(at, part, WALKER_CLEARANCE)) &&
    !props.some(piece => piece.solid && overlapsFootprint(at, piece, WALKER_CLEARANCE));
  const stations = [...seats, watch, ...Object.values(work)];
  if (stations.some(at => !clear(at)) || seats.some((at, i) => seats.slice(i + 1).some(other =>
    Math.hypot(other.x - at.x, other.d - at.d) < PARTY_SPACING + .06))) return;
  // A caravan camp must be usable locally. A detour through a distant bend
  // cannot establish access from the parked vehicle. Keep workshop bakes intact.
  const local = Boolean(transport.parts.cargo);
  const x0 = local ? Math.max(0, Math.floor(parked.x) - 7) : 0;
  const y0 = local ? Math.max(0, Math.floor(parked.d) - 7) : 0;
  const cells: Tile[][] = terrain.tiles.slice(y0, local ? y0+15 : undefined).flatMap((row, y) =>
    [0, 1].map(d => row.slice(x0, local ? x0+15 : undefined).flatMap((tile, x) =>
      [0, 1].map(a => ({ ...tile, x: x * 2 + a, y: y * 2 + d })))));
  const cell = (at: GroundPoint) => nav({ x: at.x - x0, d: at.d - y0 });
  const atGrid = ({ x, y }: Tile) => ({ x: x0 + (x + .5) / 2, d: y0 + (y + .5) / 2 });
  const reachable = routeDistances(cells, cells[0]!.length, cells.length, cell(watch), tile => clear(atGrid(tile)));
  if (stations.some(at => !reachable.has(pointKey(cell(at)))) ||
    ![...reachable.keys()].some(key => {
      const [x, y] = key.split(',').map(Number);
      return Math.hypot(x0 + (x! + .5) / 2 - parked.x, y0 + (y! + .5) / 2 - parked.d) <= 1.3;
    })) return;
  return { id: `lay-by:${checkpoint}:${area.x}:${area.d}`, checkpoint, area, props, work, seats, watch };
}
