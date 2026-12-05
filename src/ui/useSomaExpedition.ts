import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  cancelSomaLeg, confirmSomaLeg, finishSomaLeg, issueSomaSupplies, prepareSoma, settleSoma, somaLeg, somaPreparation, transferSomaSupplies
} from '../content/somaTransactions';
import {
  regionalExpedition, somaController, SOMA_ACCEPTED, SOMA_INCOMPLETE,
  type ExpeditionRecord, type RegionalExpedition, type SomaFog
} from '../content/somaExpedition';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import type { ExpeditionParty } from '../content/expeditionParty';
import { npc } from '../content/places';
import type { Satchel } from '../content/satchel';
import { DAY_MS } from '../game/dayNight';
import { EventBus, type GameToUi, type RegionalCrossing } from '../game/EventBus';

type Ref<T> = RefObject<T>;
const { origin, destination } = SOMA_EXPEDITION;
export type SomaScope = {
  record: Ref<ExpeditionRecord | undefined>;
  party: Ref<ExpeditionParty | undefined>;
  flags: Ref<string[]>;
  fog: Ref<SomaFog | undefined>;
  latest: Ref<{ fieldMapId: string; poiId: string | null; satchel: Satchel }>;
  discovered: Ref<string[]>;
  travelled: Ref<number>;
  flush: Ref<() => void>;
  crossing: Ref<boolean>;
  inFlight: Ref<RegionalCrossing | undefined>;
  characterId: string;
  seed: string;
  onSatchel: (value: Satchel) => void;
  onRegion: (map: string) => void;
  formParty: () => void;
  onFailure: (message: string) => void;
};

export function useSomaExpedition(scope: SomaScope) {
  const { record, party, flags, fog, latest, discovered, travelled, flush, crossing } = scope;
  const [trip, setTrip] = useState(() => regionalExpedition(record.current) ? record.current : undefined);
  const [accepted, setAccepted] = useState(() => flags.current.includes(SOMA_ACCEPTED));
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { inFlight } = scope;
  const live = useRef(scope);
  live.current = scope;
  const text = npc('npc_ila')?.somaExpedition;
  const leg = somaLeg(trip);
  const at = (place: typeof origin | typeof destination) =>
    latest.current.fieldMapId === place.map && latest.current.poiId === place.poi;
  const members = () => party.current ? 2 + party.current.recruits.length : 0;
  const addFlag = (id: string) => {
    if (!flags.current.includes(id)) flags.current = [...flags.current, id];
  };
  const commit = (next: RegionalExpedition, satchel = latest.current.satchel) => {
    record.current = next;
    setTrip(next);
    if (satchel !== latest.current.satchel) {
      latest.current.satchel = satchel;
      live.current.onSatchel(satchel);
    }
    flush.current();
  };

  useEffect(() => {
    const arrived = (message: GameToUi['regional-arrival']) => {
      const pending = inFlight.current;
      const current = record.current;
      if (!pending || !regionalExpedition(current) || message.revision !== pending.revision ||
          current.revision !== pending.revision) return;
      inFlight.current = undefined;
      setLoading(false);
      const result = 'failed' in message ? undefined : finishSomaLeg(current, message, latest.current.satchel);
      if (!result || 'failed' in message) {
        setError('The party could not reach the arrival point. Retry or go back to the previous stage.');
        return;
      }
      const from = pending.from.fieldMapId as keyof SomaFog;
      const to = message.map as keyof SomaFog;
      const sourceFog = [...new Set([...(fog.current?.[from] ?? []), ...pending.from.discovered])];
      fog.current = { ...fog.current, [from]: sourceFog, [to]: message.discovered };
      discovered.current = message.discovered;
      travelled.current = pending.travelled;
      if (result.incomplete && !flags.current.includes(SOMA_INCOMPLETE)) flags.current = [...flags.current, SOMA_INCOMPLETE];
      live.current.onRegion(to);
      const url = new URL(window.location.href);
      url.searchParams.delete('map');
      url.searchParams.delete('at');
      window.history.replaceState(null, '', url);
      record.current = result.trip;
      setTrip(result.trip);
      latest.current.satchel = result.satchel;
      live.current.onSatchel(result.satchel);
      flush.current();
      crossing.current = false;
      setOpen(!result.incomplete);
      if (result.incomplete) live.current.onFailure('Back at The Rail-Head. The foothill fieldwork remains incomplete.');
    };
    EventBus.onEvent('regional-arrival', arrived);
    return () => { EventBus.offEvent('regional-arrival', arrived); };
  }, [record, latest, flags, fog, travelled, discovered, crossing, flush, inFlight]);

  const leftOrigin = useCallback(({ fieldMapId, walked }: GameToUi['tile-entered']) => {
    const current = record.current;
    if (!walked || fieldMapId !== origin.map || !regionalExpedition(current) || current.anchor !== 'origin') return;
    record.current = { ...current, anchor: undefined };
    setTrip(record.current);
    flush.current();
  }, [record, flush]);

  const confirmation = () => {
    const current = record.current;
    if (!regionalExpedition(current)) return;
    const next = confirmSomaLeg(current, latest.current.fieldMapId, latest.current.poiId, members(),
      DAY_MS * somaPreparation.transfer.hours / 24);
    if (!next) return;
    if (next.phase === 'returning' && !settleSoma(next, latest.current.satchel)) {
      setError('There is too much of a supply in the satchel. Make room before returning.');
      return;
    }
    setError('');
    crossing.current = true;
    commit(next);
    setOpen(false);
  };

  function travel() {
    const current = record.current;
    if (!regionalExpedition(current) || inFlight.current) return;
    const route = somaLeg(current);
    if (!route) return;
    if (!at(route.from)) {
      setError('Rejoin the party at the departure point before continuing.');
      return;
    }
    if (current.phase === 'returning' && !settleSoma(current, latest.current.satchel)) {
      setError('There is too much of a supply in the satchel. Make room before returning.');
      return;
    }
    const protagonist = live.current.characterId;
    const payload: RegionalCrossing = {
      revision: current.revision, fieldMapId: route.to.map, arrivalPoi: route.to.poi,
      characterId: route.to.map === destination.map ? somaController(protagonist) : protagonist,
      travelled: travelled.current + route.elapsed, discovered: fog.current?.[route.to.map] ?? [],
      from: { fieldMapId: route.from.map, arrivalPoi: route.from.poi, discovered: [...discovered.current],
        characterId: route.from.map === destination.map ? somaController(protagonist) : protagonist, travelled: travelled.current }
    };
    setError('');
    setLoading(true);
    crossing.current = true;
    inFlight.current = payload;
    EventBus.emitEvent('travel-to', { seed: scope.seed, fieldMapId: route.to.map, regional: payload });
  }

  return {
    accepted, trip: regionalExpedition(record.current) ? trip : undefined, open, loading, error, leg, text,
    inFlight, leftOrigin,
    accept(poi: string | null) {
      if (!text || latest.current.fieldMapId !== origin.map || latest.current.poiId !== poi ||
          poi !== origin.poi && poi !== 'poi_quiet_atelier') return;
      addFlag(SOMA_ACCEPTED);
      setAccepted(true);
      flush.current();
    },
    prepare() {
      if (!text || !accepted || !at(origin)) return;
      const next = prepareSoma(record.current);
      if (!next) {
        scope.onFailure('Settle the current expedition before preparing for Meru.');
        return;
      }
      if (!party.current) scope.formParty();
      commit(next);
      setError('');
      setOpen(true);
    },
    headquarters() { if (at(destination)) setOpen(true); },
    postpone() { setOpen(false); },
    confirm: confirmation, travel,
    cancelLeg() {
      const current = record.current;
      if (!regionalExpedition(current) || inFlight.current) return;
      crossing.current = false;
      commit(cancelSomaLeg(current));
      setError('');
      setOpen(true);
    },
    cargo(id: string, amount: number) {
      const current = record.current;
      if (!regionalExpedition(current) || !at(origin)) return;
      const result = transferSomaSupplies(current, latest.current.satchel, id, amount);
      if (result) commit(result.trip, result.satchel);
    },
    issue() {
      const current = record.current;
      if (!regionalExpedition(current) || !at(origin)) return;
      const result = issueSomaSupplies(current, latest.current.satchel, members());
      if (result) commit(result.trip, result.satchel);
    },
    cancel() {
      const current = record.current;
      if (!regionalExpedition(current) || current.phase !== 'preparing' && current.phase !== 'recovery' || !at(origin)) return;
      const result = settleSoma(current, latest.current.satchel);
      if (result) {
        commit(result.trip, result.satchel);
        setOpen(false);
        setError('');
      } else setError('Make room in the satchel before reclaiming the party supplies.');
    },
    recover() { if (at(origin)) setOpen(true); }
  };
}
