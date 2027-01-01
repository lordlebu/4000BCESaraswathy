import type { NearbyTraveller, Reported } from './presence';
import { meruField, surveyVisit } from './meru';
// One structured answer for the dock, Goals and tomorrow's page. No UI state or scene imports.
import { type CoachStep } from './coach';
import { personDirection, placeDestination, type Destination, type LocationFacts } from './directions';
import type { World } from '../world/types';

export type GuidanceAction = { kind: 'place'; poiId: string };
export interface Suggestion {
  id: string;
  reason: 'coach' | 'news' | 'explore';
  line: string;
  target?: Destination | null;
  action?: GuidanceAction;
  actionLabel?: string;
  where?: string | null;
}
export interface GuidanceFacts extends LocationFacts {
  world: World;
  mapId: string;
  day: number;
  flags: readonly string[];
  reported: readonly Reported[];
  nearby: readonly NearbyTraveller[];
}

export function newsSuggestion(id: string, f: GuidanceFacts): Suggestion {
  const person = personDirection(id, f.mapId, f.day, f.reported, f.nearby, f);
  const target = person.destination;
  const atPlace = target?.route === 'here' && !person.nearby;
  return { id: `news:${id}`, reason: 'news', line: person.line, target,
    ...(atPlace ? { action: { kind: 'place' as const, poiId: target.id.slice('place:'.length) }, actionLabel: 'Open this place' } : {}) };
}

export function coachSuggestion(coach: CoachStep, f: GuidanceFacts): Suggestion {
  if (coach.id === 'uma') return { ...newsSuggestion('npc_uma', f), id: 'coach:uma', reason: 'coach' };
  return { id: `coach:${coach.id}`, reason: 'coach', line: coach.line };
}

// Only the diary offers these optional detours. They never displace a discovery or a pin.
export function departureSuggestions(f: LocationFacts, origins: readonly string[]): Suggestion[] {
  return origins.flatMap(id => {
    const target = placeDestination(id, f);
    if (target?.knowledge !== 'known' || target.route === 'here') return [];
    return [{ id: 'depart:' + id, reason: 'explore' as const, target,
      line: 'Travel from ' + target.label + ' · ' + target.line }];
  });
}

export function knownPaths(f: GuidanceFacts, marks = f.flags): Suggestion[] {
  return f.places.flatMap(({ poiId }) => {
    const target = placeDestination(poiId, f);
    if (target?.knowledge !== 'known' || target.route !== 'reachable') return [];
    const status = marks.includes(surveyVisit(poiId)) ? 'Visited' : 'Located';
    return [{ id: `explore:${poiId}`, reason: 'explore' as const, line: `${target.label} · ${status} · ${target.line}`, target }];
  });
}

export function explorationSuggestions(f: GuidanceFacts): Suggestion[] {
  if (meruField(f.mapId)) return knownPaths(f);
  return f.places.filter((p) => !f.seen.has(`${p.at.x},${p.at.y}`)).map((p) => {
    const target = placeDestination(p.poiId, f)!;
    return { id: `explore:${p.poiId}`, reason: 'explore', line: `You have not seen ${target.label} yet. ${target.line}`, target };
  });
}
