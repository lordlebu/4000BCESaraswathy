import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { rangePeople } from '../content/archeryPeople';
import {
  partyFitsTransport, provisioned, requiredCargo, underway, type ActiveExpedition
} from '../content/expedition';
import { EXPEDITION_DUTIES, EXPEDITION_WALKERS, type ExpeditionParty } from '../content/expeditionParty';
import { mealShortfall } from '../content/expeditionCamp';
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
import './archery.css';
import './expedition.css';

const send = (command: TravelCommand) => EventBus.emitEvent('expedition-command', command);

export function ExpeditionPreparation({ expedition, satchel, party, seed }: {
  expedition: ReturnType<typeof useExpedition>; satchel: Satchel; party?: ExpeditionParty; seed: string;
}) {
  const trip = expedition.trip!;
  const members = 2 + (party?.recruits.length ?? 0);
  const trainees = useMemo(() => rangePeople(seed), [seed]);
  const resolved = resolveExpedition(trip);
  if (!resolved) return null;
  const { definition, transport } = resolved;
  const supplies = requiredCargo(definition, members);
  const fits = partyFitsTransport(members, transport);
  const ready = Boolean(party && expedition.routeUsable && fits && provisioned(definition, trip.cargo, members));
  return (
    <section className="archery-controls expedition-controls" aria-label="Expedition preparation">
      <header className="archery-header"><h1>Prepare expedition</h1></header>
      <div className="archery-dock expedition-prep">
        <h2>{definition.origin.name} to {definition.destination.name}</h2>
        {underway(trip) ? <>
          <p>The saved expedition cannot resume. Bring the party and remaining cargo back to {definition.origin.name}.</p>
          <button type="button" onClick={expedition.recover}>Recover at {definition.origin.name}</button>
        </> : <>
          <p>{transport.name}{expedition.routeUsable &&
            ` · ${((trip.route.length - 1) * KM_PER_TILE).toFixed(1)} km · ${expedition.hours.toFixed(1)} hours`}</p>
          <p>{definition.objective.instruction}</p>
          {!fits && <p role="status">This transport cannot serve the current party.</p>}
          {party && <ul aria-label="Expedition members">
            {EXPEDITION_WALKERS.map(id => <li key={id}>{characterFor(id).name} · {EXPEDITION_DUTIES[party.duties[id]]}</li>)}
            {party.recruits.map(recruit => <li key={recruit.id}>
              {trainees.find(({ profile }) => profile.key === recruit.id)?.actor.name} · {EXPEDITION_DUTIES[recruit.duty]}
            </li>)}
          </ul>}
          {expedition.routeUsable ? <>
            <table className="expedition-cargo">
              <thead><tr><th scope="col">Supplies</th><th scope="col">Satchel</th><th scope="col">Loaded / needed</th>
                <th scope="col">Transfer</th></tr></thead>
              <tbody>{definition.supplies.map(({ id, label }) => (
                <tr key={id}><th scope="row">{label}</th><td>{count(satchel, id)}</td>
                  <td data-testid={id}>{count(trip.cargo, id)} / {supplies[id]}</td>
                  <td><div className="archery-actions">
                    <button type="button" aria-label={`Load ${label.toLowerCase()}`} disabled={!count(satchel, id)}
                      onClick={() => expedition.load(id, 1)}>Load</button>
                    <button type="button" aria-label={`Unload ${label.toLowerCase()}`} disabled={!count(trip.cargo, id)}
                      onClick={() => expedition.load(id, -1)}>Unload</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
            {party && fits && !trip.issued && <button type="button" onClick={expedition.issue}>Issue starter supplies</button>}
          </> : <p role="status">There is no clear road to {definition.destination.name} for this transport.</p>}
          <div className="archery-actions">
            <button type="button" disabled={!ready} onClick={expedition.depart}>Depart</button>
            <button type="button" onClick={expedition.cancel}>Cancel preparation</button>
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

export function ExpeditionTravelControls({ trip: openingTrip, view, onRecover }: { trip?: ActiveExpedition; view: TravelView | null; onRecover: () => void }) {
  const dock = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const held = useRef(new Map<string | number, GroundPoint>());
  const [roster, showRoster] = useState(false);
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
      if (!vector || event.target instanceof HTMLSelectElement || event.metaKey || event.ctrlKey || event.altKey) return;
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
  const trip = view?.trip ?? openingTrip;
  const resolved = trip && resolveExpedition(trip);
  const definition = resolved?.definition;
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
  return (
    <section className="archery-controls expedition-controls" aria-label="Expedition travel">
      <header ref={header} className="archery-header"><h1>{definition && (trip?.phase === 'returning' ? `Returning to ${definition.origin.name}` : definition.destination.name)}</h1></header>
      {view?.controlled && <div className="archery-movement" role="group" aria-label="Expedition movement">
        {directions.map(([direction, arrow, vector]) => <button type="button" key={direction} data-direction={direction}
          aria-label={`Move ${direction}`} onPointerDown={event => begin(event, vector)} onPointerUp={end}
          onPointerCancel={end} onLostPointerCapture={end}>{arrow}</button>)}
      </div>}
      <div ref={dock} className="archery-dock expedition-dock">
        <p className="archery-result" role="status">
          <strong>{resolved?.transport.name}</strong> <span data-testid="cart-state">{view?.state === 'At destination' ? definition?.arrivalLabel ?? view.state : view?.state ?? 'Opening the road…'}</span>
          {trip && <span data-testid="expedition-progress">Road checkpoint {trip.checkpoint} / {trip.route.length - 1}</span>}
        </p>
        {trip && definition && <p className="archery-result" aria-label="Expedition cargo">
          {definition.supplies.map(({ id, label }) => <span key={id}>{label} {count(trip.cargo, id)}</span>)}
        </p>}
        <p className="archery-result" role="status" data-testid="camp-status">
          {blocked ? 'Bring the party home to recover the remaining cargo.' : campStatus}
          {!blocked && transitionTask && <span>{transitionTask}</span>}
          {inCamp && camp.ate && <span>Communal meal completed</span>}
          {campStatus && view?.clock && <time>{view.clock}</time>}
          {!campStatus && campsite?.guiding && <span>Halting at campsite {campsite.checkpoint}</span>}
          {!campStatus && view && definition?.camping && !campsite && <span>No suitable roadside campsite on this trip.</span>}
        </p>
        {mealAvailable && shortfall > 0 &&
          <p className="archery-result">The party needs {shortfall} more prepared {shortfall === 1 ? 'meal' : 'meals'}.</p>}
        {campsite?.atStop && !campsite.canPitch && !inCamp && !blocked &&
          <p className="archery-result">Regroup near the cart and keep the clearing open.</p>}
        <div className="archery-actions">
          {inCamp ? <>
            {camp.stage === 'establishing' && <button type="button"
              onClick={() => send({ type: 'cancel-camp-setup' })}>Cancel camp setup</button>}
            {camp.stage === 'packing' && <button type="button"
              onClick={() => send({ type: 'pack-and-regroup' })}>Pack and regroup</button>}
            {camp.stage === 'established' && (camp.activity ?
              <button type="button" onClick={() => send({ type: 'cancel-activity' })}>Cancel activity</button> : <>
                {mealAvailable && <button type="button" disabled={shortfall > 0}
                  onClick={() => send({ type: 'camp-activity', activity: 'meal' })}>Communal meal</button>}
                <button type="button" onClick={() => send({ type: 'camp-activity', activity: 'short-rest' })}>Short rest</button>
                <button type="button" onClick={() => send({ type: 'camp-activity', activity: 'overnight' })}>Rest until dawn</button>
                <button type="button" onClick={() => send({ type: 'pack-camp' })}>Pack camp</button>
              </>)}
          </> : <>
            <button type="button" disabled={!view || arrived || view.state === 'Travelling' || blocked || Boolean(camp && !view.formedUp)}
              onClick={() => send({ type: 'continue' })}>Continue journey</button>
            <button type="button" disabled={!view || !['Travelling', 'Waiting for the party'].includes(view.state)}
              onClick={() => send({ type: 'halt' })}>Halt</button>
            <button type="button" disabled={!view || blocked} onClick={() => send({ type: 'order', order: 'regroup', recipient: { type: 'all' } })}>
              Regroup party
            </button>
            {!blocked && !arrived && campsite && (campsite.atStop ?
              <button type="button" disabled={!campsite.canPitch} onClick={() => send({ type: 'make-camp' })}>Make camp</button> :
              <button type="button" disabled={campsite.guiding || Boolean(camp && !view?.formedUp)}
                onClick={() => send({ type: 'halt-at-campsite' })}>Halt at campsite</button>)}
            {trip?.phase !== 'returning' && <button type="button" disabled={!view || blocked || Boolean(camp && !view.formedUp)}
              onClick={() => send({ type: 'return' })}>Return</button>}
            {arrived && definition && (trip.delivered ? <span role="status">{definition.objective.completed}</span> :
              <button type="button" disabled={count(trip.cargo, definition.objective.cargo) < definition.objective.quantity}
                onClick={() => send({ type: 'deliver' })}>
                {definition.objective.action}
              </button>)}
          </>}
          {blocked && definition && <button type="button" onClick={onRecover}>Recover at {definition.origin.name}</button>}
          <button type="button" aria-expanded={roster} onClick={() => showRoster(value => !value)}>Party and orders</button>
        </div>
        {roster && view && <div className="expedition-order-panel">
          <ul className="expedition-members" aria-label="Travelling party">
            {view.walkers.map(actor => <li key={actor.id} className="expedition-member">
              {actor.portraitId && <Artwork sources={bindingCandidates(strangerFaceBinding(actor.portraitId))}
                width={28} height={28} alt="" />}
              <div><strong>{actor.name}</strong><p>{EXPEDITION_DUTIES[actor.duty]} · {
                actor.id === view.controlled ? 'In control' : actor.order ?? actor.activity ?? (actor.moving ? 'Walking' : 'Waiting')}</p></div>
            </li>)}
          </ul>
          <div className="archery-actions">
            <select aria-label="Travel controller" value={view.controlled ?? ''} onChange={event => {
              const id = event.currentTarget.value;
              held.current.clear();
              send({ type: 'control', id: id === 'varuna' || id === 'mithra' ? id : null });
            }}>
              <option value="">Direct the party</option><option value="varuna">Control Varuna</option><option value="mithra">Control Mithra</option>
            </select>
            <select aria-label="Travel order recipient" value={recipient?.type === 'all' ? 'all' : recipient?.actorId ?? ''}
              onChange={event => {
                const id = event.currentTarget.value;
                setRecipient(id === 'all' ? { type: 'all' } : id ? { type: 'individual', actorId: id } : null);
              }}>
              <option value="">Choose recipient</option><option value="all">All companions</option>
              {companions.map(actor => <option key={actor.id} value={actor.id}>{actor.name}</option>)}
            </select>
            <select aria-label="Travel order" value="" disabled={!recipient} onChange={event => {
              const order = event.currentTarget.value;
              if (recipient && (order === 'follow' || order === 'hold' || order === 'regroup' || order === 'resume-duties')) send({ type: 'order', order, recipient });
            }}>
              <option value="">Order</option><option value="follow">Follow cart</option><option value="hold">Hold</option>
              <option value="regroup">Regroup</option>
              {inCamp && <option value="resume-duties">Resume duties</option>}
            </select>
          </div>
        </div>}
      </div>
    </section>
  );
}
