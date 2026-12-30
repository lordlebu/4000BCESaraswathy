import { assessment, nextTask, prepareAscent, type Commission } from '../content/meruCommission';
import { partyMembers, type ExpeditionParty } from '../content/expeditionParty';
import { count, type Satchel } from '../content/satchel';
import { ascentSites } from '../world/ascentGround';
import { MenuSheet } from './MenuSheet';

export default function CommissionSheet({ trip, party, pack, rungs, onClose, form, choose }: {
  trip?: Commission; party?: ExpeditionParty; pack: Satchel; rungs: Record<string,number>;
  onClose: () => void; form: () => void; choose: (id: string) => void;
}) {
  if (!trip) return <MenuSheet className="commission-sheet" title="Narmada University · Second commission" onClose={onClose}>
    <p>Has true Soma survived above the foothills? Record the rock, the water and the terms of the watch.
      Leave the Scar alone. Follow the woodland passage here and bring the whole party back to report.</p>
    {party ? <>
      <p>{partyMembers(party).map(m => m.id + ' · ' + m.duty).join(' / ')}</p>
      <p>Prepared meals {count(pack,'item_prepared_food')} / {partyMembers(party).length} · Water skins {count(pack,'item_water_skin')} / 1</p>
      <button className="offer folio-stone" disabled={!prepareAscent(party, pack)} onClick={() => choose('depart')}>
        Issue one meal each and enter the woodland</button>
    </> : <button className="offer folio-stone" onClick={form}>Form the party with Mithra</button>}
  </MenuSheet>;
  const a = assessment(trip.log), step = nextTask(trip.log)!;
  const { x, y } = trip.at;
  const here = step.at.x === x && step.at.y === y;
  const direction = [step.at.y < y ? 'north' : step.at.y > y ? 'south' : '',
    step.at.x < x ? 'west' : step.at.x > x ? 'east' : ''].join(' ');
  return <MenuSheet className="commission-sheet" title={step.title} onClose={onClose}>
    <p>{a.failed ? 'Retreat under escort' : a.returning ? 'Descent' : 'Ascent'} · Cold exposure {a.exposure} / 2
      {a.gift && ' · Sealed gift in custody'}</p>
    {here ? <>
      <p>{step.prose}</p>
      {step.lesson && (rungs['discovery_meru_' + step.lesson] ?? -1) < 0 ?
        <p>Close this page and speak to the custodian here first.</p> :
        Object.entries(step.choices).map(([id, label]) =>
          <button className="offer folio-stone" key={id} onClick={() => choose(id)}>{label}</button>)}
    </> : <p>Follow the trail {direction} towards the {step.site.replace('_',' ')}. Open the commission there.</p>}
    {x === ascentSites.woodland.x && y === ascentSites.woodland.y ?
      <button className="offer folio-stone" onClick={() => choose('return')}>
        {a.returning ? 'Return to Base Camp, recover and file the report' : 'Withdraw and report at Base Camp'}</button> :
      !a.returning && <p>To withdraw, retrace the path south to the woodland entrance.</p>}
  </MenuSheet>;
}
