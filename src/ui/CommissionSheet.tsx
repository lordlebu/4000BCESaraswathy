import { MeruPainting } from './MeruPainting';
import { assessment, nextTask, type Commission } from '../content/meruCommission';
import { EXPEDITION_DUTIES, partyMembers, type ExpeditionParty } from '../content/expeditionParty';
import { ascentSites } from '../world/ascentGround';
import { MenuSheet } from './MenuSheet';

export default function CommissionSheet({ trip, party, rungs, onClose, form, choose }: {
  trip?: Commission; party?: ExpeditionParty; rungs: Record<string,number>;
  onClose: () => void; form: () => void; choose: (id: string) => void;
}) {
  if (!trip) return <MenuSheet className="commission-sheet" title="Narmada University · Second commission" onClose={onClose}>
    <MeruPainting scene="entrance" />
    <p>Has true Soma survived above the foothills? Record the rock, the water and the terms of the watch.
      Leave the Scar alone. Follow the woodland passage here and bring the whole party back to report.</p>
    {party ? <>
      <p>{partyMembers(party).map(m => m.id + ' · ' + EXPEDITION_DUTIES[m.duty]).join(' / ')}</p>
      <button className="offer folio-stone" onClick={() => choose('accept')}>
        Accept and stay at Base Camp</button>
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
      <MeruPainting scene={({
        woodland: 'entrance', halt: 'crossing', alpine: 'shelter', ridge: 'ridge',
        high_cave: 'cave', threshold: 'mist', lake: 'lake', terrace: 'marici'
      } as const)[step.site]} />
      <p>{step.prose}</p>
      {step.lesson && (rungs['discovery_meru_' + step.lesson] ?? -1) < 0 ?
        <p>Close this page and speak to the custodian here first.</p> :
        Object.entries(step.choices).map(([id, label]) =>
          <button className="offer folio-stone" key={id} onClick={() => choose(id)}>{label}</button>)}
    </> : <p>Follow the trail {direction} towards the {step.site.replace('_',' ')}. Look for the landmark there.</p>}
    {x === ascentSites.woodland.x && y === ascentSites.woodland.y ?
      <button className="offer folio-stone" onClick={() => choose('return')}>
        {a.returning ? 'Return through the woodland passage' : 'Withdraw through the woodland passage'}</button> :
      !a.returning && <p>To withdraw, retrace the path south to the woodland entrance.</p>}
  </MenuSheet>;
}
