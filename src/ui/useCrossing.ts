// Crossing between maps, from React's side: setting out, the road told in cards while the next map
// builds behind them, and stepping down off the cart at the other end.
//
// The scene builds the destination on `travel-to`. Its encounters wait in the same queue as any
// other sighting until the crossing cards are complete.

import { useCallback, useEffect, useReducer, useState, type Dispatch, type MutableRefObject } from 'react';
import { EventBus } from '../game/EventBus';
import { arrivalPoint, roadBetween, type Road } from '../content/places';
import { CROSSING_MS } from '../content/tiers';
import type { SurfaceAction } from './surface';
import type { Happens } from './useRoadTalk';
import type { EncounterState } from '../content/encounterState';
import { unexpectedEncounter } from './encounterContext';
import type { Latest } from './useHappenings';

export function useCrossing({
  seed,
  fieldMapId,
  setFieldMapId,
  journeyFlags,
  crossing,
  encounters,
  ready,
  discovered,
  latest,
  happens,
  dispatch
}: {
  seed: string;
  fieldMapId: string;
  setFieldMapId: (id: string) => void;
  journeyFlags: MutableRefObject<string[]>;
  crossing: MutableRefObject<boolean>;
  encounters: MutableRefObject<EncounterState | undefined>;
  ready: boolean;
  discovered: MutableRefObject<string[]>;
  latest: MutableRefObject<Latest>;
  happens: MutableRefObject<Happens | null>;
  dispatch: Dispatch<SurfaceAction>;
}) {
  /** The crossing being told, while the next map builds behind it. See `Journey.tsx`. */
  const [journey, setJourney] = useState<{ from: string; to: string; road: Road; first: boolean } | null>(null);

  const travel = useCallback(
    (next: string) => {
      const road = roadBetween(fieldMapId, next);
      const visit = encounters.current;
      if (!road || !visit || visit.map !== fieldMapId || visit.road || crossing.current) {
        unexpectedEncounter('Unavailable departure', fieldMapId);
        return;
      }
      // Only the active scene can accept a departure. A rejected request changes nothing.
      const onDeparture = () => {
        const first = !journeyFlags.current.includes(`road:${road.art}`);
        if (first) visit.road = { from: fieldMapId, to: next };
        crossing.current = true;
        setJourney({ from: fieldMapId, to: next, road, first });
        setFieldMapId(next);
        dispatch({ type: 'standing-on', poiId: null });
        dispatch({ type: 'close-interrupt', which: 'overworld' });
        discovered.current = [];
        const url = new URL(window.location.href);
        url.searchParams.set('map', next);
        const arrive = road.arrival_poi ?? arrivalPoint(next, fieldMapId);
        if (arrive) url.searchParams.set('at', arrive);
        else url.searchParams.delete('at');
        window.history.replaceState(null, '', url);
      };
      EventBus.emitEvent('travel-to', { from: fieldMapId, fieldMapId: next, seed, ride: CROSSING_MS, onDeparture });
      if (!crossing.current) unexpectedEncounter('Departure not acknowledged', fieldMapId);
    },
    [seed, fieldMapId, crossing, encounters, journeyFlags, discovered, dispatch, setFieldMapId]
  );

  // Skip and Step down finish the presentation. The field may still be loading.
  const stepDown = useCallback(() => {
    setJourney(null);
    crossing.current = false;
  }, [crossing]);

  // Clearing the saved road mutates a ref. Publish the change even when no card opens.
  const [, roadSettled] = useReducer((revision: number) => revision + 1, 0);
  useEffect(() => {
    const visit = encounters.current;
    const route = visit?.road;
    const here = latest.current.at;
    if (!ready || journey || crossing.current || !route || route.to !== fieldMapId ||
        visit.map !== fieldMapId || !here || !happens.current) return;
    const road = roadBetween(route.from, route.to);
    if (!road) return;
    // A fully evaluated road with no eligible event is also complete.
    const opened = happens.current('journey', here, null, `journey:${road.art}`, { cameFrom: route.from });
    if (opened === undefined) return;
    const flag = `road:${road.art}`;
    if (!journeyFlags.current.includes(flag)) journeyFlags.current = [...journeyFlags.current, flag];
    delete visit.road;
    roadSettled();
  }, [ready, journey, fieldMapId, encounters, crossing, latest, happens, journeyFlags]);

  return { journey, travel, stepDown, canSpeak: ready && !journey && !crossing.current && !encounters.current?.road };
}
