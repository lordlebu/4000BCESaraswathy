import { useCallback, useEffect, useState, type RefObject } from 'react';
import {
  expeditionRoute, issueExpeditionSupplies, prepareExpedition, provisioned, settleExpedition, transferCargo,
  underway, validExpeditionRoute, type ActiveExpedition, type CargoId
} from '../content/expedition';
import type { ExpeditionParty } from '../content/expeditionParty';
import type { Satchel } from '../content/satchel';
import { stepCostOn } from '../content/species';
import { DAY_MS, travelTimeMs } from '../game/dayNight';
import { EventBus, type GameToUi } from '../game/EventBus';
import type { TravelView } from '../world/expeditionTravel';
import type { Point, World } from '../world/types';

export function useFirstExpedition({
  record, party, latest, setSatchel, travelled, flush, world, places, seed, onFailure
}: {
  record: RefObject<ActiveExpedition | undefined>;
  party: RefObject<ExpeditionParty | undefined>;
  latest: RefObject<{ satchel: Satchel }>;
  setSatchel: (satchel: Satchel) => void;
  travelled: RefObject<number>;
  flush: RefObject<() => void>;
  world: World | null;
  places: RefObject<{ poiId: string; at: Point }[]>;
  seed: string;
  onFailure: (message: string) => void;
}) {
  const [trip, setTrip] = useState(record.current);
  const [preparing, setPreparing] = useState(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<TravelView | null>(null);
  const reset = useCallback((next: ActiveExpedition | undefined) => {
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

  useEffect(() => {
    const visibility = ({ open, failed }: GameToUi['expedition-visibility']) => {
      setOpen(open);
      setPreparing(false);
      if (!open) setView(null);
      if (failed) onFailure('The road could not open. The expedition can be resumed at Harappa.');
    };
    const checkpoint = ({ trip: next, elapsed }: GameToUi['expedition-checkpoint']) => {
      if (!underway(record.current)) return;
      travelled.current += elapsed;
      if (next.phase === 'returned') {
        const returned = settleExpedition(next, latest.current.satchel);
        commit(returned.trip, returned.satchel);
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
  }, [commit, travelled, latest, record, onFailure]);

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
    EventBus.emitEvent('enter-expedition', { seed, trip: record.current, party: party.current });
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
      EventBus.emitEvent('enter-expedition', { seed, trip: next, party: party.current });
    },
    recover() {
      if (!underway(record.current) || (party.current && validity(record.current) && view?.state !== 'Route blocked')) return;
      const returned = settleExpedition(record.current, latest.current.satchel);
      commit(returned.trip, returned.satchel);
      setPreparing(false);
      if (open) EventBus.emitEvent('exit-expedition', { travelled: travelled.current });
    }
  };
}
