import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  issueExpeditionSupplies, partyFitsTransport, prepareExpedition, provisioned, transferCargo,
  underway, type ActiveExpedition
} from '../content/expedition';
import { regionalExpedition, vehicleExpedition, type ExpeditionRecord } from '../content/somaExpedition';
import { expeditionAt, resolveExpedition } from '../content/expeditionDefinitions';
import { acceptsExpeditionCommit } from '../content/expeditionCamp';
import { finishExpeditionJourney } from '../content/expeditionDiary';
import type { DiaryEventEntry } from '../content/diaryEvents';
import type { ExpeditionParty } from '../content/expeditionParty';
import type { Satchel } from '../content/satchel';
import { stepCostOn } from '../content/species';
import { DAY_MS, travelTimeMs } from '../game/dayNight';
import { EventBus, type GameToUi } from '../game/EventBus';
import type { TravelView } from '../world/expeditionTravel';
import type { Point, World } from '../world/types';

export function useExpedition({
  record, party, latest, setSatchel, travelled, flush, places, seed, onFailure, setDiaryEvents
}: {
  record: RefObject<ExpeditionRecord | undefined>;
  party: RefObject<ExpeditionParty | undefined>;
  latest: RefObject<{ satchel: Satchel; diaryEvents: readonly DiaryEventEntry[]; fieldMapId: string;
    world: World | null; poiId: string | null }>;
  setSatchel: (satchel: Satchel) => void;
  travelled: RefObject<number>;
  flush: RefObject<() => void>;
  places: RefObject<{ poiId: string; at: Point }[]>;
  seed: string;
  setDiaryEvents: (entries: DiaryEventEntry[]) => void;
  onFailure: (message: string) => void;
}) {
  const session = useRef(0);
  const request = useRef(0);
  const launching = useRef(false);
  const [trip, setTrip] = useState(vehicleExpedition(record.current));
  const [preparing, setPreparing] = useState(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<TravelView | null>(null);
  const [checked, setChecked] = useState<{ world: World; route: readonly Point[]; hours: number }>();
  const routeUsable = Boolean(checked && checked.world === latest.current.world && checked.route === trip?.route);
  const reset = useCallback((next: ExpeditionRecord | undefined) => {
    session.current++;
    request.current++;
    launching.current = false;
    record.current = next;
    setTrip(vehicleExpedition(next));
    setPreparing(false);
    setChecked(undefined);
  }, [record]);

  const commit = useCallback((next: ActiveExpedition, satchel = latest.current.satchel) => {
    record.current = next;
    setTrip(next);
    if (satchel !== latest.current.satchel) {
      latest.current.satchel = satchel;
      setSatchel(satchel);
    }
    flush.current();
  }, [record, latest, setSatchel, flush]);

  const settle = useCallback((current: ActiveExpedition, finished: ActiveExpedition, members: string[], recovered: boolean) => {
    const result = finishExpeditionJourney(current, finished, latest.current.satchel, latest.current.diaryEvents,
      Math.floor(travelled.current / DAY_MS), latest.current.fieldMapId, members, recovered);
    if (!result) {
      onFailure('There is too much of a cargo item in the satchel. Free space and recover the expedition again.');
      return false;
    }
    if (result.entries) setDiaryEvents(result.entries);
    commit(result.trip, result.satchel);
    return true;
  }, [commit, latest, setDiaryEvents, travelled, onFailure]);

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
      if (failed) onFailure('The expedition could not open. Try resuming from its departure point.');
    };
    const checkpoint = ({ trip: next, elapsed, session: source, members }: GameToUi['expedition-checkpoint']) => {
      const current = vehicleExpedition(record.current);
      if (!current || source !== session.current || !acceptsExpeditionCommit(current, next, elapsed)) return;
      travelled.current += elapsed;
      if (next.phase === 'returned') {
        if (!settle(current, next, members ?? ['Varuna', 'Mithra'], false)) {
          commit({ ...next, phase: 'recovery', recoveryAfterDeparture: true });
        }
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

  const prepare = async () => {
    const current = vehicleExpedition(record.current);
    if (launching.current || open || regionalExpedition(record.current) && record.current.phase !== 'returned' ||
        current?.phase === 'recovery') return;
    const previous = record.current;
    const { fieldMapId: map, poiId, world } = latest.current;
    const definition = expeditionAt(map, poiId);
    if (!definition || !world) return;
    if (current && current.phase !== 'returned' && current.id !== definition.id) {
      onFailure('Return to the departure point of the saved expedition first.');
      return;
    }
    if (!party.current && !underway(current)) return;
    const token = ++request.current;
    try {
      const [{ expeditionRoute, validExpeditionRoute }, { roadExpedition }] = await Promise.all([
        import('../world/expeditionRoute'), import('../world/expeditionTransport')
      ]);
      if (token !== request.current || latest.current.world !== world || latest.current.poiId !== poiId ||
          latest.current.fieldMapId !== map || record.current !== previous) return;
      const resuming = underway(current);
      const next = current && current.phase !== 'returned'
        ? current : prepareExpedition(definition, definition.vehicles[0]!, [], previous);
      const plan = roadExpedition(next);
      const tripToCheck = !resuming && plan ? {
        ...next, route: expeditionRoute(definition, plan.transport, map, world, places.current)
      } : next;
      const valid = Boolean(plan && validExpeditionRoute(tripToCheck, map, world, places.current));
      const hours = valid ? tripToCheck.route.slice(1).reduce((total, p) =>
        total + travelTimeMs(stepCostOn(world.tiles[p.y]![p.x]!)), 0) * 24 / DAY_MS : 0;
      setChecked(valid ? { world, route: tripToCheck.route, hours } : undefined);
      if (resuming && valid && party.current && plan && partyFitsTransport(2 + party.current.recruits.length, plan.transport)) {
        launch(current, party.current);
        return;
      }
      if (!resuming) commit(tripToCheck);
      setPreparing(true);
    } catch {
      if (token === request.current) onFailure('The expedition route could not be checked. Try again at the departure point.');
    }
  };

  return {
    hours: routeUsable ? checked!.hours : 0, trip, preparing, open, view, prepare, routeUsable, reset,
    cancel() {
      const current = vehicleExpedition(record.current);
      if (current?.phase === 'preparing' && !settle(current, current, [], false)) return;
      setPreparing(false);
    },
    load(id: string, amount: number) {
      const current = vehicleExpedition(record.current);
      if (!current) return;
      const result = transferCargo(current, latest.current.satchel, id, amount);
      if (result) commit(result.trip, result.satchel);
    },
    issue() {
      const current = vehicleExpedition(record.current);
      if (!current || !party.current) return;
      const result = issueExpeditionSupplies(current, latest.current.satchel, 2 + party.current.recruits.length);
      if (result) commit(result.trip, result.satchel);
    },
    depart() {
      const current = vehicleExpedition(record.current);
      if (current?.phase !== 'preparing' || !party.current || !routeUsable || current.route !== checked?.route) return;
      const resolved = resolveExpedition(current);
      const members = 2 + party.current.recruits.length;
      if (!resolved || !partyFitsTransport(members, resolved.transport) ||
          !provisioned(resolved.definition, current.cargo, members) ||
          expeditionAt(latest.current.fieldMapId, latest.current.poiId)?.id !== current.id) return;
      const next: ActiveExpedition = { ...current, phase: 'outbound' };
      commit(next);
      launch(next, party.current);
    },
    async recover() {
      const current = vehicleExpedition(record.current);
      if (!current || current.phase !== 'recovery' && !underway(current)) return;
      const resolved = resolveExpedition(current);
      if (current.phase !== 'recovery' && routeUsable && party.current && resolved &&
          partyFitsTransport(2 + party.current.recruits.length, resolved.transport) && view?.state !== 'Route blocked') return;
      const members = ['Varuna', 'Mithra'];
      const recruits = party.current?.recruits ?? [];
      if (recruits.length) {
        try {
          const { rangePeople } = await import('../content/archeryPeople');
          const trainees = rangePeople(seed);
          members.push(...recruits.flatMap(({ id }) => {
            const person = trainees.find(({ profile }) => profile.key === id);
            return person ? [person.actor.name] : [];
          }));
        } catch {
          members.push(recruits.length === 1 ? 'a recruited companion' : 'two recruited companions');
        }
      }
      if (record.current !== current || !settle(current, current, members, true)) return;
      setPreparing(false);
      if (open) EventBus.emitEvent('exit-expedition', { travelled: travelled.current });
    }
  };
}
