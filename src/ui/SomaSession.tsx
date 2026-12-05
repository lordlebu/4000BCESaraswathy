import { useEffect, useImperativeHandle, useRef, type RefObject } from 'react';
import type { ExpeditionParty } from '../content/expeditionParty';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import type { Satchel } from '../content/satchel';
import { EventBus, type GameToUi } from '../game/EventBus';
import type { World } from '../world/types';
import { SomaExpeditionPanel } from './SomaExpeditionPanel';
import type { TileAction } from './TileActions';
import { useSomaExpedition, type SomaScope } from './useSomaExpedition';

export type SomaView = {
  action?: TileAction;
  recover?: () => void;
  invitation?: { accepted: boolean; accept: () => void };
};
export interface SomaActions {
  leftOrigin(arrival: GameToUi['tile-entered']): void;
}

const { origin, destination } = SOMA_EXPEDITION;

export function SomaSession({ scope, ready, party, satchel, actions, report, world, map, poi }: {
  scope: SomaScope;
  ready: boolean;
  party?: ExpeditionParty;
  satchel: Satchel;
  actions: RefObject<SomaActions | null>;
  report: (view: SomaView) => void;
  world: World | null;
  map: string;
  poi: string | null;
}) {
  const soma = useSomaExpedition(scope);
  const live = useRef(soma);
  live.current = soma;
  const { accepted, text } = soma;
  const phase = soma.trip?.phase;
  const character = scope.characterId;
  useImperativeHandle(actions, () => ({ leftOrigin: soma.leftOrigin }), [soma.leftOrigin]);
  useEffect(() => {
    const atOrigin = map === origin.map && poi === origin.poi;
    const atCamp = map === destination.map && poi === destination.poi;
    const action = atOrigin && accepted && text && phase !== 'recovery' ? {
      id: 'soma-expedition', label: phase === 'preparing' ? 'Resume Soma preparation' : 'Prepare the Soma expedition',
      mark: '🧺', blocked: null, onDo: () => live.current.prepare()
    } : atCamp && phase === 'arrived' ? {
      id: 'soma-expedition', label: 'Soma expedition headquarters',
      mark: '🧺', blocked: null, onDo: () => live.current.headquarters()
    } : undefined;
    report({
      action,
      recover: atOrigin && phase === 'recovery' ? () => live.current.recover() : undefined,
      invitation: text && map === origin.map && (atOrigin || poi === 'poi_quiet_atelier')
        ? { accepted, accept: () => live.current.accept(poi) } : undefined
    });
    return () => report({});
  }, [accepted, text, phase, report, map, poi]);
  useEffect(() => {
    const gathering = phase === 'preparing' && map === origin.map ? origin.poi :
      phase === 'arrived' && map === destination.map ? destination.poi : undefined;
    EventBus.emitEvent('soma-gathering', party && gathering ? { party, poi: gathering } : null);
    return () => { EventBus.emitEvent('soma-gathering', null); };
  }, [world, party, phase, map, character]);
  return ready && (soma.open || soma.leg) ?
    <SomaExpeditionPanel soma={soma} satchel={satchel} party={party} seed={scope.seed} character={character} /> : null;
}
