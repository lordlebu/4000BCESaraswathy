import { mealShortfall } from '../content/expeditionCamp';
import { useEffect, useState } from 'react';
import { somaOrders, type SomaFootView, type SomaOrder } from '../content/somaFoot';
import { EventBus } from '../game/EventBus';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import { EXPEDITION_DUTIES, EXPEDITION_WALKERS, type ExpeditionParty } from '../content/expeditionParty';
import { requiredCargo } from '../content/expedition';
import { somaPreparation, somaReady } from '../content/somaTransactions';
import { rangePeople } from '../content/archeryPeople';
import { count, type Satchel } from '../content/satchel';
import { characterFor } from '../game/characters';
import type { useSomaExpedition } from './useSomaExpedition';
import { Modal } from './Modal';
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
  habitat: boolean;
  openOrders: () => void;
};

function NarratedTransfer({ soma }: Pick<Props, 'soma'>) {
  const [card, setCard] = useState(0);
  const outbound = soma.trip?.phase === 'outbound';
  const cards = outbound ? soma.text?.outbound : soma.text?.inbound;
  return <Modal open label="Soma expedition journey" onClose={soma.loading ? () => {} : soma.cancelLeg}>
    <section className="opening journey" data-card={['depart', 'road', 'arrive'][card]}>
      <h2>{soma.leg?.from.name} to {soma.leg?.to.name}</h2>
      <p>{!outbound && card === 2 && soma.returningWithSpecimen ? 'The Rail-Head comes into view. The field notes and specimen are ready for Ila.'
        : cards?.[card] ?? 'The party prepares to cross between Aravali and Mount Meru.'}</p>
      {soma.error && <p role="alert">{soma.error}</p>}
      {soma.loading ? <p role="status">Arriving…</p> :
        <JourneyCardControls at={card} count={3} onSkip={soma.travel}
          onNext={card === 2 || soma.error ? soma.travel : () => setCard(card + 1)}
          nextLabel={soma.error ? 'Retry arrival' : card === 2 ? 'Arrive' : 'Continue'} />}
      {!soma.loading && <button type="button" className="offer" onClick={soma.cancelLeg}>Go back</button>}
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
      <button type="button" className="offer" onClick={() => EventBus.emitEvent('soma-foot-command', {
        type: 'control', actor: foot.state.controller === 'varuna' ? 'mithra' : 'varuna'
      })}>Control {foot.state.controller === 'varuna' ? 'Mithra' : 'Varuna'}</button>
      <label>Order recipient <select aria-label="Order recipient" value={recipient ? selected : ''} onChange={event => select(event.target.value)}>
        <option value="">Choose companion</option><option value="all">All companions</option>
        {names.map(id => <option key={id} value={id}>{name(id)}</option>)}
      </select></label>
      <label>Order <select aria-label="Order" value="" disabled={!recipient} onChange={event => sendOrder(event.target.value as SomaOrder)}>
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
  const name = (id: string) => trainees.find(({ profile }) => profile.key === id)?.actor.name ?? characterFor(id).name;
  return <Modal open label="Party orders" onClose={onClose}>
    <section className="diary expedition-prep soma-preparation soma-quick-orders">
      <h2>Party orders</h2>
      <FootOrders foot={foot} name={name} />
      <div className="archery-actions">
        <button type="button" className="offer" onClick={() => EventBus.emitEvent('soma-foot-command', {
          type: 'order', recipient: { type: 'all' }, order: 'regroup'
        })}>Regroup all</button>
        <button type="button" className="offer" onClick={onClose}>Close</button>
      </div>
    </section>
  </Modal>;
}

export function SomaExpeditionPanel(props: Props) {
  const { soma, party, seed, satchel, character, foot, atCamp, habitat } = props;
  if (soma.leg) return <NarratedTransfer key={soma.trip?.revision} soma={soma} />;
  const trip = soma.trip;
  if (foot?.recovery && trip?.phase === 'arrived') return <Modal open label="Recover the foot party" onClose={() => {}}>
    <section className="diary expedition-prep soma-preparation">
      <h2>Recover the foot party</h2>
      <p>The saved positions are no longer reachable. Regroup at Base Camp to continue with your supplies and discoveries.</p>
      <button type="button" className="offer" onClick={() => EventBus.emitEvent('soma-foot-command', { type: 'recover' })}>Regroup at Base Camp</button>
    </section>
  </Modal>;
  if (!trip || !soma.open) return null;
  const preparing = trip.phase === 'preparing';
  const ready = Boolean(somaReady(trip, party ? 2 + party.recruits.length : 0));
  const total = 2 + (party?.recruits.length ?? 0);
  const camp = trip.camp;
  const atSite = !!foot?.campSite && (!camp || foot.campSite === camp.siteId);
  const shortage = mealShortfall(trip, total);
  const needs = requiredCargo(somaPreparation, 2 + (party?.recruits.length ?? 0));
  const trainees = party?.recruits.length ? rangePeople(seed) : [];
  return <Modal open label="The Soma Expedition" onClose={soma.postpone}>
    <section className="diary expedition-prep soma-preparation">
      <h2>The Soma Expedition</h2>
      {trip.phase === 'recovery' ? <>
        <p>The saved expedition needs recovery. Reclaim the remaining supplies at The Rail-Head.</p>
        <button type="button" className="offer" onClick={soma.cancel}>Reclaim supplies</button>
      </> : <>
        <p>{SOMA_EXPEDITION.origin.name} to {SOMA_EXPEDITION.destination.name} · on foot · {somaPreparation.transfer.hours / 24} in-game days each way</p>
        <p>{preparing ? somaPreparation.objective.instruction
          : 'The party can follow, hold, regroup or withdraw to Base Camp.'}</p>
        {party && <ul aria-label="Expedition members">
          {EXPEDITION_WALKERS.map(id => <li key={id}>{characterFor(id).name} · {EXPEDITION_DUTIES[party.duties[id]]}</li>)}
          {party.recruits.map(recruit => <li key={recruit.id}>
            {trainees.find(({ profile }) => profile.key === recruit.id)?.actor.name ?? 'Harappa trainee'} · {EXPEDITION_DUTIES[recruit.duty]}
          </li>)}
        </ul>}
        {!preparing && foot && <button type="button" className="offer" onClick={props.openOrders}>Party orders</button>}
        {!preparing && (atCamp || habitat) && <section aria-label="Soma observations">
          <h3>Field notes</h3>
          {habitat && <Artwork sources={[plateFor('soma')]} className="soma-botanical-plate" alt="Botanical study of Soma’s jointed stems and red cone" />}
          <ul><li>Western shelf · {soma.fieldwork.west ? 'Recorded' : 'To observe'}</li>
            <li>Eastern shade · {soma.fieldwork.east ? 'Recorded' : 'To observe'}</li></ul>
          {atCamp && soma.text?.permission && !soma.fieldwork.permitted && <>
            <p>{soma.text.permission}</p>
            <button type="button" className="offer" onClick={soma.acknowledgePermission}>Acknowledge permission</button>
          </>}
          {habitat && (soma.fieldwork.collected ? <p>One specimen has already been taken.</p> : <>
            {!soma.fieldwork.permitted && <p>Read Ila’s permission at Base Camp.</p>}
            <button type="button" className="offer"
              disabled={!soma.fieldwork.west || !soma.fieldwork.east || !soma.fieldwork.permitted || Boolean(camp)}
              onClick={soma.collectSpecimen}>Collect one stalk</button>
          </>)}
        </section>}
        <table className="expedition-cargo">
          <thead><tr><th scope="col">Supplies</th><th scope="col">Satchel</th><th scope="col">Committed</th></tr></thead>
          <tbody>{somaPreparation.supplies.map(({ id, label }) => <tr key={id}>
            <th scope="row">{label}</th><td>{count(satchel, id)}</td>
            <td data-testid={id}>{count(trip.cargo, id)}{preparing && (needs[id] ? ` / ${needs[id]}` : ' · optional')}
              {(preparing || atCamp && !camp) && <div className="archery-actions">
                <button type="button" className="offer" aria-label={`Commit ${label.toLowerCase()}`} disabled={!count(satchel, id)}
                  onClick={() => soma.cargo(id, 1)}>Commit</button>
                <button type="button" className="offer" aria-label={`Uncommit ${label.toLowerCase()}`} disabled={!count(trip.cargo, id)}
                  onClick={() => soma.cargo(id, -1)}>Remove</button>
              </div>}
            </td>
          </tr>)}</tbody>
        </table>
        {!preparing && (atSite || camp) && <section aria-label="Foot camp">
          <h3>Foot camp</h3>
          {camp && <p role="status">{camp.activity === 'meal' ? 'Sharing a meal' : camp.activity ? 'Resting' :
            camp.stage === 'established' ? 'Camp ready' : camp.stage === 'packing' ? 'Packing camp' : 'Setting up camp'}</p>}
          {foot?.campDuties && Object.keys(foot.campDuties).length > 0 && <ul>
            {Object.entries(foot.campDuties).map(([id, duty]) => <li key={id}>
              {trainees.find(({ profile }) => profile.key === id)?.actor.name ?? characterFor(id).name} · {duty}
            </li>)}
          </ul>}
          <div className="archery-actions">
            {!camp && <button type="button" className="offer" disabled={!foot?.regrouped}
              onClick={() => soma.campAction('pitch')}>Pitch camp</button>}
            {camp && (camp.stage !== 'established' || camp.activity) && <button type="button" className="offer"
              onClick={() => soma.campAction('cancel')}>Cancel unfinished activity</button>}
            {atSite && camp?.stage === 'established' && !camp.activity && <>
              {camp.ate ? <p>Communal meal completed.</p> : <button type="button" className="offer"
                disabled={shortage > 0 || !foot?.regrouped} onClick={() => soma.campAction('meal')}>Communal meal</button>}
              {!camp.ate && shortage > 0 && <p>{shortage} more prepared meals needed.</p>}
              <button type="button" className="offer" disabled={!foot?.regrouped} onClick={() => soma.campAction('short-rest')}>Short rest</button>
              <button type="button" className="offer" disabled={!foot?.regrouped} onClick={() => soma.campAction('overnight')}>Rest until dawn</button>
              <button type="button" className="offer" disabled={!foot?.regrouped} onClick={() => soma.campAction('pack')}>Pack camp</button>
            </>}
          </div>
        </section>}
        {preparing ? <>
          {!trip.issued && <button type="button" className="offer" onClick={soma.issue}>Issue starter supplies</button>}
          <p role="status">{ready ? 'The party is ready to depart.'
            : 'Commit food for everyone and a water skin. Check the Workshop or a hearth for ways to prepare supplies.'}</p>
          {character !== 'varuna' && character !== 'mithra' &&
            <p>You’ll guide Varuna in Meru. You’ll return to {characterFor(character).name} at The Rail-Head.</p>}
          <div className="archery-actions">
            <button type="button" className="offer" disabled={!ready} onClick={soma.confirm}>Confirm departure</button>
            <button type="button" className="offer" onClick={soma.cancel}>Cancel preparation</button>
          </div>
        </> : atCamp && <button type="button" className="offer" disabled={!foot?.regrouped || Boolean(camp)} onClick={soma.confirm}>Confirm return to The Rail-Head</button>}
      </>}
      {soma.error && <p role="alert">{soma.error}</p>}
      <button type="button" className="offer" onClick={soma.postpone}>{preparing ? 'Postpone' : 'Close'}</button>
    </section>
  </Modal>;
}
