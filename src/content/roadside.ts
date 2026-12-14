import { resolveExpedition } from './expeditionDefinitions';
import { add, count, remove } from './satchel';
import type { ActiveExpedition } from './expedition';
import { creatureFor } from './species';
import { travellersOn, isGeneratedTraveller } from './travellers';

export type RoadsideAction =
  | { type: 'transfer' | 'spend'; actor: string }
  | { type: 'observe' | 'visit' | 'supplies' };

export const reserveId = 'item_practice_arrow';
export const quiverSize = 5;

export function roadside(trip: ActiveExpedition, action: RoadsideAction) {
  const c = trip.caravan;
  if (!c || trip.camp || !['outbound','returning'].includes(trip.phase)) return;
  const { cargo } = trip;
  if ('actor' in action) {
    const id = action.actor;
    if (id !== 'varuna' && id !== 'mithra') return;
    const n = c.quivers[id] ?? 0;
    const amount = action.type === 'spend' ? -1 : Math.min(quiverSize - n, count(cargo,reserveId));
    if (!amount || n + amount < 0 || n + amount > quiverSize) return;
    return { ...trip, cargo: amount > 0 ? remove(cargo,reserveId,amount) : cargo,
      caravan: { ...c, quivers: { ...c.quivers, [id]: n + amount } } };
  }
  const key = c.segment + '/' + action.type;
  if (c.visited.includes(key)) return;
  const claim = action.type === 'supplies';
  const corridor = resolveExpedition(trip)?.definition.corridor;
  if (claim && (!corridor?.segments[corridor.westbound ? corridor.segments.length - 1 - c.segment : c.segment]?.supplies || !Number.isSafeInteger(count(cargo,reserveId) + quiverSize))) return;
  return { ...trip, cargo: claim ? add(cargo,reserveId,quiverSize) : cargo,
    caravan: { ...c, visited: [...c.visited, key] } };
}

export function roadStory(trip: ActiveExpedition, visit: boolean) {
  const c = trip.caravan!;
  const profile = trip.origin === 'poi_lothal_camp' ? c.segment : c.signatures.length - 1 - c.segment;
  const country = profile === 0 ? 'field_map_lothal' : 'field_map_dwarka';
  if (visit) {
    const stranger = travellersOn(country, c.seed).filter(isGeneratedTraveller)[profile];
    const lines = [
      '“That dark seam under the reeds is where the river ran last year.”',
      '“My mother crossed here by boat. I come this way on foot.”',
      '“See the dust settle there? The ground dips again before the camp.”'
    ];
    return { subjectId: undefined, title: 'Company on the road', prose: (stranger?.name ?? 'A passing traveller') + ' stopped beside our cart.',
      outcome: lines[profile]! };
  }
  const creature = creatureFor({ x: profile, y: 0, biome: profile === 0 ? 'wetland' : profile === 1 ? 'plains' : 'desert' }, c.seed);
  return { subjectId: creature?.id, title: creature?.name ?? 'Sign beside the road',
    prose: ['Mithra parted the reeds by the water.', 'We followed a line of tracks down the old bank.',
      'Varuna found a trail crossing our wheel marks.'][profile]!,
    outcome: creature ? creature.journalPrompt || 'We waited in the shade and watched.' :
      'A gust of wind filled in the tracks as we watched.' };
}
