import { available } from '../content/provisions';
import { EXPEDITION_DUTIES, type ExpeditionParty, type ExpeditionChange, type ExpeditionDuty } from '../content/expeditionParty';
import { count, type Satchel } from '../content/satchel';

export function TravelParty({ party, update, capacity, caravan, satchel, locked }: {
  party?: ExpeditionParty; update: (change: ExpeditionChange) => boolean; capacity: number;
  caravan: boolean; satchel: Satchel; locked: boolean;
}) {
  const members = party ? 2 + party.recruits.length : caravan ? 2 : 1;
  return <details>
    <summary>{members} of {capacity} places · Party and provisions</summary>
    <p>In the satchel · Meals {available(satchel, 'item_prepared_food')} · Water skins {count(satchel, 'item_water_skin')} · Mats {count(satchel, 'item_reed_mat')}</p>
    {!party && <p>{caravan ? 'Varuna and Mithra will travel together.' : 'Travelling alone.'}</p>}
    {!party && !locked && capacity >= 2 &&
      <button type="button" className="offer" onClick={() => update({ type: 'form' })}>Gather Varuna and Mithra</button>}
    {party && ([{ id: 'varuna', name: 'Varuna', duty: party.duties.varuna },
      { id: 'mithra', name: 'Mithra', duty: party.duties.mithra },
      ...party.recruits.map((r, i) => ({ ...r, name: 'Companion ' + (i + 1) }))] as const).map(m =>
      <p key={m.id}><label>{m.name} <select value={m.duty} disabled={locked}
        onChange={e => update({ type: 'assign', id: m.id, duty: e.target.value as ExpeditionDuty })}>
        {Object.entries(EXPEDITION_DUTIES).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label></p>)}
  </details>;
}
