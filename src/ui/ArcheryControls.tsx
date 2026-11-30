import { useEffect, useRef, type PointerEvent } from 'react';
import { EventBus } from '../game/EventBus';
import { TARGETS, type GroundPoint, type RangeCommand, type RangeView, type TargetId } from '../world/archery';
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

export function ArcheryControls({ view }: { view: RangeView | null }) {
  const header = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const held = useRef(new Map<number | string, GroundPoint>());
  const companionTarget = TARGETS.find(target => target.id === view?.companionTarget);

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

  useEffect(() => {
    heading.current?.focus();
    const reportLayout = () => EventBus.emitEvent('archery-layout', {
      top: header.current?.getBoundingClientRect().bottom ?? 0,
      bottom: dock.current ? window.innerHeight - dock.current.getBoundingClientRect().top : 0
    });
    const observer = new ResizeObserver(reportLayout);
    if (header.current) observer.observe(header.current);
    if (dock.current) observer.observe(dock.current);
    reportLayout();
    window.addEventListener('resize', reportLayout);

    const onKeyDown = (event: KeyboardEvent) => {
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
      observer.disconnect();
      window.removeEventListener('resize', reportLayout);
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
  const orderButton = (order: typeof orders[number][0] | 'ceasefire', label: string) => (
    <button type="button" key={order}
      onPointerDown={event => {
        if (event.pointerType !== 'touch') return;
        event.preventDefault();
        // A touch command starts on its own pointer even when another finger holds movement.
        send({ type: 'order', order });
      }}
      onClick={event => {
        if (!(event.nativeEvent instanceof PointerEvent) || event.nativeEvent.pointerType !== 'touch') {
          send({ type: 'order', order });
        }
      }}>{label}</button>
  );

  return (
    <section className="archery-controls" aria-label="Archery Ground controls">
      <header ref={header} className="archery-header">
        <h1 ref={heading} tabIndex={-1}>Archery Ground</h1>
        <button type="button" onClick={exit}>Exit Archery Ground</button>
      </header>
      <div className="archery-movement" role="group" aria-label="Movement">
        {directions.map(([direction, arrow]) =>
          <button key={direction} type="button" data-direction={direction} aria-label={`Move ${direction}`}
            onPointerDown={event => hold(DIRECTION[direction], event)} onPointerUp={release}
            onPointerCancel={release} onLostPointerCapture={release}>{arrow}</button>)}
      </div>
      <div ref={dock} className="archery-dock">
        <p className="archery-result" role="status">
          <strong>Varuna</strong>
          <span data-testid="varuna-status">{view?.playerStatus ?? 'Entering'}</span>
          <span data-testid="varuna-ammo">{view?.arrows ?? '–'} arrows</span>
          {view?.result && <span className="archery-outcome">{view.result}</span>}
        </p>
        <div className="archery-actions" role="group" aria-label="Practice actions">
          <select aria-label="Practice target" value={view?.target ?? 'east'}
            onChange={event => send({ type: 'target', target: event.currentTarget.value as TargetId })}>
            {TARGETS.map(target => <option key={target.id} value={target.id}>{target.name}</option>)}
          </select>
          {view?.preparing
            ? <button type="button" disabled={!view.canRelease} onClick={() => send({ type: 'release' })}>Release</button>
            : <button type="button" disabled={!view?.canPrepare} onClick={() => send({ type: 'prepare' })}>Prepare Shot</button>}
          <button type="button" aria-label="Crouch / stand" aria-pressed={view?.crouching ?? false}
            onClick={() => send({ type: 'stance' })}>{view?.crouching ? 'Stand' : 'Crouch'}</button>
          <button type="button" aria-label="Select Mithra" aria-pressed={view?.mithraSelected ?? false}
            onClick={() => send({ type: 'select-mithra' })}>Mithra</button>
          {view?.canReplenish && <button type="button" onClick={() => send({ type: 'replenish' })}>Replenish arrows</button>}
        </div>
        <section className="archery-companion" aria-label="Mithra">
          <p className="archery-result">
            <strong>Mithra</strong>
            <span data-testid="mithra-status">{view?.companionStatus ?? 'Entering'}</span>
            <span>{view?.companionArrows ?? '–'} arrows</span>
            {companionTarget && <span>{companionTarget.name}</span>}
          </p>
          {(view?.mithraSelected || companionTarget) && (
            <div className="archery-actions" role="group" aria-label="Mithra commands">
              {view?.mithraSelected && orders.map(([order, label]) => orderButton(order, label))}
              {orderButton('ceasefire', 'Ceasefire')}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
