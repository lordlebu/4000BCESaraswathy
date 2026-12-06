import { somaClearings } from '../content/somaCamp';
import { MERU_MAP } from '../content/meru';
import { CAMP_PROP_SIZE, type CampProp, type CampSite, type CampWork } from './expeditionCampLayout';
import type { FieldMapWorld } from './fieldMap';
import { meruEdgeAllowed } from './meruTraversal';
import { pointKey, routeDistances } from './pathfind';
import { somaGatheringSpots } from './somaGathering';
import { clearSomaFoot, footDistance } from './somaFoot';
import type { Point } from './types';

const equipment: readonly CampWork[] = ['shelter', 'cargo', 'hearth'];
const ground = ({ x, y }: Point) => ({ x: x + .5, d: y + .5 });
export const campPropTile = (prop: CampProp) => ({ x: Math.floor(prop.x), y: Math.floor(prop.d) });

export function somaCampSite(built: FieldMapWorld, blocked: ReadonlySet<string>, id: string): CampSite | undefined {
  if (built.fieldMap.id !== MERU_MAP || !somaClearings.some(site => site === id)) return;
  const at = built.placed.find(place => place.poi.id === id)?.at;
  if (!at) return;
  const openGround = somaGatheringSpots(built, id, at, blocked, 32);
  // Keep a circuit around the player, who can stand on the clearing marker throughout an activity.
  const reserved = new Set([...blocked, pointKey(at)]);
  const { tiles, width, height } = built.world;
  const reachFrom = (from: Point) => routeDistances(tiles, width, height, from,
    tile => footDistance(tile, at) <= 4 && clearSomaFoot(tile, reserved), undefined, meruEdgeAllowed);
  const unvisited = new Set(openGround.map(pointKey));
  let circuit: Point[] = [];
  for (const tile of openGround) {
    if (!unvisited.has(pointKey(tile))) continue;
    const links = reachFrom(tile);
    const component = openGround.filter(slot => links.has(pointKey(slot)));
    for (const slot of component) unvisited.delete(pointKey(slot));
    if (component.length > circuit.length) circuit = component;
  }
  const candidates = circuit.filter(tile => footDistance(tile, at) > 1 && Math.hypot(tile.x - at.x, tile.y - at.y) <= 3 &&
    !tiles[tile.y]?.[tile.x]?.road);
  const props: CampProp[] = [];
  const work = {} as CampSite['work'];
  let reachable = circuit;
  for (const kind of equipment) {
    // Test each footprint with it reserved. The remaining camp still needs independent,
    // reachable places to work, sit and keep watch after the equipment has been pitched.
    for (const tile of candidates) {
      const key = pointKey(tile);
      if (reserved.has(key)) continue;
      reserved.add(key);
      const next = reachable.filter(slot => !reserved.has(pointKey(slot)));
      const links = next[0] && reachFrom(next[0]);
      const position = next.find(slot => footDistance(tile, slot) === 1 &&
        !Object.values(work).some(used => used.x === slot.x + .5 && used.d === slot.y + .5));
      const workRemainsReachable = Object.values(work).every(used => next.some(slot => used.x === slot.x + .5 && used.d === slot.y + .5));
      if (position && workRemainsReachable && next.length >= 8 && next.every(slot => links?.has(pointKey(slot)))) {
        const [halfX, halfD] = CAMP_PROP_SIZE[kind];
        props.push({ ...ground(tile), kind, halfX, halfD, solid: true });
        work[kind] = ground(position);
        reachable = next;
        break;
      }
      reserved.delete(key);
    }
    if (!work[kind]) return;
  }
  const [watch, ...seats] = reachable.map(ground).filter(slot =>
    !Object.values(work).some(used => used.x === slot.x && used.d === slot.d)).slice(0, 5);
  if (!watch || seats.length !== 4) return;
  return { id, checkpoint: 0, area: { ...ground(at), halfX: 2, halfD: 2 }, props, work, seats, watch };
}
