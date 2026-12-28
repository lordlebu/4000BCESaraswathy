import { characterFor } from '../game/characters';
import type { rangePeople } from '../content/archeryPeople';
import { available } from '../content/provisions';
import { partyMembers, partySize, EXPEDITION_WALKERS, EXPEDITION_DUTIES, type ExpeditionParty, type ExpeditionChange, type ExpeditionDuty } from '../content/expeditionParty';
import { count, type Satchel } from '../content/satchel';

export function ExpeditionMembers({ party, trainees, missingName }: {
  party: ExpeditionParty; trainees: ReturnType<typeof rangePeople>; missingName?: string;
}) {
  return <ul aria-label="Expedition members">
    {partyMembers(party).map(({ id, duty }) => <li key={id}>
      {id === 'varuna' || id === 'mithra' ? characterFor(id).name :
        trainees.find(person => person.profile.key === id)?.actor.name ?? missingName} · {EXPEDITION_DUTIES[duty]}
    </li>)}
  </ul>;
}

export function TravelParty({ party, update, capacity, caravan, satchel, locked }: {
  party?: ExpeditionParty; update: (change: ExpeditionChange) => boolean; capacity: number;
  caravan: boolean; satchel: Satchel; locked: boolean;
}) {
  const members = party ? partySize(party) : caravan ? 2 : 1;
  return <details>
    <summary>{members} of {capacity} places · Party and provisions</summary>
    <p>In the satchel · Meals {available(satchel, 'item_prepared_food')} · Water skins {count(satchel, 'item_water_skin')} · Mats {count(satchel, 'item_reed_mat')}</p>
    {!party && <p>{caravan ? 'Varuna and Mithra will travel together.' : 'Travelling alone.'}</p>}
    {!party && !locked && capacity >= 2 &&
      <button type="button" className="offer" onClick={() => update({ type: 'form' })}>Gather Varuna and Mithra</button>}
    {party && partyMembers(party).map((m, i) =>
      <p key={m.id}><label>{m.id === 'varuna' ? 'Varuna' : m.id === 'mithra' ? 'Mithra' :
        'Companion ' + (i - EXPEDITION_WALKERS.length + 1)} <select value={m.duty} disabled={locked}
        onChange={e => update({ type: 'assign', id: m.id, duty: e.target.value as ExpeditionDuty })}>
        {Object.entries(EXPEDITION_DUTIES).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label></p>)}
  </details>;
}
