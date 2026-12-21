import { available, prepare as makeStock, type Task } from '../content/provisions';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  issueExpeditionSupplies, partyFitsTransport, prepareExpedition, provisioned, requiredCargo, transferCargo,
  underway, type ActiveExpedition
} from '../content/expedition';
import { regionalExpedition, vehicleExpedition, type ExpeditionRecord } from '../content/somaExpedition';
import { fieldMap } from '../content/places';
import { expeditionAt, resolveExpedition } from '../content/expeditionDefinitions';
import { acceptsExpeditionCommit } from '../content/expeditionCamp';
import { finishExpeditionJourney } from '../content/expeditionDiary';
import { occurrenceId, type DiaryEventEntry } from '../content/diaryEvents';
import type { ExpeditionParty } from '../content/expeditionParty';
import type { Satchel } from '../content/satchel';
import { stepCostOn } from '../content/species';
import { DAY_MS, travelTimeMs } from '../game/dayNight';
import { EventBus, type GameToUi } from '../game/EventBus';
import type { TravelView } from '../world/expeditionTravel';
import type { Point, World } from '../world/types';

function caravanAddress(map: string, poi: string) {
  const url = new URL(location.href);
  url.searchParams.set('map', map);
  url.searchParams.set('at', poi);
  history.replaceState(null, '', url);
}

export function useExpedition({
  flags, onCommit, onFinish, record, party, inFlight, crossing, discovered, characterId, setFieldMapId, latest, setSatchel, travelled, flush, places, seed, onFailure, setDiaryEvents
}: {
  flags?: readonly string[];
  onCommit?: (trip: ActiveExpedition) => boolean;
  onFinish?: (map: string, anchor: string, recovered: boolean) => void;
  inFlight: RefObject<import('../game/EventBus').RegionalCrossing | undefined>;
  crossing: RefObject<boolean>;
  discovered: RefObject<string[]>;
  characterId: string;
  setFieldMapId: (map: string) => void;
  record: RefObject<ExpeditionRecord | undefined>;
  party: RefObject<ExpeditionParty | undefined>;
  latest: RefObject<{ satchel: Satchel; diaryEvents: readonly DiaryEventEntry[]; fieldMapId: string;
    world: World | null; poiId: string | null }>;
  setSatchel: (satchel: Satchel) => void;
  travelled: RefObject<number>;
  flush: RefObject<() => boolean | void>;
  places: RefObject<{ poiId: string; at: Point }[]>;
  seed: string;
  setDiaryEvents: (entries: DiaryEventEntry[]) => void;
  onFailure: (message: string) => void;
}) {
  const stories = useRef<typeof import('../content/roadside') | null>(null);
  const session = useRef(0);
  const request = useRef(0);
  const launching = useRef(false);
  const [trip, setTrip] = useState(vehicleExpedition(record.current));
  const [preparing, setPreparing] = useState(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<TravelView | null>(null);
  const [checked, setChecked] = useState<{ world: World; route: readonly Point[]; hours: number; steps?: number }>();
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
    return flush.current();
  }, [record, latest, setSatchel, flush]);

  const settle = useCallback((current: ActiveExpedition, finished: ActiveExpedition, members: string[], recovered: boolean) => {
    const result = finishExpeditionJourney(current, finished, latest.current.satchel, latest.current.diaryEvents,
      Math.floor(travelled.current / DAY_MS), latest.current.fieldMapId, members, recovered);
    if (!result) {
      onFailure('There is too much of a cargo item in the satchel. Free space and recover the expedition again.');
      return false;
    }
    const def = resolveExpedition(current)?.definition;
    if (current.caravan && def && current.phase !== 'preparing') {
      const place = finished.phase === 'arrived' ? def.destination : def.origin;
      onFinish?.(place.map, place.poi, recovered);
    }
    if (result.entries) setDiaryEvents(result.entries);
    commit(result.trip, result.satchel);
    return true;
  }, [commit, latest, setDiaryEvents, travelled, onFailure, onFinish]);

  const arrive = () => {
    const current = vehicleExpedition(record.current);
    if (!current?.caravan || current.phase !== 'arrived' || inFlight.current || crossing.current ||
        current.caravan.segment !== current.caravan.signatures.length - 1 ||
        current.checkpoint !== current.route.length - 1) return;
    const def = resolveExpedition(current)?.definition;
    if (!def?.corridor) return;
    const payload = { revision: current.revision ?? 0, characterId, travelled: travelled.current,
      fieldMapId: def.destination.map, arrivalPoi: def.destination.poi, discovered: [],
      from: { fieldMapId: def.origin.map, arrivalPoi: def.origin.poi, characterId,
        discovered: [...discovered.current], travelled: travelled.current } };
    if (!finishExpeditionJourney(current, current, latest.current.satchel, latest.current.diaryEvents,
        0, def.destination.map, [], false)) {
      onFailure('Free enough space to unpack the caravan.');
      return;
    }
    // A reload may already have captured the URL by the time Phaser acknowledges
    // arrival. Publish the intended address first. Until settlement the saved
    // arrived checkpoint overrides that address and boots at the departure camp.
    caravanAddress(payload.fieldMapId, payload.arrivalPoi);
    inFlight.current = payload;
    setChecked(undefined);
    crossing.current = true;
    EventBus.emitEvent('exit-expedition', { travelled: travelled.current });
    EventBus.emitEvent('travel-to', { seed, fieldMapId: payload.fieldMapId, regional: payload });
  };
  useEffect(() => {
    const saved = vehicleExpedition(record.current);
    if (!inFlight.current && saved?.caravan && saved.phase === 'arrived') {
      const origin = resolveExpedition(saved)?.definition.origin;
      if (origin) caravanAddress(origin.map, origin.poi);
    }
    const receive = (message: GameToUi['regional-arrival']) => {
      const current = vehicleExpedition(record.current);
      const pending = inFlight.current;
      if (!current?.caravan || current.phase !== 'arrived' || !pending || pending.revision !== message.revision ||
          current.revision !== pending.revision) return;
      inFlight.current = undefined;
      crossing.current = false;
      if ('failed' in message || message.map !== pending.fieldMapId || message.poi !== pending.arrivalPoi) {
        caravanAddress(pending.from.fieldMapId, pending.from.arrivalPoi);
        onFailure('The destination could not open. Resume the caravan to retry.');
        return;
      }
      discovered.current = message.discovered;
      setFieldMapId(message.map);
      settle(current, current, ['Varuna', 'Mithra', ...(party.current?.recruits.length ? ['our companions'] : [])], false);
    };
    EventBus.onEvent('regional-arrival', receive);
    return () => { EventBus.offEvent('regional-arrival', receive); };
  }, [settle, inFlight, record, crossing, discovered, setFieldMapId, party, onFailure]);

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
      const event = next.caravan?.visited.at(-1);
      if (event && current.caravan && !current.caravan.visited.includes(event) && !event.endsWith('/supplies')) {
        const story = stories.current!.roadStory(next, event.endsWith('/visit'));
        const eventId = resolveExpedition(next)!.definition.corridor!.id + '-' + event;
        const entries = latest.current.diaryEvents;
        setDiaryEvents([...entries, { ...story, eventId, id: occurrenceId(eventId, entries), origin: 'woven',
          day: Math.floor(travelled.current / DAY_MS), fieldMapId: latest.current.fieldMapId,
          choiceId: event, choiceLabel: 'Explore clearing', art: null }]);
      }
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
  }, [commit, travelled, record, onFailure, settle, latest, setDiaryEvents]);

  const prepare = async (selectedId?: string) => {
    const current = vehicleExpedition(record.current);
    if (launching.current || open || regionalExpedition(record.current) && record.current.phase !== 'returned' ||
        current?.phase === 'recovery') return;
    const previous = record.current;
    const { fieldMapId: map, poiId, world } = latest.current;
    const definition = expeditionAt(map, poiId, selectedId ??
      (current && current.phase !== 'returned' ? current.id : undefined));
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
      if (definition.corridor && plan) {
        const [{ caravanRoad, verifyRoad }, { worldFor }, roadside] = await Promise.all([
          import('../world/caravan'), import('../world/bake'), import('../content/roadside')
        ]);
        if (token !== request.current || record.current !== previous || latest.current.poiId !== poiId ||
            latest.current.world !== world || latest.current.fieldMapId !== map) return;
        stories.current = roadside;
        const roadSeed = next.caravan?.seed ?? seed + '/' + definition.corridor.id + '/' + travelled.current;
        const road = caravanRoad(next, roadSeed);
        const staged: ActiveExpedition = next.caravan ? next : { ...next, route: road[0]!.route,
          caravan: { seed: roadSeed, version: 1, segment: 0, signatures: road.map(s => s.signature), quivers: {}, visited: [] } };
        const destination = fieldMap(definition.destination.map);
        const landing = destination && worldFor(destination, seed).placed.find(p => p.poi.id === definition.destination.poi);
        const valid = !!landing && verifyRoad(staged, road) && places.current.some(p => p.poiId === definition.origin.poi);
        if (!valid && !resuming) return false;
        const steps = road.reduce((sum, s) => sum + s.route.length - 1, 0);
        const hours = road.reduce((sum, s) => sum + s.route.slice(1).reduce((cost, p) =>
          cost + travelTimeMs(stepCostOn(s.world.tiles[p.y]![p.x]!)), 0), 0) * 24 / DAY_MS;
        setChecked(valid ? { world, route: staged.route, hours, steps } : undefined);
        if (resuming && valid && party.current && partyFitsTransport(2 + party.current.recruits.length, plan.transport)) {
          // The last step is already saved. Resume its landing confirmation without
          // rebuilding an entire Phaser scene for a road with no remaining moves.
          if (staged.phase !== 'arrived') launch(staged, party.current);
        } else {
          if (!resuming && staged !== current && commit(staged) === false) return false;
          setPreparing(true);
        }
        return true;
      }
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
      return true;
    } catch {
      if (token === request.current && current?.caravan && underway(current)) {
        setChecked(undefined);
        setPreparing(true);
      }
      if (token === request.current) onFailure('The expedition route could not be checked. Try again at the departure point.');
    }
  };

  return {
    beginRoad() {
      // Only the draft just verified in this scene shares the same route object.
      // Restored departures must regenerate and check the stored signatures.
      const current = vehicleExpedition(record.current);
      if (current?.caravan && current === trip && current.phase === 'outbound' && routeUsable &&
          current.origin === latest.current.poiId && party.current && stories.current) {
        launch(current, party.current);
      } else void prepare();
    },
    landingName: trip && fieldMap(resolveExpedition(trip)?.definition.destination.map ?? '')?.name,
    reviewRoad() {
      const saved = vehicleExpedition(record.current);
      if (routeUsable && saved?.phase === 'arrived' && saved.caravan && party.current) {
        setChecked(undefined);
        launch(saved,party.current);
      }
    },
    landingReady: !open && routeUsable && !preparing && trip?.phase === 'arrived' && !!trip.caravan,
    arrive, steps: checked?.steps, hours: routeUsable ? checked!.hours : 0, trip, preparing, open, view, prepare, routeUsable, reset,
    leaveDraft() {
      if (vehicleExpedition(record.current)?.phase === 'preparing') setPreparing(false);
    },
    cancel() {
      const current = vehicleExpedition(record.current);
      if (current?.phase === 'preparing' && !settle(current, current, [], false)) return;
      setPreparing(false);
    },
    flags,
    prepareStock(task:Task) {
      const current = vehicleExpedition(record.current);
      if (current?.phase === 'preparing') commit(current, makeStock(latest.current.satchel,task,flags));
    },
    fill() {
      const current = vehicleExpedition(record.current);
      if (current?.phase !== 'preparing' || !party.current) return;
      const plan = resolveExpedition(current);
      if (!plan) return;
      let trip = current;
      let stock = latest.current.satchel;
      for (const [id,need] of Object.entries(requiredCargo(plan.definition,2+party.current.recruits.length))) {
        const n = Math.min(available(stock,id),need-available(trip.cargo,id));
        if (n <= 0) continue;
        const result = transferCargo(trip,stock,id,n);
        if (!result) return;
        trip = result.trip;
        stock = result.satchel;
      }
      commit(trip,stock);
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
          expeditionAt(latest.current.fieldMapId, latest.current.poiId, current.id)?.id !== current.id) return;
      const next: ActiveExpedition = { ...current, phase: 'outbound' };
      if (current.caravan && onCommit && !onCommit(next)) return;
      if (commit(next) === false && current.caravan && onCommit) {
        record.current = current;
        setTrip(current);
        onFinish?.(resolved.definition.origin.map, current.origin, true);
        onFailure('Departure could not be saved. Free storage and try again.');
        return;
      }
      if (current.caravan && onCommit) setPreparing(false);
      else launch(next, party.current);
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
