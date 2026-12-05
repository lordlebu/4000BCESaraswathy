import type { CampSite } from './expeditionCampLayout';
import type { FieldMapWorld } from './fieldMap';
import { somaGatheringSpots } from './somaGathering';
import { somaClearings } from '../content/somaCamp';
import { MERU_MAP } from '../content/meru';

export function somaCampSite(built: FieldMapWorld, blocked: ReadonlySet<string>, id: string): CampSite | undefined {
  if (built.fieldMap.id !== MERU_MAP || !somaClearings.some(site => site === id)) return;
  const at = built.placed.find(place => place.poi.id === id)?.at;
  if (!at) return;
  const nearby = somaGatheringSpots(built, id, at, blocked, 8);
  if (nearby.length !== 8) return;
  const ground = ({ x, y }: typeof at) => ({ x: x + .5, d: y + .5 });
  const [shelter, cargo, hearth, watch, ...seats] = nearby.map(ground);
  return {
    id, checkpoint: 0, area: { ...ground(at), halfX: 2, halfD: 2 }, props: [],
    work: { shelter: shelter!, cargo: cargo!, hearth: hearth! }, seats, watch: watch!
  };
}
