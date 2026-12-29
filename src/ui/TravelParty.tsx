import { characterFor } from '../game/characters';
import { useMemo } from 'react';
import { rangePeople } from '../content/archeryPeople';
import { available } from '../content/provisions';
import { partyMembers, partySize, EXPEDITION_TRAINEES, EXPEDITION_DUTIES, type ExpeditionParty, type ExpeditionChange, type ExpeditionDuty } from '../content/expeditionParty';
import { count, type Satchel } from '../content/satchel';

export function memberName(id: string, trainees: ReturnType<typeof rangePeople>) {
  if (id === 'varuna' || id === 'mithra') return characterFor(id).name;
  const profile = trainees.find(person => person.profile.key === id);
  if (profile) return profile.actor.name;
  const slot = EXPEDITION_TRAINEES.findIndex(person => person.id === id);
  return slot < 0 ? 'Unknown member' : 'Harappa trainee ' + (slot + 1);
}

export function ExpeditionMembers({ party, trainees }: {
  party: ExpeditionParty; trainees: ReturnType<typeof rangePeople>;
}) {
  return <ul aria-label="Expedition members">
    {partyMembers(party).map(({ id, duty }) => <li key={id}>
      {memberName(id, trainees)} · {EXPEDITION_DUTIES[duty]}
    </li>)}
  </ul>;
}

export function TravelParty({ seed, party, update, capacity, caravan, satchel, locked }: {
  seed: string; party?: ExpeditionParty; update: (change: ExpeditionChange) => boolean; capacity: number;
  caravan: boolean; satchel: Satchel; locked: boolean;
}) {
  const recruited = !!party?.recruits.length;
  const trainees = useMemo(() => recruited ? rangePeople(seed) : [], [seed, recruited]);
  const members = party ? partySize(party) : caravan ? 2 : 1;
  return <details>
    <summary>{members} of {capacity} places · Party and provisions</summary>
    <p>In the satchel · Meals {available(satchel, 'item_prepared_food')} · Water skins {count(satchel, 'item_water_skin')} · Mats {count(satchel, 'item_reed_mat')}</p>
    {!party && <p>{caravan ? 'Varuna and Mithra will travel together.' : 'Travelling alone.'}</p>}
    {!party && !locked && capacity >= 2 &&
      <button type="button" className="offer" onClick={() => update({ type: 'form' })}>Gather Varuna and Mithra</button>}
    {party && partyMembers(party).map((m) =>
      <p key={m.id}><label>{memberName(m.id, trainees)} <select value={m.duty} disabled={locked}
        onChange={e => update({ type: 'assign', id: m.id, duty: e.target.value as ExpeditionDuty })}>
        {Object.entries(EXPEDITION_DUTIES).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label></p>)}
  </details>;
}
