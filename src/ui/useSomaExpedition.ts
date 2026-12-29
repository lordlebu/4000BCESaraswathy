import { SOMA_FIELDWORK_RETURNED, type SomaVigil } from '../content/somaVigilState';
import type { DiaryEventEntry } from '../content/diaryEvents';
import { canReturnWithSoma, collectSomaSample, protectedSomaHabitat, somaFieldwork, SOMA_PERMISSION } from '../content/somaFieldwork';
import type { Progress } from '../journey';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  cancelSomaLeg, confirmSomaLeg, finishSomaLeg, fillSomaSupplies, issueSomaSupplies, prepareSoma, settleSoma, somaLeg, somaPreparation, transferSomaSupplies
} from '../content/somaTransactions';
import {
  regionalExpedition, somaController, SOMA_ACCEPTED, SOMA_INCOMPLETE,
  type ExpeditionRecord, type RegionalExpedition, type SomaFog
} from '../content/somaExpedition';
import { changeSomaCamp, settleSomaCamp, type SomaCampAction } from '../content/somaCamp';
import type { SomaFootView } from '../content/somaFoot';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import { partySize, type ExpeditionParty } from '../content/expeditionParty';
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
  vigil: Ref<SomaVigil | undefined>;
  latest: Ref<{ fieldMapId: string; poiId: string | null; satchel: Satchel; progress: Progress; diaryEvents: readonly DiaryEventEntry[] }>;
  discovered: Ref<string[]>;
  travelled: Ref<number>;
  flush: Ref<() => void>;
  crossing: Ref<boolean>;
  inFlight: Ref<RegionalCrossing | undefined>;
  characterId: string;
  seed: string;
  onSatchel: (value: Satchel) => void;
  onDiary: (entries: DiaryEventEntry[]) => void;
  onRegion: (map: string) => void;
  formParty: () => void;
  onFailure: (message: string) => void;
};

export function useSomaExpedition(scope: SomaScope, foot?: SomaFootView) {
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
  const fieldwork = somaFieldwork(latest.current.progress, flags.current);
  const at = (place: typeof origin | typeof destination) =>
    latest.current.fieldMapId === place.map && latest.current.poiId === place.poi;
  const members = () => party.current ? partySize(party.current) : 0;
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
      const broughtSample = canReturnWithSoma(latest.current.progress, flags.current, result.satchel);
      if (result.incomplete) {
        const outcome = broughtSample ? SOMA_FIELDWORK_RETURNED : SOMA_INCOMPLETE;
        if (!flags.current.includes(outcome)) flags.current = [...flags.current, outcome];
      }
      live.current.onRegion(to);
      const url = new URL(window.location.href);
      url.searchParams.delete('map');
      url.searchParams.delete('at');
      window.history.replaceState(null, '', url);
      const landed = { ...result.trip, card: 'arrival' as const };
      record.current = landed;
      setTrip(landed);
      latest.current.satchel = result.satchel;
      live.current.onSatchel(result.satchel);
      flush.current();
      crossing.current = false;
      setOpen(false);
      if (result.incomplete) live.current.onFailure(broughtSample
        ? 'Back at The Rail-Head with the field notes and sample. The ceremony remains ahead.'
        : 'Back at The Rail-Head. The foothill fieldwork remains incomplete.');
    };
    EventBus.onEvent('regional-arrival', arrived);
    return () => { EventBus.offEvent('regional-arrival', arrived); };
  }, [record, latest, flags, fog, travelled, discovered, crossing, flush, inFlight]);

  useEffect(() => {
    const campComplete = ({ revision, elapsed }: GameToUi['soma-camp-complete']) => {
      const current = record.current;
      if (!regionalExpedition(current) || !Number.isFinite(elapsed) || elapsed <= 0) return;
      const result = settleSomaCamp(current, revision, members());
      if (!result) return;
      travelled.current += elapsed;
      record.current = result.trip;
      setTrip(result.trip);
      flush.current();
      EventBus.emitEvent('soma-foot-time', { elapsed });
    };
    EventBus.onEvent('soma-camp-complete', campComplete);
    return () => { EventBus.offEvent('soma-camp-complete', campComplete); };
  }, [record, party, latest, travelled, flush]);

  const campAction = (action: SomaCampAction) => {
    const current = record.current;
    if (!regionalExpedition(current) || latest.current.fieldMapId !== destination.map ||
        action !== 'cancel' && (!foot?.regrouped || !foot.campSite)) return;
    const next = changeSomaCamp(current, foot?.campSite, action, members());
    if (!next) return;
    if (action === 'pitch' || action === 'pack') EventBus.emitEvent('soma-foot-command',
      { type: 'order', order: 'follow', recipient: { type: 'all' } });
    setError('');
    commit(next);
  };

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
    if (current.phase === 'arrived' && current.camp) {
      setError('Pack the foothill camp before returning.');
      return;
    }
    if (current.phase === 'arrived' && !foot?.regrouped) {
      setError('Bring the party together at Base Camp before returning.');
      return;
    }
    const next = confirmSomaLeg(current, latest.current.fieldMapId, latest.current.poiId, members(),
      DAY_MS * somaPreparation.transfer.hours / 24);
    if (!next) return;
    if (next.phase === 'returning' && !settleSoma(next, latest.current.satchel)) {
      setError('There is too much of a supply in the satchel. Make room before returning.');
      return;
    }
    setError('');
    crossing.current = true;
    commit({ ...next, card: 'departure' });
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
    campAction, fieldwork,
    returningWithSpecimen: canReturnWithSoma(latest.current.progress, flags.current, latest.current.satchel),
    acknowledgePermission() {
      const current = record.current;
      if (!text?.permission || !at(destination) || !regionalExpedition(current) || current.phase !== 'arrived' ||
          flags.current.includes(SOMA_PERMISSION)) return;
      addFlag(SOMA_PERMISSION);
      commit({ ...current, revision: current.revision + 1 });
    },
    collectSpecimen() {
      const current = record.current;
      const { fieldMapId, poiId, progress, satchel } = latest.current;
      if (!regionalExpedition(current) || current.phase !== 'arrived' || current.camp || !protectedSomaHabitat(fieldMapId, poiId)) return;
      const result = collectSomaSample(fieldMapId, poiId, progress, flags.current, satchel);
      if (!result) return;
      flags.current = result.flags;
      commit({ ...current, revision: current.revision + 1 }, result.satchel);
    },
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
    headquarters() { if (latest.current.fieldMapId === destination.map) setOpen(true); },
    postpone() { setOpen(false); },
    confirm: confirmation, travel,
    acknowledgeCard() {
      const current = record.current;
      if (!regionalExpedition(current) || current.revision !== trip?.revision || inFlight.current) return;
      if (current.card === 'departure') commit({ ...current, card: 'active' });
      if (current.card === 'arrival') commit({ ...current, card: undefined });
    },
    cancelLeg() {
      const current = record.current;
      if (!regionalExpedition(current) || inFlight.current) return;
      crossing.current = false;
      commit({ ...cancelSomaLeg(current), card: undefined });
      setError('');
      setOpen(true);
    },
    cargo(id: string, amount: number) {
      const current = record.current;
      if (!regionalExpedition(current) || (current.phase === 'preparing' ? !at(origin) : !at(destination)) || current.camp) return;
      const result = transferSomaSupplies(current, latest.current.satchel, id, amount);
      if (result) commit(result.trip, result.satchel);
    },
    fill() {
      const current = record.current;
      if (!regionalExpedition(current) || !at(origin)) return;
      const result = fillSomaSupplies(current, latest.current.satchel, members());
      if (result && result.trip !== current) commit(result.trip, result.satchel);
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
