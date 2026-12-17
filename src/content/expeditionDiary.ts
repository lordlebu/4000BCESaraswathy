import { occurrenceId, type DiaryEventEntry } from './diaryEvents';
import { settleExpedition, type ActiveExpedition } from './expedition';
import { resolveExpedition } from './expeditionDefinitions';
import type { Satchel } from './satchel';

export function finishExpeditionJourney(current: ActiveExpedition, trip: ActiveExpedition, satchel: Satchel,
  entries: readonly DiaryEventEntry[], day: number, fieldMapId: string, members: readonly string[], recovered: boolean) {
  if (current.phase === 'returned') return null;
  const settled = settleExpedition(trip, satchel);
  if (!settled) return null;
  if (current.phase === 'preparing' || current.phase === 'recovery' && !current.recoveryAfterDeparture) return { ...settled, entries: undefined };

  const resolved = resolveExpedition(trip);
  const definition = resolved?.definition;
  const origin = definition?.origin.name;
  const destination = definition?.destination.name;
  const eventId = definition ? `${definition.id}-return` : 'expedition-recovery';
  const arrived = !recovered && !!trip.caravan && trip.phase === 'arrived';
  const outcome = arrived ? `We brought the ${resolved?.transport.name} to ${destination} and unpacked the cart.` : recovered
    ? `The party recovered${origin ? ` at ${origin}` : ''} after the saved expedition could no longer continue.`
    : trip.delivered ? `We completed the delivery and returned safely to ${origin}.`
      : trip.visited ? `We reached ${destination} and returned to ${origin} with the delivery unfinished.`
        : `We turned back before reaching ${destination} and returned safely to ${origin}.`;
  const history = trip.campHistory;
  const activities = [
    history?.pitched && 'We pitched a camp beside the road.',
    history?.ate && 'We shared a meal.',
    history?.rested && 'We rested together.',
    recovered && trip.delivered && 'We had already completed the delivery before recovering.'
  ].filter(Boolean);
  const entry: DiaryEventEntry = {
    id: occurrenceId(eventId, entries), eventId, origin: 'woven', title: definition?.name ?? 'Expedition recovery',
    prose: destination ? `${members.join(', ')} set out for ${destination}.` : `${members.join(', ')} returned with the remaining cargo.`,
    choiceId: arrived ? 'arrived' : recovered ? 'recovered' : trip.delivered ? 'delivered' : trip.visited ? 'undelivered' : 'early-return',
    choiceLabel: arrived ? 'Arrived at ' + destination : recovered ? origin ? `Recovered at ${origin}` : 'Expedition recovered' : `Returned to ${origin}`,
    outcome: [outcome, ...activities].join(' '), day, fieldMapId: arrived ? definition!.destination.map : definition?.origin.map ?? fieldMapId,
    poiId: arrived ? definition!.destination.poi : definition?.origin.poi, art: null
  };
  return { ...settled, entries: [...entries, entry] };
}
