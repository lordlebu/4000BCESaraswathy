import { resolveExpedition } from './expeditionDefinitions';
import { add, count, remove } from './satchel';
import type { ActiveExpedition } from './expedition';
import { habitatFor } from '../world/habitat';
import { creatureFor } from './species';
import { travellersOn, isGeneratedTraveller } from './travellers';

export type RoadsideAction =
  | { type: 'transfer' | 'spend'; actor: string }
  | { type: 'observe' | 'visit' | 'supplies' };


interface RoadProfile {
  map: string;
  biome: import('../world/types').BiomeId;
  observation: string;
  greeting: string;
  party: Record<import('./expeditionParty').ExpeditionDuty, string>;
  activities: readonly (RoadsideAction['type'] | 'practice')[];
}

function approach(map: string, biome: RoadProfile['biome'], observation: string): RoadProfile {
  return { map, biome, observation, greeting: '“There is room to rest here.”',
    party: { scouting: '“I can see the next bend.”', leadership: '“Wait for everyone here.”',
      archery: '“The path is clear.”', supplies: '“Check the water before we go.”' },
    activities: ['observe','visit','transfer','practice','spend'] };
}

const profiles = {
  plateau: approach('field_map_narmada', 'hills', 'The road climbed between terraces.'),
  shore: approach('field_map_aravali', 'coast', 'We followed the shingle below the hills.'),
  banks: approach('field_map_twins', 'plains', 'The green banks of the Saraswati came into view.'),
  dry: {
    map: 'field_map_dwarka', biome: 'desert',
    observation: 'Varuna found a trail crossing our wheel marks.',
    greeting: '“See the dust settle there? The ground dips again before the camp.”',
    party: {
      scouting: '“The wheel marks all run together here. We must be near the camp.”',
      leadership: '“Wait here until everyone catches up.”',
      archery: '“The wind carries dust right across the targets.”',
      supplies: '“I can see shade on the far side of the road.”'
    },
    activities: ['observe', 'visit', 'transfer', 'practice', 'spend']
  },
  channel: {
    map: 'field_map_dwarka', biome: 'plains',
    observation: 'We followed a line of tracks down the old bank.',
    greeting: '“My mother crossed here by boat. I come this way on foot.”',
    party: {
      scouting: '“See how the track bends away from the old bank?”',
      leadership: '“We can follow the channel even without the water.”',
      archery: '“There are spare arrows at this stop.”',
      supplies: '“We should count what is left before we pack.”'
    },
    activities: ['observe', 'visit', 'transfer', 'practice', 'spend', 'supplies']
  },
  delta: {
    map: 'field_map_lothal', biome: 'wetland',
    observation: 'Mithra parted the reeds by the water.',
    greeting: '“That dark seam under the reeds is where the river ran last year.”',
    party: {
      scouting: '“The white line on the reeds is where the water stood.”',
      leadership: '“Let them drink before we go on.”',
      archery: '“Someone has bound the reeds into practice targets.”',
      supplies: '“Keep the mats above the damp.”'
    },
    activities: ['observe', 'visit', 'transfer', 'practice', 'spend']
  },
} satisfies Record<string, RoadProfile>;
export type RoadProfileId = keyof typeof profiles;

export function roadProfile(trip: ActiveExpedition): RoadProfile | undefined {
  const corridor = resolveExpedition(trip)?.definition.corridor;
  if (!corridor || !trip.caravan) return;
  const { segment } = trip.caravan;
  const stop = corridor.segments[corridor.westbound ? corridor.segments.length - 1 - segment : segment];
  return stop && profiles[stop.profile];
}

export const reserveId = 'item_practice_arrow';
export const quiverSize = 5;

export function roadside(trip: ActiveExpedition, action: RoadsideAction) {
  const c = trip.caravan;
  if (!c || !roadProfile(trip)?.activities.includes(action.type) || trip.camp || !['outbound','returning'].includes(trip.phase)) return;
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
  if (claim && !Number.isSafeInteger(count(cargo,reserveId) + quiverSize)) return;
  return { ...trip, cargo: claim ? add(cargo,reserveId,quiverSize) : cargo,
    caravan: { ...c, visited: [...c.visited, key] } };
}

export function roadStory(trip: ActiveExpedition, visit: boolean) {
  const c = trip.caravan!;
  const profile = roadProfile(trip)!;
  const corridor = resolveExpedition(trip)!.definition.corridor!;
  const index = corridor.westbound ? corridor.segments.length - 1 - c.segment : c.segment;
  if (visit) {
    const strangers = travellersOn(profile.map, c.seed).filter(isGeneratedTraveller);
    const stranger = strangers[index % strangers.length];
    return { subjectId: undefined, title: 'Company on the road', prose: (stranger?.name ?? 'A passing traveller') + ' stopped beside our cart.',
      outcome: profile.greeting };
  }
  const creature = creatureFor({ x: index, y: 0, biome: profile.biome, habitat: habitatFor(profile.map) }, c.seed);
  return { subjectId: creature?.id, title: creature?.name ?? 'Sign beside the road',
    prose: profile.observation,
    outcome: creature ? creature.journalPrompt || 'We waited in the shade and watched.' :
      'A gust of wind filled in the tracks as we watched.' };
}
