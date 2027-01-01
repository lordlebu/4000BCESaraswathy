import { EAST_TRAIL_CLUE, SCAR_CLUE, WEST_TRAIL_CLUE } from '../content/meru';
import { memberName } from './TravelParty';
import { useEffect, useState } from 'react';
import { somaOrders, type SomaFootView, type SomaOrder } from '../content/somaFoot';
import { EventBus } from '../game/EventBus';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import { type ExpeditionParty } from '../content/expeditionParty';
import { rangePeople } from '../content/archeryPeople';
import { type Satchel } from '../content/satchel';
import type { useSomaExpedition } from './useSomaExpedition';
import { Modal } from './Modal';
import { LedgerHeading, MenuSheet, SheetPanel } from './MenuSheet';
import { TileActions, type TileAction } from './TileActions';
import type { SomaCampAction } from '../content/somaCamp';
import { JourneyCardControls } from './Journey';
import { Artwork } from './Artwork';
import { plateFor } from './plates';
import './expedition.css';

type Props = {
  soma: ReturnType<typeof useSomaExpedition>;
  satchel: Satchel;
  party?: ExpeditionParty;
  seed: string;
  character: string;
  foot?: SomaFootView;
  atCamp: boolean;
};

function NarratedTransfer({ soma }: Pick<Props, 'soma'>) {
  const arrival = soma.trip?.card === 'arrival';
  const card = arrival ? 2 : soma.trip?.card === 'departure' ? 0 : 1;
  const outbound = soma.trip?.phase === 'outbound' || soma.trip?.phase === 'arrived';
  const { origin, destination } = SOMA_EXPEDITION;
  const cards = outbound ? soma.text?.outbound : soma.text?.inbound;
  return <Modal open label="Soma expedition journey" onClose={arrival ? soma.acknowledgeCard : soma.loading ? () => {} : soma.cancelLeg}>
    <section className="opening journey folio folio-framed transition-paper notebook-settings" data-card={['depart', 'road', 'arrive'][card]}>
      <h2>{outbound ? origin.name : destination.name} to {outbound ? destination.name : origin.name}</h2>
      <p>{!outbound && card === 2 && soma.returningWithSpecimen ? 'The Rail-Head comes into view. The field notes and specimen are ready for Ila.'
        : cards?.[card] ?? 'The party prepares to cross between Aravali and Mount Meru.'}</p>
      {soma.error && <p role="alert">{soma.error}</p>}
      {arrival ? <button type="button" className="offer" onClick={soma.acknowledgeCard}>Continue</button>
        : soma.loading ? <p role="status">Arriving…</p> :
        <JourneyCardControls at={card} count={3} onSkip={soma.travel}
          onNext={card === 1 || soma.error ? soma.travel : soma.acknowledgeCard}
          nextLabel={soma.error ? 'Retry arrival' : card === 1 ? 'Arrive' : 'Continue'} />}
      {!arrival && !soma.loading && <button type="button" className="offer folio-stone" data-stone="slate" onClick={soma.cancelLeg}>Go back</button>}
    </section>
  </Modal>;
}

function FootOrders({ foot, name }: { foot: SomaFootView; name: (id: string) => string }) {
  const [selected, select] = useState('');
  const names = foot.state.companions.map(({ id }) => id);
  const recipient = selected === 'all' ? { type: 'all' as const } :
    names.includes(selected) ? { type: 'individual' as const, actorId: selected } : undefined;
  const validSelection = Boolean(recipient);
  useEffect(() => { if (selected && !validSelection) select(''); }, [selected, validSelection]);
  const sendOrder = (order: SomaOrder) => {
    if (recipient && somaOrders.includes(order)) EventBus.emitEvent('soma-foot-command', { type: 'order', recipient, order });
  };
  return <>
    <p role="status">{foot.separated.length ? `Separated: ${foot.separated.map(name).join(', ')}` : 'Party together'}</p>
    <div className="archery-actions soma-foot-orders">
      <button type="button" className="offer folio-stone" data-stone="sandstone" onClick={() => EventBus.emitEvent('soma-foot-command', {
        type: 'control', actor: foot.state.controller === 'varuna' ? 'mithra' : 'varuna'
      })}>Control {foot.state.controller === 'varuna' ? 'Mithra' : 'Varuna'}</button>
      <label>Order recipient <select className="folio-stone" data-stone="soapstone" aria-label="Order recipient" value={recipient ? selected : ''} onChange={event => select(event.target.value)}>
        <option value="">Choose companion</option><option value="all">All companions</option>
        {names.map(id => <option key={id} value={id}>{name(id)}</option>)}
      </select></label>
      <label>Order <select className="folio-stone" data-stone="soapstone" aria-label="Order" value="" disabled={!recipient} onChange={event => sendOrder(event.target.value as SomaOrder)}>
        <option value="">Choose order</option>
        {somaOrders.map(order => <option key={order} value={order}>{order[0]!.toUpperCase() + order.slice(1)}</option>)}
      </select></label>
    </div>
  </>;
}

export function SomaPartyOrders({ foot, party, seed, onClose }: {
  foot: SomaFootView;
  party?: ExpeditionParty;
  seed: string;
  onClose: () => void;
}) {
  const trainees = party?.recruits.length ? rangePeople(seed) : [];
  const name = (id: string) => memberName(id, trainees);
  return <SheetPanel title="Party orders" label="Party orders" id="soma-party-orders"
    className="soma-live-orders" bodyClassName="soma-live-orders-body" onClose={onClose}>
    <FootOrders foot={foot} name={name} />
    {foot.campDuties && <ul aria-label="Camp duties">
      {Object.entries(foot.campDuties).map(([id, duty]) => <li key={id}>{name(id)} · {duty}</li>)}
    </ul>}
    <button type="button" className="offer folio-stone" data-stone="lapis" onClick={() => EventBus.emitEvent('soma-foot-command', {
      type: 'order', recipient: { type: 'all' }, order: 'regroup'
    })}>Regroup all</button>
  </SheetPanel>;
}

export function SomaFieldwork({ soma, atCamp, habitat, onClose }: Pick<Props, 'soma' | 'atCamp'> & {
  habitat: boolean; onClose: () => void;
}) {
  const { west, east, permitted, collected } = soma.fieldwork;
  const collectBlocked = !permitted ? 'Read Ila’s permission at Base Camp.'
    : !west || !east ? 'Record the western and eastern habitats first.'
      : soma.trip?.camp ? 'Pack the foothill camp first.' : null;
  return <MenuSheet compact seal="rhino" title="Soma fieldwork" onClose={onClose}>
    {habitat && <Artwork sources={[plateFor('soma')]} className="soma-botanical-plate" alt="Botanical study of Soma’s jointed stems and red cone" />}
    <ul><li>Western shelf · {west ? 'Recorded' : 'To observe'}</li>
      <li>Eastern shade · {east ? 'Recorded' : 'To observe'}</li></ul>
    {atCamp && <details>
      <summary>Ask about the trails</summary>
      {!west && <p>{WEST_TRAIL_CLUE}</p>}
      {!east && <p>{EAST_TRAIL_CLUE}</p>}
      <p>{SCAR_CLUE}</p>
    </details>}
    {collected && <p>Keep the stalk sealed. Take the passenger train back to The Rail-Head.</p>}
    {atCamp && soma.text?.permission && !permitted && <>
      <p>{soma.text.permission}</p>
      <button type="button" className="offer folio-stone" data-stone="lapis" onClick={soma.acknowledgePermission}>Acknowledge permission</button>
    </>}
    {habitat && (collected ? <p>One specimen has already been taken.</p> : <TileActions stone="lapis" label="Specimen" actions={[{
      id: 'soma-collect', label: 'Collect one stalk', mark: null, blocked: collectBlocked, onDo: soma.collectSpecimen
    }]} />)}
  </MenuSheet>;
}

export function SomaCampActivities({ soma, foot, onClose }: Pick<Props, 'soma' | 'foot'> & {
  onClose: () => void;
}) {
  const trip = soma.trip;
  if (!trip?.camp) return null;
  const regroup = foot?.regrouped ? null : 'Bring the party together first.';
  const activity = (id: SomaCampAction, label: string, blocked = regroup): TileAction => ({
    id: `soma-camp-${id}`, label, mark: null, blocked, onDo: () => {
      onClose();
      soma.campAction(id);
    }
  });
  return <MenuSheet compact title="Camp activities" onClose={onClose}>
    {trip.camp.ate && <p>Communal meal completed.</p>}
    <TileActions stone="lapis" label="Camp" actions={[
      ...(!trip.camp.ate ? [activity('meal', 'Communal meal', regroup)] : []),
      activity('short-rest', 'Short rest'), activity('overnight', 'Rest until dawn'), activity('pack', 'Pack camp')
    ]} />
  </MenuSheet>;
}

export function SomaExpeditionPanel(props: Props) {
  const { soma, foot } = props;
  if (soma.leg || soma.trip?.card === 'arrival') return <NarratedTransfer key={soma.trip?.revision} soma={soma} />;
  const trip = soma.trip;
  if (foot?.recovery && trip?.phase === 'arrived') return <Modal open label="Recover the foot party" onClose={() => {}}>
    <section className="diary expedition-prep soma-preparation folio folio-ledger notebook-settings" data-paper="ruled">
      <LedgerHeading seal="rhino">Recover the foot party</LedgerHeading>
      <p>The saved positions are no longer reachable. Regroup at Base Camp to continue with your discoveries.</p>
      <button type="button" className="offer folio-stone" data-stone="lapis" onClick={() => EventBus.emitEvent('soma-foot-command', { type: 'recover' })}>Regroup at Base Camp</button>
    </section>
  </Modal>;
  if (!trip || !soma.open || trip.phase !== 'recovery') return null;
  return <MenuSheet title="Recover journey" onClose={soma.postpone}>
    <p>Resume at The Rail-Head. Earlier observations will be kept.</p>
    <button type="button" className="offer" onClick={soma.cancel}>Resume here</button>
  </MenuSheet>;
}
