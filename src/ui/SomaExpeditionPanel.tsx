import { useState } from 'react';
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
import './expedition.css';

type Props = {
  soma: ReturnType<typeof useSomaExpedition>;
  satchel: Satchel;
  party?: ExpeditionParty;
  seed: string;
  character: string;
};

function NarratedTransfer({ soma }: Pick<Props, 'soma'>) {
  const [card, setCard] = useState(0);
  const outbound = soma.trip?.phase === 'outbound';
  const cards = outbound ? soma.text?.outbound : soma.text?.inbound;
  return <Modal open label="Soma expedition journey" onClose={soma.loading ? () => {} : soma.cancelLeg}>
    <section className="opening journey" data-card={['depart', 'road', 'arrive'][card]}>
      <h2>{soma.leg?.from.name} to {soma.leg?.to.name}</h2>
      <p>{cards?.[card] ?? 'The party prepares to cross between Aravali and Mount Meru.'}</p>
      {soma.error && <p role="alert">{soma.error}</p>}
      {soma.loading ? <p role="status">Arriving…</p> :
        <JourneyCardControls at={card} count={3} onSkip={soma.travel}
          onNext={card === 2 || soma.error ? soma.travel : () => setCard(card + 1)}
          nextLabel={soma.error ? 'Retry arrival' : card === 2 ? 'Arrive' : 'Continue'} />}
      {!soma.loading && <button type="button" className="offer" onClick={soma.cancelLeg}>Go back</button>}
    </section>
  </Modal>;
}

export function SomaExpeditionPanel(props: Props) {
  const { soma, party, seed, satchel, character } = props;
  if (soma.leg) return <NarratedTransfer key={soma.trip?.revision} soma={soma} />;
  const trip = soma.trip;
  if (!trip || !soma.open) return null;
  const preparing = trip.phase === 'preparing';
  const ready = Boolean(somaReady(trip, party ? 2 + party.recruits.length : 0));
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
          : 'The party is based here while you explore. Your companions stay at Base Camp.'}</p>
        {party && <ul aria-label="Expedition members">
          {EXPEDITION_WALKERS.map(id => <li key={id}>{characterFor(id).name} · {EXPEDITION_DUTIES[party.duties[id]]}</li>)}
          {party.recruits.map(recruit => <li key={recruit.id}>
            {trainees.find(({ profile }) => profile.key === recruit.id)?.actor.name ?? 'Harappa trainee'} · {EXPEDITION_DUTIES[recruit.duty]}
          </li>)}
        </ul>}
        <table className="expedition-cargo">
          <thead><tr><th scope="col">Supplies</th><th scope="col">Satchel</th><th scope="col">Committed</th></tr></thead>
          <tbody>{somaPreparation.supplies.map(({ id, label }) => <tr key={id}>
            <th scope="row">{label}</th><td>{count(satchel, id)}</td>
            <td data-testid={id}>{count(trip.cargo, id)}{preparing && (needs[id] ? ` / ${needs[id]}` : ' · optional')}
              {preparing && <div className="archery-actions">
                <button type="button" className="offer" aria-label={`Commit ${label.toLowerCase()}`} disabled={!count(satchel, id)}
                  onClick={() => soma.cargo(id, 1)}>Commit</button>
                <button type="button" className="offer" aria-label={`Uncommit ${label.toLowerCase()}`} disabled={!count(trip.cargo, id)}
                  onClick={() => soma.cargo(id, -1)}>Remove</button>
              </div>}
            </td>
          </tr>)}</tbody>
        </table>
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
        </> : <button type="button" className="offer" onClick={soma.confirm}>Confirm return to The Rail-Head</button>}
      </>}
      {soma.error && <p role="alert">{soma.error}</p>}
      <button type="button" className="offer" onClick={soma.postpone}>{preparing ? 'Postpone' : 'Close'}</button>
    </section>
  </Modal>;
}
