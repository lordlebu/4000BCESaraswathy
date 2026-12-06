import { useSomaVigil } from './SomaVigilPanel';
import { protectedSomaHabitat } from '../content/somaFieldwork';
import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react';
import type { ExpeditionParty } from '../content/expeditionParty';
import { regionalExpedition } from '../content/somaExpedition';
import type { SomaFootView } from '../content/somaFoot';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import type { Satchel } from '../content/satchel';
import { EventBus, type GameToUi } from '../game/EventBus';
import type { World } from '../world/types';
import { SomaExpeditionPanel, SomaPartyOrders } from './SomaExpeditionPanel';
import type { TileAction } from './TileActions';
import { useSomaExpedition, type SomaScope } from './useSomaExpedition';

export type SomaView = {
  action?: TileAction;
  orders?: TileAction;
  shareNotes?: () => void;
  vigilOpen?: boolean;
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
  const [foot, setFoot] = useState<SomaFootView>();
  const [ordersOpen, setOrdersOpen] = useState(false);
  const canOrder = !!foot && !foot.recovery;
  const { record, flush } = scope;
  const soma = useSomaExpedition(scope, foot);
  const live = useRef(soma);
  live.current = soma;
  const { accepted, text } = soma;
  const vigil = useSomaVigil(scope, text?.vigil, ready, map, poi);
  const shareNotes = useRef(vigil.shareNotes);
  shareNotes.current = vigil.shareNotes;
  const canShareNotes = !!vigil.shareNotes;
  const phase = soma.trip?.phase;
  const character = scope.characterId;
  useImperativeHandle(actions, () => ({ leftOrigin: soma.leftOrigin }), [soma.leftOrigin]);
  useEffect(() => {
    const atOrigin = map === origin.map && poi === origin.poi;
    const atCamp = map === destination.map && poi === destination.poi;
    const action = canShareNotes ? {
      id: 'soma-vigil', label: 'Arrange the vigil with Ila', mark: '🕯', blocked: null,
      onDo: () => shareNotes.current?.()
    } : atOrigin && accepted && text && phase !== 'recovery' ? {
      id: 'soma-expedition', label: phase === 'preparing' ? 'Resume Soma preparation' : 'Prepare the Soma expedition',
      mark: '🧺', blocked: null, onDo: () => live.current.prepare()
    } : map === destination.map && phase === 'arrived' ? {
      id: 'soma-expedition', label: atCamp ? 'Soma expedition headquarters' : protectedSomaHabitat(map, poi) ? 'Soma fieldwork' : 'Soma expedition party',
      mark: '🧺', blocked: null, onDo: () => live.current.headquarters()
    } : undefined;
    report({
      action,
      vigilOpen: vigil.open,
      shareNotes: canShareNotes ? () => shareNotes.current?.() : undefined,
      orders: canOrder && map === destination.map && phase === 'arrived' ? {
        id: 'soma-quick-orders', label: 'Party orders', mark: '⚑', blocked: null, onDo: () => setOrdersOpen(true)
      } : undefined,
      recover: atOrigin && phase === 'recovery' ? () => live.current.recover() : undefined,
      invitation: text && map === origin.map && (atOrigin || poi === 'poi_quiet_atelier')
        ? { accepted, accept: () => live.current.accept(poi) } : undefined
    });
    return () => report({});
  }, [accepted, text, phase, report, map, poi, canOrder, canShareNotes, vigil.open]);
  useEffect(() => {
    const update = (view: SomaFootView) => {
      const current = record.current;
      if (!regionalExpedition(current) || current.phase !== 'arrived') return;
      setFoot(view);
      if (view.recovery) return;
      record.current = { ...current, foot: view.state, footNeedsRecovery: undefined };
      flush.current();
    };
    EventBus.onEvent('soma-foot-status', update);
    return () => { EventBus.offEvent('soma-foot-status', update); };
  }, [record, flush]);
  useEffect(() => {
    const gathering = phase === 'preparing' && map === origin.map ? origin.poi :
      phase === 'arrived' && map === destination.map ? destination.poi : undefined;
    const current = record.current;
    EventBus.emitEvent('soma-gathering', party && gathering ? { party, poi: gathering,
      foot: regionalExpedition(current) ? current.foot : undefined,
      footNeedsRecovery: regionalExpedition(current) ? current.footNeedsRecovery : undefined } : null);
    return () => { EventBus.emitEvent('soma-gathering', null); };
  }, [world, party, phase, map, character, record]);
  const camp = soma.trip?.camp;
  const revision = soma.trip?.revision;
  const cargo = soma.trip?.cargo;
  const campHistory = soma.trip?.campHistory;
  useEffect(() => {
    if (map !== destination.map || phase !== 'arrived') return;
    EventBus.emitEvent('soma-foot-camp', camp && cargo ? { camp, revision, cargo, campHistory } : undefined);
  }, [world, map, phase, camp, revision, cargo, campHistory]);
  if (vigil.panel) return vigil.panel;
  if (ready && ordersOpen && canOrder && foot && phase === 'arrived') return <SomaPartyOrders
    foot={foot} party={party} seed={scope.seed} onClose={() => setOrdersOpen(false)} />;
  return ready && (soma.open || soma.leg || foot?.recovery) ?
    <SomaExpeditionPanel soma={soma} satchel={satchel} party={party} seed={scope.seed} character={character} foot={foot} atCamp={poi === destination.poi} habitat={protectedSomaHabitat(map, poi)} openOrders={() => setOrdersOpen(true)} /> : null;
}
