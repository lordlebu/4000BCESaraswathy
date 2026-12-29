import { CargoFill } from './CargoFill';
import { ExpeditionMembers } from './TravelParty';
import { territory } from '../content/territory';
import { Provisions } from './Provisions';
import { fieldMap } from '../content/places';
import { available } from '../content/provisions';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { rangePeople } from '../content/archeryPeople';
import {
  partyFitsTransport, provisioned, requiredCargo, underway, type ActiveExpedition
} from '../content/expedition';
import { partySize, EXPEDITION_DUTIES, EXPEDITION_WALKERS, type ExpeditionParty } from '../content/expeditionParty';
import { mealShortfall } from '../content/expeditionCamp';
import { plateBinding } from './plates';
import { roadProfile, roadStory } from '../content/roadside';
import { count, type Satchel } from '../content/satchel';
import { KM_PER_TILE } from '../game/dayNight';
import { EventBus } from '../game/EventBus';
import { characterFor } from '../game/characters';
import type { ExpeditionRecipient } from '../world/encounterMovement';
import type { GroundPoint } from '../world/archeryLayout';
import type { TravelCommand, TravelView } from '../world/expeditionTravel';
import type { useExpedition } from './useExpedition';
import { resolveExpedition } from '../content/expeditionDefinitions';
import { Artwork } from './Artwork';
import { strangerFaceBinding } from './StrangerFace';
import { bindingCandidates } from './visualBinding';
import { ActionDock } from './ActionDock';
import { LedgerHeading, MenuSheet, SheetPanel } from './MenuSheet';
import type { TileAction } from './TileActions';
import './archery.css';
import { JourneyDial } from './SkyDial';
import { closure, daylightName, duration, practiceOpen } from '../game/worldTime';
import './expedition.css';

const send = (command: TravelCommand) => EventBus.emitEvent('expedition-command', command);

export function ExpeditionPreparation({ expedition, satchel, party, seed, waiting, blocked }: {
  waiting?: React.ReactNode; blocked?: boolean;
  expedition: ReturnType<typeof useExpedition>; satchel: Satchel; party?: ExpeditionParty; seed: string;
}) {
  const trip = expedition.trip!;
  const members = party ? partySize(party) : EXPEDITION_WALKERS.length;
  const trainees = useMemo(() => rangePeople(seed), [seed]);
  const resolved = resolveExpedition(trip);
  if (!resolved) return null;
  const { definition, transport } = resolved;
  const supplies = requiredCargo(definition, members);
  const fits = partyFitsTransport(members, transport);
  const ready = Boolean(party && expedition.routeUsable && fits && provisioned(definition, trip.cargo, members));
  return (
    <section className="archery-controls expedition-controls" aria-label="Expedition preparation">
      <header className="archery-header folio-compact"><h1>Prepare expedition</h1></header>
      <div className="archery-dock expedition-prep folio folio-ledger notebook-settings" data-paper="ruled">
        <LedgerHeading seal="rhino">{definition.origin.name} to {definition.destination.name}</LedgerHeading>
        {underway(trip) ? <>
          <p>The saved expedition cannot resume. Bring the party and remaining cargo back to {definition.origin.name}.</p>
          <button type="button" className="folio-stone" data-stone="lapis" onClick={expedition.recover}>Recover at {definition.origin.name}</button>
        </> : <>
          <p>{transport.name}{expedition.routeUsable &&
            ` · ${((expedition.steps ?? trip.route.length - 1) * KM_PER_TILE).toFixed(1)} km · ${duration(expedition.hours * 60)}`}</p>
          <p>{definition.objective.instruction}</p>
          {!fits && <p role="status">This transport cannot serve the current party.</p>}
          {party && <ExpeditionMembers party={party} trainees={trainees} />}
          {expedition.routeUsable ? <>
            {trip.issued && <Provisions stock={satchel} act={expedition.prepareStock} flags={expedition.flags} />}
            <table className="expedition-cargo">
              <thead><tr><th scope="col">Supplies</th><th scope="col">Satchel</th><th scope="col">Loaded / needed</th>
                <th scope="col">Transfer</th></tr></thead>
              <tbody>{definition.supplies.map(({ id, label }) => (
                <tr key={id}><th scope="row">{label}</th><td>{available(satchel, id)}</td>
                  <td data-testid={id}>{available(trip.cargo, id)} / {supplies[id]}</td>
                  <td><div className="archery-actions">
                    <button type="button" className="folio-stone" aria-label={`Load ${label.toLowerCase()}`} disabled={!available(satchel, id)}
                      onClick={() => expedition.load(id, 1)}>Load</button>
                    <button type="button" className="folio-stone" aria-label={`Unload ${label.toLowerCase()}`} disabled={!available(trip.cargo, id)}
                      onClick={() => expedition.load(id, -1)}>Unload</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
            {party && fits && !trip.issued && <button type="button" className="folio-stone" data-stone="lapis" onClick={expedition.issue}>Issue starter supplies</button>}
          </> : <p role="status">There is no clear road to {definition.destination.name} for this transport.</p>}
          <div className="archery-actions">
            <button type="button" className="folio-stone" data-stone="lapis" disabled={!ready || blocked} onClick={expedition.depart}>Depart</button>
            {party && fits && !ready && <CargoFill definition={definition} members={members} cargo={trip.cargo} satchel={satchel} fill={expedition.fill} />}
            {waiting}
            {trip.caravan && <button type="button" className="folio-stone" onClick={expedition.leaveDraft}>Gather supplies</button>}
            <button type="button" className="folio-stone" data-stone="carnelian" onClick={expedition.cancel}>Cancel preparation</button>
          </div>
        </>}
      </div>
    </section>
  );
}

const directions = [
  ['north', '↑', { x: 0, d: -1 }], ['west', '←', { x: -1, d: 0 }],
  ['south', '↓', { x: 0, d: 1 }], ['east', '→', { x: 1, d: 0 }]
] as const;
const walkKeys: Record<string, GroundPoint> = {
  KeyW: directions[0][2], ArrowUp: directions[0][2], KeyA: directions[1][2], ArrowLeft: directions[1][2],
  KeyS: directions[2][2], ArrowDown: directions[2][2], KeyD: directions[3][2], ArrowRight: directions[3][2]
};

export function ExpeditionTravelControls({ observed, observe, trip: openingTrip, view, onRecover, onArrive, minute = 360 }: { observed: boolean; observe: () => void; minute?: number; onArrive?: () => void; trip?: ActiveExpedition; view: TravelView | null; onRecover: () => void }) {
  const dock = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const held = useRef(new Map<string | number, GroundPoint>());
  const [roster, showRoster] = useState(false);
  const [campMenu, showCampMenu] = useState(false);
  const closeRoster = () => {
    showRoster(false);
    dock.current?.querySelector<HTMLButtonElement>('button[aria-controls="expedition-party"]')?.focus();
  };
  const [recipient, setRecipient] = useState<ExpeditionRecipient | null>(null);
  const companions = view?.walkers.filter(actor => actor.id !== view.controlled) ?? [];
  if (recipient?.type === 'individual' && !companions.some(actor => actor.id === recipient.actorId)) setRecipient(null);
  const publishMovement = () => {
    let x = 0, d = 0;
    for (const vector of held.current.values()) { x += vector.x; d += vector.d; }
    send({ type: 'move', vector: { x: Math.sign(x), d: Math.sign(d) } });
  };

  useLayoutEffect(() => {
    const report = () => EventBus.emitEvent('expedition-inset', {
      top: header.current?.getBoundingClientRect().bottom ?? 48,
      bottom: dock.current ? window.innerHeight - dock.current.getBoundingClientRect().top : 140
    });
    const observer = new ResizeObserver(report);
    if (dock.current) observer.observe(dock.current);
    if (header.current) observer.observe(header.current);
    window.addEventListener('resize', report);
    report();
    return () => { observer.disconnect(); window.removeEventListener('resize', report); };
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const vector = walkKeys[event.code];
      if (!vector || event.target instanceof HTMLSelectElement || event.metaKey || event.ctrlKey || event.altKey ||
        document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      held.current.set(event.code, vector);
      publishMovement();
    };
    const up = (event: KeyboardEvent) => { if (held.current.delete(event.code)) publishMovement(); };
    const clear = () => { held.current.clear(); publishMovement(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      clear();
    };
  }, []);

  const begin = (event: PointerEvent<HTMLButtonElement>, vector: GroundPoint) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current.set(event.pointerId, vector);
    publishMovement();
  };
  const end = (event: PointerEvent<HTMLButtonElement>) => {
    if (held.current.delete(event.pointerId)) publishMovement();
  };
  const [waitCard, showWait] = useState(false);
  const dark = !practiceOpen(minute);
  const [turn, setTurn] = useState(false);
  const [roadMenu, setRoadMenu] = useState(false);
  const trip = view?.trip ?? openingTrip;
  const caravan = trip?.caravan;
  const resolved = trip && resolveExpedition(trip);
  const definition = resolved?.definition;
  const corridor = definition?.corridor;
  const profile = caravan && corridor?.segments[corridor.westbound
    ? caravan.signatures.length - 1 - caravan.segment : caravan.segment];
  const clearing = trip && roadProfile(trip);
  const arrived = trip?.phase === 'arrived';
  const camp = trip?.camp;
  const blocked = view?.state === 'Route blocked';
  const inCamp = camp && camp.stage !== 'ready' && !blocked;
  const shortfall = trip && view ? mealShortfall(trip, view.walkers.length) : 0;
  const campsite = view?.campsite;
  const campStatus = camp?.activity === 'meal' ? 'Communal meal' : camp?.activity ? 'Resting together'
    : camp?.stage === 'establishing' ? 'Establishing camp' : camp?.stage === 'packing' ? 'Packing camp'
      : camp?.stage === 'ready' ? 'Ready to depart' : camp ? 'Camp established'
        : campsite?.atStop ? 'Halted at campsite' : '';
  const transitionTask = camp?.stage === 'establishing' || camp?.stage === 'packing'
    ? view?.walkers.find(actor => actor.activity && actor.activity !== 'Resting' && !actor.order)?.activity ??
      'Waiting for an available companion' : undefined;
  const mealAvailable = inCamp && camp.stage === 'established' && !camp.activity && !camp.ate;
  const choice = (label: string, onDo: () => void, blocked: string | null = null, stone?: TileAction['stone']): TileAction =>
    ({ id: `expedition-${label.toLowerCase().replaceAll(' ', '-')}`, label, onDo, blocked, stone, mark: null });
  const readyCamp = inCamp && camp.stage === 'established' && !camp.activity;
  const actions: TileAction[] = [];
  if (inCamp) {
    if (camp.stage === 'establishing') actions.push(choice('Cancel camp setup', () => send({ type: 'cancel-camp-setup' }), null, 'carnelian'));
    if (camp.stage === 'packing') actions.push(choice('Pack and regroup', () => send({ type: 'pack-and-regroup' })));
    if (camp.stage === 'established' && camp.activity) {
      actions.push(choice('Cancel activity', () => send({ type: 'cancel-activity' }), null, 'carnelian'));
    }
    if (readyCamp) {
      if (mealAvailable) actions.push(choice('Communal meal', () => send({ type: 'camp-activity', activity: 'meal' }),
        shortfall > 0 ? 'The party needs more prepared food.' : null, 'lapis'));
      actions.push(choice('Short rest', () => {
        held.current.clear();
        publishMovement();
        send({ type: 'camp-activity', activity: 'short-rest' });
      }));
      actions.push(choice('Camp', () => {
        held.current.clear();
        publishMovement();
        showCampMenu(true);
      }));
    }
  } else {
    const waitingToForm = Boolean(camp && !view?.formedUp);
    const roadBlock = blocked ? 'The route is blocked.' : waitingToForm ? 'The party is still forming up.' : null;
    actions.push(
      choice('Continue journey', () => send({ type: 'continue' }), !view ? 'The road is opening.' :
        arrived ? 'The party has arrived.' : view.state === 'Travelling' ? 'The party is already travelling.' : roadBlock, 'lapis'),
      choice('Halt', () => send({ type: 'halt' }), view && ['Travelling', 'Waiting for the party'].includes(view.state)
        ? null : 'The party is already halted.'),
      choice('Regroup party', () => send({ type: 'order', order: 'regroup', recipient: { type: 'all' } }),
        !view || blocked ? 'Regrouping is unavailable here.' : null)
    );
    if (!blocked && !arrived && campsite) actions.push(campsite.atStop
      ? choice('Make camp', () => send({ type: 'make-camp' }), campsite.canPitch ? null : 'Regroup near the cart and keep the clearing open.', 'lapis')
      : choice('Halt at campsite', () => send({ type: 'halt-at-campsite' }),
        campsite.guiding ? 'The party is already approaching camp.' : roadBlock));
    if (caravan && campsite?.atStop && !camp) actions.push(choice('Explore clearing', () => setRoadMenu(true),
      view?.formedUp ? null : 'Regroup the party first.', 'lapis'));
    const origin = definition && fieldMap(definition.origin.map)?.name;
    if (trip?.phase !== 'returning') actions.push(choice(!caravan ? 'Return' : arrived ? 'Return to '+origin : 'Turn back', () => {
      if (!caravan) return send({type:'return'});
      send({type:'halt'});
      send({type:'order',order:'regroup',recipient:{type:'all'}});
      setTurn(true);
    }, !view ? 'The road is opening.' : roadBlock, 'slate'));
    if (arrived && definition?.corridor && onArrive) actions.unshift(choice('Enter '+fieldMap(definition.destination.map)?.name, onArrive, null, 'lapis'));
    else if (arrived && definition && 'cargo' in definition.objective && !trip.delivered) actions.push(choice(definition.objective.action, () => send({ type: 'deliver' }),
      count(trip.cargo, definition.objective.cargo) < definition.objective.quantity ? 'There is not enough cargo to deliver.' : null, 'lapis'));
  }
  if (dark && campsite?.atStop && !blocked && (readyCamp || !camp && view?.formedUp)) {
    actions.push(choice('Wait for first light', () => showWait(true)));
  }
  if (blocked && definition) actions.push(choice(`Recover at ${definition.origin.name}`, onRecover));
  actions.push({ ...choice('Party and orders', () => showRoster(value => !value)),
    disclosure: { expanded: roster, controls: 'expedition-party' } });

  const walker = view?.walkers.find(actor => actor.id === view.controlled);
  const nearby = inCamp && walker && !walker.moving
    ? companions.find(actor => !actor.moving && Math.hypot(actor.x - walker.x, actor.d - walker.d) <= 2)
    : undefined;
  const campCommand = (command: TravelCommand) => {
    showCampMenu(false);
    send(command);
  };
  return (
    <section className="archery-controls expedition-controls" aria-label="Expedition travel">
      <header ref={header} className="archery-header folio-compact">
        <h1>{inCamp ? 'Expedition camp' : definition && (trip?.phase === 'returning' ? `Returning to ${definition.origin.name}` : definition.destination.name)}</h1>
        <JourneyDial minute={minute} />
      </header>
      {view?.controlled && <div className="archery-movement folio-compact" role="group" aria-label="Expedition movement">
        {directions.map(([direction, arrow, vector]) => <button type="button" key={direction} data-direction={direction}
          aria-label={`Move ${direction}`} onPointerDown={event => begin(event, vector)} onPointerUp={end}
          onPointerCancel={end} onLostPointerCapture={end}>{arrow}</button>)}
      </div>}
      <ActionDock ref={dock} label="Expedition dock" height="peek" occupant="expedition"
        className="archery-dock expedition-dock scene-dock" actions={actions}>
        <p className="archery-result" role="status">
          <strong>{resolved?.transport.name}</strong> <span data-testid="cart-state">{view?.state === 'At destination' ? definition?.arrivalLabel ?? view.state : view?.state ?? 'Opening the road…'}</span>
          {trip && <span data-testid="expedition-progress">{trip.caravan && (profile?.name + ' · Segment ' + (trip.caravan.segment + 1) + ' of ' + trip.caravan.signatures.length + ' · ')}Road checkpoint {trip.checkpoint} / {trip.route.length - 1}</span>}
        </p>
        {trip && definition && <p className="archery-result" aria-label="Expedition cargo">
          {definition.supplies.map(({ id, label }) => <span key={id}>{label} {available(trip.cargo, id)}</span>)}
        </p>}
        <p className="archery-result" role="status" data-testid="camp-status">
          {definition?.camping && !inCamp && !blocked && (dark || daylightName(minute) === 'Dusk') &&
            <span>{dark ? 'Night has fallen.' : 'The light is fading.'} {campsite ? 'Camp at the clearing or carry on.' : 'Continue to the next safe halt.'}</span>}
          {blocked ? 'Bring the party home to recover the remaining cargo.' : campStatus}
          {!blocked && transitionTask && <span>{transitionTask}</span>}
          {inCamp && camp.ate && <span>Communal meal completed</span>}
          {!campStatus && campsite?.guiding && <span>Halting at campsite {campsite.checkpoint}</span>}
          {!campStatus && view && definition?.camping && !campsite && <span>No suitable roadside campsite on this trip.</span>}
        </p>
        {mealAvailable && shortfall > 0 &&
          <p className="archery-result">The party needs {shortfall} more prepared {shortfall === 1 ? 'meal' : 'meals'}.</p>}
        {campsite?.atStop && !campsite.canPitch && !inCamp && !blocked &&
          <p className="archery-result">Regroup near the cart and keep the clearing open.</p>}
        {!inCamp && arrived && trip.delivered && definition && <span role="status">{definition.objective.completed}</span>}
      </ActionDock>
      {waitCard && <MenuSheet compact title="Until first light" onClose={() => showWait(false)}>
        <JourneyDial minute={minute} />
        <p>The party keeps watch at the clearing. The road will be easier to see at first light.</p>
        <button className="offer folio-stone" onClick={() => { showWait(false); send({type:'wait-dawn'}); }}>Wait until dawn</button>
      </MenuSheet>}
      {turn && definition && <MenuSheet compact title="Turn back?" onClose={() => setTurn(false)}>
        <p>Return to {fieldMap(definition.origin.map)?.name} along the same road? Used provisions stay spent.</p>
        <button className="offer" onClick={() => { setTurn(false); send({type:'return'}); }}>Confirm return</button>
        <button className="offer" onClick={() => setTurn(false)}>Stay here</button>
      </MenuSheet>}
      {roadMenu && caravan && trip && <MenuSheet compact title="Roadside clearing" onClose={() => setRoadMenu(false)}>
        <details>
          <summary>Talk with the party</summary>
          {view?.walkers.map(actor => <p key={actor.id}><strong>{actor.name}</strong> {clearing?.party[actor.duty]}</p>)}
        </details>
        <p>Cart reserve · {count(trip.cargo, 'item_practice_arrow')} arrows</p>
        {(['observe','visit','supplies'] as const).map((type,i) => clearing?.activities.includes(type) &&
          <button key={type} className="offer folio-stone" disabled={caravan.visited.includes(caravan.segment + '/' + type)}
            onClick={() => send({ type: 'roadside', action: { type } })}>
            {['Look for wildlife','Meet a traveller','Collect five practice arrows'][i]}</button>)}
        {(['observe','visit'] as const).map(key => {
          if (!caravan.visited.includes(caravan.segment + '/' + key)) return null;
          const story = roadStory(trip, key === 'visit');
          const art = story.subjectId && bindingCandidates(plateBinding(story.subjectId));
          return <p key={key}>{art && art.length > 0 && <Artwork sources={art} width={116} height={84} alt={story.title} />}
            <strong>{story.title}</strong> {story.prose} {story.outcome}</p>;
        })}
        {clearing?.activities.includes('transfer') && (['varuna','mithra'] as const).map(actor => <button key={actor} className="offer folio-stone"
          disabled={!count(trip.cargo, 'item_practice_arrow') || caravan.quivers[actor] === 5}
          onClick={() => send({ type: 'roadside', action: { type: 'transfer', actor } })}>
          Fill {characterFor(actor).name}’s quiver · {caravan.quivers[actor] ?? 0} / 5</button>)}
        {clearing && territory(clearing.map,clearing.biome) && !dark && <>
          <button className="offer folio-stone" disabled={observed} onClick={observe}>
            {observed ? 'Frilled Shringasaurus · In the collection' : 'Observe Frilled Shringasaurus from a distance'}
          </button>
          <button className="offer folio-stone" onClick={()=>{setRoadMenu(false);send({type:'practice',territorial:true});}}>
            Frilled Shringasaurus holding ground · Approach · Injury risk
          </button></>}
        {clearing?.activities.includes('practice') && dark && <p role="status">{closure}</p>}
        {clearing?.activities.includes('practice') && !dark && <button className="offer folio-stone" onClick={() => { setRoadMenu(false); send({type:'practice'}); }}>Target practice</button>}
      </MenuSheet>}
      {campMenu && readyCamp && <MenuSheet compact title="Camp activities" onClose={() => showCampMenu(false)}>
        <button type="button" className="offer folio-stone" data-stone="lapis" onClick={() => campCommand({ type: 'camp-activity', activity: 'short-rest' })}>Short rest</button>
        <button type="button" className="offer folio-stone" data-stone="lapis" onClick={() => campCommand({ type: 'camp-activity', activity: 'overnight' })}>Rest until dawn</button>
        <button type="button" className="offer folio-stone" data-stone="lapis" onClick={() => campCommand({ type: 'pack-camp' })}>Pack camp</button>
      </MenuSheet>}
      {roster && view && <SheetPanel title="Party and orders" label="Party and orders" id="expedition-party"
        onClose={closeRoster} className="expedition-order-panel expedition-roster">
          <ul className="expedition-members" aria-label="Travelling party">
            {view.walkers.map(actor => <li key={actor.id} className="expedition-member">
              {actor.portraitId && <Artwork sources={bindingCandidates(strangerFaceBinding(actor.portraitId))}
                width={28} height={28} alt="" />}
              <div><strong>{actor.name}</strong><p>{EXPEDITION_DUTIES[actor.duty]} · {
                actor.id === view.controlled ? 'In control' : actor.order ?? actor.activity ?? (actor.moving ? 'Walking' : 'Waiting')}</p></div>
            </li>)}
          </ul>
          {nearby && <button type="button" className="offer folio-stone" data-stone="sandstone" onClick={() => setRecipient({ type: 'individual', actorId: nearby.id })}>
            Orders for {nearby.name}
          </button>}
          <div className="archery-actions">
            <select className="folio-stone" data-stone="soapstone" aria-label="Travel controller" value={view.controlled ?? ''} onChange={event => {
              const id = event.currentTarget.value;
              held.current.clear();
              send({ type: 'control', id: id === 'varuna' || id === 'mithra' ? id : null });
            }}>
              <option value="">Direct the party</option><option value="varuna">Control Varuna</option><option value="mithra">Control Mithra</option>
            </select>
            <select className="folio-stone" data-stone="soapstone" aria-label="Travel order recipient" value={recipient?.type === 'all' ? 'all' : recipient?.actorId ?? ''}
              onChange={event => {
                const id = event.currentTarget.value;
                setRecipient(id === 'all' ? { type: 'all' } : id ? { type: 'individual', actorId: id } : null);
              }}>
              <option value="">Choose recipient</option><option value="all">All companions</option>
              {companions.map(actor => <option key={actor.id} value={actor.id}>{actor.name}</option>)}
            </select>
            <select className="folio-stone" data-stone="soapstone" aria-label="Travel order" value="" disabled={!recipient} onChange={event => {
              const order = event.currentTarget.value;
              if (recipient && (order === 'follow' || order === 'hold' || order === 'regroup' || order === 'withdraw' || order === 'resume-duties')) send({ type: 'order', order, recipient });
            }}>
              <option value="">Order</option><option value="follow">Follow cart</option><option value="hold">Hold</option>
              <option value="regroup">Regroup</option>
              {caravan && !inCamp && <option value="withdraw">Withdraw behind cart</option>}
              {inCamp && <option value="resume-duties">Resume duties</option>}
            </select>
          </div>
      </SheetPanel>}
    </section>
  );
}
