import { Ornament } from './Ornament';
import { ConversationWindow } from './ConversationWindow';
import { NarrativePaper } from './NarrativePaper';
import { useEffect, useMemo, useRef, useState } from 'react';
import { rangePeople } from '../content/archeryPeople';
import {
  EXPEDITION_DUTIES, EXPEDITION_TRAINEES, EXPEDITION_WALKERS,
  type ExpeditionChange, type ExpeditionDuty, type ExpeditionMemberId, type ExpeditionParty
} from '../content/expeditionParty';
import type { NpcLook } from '../content/looks';
import { characterFor, SHARED_FRAME } from '../game/characters';
import { EventBus } from '../game/EventBus';
import type { ActorView, CompanionPositionOrder, ExpeditionRecipient, RangeView } from '../world/archery';
import { Artwork } from './Artwork';
import { Dialogue } from './Dialogue';
import { strangerFaceBinding } from './StrangerFace';
import { bindingCandidates } from './visualBinding';

export interface ExpeditionRosterProps {
  view: RangeView;
  seed: string;
  party: ExpeditionParty | undefined;
  updateParty: (change: ExpeditionChange, look?: NpcLook) => boolean;
  onClose: () => void;
  onStartConversation?: () => void;
  prepareExpedition?: () => void;
}

const positionOrders = [
  ['follow', 'Follow'], ['hold', 'Hold'], ['regroup', 'Regroup'], ['withdraw', 'Withdraw']
] as const satisfies readonly (readonly [CompanionPositionOrder, string])[];

function MemberFace({ actor }: { actor: ActorView }) {
  if (actor.portraitId) {
    return <Artwork sources={bindingCandidates(strangerFaceBinding(actor.portraitId))} width={36} height={36} alt="" />;
  }
  return <span aria-hidden="true" className="expedition-walker-face" style={{
    width: SHARED_FRAME.width, height: SHARED_FRAME.height, backgroundImage: `url("${characterFor(actor.id).url}")`
  }} />;
}

export function ExpeditionRoster({ view, seed, party, updateParty, onClose, prepareExpedition, onStartConversation }: ExpeditionRosterProps) {
  const people = useMemo(() => rangePeople(seed), [seed]);
  const [contactId, setContactId] = useState<ExpeditionMemberId | null>(null);
  const [choicesVisible, setChoicesVisible] = useState(false);
  const [recipient, setRecipient] = useState<ExpeditionRecipient | null>(null);
  const [reply, setReply] = useState('');
  const roster = useRef<HTMLElement>(null);
  const lastContact = useRef<ExpeditionMemberId | null>(null);
  useEffect(() => {
    if (!contactId && lastContact.current) {
      roster.current?.querySelector<HTMLButtonElement>(`[data-contact="${lastContact.current}"]`)?.focus();
    }
    lastContact.current = contactId;
  }, [contactId]);
  const actors = new Map(view.actors.map(actor => [actor.id, actor]));
  const walkers = EXPEDITION_WALKERS.flatMap(id => {
    const actor = actors.get(id);
    return actor ? [{ id, actor, duty: party?.duties[id] }] : [];
  });
  const trainees = EXPEDITION_TRAINEES.flatMap(({ id, actorId }) => {
    const actor = actors.get(actorId);
    const person = people.find(({ profile }) => profile.key === id);
    const duty = party?.recruits.find(recruit => recruit.id === id)?.duty;
    return actor && person ? [{ id, actor, person, duty }] : [];
  });
  const members = [...walkers, ...trainees].flatMap(member =>
    member.duty ? [{ ...member, duty: member.duty }] : []
  );
  const companions = members.filter(({ actor }) => actor.id !== view.controlledId);
  if (recipient?.type === 'individual' && !companions.some(({ actor }) => actor.id === recipient.actorId)) {
    setRecipient(null);
  }
  const contact = [...walkers, ...trainees].find(({ id }) => id === contactId);
  const trainee = trainees.find(({ id }) => id === contactId);

  const openConversation = (id: ExpeditionMemberId) => {
    onStartConversation?.();
    setChoicesVisible(false);
    setReply('');
    setContactId(id);
  };
  const closeConversation = () => setContactId(null);

  return (
    <section ref={roster} className="expedition-roster folio folio-ledger notebook-settings" data-paper="ruled" aria-labelledby="expedition-heading" onKeyDown={event => {
      if (event.key !== 'Escape' || contact) return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }}>
      <header className="archery-actions expedition-heading">
        <h2 id="expedition-heading">Expedition party</h2>
        <button type="button" className="folio-stone" data-stone="slate" onClick={onClose} autoFocus>Close party</button>
      </header>
      {!party ? (
        <>
          <p>Assemble with Varuna and Mithra. Two Harappa trainees are available to invite.</p>
          <button type="button" className="folio-stone" data-stone="lapis" onClick={() => updateParty({ type: 'form' })}>Form expedition party</button>
        </>
      ) : (
        <>
          <ul className="expedition-members" aria-label="Party members">
            {members.map(({ id, actor, duty }) => (
              <li key={id} className="expedition-member" aria-label={actor.name}>
                <MemberFace actor={actor} />
                <div>
                  <button type="button" className="folio-stone" data-contact={id} aria-label={`Talk with ${actor.name}`} onClick={() => openConversation(id)}>{actor.name}</button>
                  <p>{EXPEDITION_DUTIES[duty]} · {actor.id === view.controlledId ? 'In control' : actor.status}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="archery-actions" role="group" aria-label="Expedition orders">
            <select className="folio-stone" data-stone="soapstone" aria-label="Order recipient" value={recipient?.type === 'all' ? 'all' : recipient?.actorId ?? ''}
              onChange={event => {
                const actorId = event.currentTarget.value;
                setRecipient(actorId === 'all' ? { type: 'all' } : actorId ? { type: 'individual', actorId } : null);
              }}>
              <option value="">Choose recipient</option>
              <option value="all">All companions</option>
              {companions.map(({ id, actor }) => <option key={id} value={actor.id}>{actor.name}</option>)}
            </select>
            <select className="folio-stone" data-stone="soapstone" aria-label="Expedition position order" value="" disabled={!recipient} onChange={event => {
              const next = positionOrders.find(([order]) => order === event.currentTarget.value);
              if (next && recipient) EventBus.emitEvent('archery-command', { type: 'expedition-order', order: next[0], recipient });
            }}>
              <option value="">Position order</option>
              {positionOrders.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
          {prepareExpedition && <button type="button" className="folio-stone" data-stone="sandstone" onClick={prepareExpedition}>Prepare expedition</button>}
          {trainees.some(({ duty }) => !duty) && (
            <div className="archery-actions" role="group" aria-label="Available to invite">
              <span>Available to invite</span>
              {trainees.filter(({ duty }) => !duty).map(({ id, actor }) => (
                <button key={id} type="button" className="folio-stone" data-contact={id} aria-label={`Talk with ${actor.name}`} onClick={() => openConversation(id)}>{actor.name}</button>
              ))}
            </div>
          )}
        </>
      )}
      {contact && (
        <ConversationWindow label={contact.actor.name} onClose={closeConversation}>
          <section className="activity-card"><NarrativePaper>
          <div className="expedition-member">
            <MemberFace actor={contact.actor} />
            <strong><Ornament kind="bull" />{contact.actor.name}</strong>
            <button type="button" className="folio-stone" data-stone="slate" onClick={closeConversation}>Back to roster</button>
          </div>
          <Dialogue key={contact.id} beats={[
            contact.duty ? 'What shall I do for the expedition?' : 'I have time between rounds. Did you want a hand with the expedition?'
          ]} doneLabel={null} keepOnLeave={false} onBeatDone={() => setChoicesVisible(true)} />
          {choicesVisible && (
            <div className="archery-actions">
              {contact.duty && (
                <label>Assign duty{' '}
                  <select value={contact.duty} onChange={event => {
                    const duty = event.currentTarget.value as ExpeditionDuty;
                    updateParty({ type: 'assign', id: contact.id, duty });
                    setReply(`${contact.actor.name} takes on ${EXPEDITION_DUTIES[duty].toLowerCase()}.`);
                  }}>
                    {Object.entries(EXPEDITION_DUTIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
              )}
              {trainee && (trainee.duty ? (
                <button type="button" className="folio-stone" data-stone="lapis" onClick={() => {
                  if (updateParty({ type: 'dismiss', id: trainee.id })) {
                    setReply(`${trainee.actor.name} returns to training.`);
                  }
                  closeConversation();
                }}>Part ways for now</button>
              ) : (
                <button type="button" className="folio-stone" data-stone="lapis" onClick={() => {
                  if (updateParty({ type: 'invite', id: trainee.id }, trainee.person.look)) {
                    setReply(`${trainee.actor.name} joins the expedition.`);
                  }
                  closeConversation();
                }}>Invite to expedition</button>
              ))}
            </div>
          )}
          </NarrativePaper></section>
        </ConversationWindow>
      )}
      {reply && <p role="status">{reply}</p>}
    </section>
  );
}
