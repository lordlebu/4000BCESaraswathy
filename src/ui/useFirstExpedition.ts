import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  expeditionRoute, issueExpeditionSupplies, prepareExpedition, provisioned, settleExpedition, transferCargo,
  underway, validExpeditionRoute, type ActiveExpedition, type CargoId
} from '../content/expedition';
import { acceptsExpeditionCommit } from '../content/expeditionCamp';
import { occurrenceId, type DiaryEventEntry } from '../content/diaryEvents';
import type { ExpeditionParty } from '../content/expeditionParty';
import type { Satchel } from '../content/satchel';
import { stepCostOn } from '../content/species';
import { DAY_MS, travelTimeMs } from '../game/dayNight';
import { EventBus, type GameToUi } from '../game/EventBus';
import type { TravelView } from '../world/expeditionTravel';
import type { Point, World } from '../world/types';

export function useFirstExpedition({
  record, party, latest, setSatchel, travelled, flush, world, places, seed, onFailure, setDiaryEvents
}: {
  record: RefObject<ActiveExpedition | undefined>;
  party: RefObject<ExpeditionParty | undefined>;
  latest: RefObject<{ satchel: Satchel; diaryEvents: readonly DiaryEventEntry[]; fieldMapId: string }>;
  setSatchel: (satchel: Satchel) => void;
  travelled: RefObject<number>;
  flush: RefObject<() => void>;
  world: World | null;
  places: RefObject<{ poiId: string; at: Point }[]>;
  seed: string;
  setDiaryEvents: (entries: DiaryEventEntry[]) => void;
  onFailure: (message: string) => void;
}) {
  const session = useRef(0);
  const launching = useRef(false);
  const [trip, setTrip] = useState(record.current);
  const [preparing, setPreparing] = useState(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<TravelView | null>(null);
  const reset = useCallback((next: ActiveExpedition | undefined) => {
    session.current++;
    launching.current = false;
    record.current = next;
    setTrip(next);
    setPreparing(false);
  }, [record]);
  const validity = (next: ActiveExpedition | undefined) =>
    Boolean(world && next && validExpeditionRoute(world, places.current, next.route));

  const commit = useCallback((next: ActiveExpedition, satchel = latest.current.satchel) => {
    record.current = next;
    setTrip(next);
    if (satchel !== latest.current.satchel) {
      latest.current.satchel = satchel;
      setSatchel(satchel);
    }
    flush.current();
  }, [record, latest, setSatchel, flush]);

  const settle = useCallback((finished: ActiveExpedition, members: string[], recovered: boolean) => {
    const result = settleExpedition(finished, latest.current.satchel);
    const entry = expeditionMemory(finished, members, Math.floor(travelled.current / DAY_MS), recovered,
      latest.current.fieldMapId, latest.current.diaryEvents);
    setDiaryEvents([...latest.current.diaryEvents, entry]);
    commit(result.trip, result.satchel);
  }, [commit, latest, setDiaryEvents, travelled]);

  const launch = (next: ActiveExpedition, members: ExpeditionParty) => {
    if (launching.current || open) return;
    launching.current = true;
    EventBus.emitEvent('enter-expedition', { seed, trip: next, party: members, session: ++session.current, travelled: travelled.current });
  };

  useEffect(() => {
    const visibility = ({ open, failed }: GameToUi['expedition-visibility']) => {
      launching.current = false;
      setOpen(open);
      setPreparing(false);
      if (!open) setView(null);
      if (failed) onFailure('The road could not open. The expedition can be resumed at Harappa.');
    };
    const checkpoint = ({ trip: next, elapsed, session: source, members }: GameToUi['expedition-checkpoint']) => {
      if (source !== session.current || !acceptsExpeditionCommit(record.current, next, elapsed)) return;
      travelled.current += elapsed;
      if (next.phase === 'returned') {
        settle(next, members ?? ['Varuna', 'Mithra'], false);
        EventBus.emitEvent('exit-expedition', { travelled: travelled.current });
      } else commit(next);
    };
    EventBus.onEvent('expedition-visibility', visibility);
    EventBus.onEvent('expedition-checkpoint', checkpoint);
    EventBus.onEvent('expedition-status', setView);
    return () => {
      EventBus.offEvent('expedition-visibility', visibility);
      EventBus.offEvent('expedition-checkpoint', checkpoint);
      EventBus.offEvent('expedition-status', setView);
    };
  }, [commit, travelled, record, onFailure, settle]);

  const cancel = () => {
    if (record.current?.phase === 'preparing') {
      const returned = settleExpedition(record.current, latest.current.satchel);
      commit(returned.trip, returned.satchel);
    }
    setPreparing(false);
  };
  const resume = () => {
    if (!underway(record.current)) return;
    if (!party.current || !validity(record.current)) {
      setPreparing(true);
      return;
    }
    launch(record.current, party.current);
  };
  const prepare = () => {
    if (underway(record.current)) {
      resume();
      return;
    }
    if (!world || !party.current) return;
    const route = expeditionRoute(world, places.current);
    const current = record.current;
    if (current?.phase === 'preparing') commit({ ...current, route });
    else commit(prepareExpedition(route, current));
    setPreparing(true);
  };

  const hours = world && validity(trip) ? trip!.route.slice(1).reduce((total, p) =>
    total + travelTimeMs(stepCostOn(world.tiles[p.y]![p.x]!)), 0) * 24 / DAY_MS : 0;
  return {
    hours, trip, preparing, open, view, prepare, cancel, resume, routeUsable: validity(trip),
    reset,
    load(id: CargoId, amount: number) {
      if (!record.current) return;
      const result = transferCargo(record.current, latest.current.satchel, id, amount);
      if (result) commit(result.trip, result.satchel);
    },
    issue() {
      if (!record.current || !party.current) return;
      const result = issueExpeditionSupplies(record.current, latest.current.satchel, 2 + party.current.recruits.length);
      if (result) commit(result.trip, result.satchel);
    },
    depart() {
      const current = record.current;
      if (current?.phase !== 'preparing' || !party.current || !validity(current) ||
          !provisioned(current.cargo, 2 + party.current.recruits.length)) return;
      const next: ActiveExpedition = { ...current, phase: 'outbound' };
      commit(next);
      launch(next, party.current);
    },
    async recover() {
      const current = record.current;
      if (!underway(current) || (party.current && validity(current) && view?.state !== 'Route blocked')) return;
      const members = ['Varuna', 'Mithra'];
      const recruits = party.current?.recruits ?? [];
      if (recruits.length) {
        try {
          const { rangePeople } = await import('../content/archeryPeople');
          const trainees = rangePeople(seed);
          const names = recruits.flatMap(({ id }) => {
            const person = trainees.find(({ profile }) => profile.key === id);
            return person ? [person.actor.name] : [];
          });
          members.push(...names);
        } catch {
          members.push(recruits.length === 1 ? 'a recruited companion' : 'two recruited companions');
        }
      }
      if (record.current !== current) return;
      settle(current, members, true);
      setPreparing(false);
      if (open) EventBus.emitEvent('exit-expedition', { travelled: travelled.current });
    }
  };
}

function expeditionMemory(trip: ActiveExpedition, members: string[], day: number, recovered: boolean,
  fieldMapId: string, entries: readonly DiaryEventEntry[]): DiaryEventEntry {
  const title = 'The Earthen Workshop expedition';
  const eventId = 'harappa-workshop-return';
  const outcome = recovered ? 'The party recovered at Harappa after the saved expedition could no longer continue.'
    : trip.delivered ? 'We delivered the clay and returned safely to Harappa.'
      : trip.visited ? 'We reached the Earthen Workshop and returned to Harappa with the delivery unfinished.'
        : 'We turned back before reaching the Earthen Workshop and returned safely to Harappa.';
  const history = trip.campHistory;
  const activities = [
    history?.pitched && 'We pitched a camp beside the road.',
    history?.ate && 'We shared a meal.',
    history?.rested && 'We rested together.',
    recovered && trip.delivered && 'We had already delivered the clay before recovering.'
  ].filter(Boolean).join(' ');
  return {
    id: occurrenceId(eventId, entries), eventId, origin: 'woven', title,
    prose: `${members.join(', ')} set out for the Earthen Workshop.`,
    choiceId: recovered ? 'recovered' : trip.delivered ? 'delivered' : trip.visited ? 'undelivered' : 'early-return',
    choiceLabel: recovered ? 'Recovered at Harappa' : 'Returned to Harappa',
    outcome: [outcome, activities].filter(Boolean).join(' '), day, fieldMapId, poiId: trip.origin, art: null
  };
}
