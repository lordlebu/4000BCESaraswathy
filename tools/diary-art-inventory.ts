import { discoveryEvent, subLocationEvent } from '../src/content/contextEvents';
import { discoveries, offeredAt } from '../src/content/knowledge';
import { pointsOfInterest } from '../src/content/places';
import { emptyProgress } from '../src/journey';
import { eventArtCandidates } from '../src/ui/eventArt';

export function diaryContentCoverage() {
  const ready = {
    ...emptyProgress(),
    rungs: Object.fromEntries(discoveries.map(discovery => [discovery.id, discovery.rungs.length - 1]))
  };
  return pointsOfInterest.flatMap(place => {
    const rooms = place.subLocations.map(room => ({
      kind: 'sub-location',
      id: `${place.id}-${room.id}`,
      place: place.id,
      prose: room.arrival ? 'authored' : 'transition',
      event: subLocationEvent({ ...ready, words: room.requires }, place.id, room)
    }));
    const ids = new Set([
      ...offeredAt(place.id, place.discoveries),
      ...place.subLocations.flatMap(room => room.discoveries)
    ]);
    const examinations = discoveries.filter(discovery => ids.has(discovery.id)).flatMap(discovery =>
      discovery.rungs.map((entry, index) => ({
        kind: 'discovery',
        id: discovery.id,
        place: place.id,
        rung: index,
        prose: entry.prompt ? 'authored' : 'transition',
        event: discoveryEvent({
          ...ready, rungs: { ...ready.rungs, [discovery.id]: index - 1 }, words: entry.requires
        }, discovery.id, place.id)
      }))
    );
    return [...rooms, ...examinations].map(({ event, ...row }) => ({
      ...row,
      reachable: event !== null,
      art: event ? eventArtCandidates(event)[0] ?? null : null
    }));
  });
}
