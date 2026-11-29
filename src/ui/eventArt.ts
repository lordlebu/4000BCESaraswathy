import type { GameEvent } from '../content/events';
import { artCandidates } from './art';
import { placeCandidates } from './places';

export function eventArtCandidates(event: GameEvent, pick = 0) {
  return [
    ...artCandidates('events', [event.art], pick),
    ...(event.artPlaceId ? placeCandidates(event.artPlaceId) : [])
  ];
}
