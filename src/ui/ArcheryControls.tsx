import { Ornament } from './Ornament';
import { ConversationWindow } from './ConversationWindow';
import { NarrativePaper } from './NarrativePaper';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { EventBus } from '../game/EventBus';
import type { ActorId, GroundPoint, RangeCommand, RangeView } from '../world/archery';
import { Dialogue } from './Dialogue';
import { Artwork } from './Artwork';
import { strangerFaceBinding } from './StrangerFace';
import { bindingCandidates } from './visualBinding';
import { trainingDrills } from '../content/archeryPeople';
import { ARCHERY_RANGES } from '../world/archeryLayout';
import { ExpeditionRoster, type ExpeditionRosterProps } from './ExpeditionRoster';
import { ActionDock } from './ActionDock';
import './archery.css';

const send = (command: RangeCommand) => EventBus.emitEvent('archery-command', command);
const exit = () => EventBus.emitEvent('exit-archery', undefined);
const DIRECTION = {
  north: { x: 0, d: -1 }, south: { x: 0, d: 1 }, west: { x: -1, d: 0 }, east: { x: 1, d: 0 }
};
const moveKeys: Record<string, GroundPoint> = {
  KeyW: DIRECTION.north, ArrowUp: DIRECTION.north, KeyS: DIRECTION.south, ArrowDown: DIRECTION.south,
  KeyA: DIRECTION.west, ArrowLeft: DIRECTION.west, KeyD: DIRECTION.east, ArrowRight: DIRECTION.east
};
const actionKeys: Record<string, RangeCommand> = {
  KeyC: { type: 'stance' }, KeyQ: { type: 'prepare' }, KeyF: { type: 'release' }
};
const directions = [['north', '↑'], ['west', '←'], ['south', '↓'], ['east', '→']] as const;
const orders = [['ready', 'Ready bow'], ['fire', 'Fire'], ['practise', 'Practise']] as const;

export function ArcheryControls({ view, roadside, ...expedition }: Omit<ExpeditionRosterProps, 'view' | 'onClose'> & { view: RangeView | null; roadside?: boolean }) {
  const layout = ARCHERY_RANGES[view?.rangeId ?? 'harappa'];
  const offersParty = view && (view.rangeId === 'harappa' || Boolean(expedition.prepareExpedition));
  const drills = trainingDrills(layout);
  const header = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const dock = useRef<HTMLElement>(null);
  const held = useRef(new Map<number | string, GroundPoint>());
  const [pickingPoint, setPickingPoint] = useState(false);
  const [drill, setDrill] = useState<number | null>(null);
  const [talking, setTalking] = useState(false);
  const [showParty, setShowParty] = useState(false);
  const partyButton = useRef<HTMLButtonElement>(null);
  const closeParty = () => {
    setShowParty(false);
    partyButton.current?.focus();
  };
  const layoutReady = view !== null;
  const player = view?.actors.find(actor => actor.id === view.controlledId);
  const others = view?.actors.filter(actor => actor !== player) ?? [];
  const archers = others.filter(actor => actor.equipped);
  const selected = archers.filter(actor => view?.selectedIds.includes(actor.id));
  const instructor = others.find(actor => !actor.equipped && view?.selectedIds.includes(actor.id));
  const alternate = selected.find(actor => actor.controllable);
  const selectPoint = (enabled: boolean) => {
    setPickingPoint(enabled);
    EventBus.emitEvent('archery-pick-point', { enabled });
  };

  const updateMovement = () => {
    let x = 0;
    let d = 0;
    for (const vector of held.current.values()) {
      x += vector.x;
      d += vector.d;
    }
    send({ type: 'move', vector: { x: Math.sign(x), d: Math.sign(d) } });
  };
  const clearMovement = () => {
    held.current.clear();
    updateMovement();
  };

  const switchControl = (actorId: ActorId) => {
    selectPoint(false);
    clearMovement();
    send({ type: 'control', actorId });
  };

  useLayoutEffect(() => {
    if (!layoutReady) return;
    const reportLayout = () => EventBus.emitEvent('archery-layout', {
      top: header.current?.getBoundingClientRect().bottom ?? 0,
      bottom: dock.current ? window.innerHeight - dock.current.getBoundingClientRect().top : 0
    });
    const observer = new ResizeObserver(reportLayout);
    if (header.current) observer.observe(header.current);
    if (dock.current) observer.observe(dock.current);
    reportLayout();
    window.addEventListener('resize', reportLayout);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', reportLayout);
    };
  }, [layoutReady]);

  useEffect(() => {
    heading.current?.focus();
    const picked = () => setPickingPoint(false);
    EventBus.onEvent('archery-point-picked', picked);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest('[aria-modal="true"]') ||
          document.querySelector('.conversation-veil')) return;
      if (event.ctrlKey || event.altKey || event.metaKey || event.target instanceof HTMLSelectElement) return;
      const direction = moveKeys[event.code];
      const action = actionKeys[event.code];
      if (direction || action || event.code === 'Escape') event.preventDefault();
      if (event.repeat) return;
      if (direction) {
        held.current.set(event.code, direction);
        updateMovement();
      } else if (action) send(action);
      else if (event.code === 'Escape') exit();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (held.current.delete(event.code)) updateMovement();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearMovement);
    return () => {
      EventBus.offEvent('archery-point-picked', picked);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearMovement);
      clearMovement();
    };
  }, []);

  const hold = (direction: GroundPoint, event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current.set(event.pointerId, direction);
    updateMovement();
  };
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (held.current.delete(event.pointerId)) updateMovement();
  };
  const commandButton = (command: RangeCommand, label: string) => (
    <button type="button" key={label} data-stone={command.type === 'ceasefire' ? 'basalt' : undefined}
      onPointerDown={event => {
        if (event.pointerType !== 'touch') return;
        event.preventDefault();
        // A touch command starts on its own pointer even when another finger holds movement.
        send(command);
      }}
      onClick={event => {
        if (!(event.nativeEvent instanceof PointerEvent) || event.nativeEvent.pointerType !== 'touch') {
          send(command);
        }
      }}>{label}</button>
  );

  return (
    <section className="archery-controls" aria-label="Archery Ground controls">
      <header ref={header} className="archery-header folio-compact">
        <h1 ref={heading} tabIndex={-1}>{roadside ? 'Roadside practice ground' : layout.title}</h1>
        <button type="button" data-stone="slate" onClick={exit}>Exit Archery Ground</button>
      </header>
      <div className="archery-movement folio-compact" role="group" aria-label="Movement">
        {directions.map(([direction, arrow]) =>
          <button key={direction} type="button" data-direction={direction} aria-label={`Move ${direction}`}
            onPointerDown={event => hold(DIRECTION[direction], event)} onPointerUp={release}
            onPointerCancel={release} onLostPointerCapture={release}>{arrow}</button>)}
      </div>
      <ActionDock ref={dock} label="Range dock" height="peek" occupant="archery" className="archery-dock scene-dock">
        <p className="archery-result" role="status">
          <strong>{player?.name ?? 'Archer'}</strong>
          <span data-testid={`${player?.id}-status`}>{view?.playerStatus ?? 'Entering'}</span>
          <span data-testid={`${player?.id}-ammo`}>{view?.arrows ?? '–'} arrows</span>
          {view?.arrows===0 && <span>No arrows remaining. {view.canReplenish ? "Replenish arrows here." : "Check training supplies."}</span>}
          {view?.result && <span className="archery-outcome">{view.result}</span>}
        </p>
        <div className="archery-actions archery-practice" role="group" aria-label="Practice actions">
          <select aria-label="Practice target" value={view?.target ?? layout.defaultTarget}
            onChange={event => send({ type: 'target', target: event.currentTarget.value })}>
            {layout.targets.map(target => <option key={target.id} value={target.id}>{target.name}</option>)}
          </select>
          {view?.preparing
            ? <button type="button" data-stone="lapis" disabled={!view.canRelease} onClick={() => send({ type: 'release' })}>Release</button>
            : <button type="button" disabled={!view?.canPrepare} onClick={() => send({ type: 'prepare' })}>Prepare Shot</button>}
          <button type="button" aria-label="Crouch / stand" aria-pressed={view?.crouching ?? false}
            onClick={() => send({ type: 'stance' })}>{view?.crouching ? 'Stand' : 'Crouch'}</button>
          {commandButton({ type: 'ceasefire' }, 'Global ceasefire')}
          {view?.canReplenish && <button type="button" onClick={() => send({ type: 'replenish' })}>Replenish arrows</button>}
        </div>
        <div className="archery-roster" role="group" aria-label="Range actors">
          {others.map(actor => {
            const isSelected = view?.selectedIds.includes(actor.id) ?? false;
            const assigned = layout.targets.find(target => target.id === actor.assignedTarget);
            return (
              <section key={actor.id} className="archery-companion" aria-label={actor.name}>
                <button type="button" aria-label={actor.equipped ? `Select ${actor.name}` : 'Select instructor'}
                  aria-pressed={isSelected} onClick={() => {
                    setTalking(false);
                    selectPoint(false);
                    send({ type: 'select', actorId: actor.id });
                  }}>{actor.equipped ? actor.name : 'Instructor'}</button>
                <p className="archery-result">
                  <span data-testid={`${actor.id}-status`}>{actor.status}</span>
                  {actor.equipped && <span data-testid={`${actor.id}-ammo`}>{actor.ammunition} arrows</span>}
                  {assigned && <span>{assigned.name}</span>}
                </p>
              </section>
            );
          })}
        </div>
        <div className="archery-actions" role="group" aria-label="Range commands">
          <button type="button" aria-pressed={archers.length > 0 && archers.length === selected.length}
            onClick={() => { selectPoint(false); setTalking(false); send({ type: 'select-group' }); }}>Select group</button>
          {offersParty && (
            <button ref={partyButton} type="button" aria-expanded={showParty} onClick={() => {
              if (showParty) closeParty();
              else {
                setTalking(false);
                selectPoint(false);
                setShowParty(true);
              }
            }}>Expedition party</button>
          )}
          {instructor && (
            <button type="button" onClick={() => { clearMovement(); setDrill(null); setTalking(!talking); }}>
              Talk to instructor
            </button>
          )}
          {selected.length > 0 && (
            <>
              {orders.map(([order, label]) => commandButton({ type: 'order', order }, label))}
              {commandButton({ type: 'selected-ceasefire' }, 'Ceasefire')}
              {commandButton({ type: 'assign-target', target: view!.target }, 'Assign target')}
              {alternate && selected.length === 1 && (
                <button type="button" onClick={() => switchControl(alternate.id)}>Control {alternate.name}</button>
              )}
              <select aria-label="Position order" value="" onChange={event => {
                const order = event.currentTarget.value;
                if (order === 'move') selectPoint(true);
                else if (order === 'resume') {
                  selectPoint(false);
                  send({ type: 'resume-training' });
                }
                else if (order === 'hold' || order === 'follow' || order === 'regroup' || order === 'withdraw') {
                  selectPoint(false);
                  send({ type: 'order', order });
                }
              }}>
                <option value="">Position order</option>
                <option value="hold">Hold</option>
                <option value="move">Move here</option>
                <option value="follow">Follow</option>
                <option value="regroup">Regroup</option>
                <option value="withdraw">Withdraw</option>
                {selected.some(actor => actor.canTrain) && <option value="resume">Resume training</option>}
              </select>
            </>
          )}
        </div>
        {pickingPoint && selected.length > 0 && (
          <div className="archery-actions" role="group" aria-label="Destination">
            <span>Tap a position</span>
            <select aria-label="Practice position" value="" onChange={event => {
              const station = layout.stations.find(candidate => candidate.id === event.currentTarget.value);
              if (!station) return;
              send({ type: 'move-here', point: station });
              selectPoint(false);
            }}>
              <option value="">Choose a position</option>
              {layout.stations.map(station => <option key={station.id} value={station.id}>{station.name}</option>)}
            </select>
            <button type="button" data-stone="carnelian" onClick={() => selectPoint(false)}>Cancel</button>
          </div>
        )}
      </ActionDock>
        {talking && instructor && (
          <ConversationWindow label={instructor.name} onClose={() => setTalking(false)}>
          <section className="activity-card"><NarrativePaper className="archery-training person-speaking" role="region" aria-label="Training conversation">
            {instructor.portraitId && (
              <Artwork sources={bindingCandidates(strangerFaceBinding(instructor.portraitId))} width={56} height={56} alt="" />
            )}
            <div className="person-words">
              <div className="archery-actions">
                <strong><Ornament kind="bull" />{instructor.name}</strong>
                <button type="button" className="folio-stone" data-stone="slate" onClick={() => setTalking(false)}>Close training</button>
              </div>
              <select className="folio-stone" data-stone="soapstone" aria-label="Training drill" value={drill ?? ''} onChange={event => setDrill(Number(event.currentTarget.value))}>
                <option value="" disabled>Choose a drill</option>
                {drills.map(({ title }, index) => <option key={title} value={index}>{title}</option>)}
              </select>
              {drill !== null && <Dialogue beats={drills[drill]!.beats} onDone={() => setDrill(null)} />}
            </div>
          </NarrativePaper></section>
          </ConversationWindow>
        )}
      {showParty && offersParty && view && (
        <ExpeditionRoster {...expedition} view={view} onClose={closeParty} onStartConversation={clearMovement} />
      )}
    </section>
  );
}
