import { useSomaVigil } from './SomaVigilPanel';
import { protectedSomaHabitat } from '../content/somaFieldwork';
import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react';
import { partySize, EXPEDITION_WALKERS, type ExpeditionParty } from '../content/expeditionParty';
import { regionalExpedition } from '../content/somaExpedition';
import type { SomaFootView } from '../content/somaFoot';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import type { Satchel } from '../content/satchel';
import { EventBus, type GameToUi } from '../game/EventBus';
import type { World } from '../world/types';
import { SomaCampActivities, SomaExpeditionPanel, SomaFieldwork, SomaPartyOrders } from './SomaExpeditionPanel';
import type { TileAction } from './TileActions';
import { useSomaExpedition, type SomaScope } from './useSomaExpedition';

export type SomaView = {
  actions?: readonly TileAction[];
  compactRail?: boolean;
  regrouped?: boolean;
  campStatus?: string;
  shareNotes?: () => void;
  vigilOpen?: boolean;
  encounterBlocked?: boolean;
  recover?: () => void;
  invitation?: { accepted: boolean; accept: () => void };
};
export interface SomaActions {
  leftOrigin(arrival: GameToUi['tile-entered']): void;
}

const { origin, destination } = SOMA_EXPEDITION;

export function SomaSession({ scope, ready, party, satchel, actions, report, world, map, poi, fieldVisible }: {
  scope: SomaScope;
  ready: boolean;
  party?: ExpeditionParty;
  satchel: Satchel;
  actions: RefObject<SomaActions | null>;
  report: (view: SomaView) => void;
  world: World | null;
  map: string;
  poi: string | null;
  fieldVisible: boolean;
}) {
  const [foot, setFoot] = useState<SomaFootView>();
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [fieldSheet, setFieldSheet] = useState<'fieldwork' | 'camp'>();
  const ordersTrigger = useRef<HTMLElement | null>(null);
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
  const atOrigin = map === origin.map && poi === origin.poi;
  const atCamp = map === destination.map && poi === destination.poi;
  const exploring = map === destination.map && phase === 'arrived' && !foot?.recovery;
  const canOrder = exploring && !!foot;
  const showOrders = canOrder && fieldVisible && ordersOpen;
  const habitat = protectedSomaHabitat(map, poi);
  const camp = soma.trip?.camp;
  const clearSite = Boolean(foot?.campSite && !camp);
  const canUseCamp = camp?.stage === 'established' && !camp.activity && foot?.campSite === camp.siteId;
  const regrouped = foot?.regrouped;
  const campStatus = camp?.activity === 'meal' ? 'Sharing a meal' : camp?.activity ? 'Resting'
    : camp?.stage === 'establishing' ? 'Setting up camp' : camp?.stage === 'packing' ? 'Packing camp'
      : camp?.ate ? 'Camp ready · Communal meal completed.' : camp ? 'Camp ready' : undefined;
  const character = scope.characterId;
  useImperativeHandle(actions, () => ({ leftOrigin: soma.leftOrigin }), [soma.leftOrigin]);
  useEffect(() => {
    if (!exploring || fieldSheet === 'camp' && !canUseCamp || fieldSheet === 'fieldwork' && !atCamp && !habitat) {
      setFieldSheet(undefined);
    }
  }, [exploring, fieldSheet, canUseCamp, atCamp, habitat]);
  useEffect(() => {
    const choices: TileAction[] = [];
    const offer = (id: string, label: string, onDo: () => void, blocked: string | null = null) =>
      choices.push({ id, label, onDo, blocked, mark: null,
        stone: id === 'soma-camp-cancel' ? 'carnelian' : id === 'soma-camp-pitch' ? 'lapis' : undefined });
    if (canShareNotes) {
      offer('soma-vigil', 'Arrange the vigil with Ila', () => shareNotes.current?.());
    } else if (atOrigin && accepted && text && phase !== 'recovery') {
      offer('soma-preparation', phase === 'preparing' ? 'Resume Soma preparation' : 'Prepare the Soma expedition', () => live.current.prepare());
    } else if (exploring) {
      if (camp && (camp.stage !== 'established' || camp.activity)) {
        offer('soma-camp-cancel', 'Cancel unfinished activity', () => live.current.campAction('cancel'));
      } else if (canUseCamp) {
        offer('soma-camp', 'Camp activities', () => setFieldSheet('camp'));
      } else if (clearSite) {
        offer('soma-camp-pitch', 'Pitch camp', () => live.current.campAction('pitch'), regrouped ? null : 'Bring the party together first.');
      }
      if (atCamp || habitat) offer('soma-fieldwork', 'Soma fieldwork', () => setFieldSheet('fieldwork'));
      if (canOrder) choices.push({
        id: 'soma-quick-orders', label: 'Party orders', mark: null, blocked: null,
        disclosure: { expanded: showOrders, controls: 'soma-party-orders' },
        onDo: () => {
          ordersTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setOrdersOpen(open => !open);
        }
      });
      offer('soma-expedition', 'Expedition details', () => live.current.headquarters());
    }
    report({
      actions: choices,
      compactRail: exploring, regrouped,
      campStatus: exploring ? campStatus : undefined,
      vigilOpen: vigil.open,
      encounterBlocked: Boolean(vigil.open || soma.open || soma.leg || soma.trip?.card === 'arrival' || showOrders || fieldSheet || foot?.recovery),
      shareNotes: canShareNotes ? () => shareNotes.current?.() : undefined,
      recover: atOrigin && phase === 'recovery' ? () => live.current.recover() : undefined,
      invitation: text && map === origin.map && (atOrigin || poi === 'poi_quiet_atelier')
        ? { accepted, accept: () => live.current.accept(poi) } : undefined
    });
    return () => report({});
  }, [accepted, text, phase, report, map, poi, atOrigin, atCamp, exploring, habitat, canOrder,
    showOrders, camp, campStatus, canUseCamp, clearSite, regrouped, canShareNotes, vigil.open, soma.open, Boolean(soma.leg), soma.trip?.card, fieldSheet, foot?.recovery]);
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
  const revision = soma.trip?.revision;
  const cargo = soma.trip?.cargo;
  const campHistory = soma.trip?.campHistory;
  useEffect(() => {
    if (map !== destination.map || phase !== 'arrived') return;
    EventBus.emitEvent('soma-foot-camp', camp && cargo ? { camp, revision, cargo, campHistory } : undefined);
  }, [world, map, phase, camp, revision, cargo, campHistory]);
  if (vigil.panel) return vigil.panel;
  if (!ready) return null;
  return <>
    {showOrders && foot && <SomaPartyOrders foot={foot} party={party} seed={scope.seed} onClose={() => {
      setOrdersOpen(false);
      ordersTrigger.current?.focus();
    }} />}
    {soma.open || soma.leg || soma.trip?.card === 'arrival' || foot?.recovery ? <SomaExpeditionPanel soma={soma} satchel={satchel} party={party}
      seed={scope.seed} character={character} foot={foot} atCamp={atCamp} />
      : exploring && fieldSheet === 'fieldwork' && (atCamp || habitat) ? <SomaFieldwork soma={soma}
        atCamp={atCamp} habitat={habitat} onClose={() => setFieldSheet(undefined)} />
      : exploring && fieldSheet === 'camp' && canUseCamp ? <SomaCampActivities soma={soma} foot={foot}
        total={party ? partySize(party) : EXPEDITION_WALKERS.length} onClose={() => setFieldSheet(undefined)} /> : null}
  </>;
}
