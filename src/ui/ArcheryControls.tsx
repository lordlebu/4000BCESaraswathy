import { useEffect, useRef, type PointerEvent } from 'react';
import { EventBus } from '../game/EventBus';
import { TARGETS, type RangeCommand, type RangeView } from '../world/archery';
import './archery.css';

const send = (command: RangeCommand) => EventBus.emitEvent('archery-command', command);
const exit = () => EventBus.emitEvent('exit-archery', undefined);
const horizontalKeys: Record<string, -1 | 1> = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 };
const orders = [
  ['ready', 'Ready bow'], ['fire', 'Fire'], ['practise', 'Practise'], ['ceasefire', 'Ceasefire']
] as const;

export function ArcheryControls({ view }: { view: RangeView | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const held = useRef(new Map<number | string, -1 | 1>());
  const updateMovement = () => {
    const directions = [...held.current.values()];
    send({ type: 'move', direction: directions.at(-1) ?? 0 });
  };
  const clearMovement = () => {
    held.current.clear();
    updateMovement();
  };
  useEffect(() => {
    heading.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const direction = horizontalKeys[event.code];
      const action = ({
        KeyW: { type: 'lane', direction: -1 }, ArrowUp: { type: 'lane', direction: -1 },
        KeyS: { type: 'lane', direction: 1 }, ArrowDown: { type: 'lane', direction: 1 },
        KeyC: { type: 'stance' }, KeyQ: { type: 'prepare' }, KeyF: { type: 'release' }
      } as Record<string, RangeCommand>)[event.code];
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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearMovement);
      clearMovement();
    };
  }, []);

  const hold = (direction: -1 | 1, event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current.set(event.pointerId, direction);
    updateMovement();
  };
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (held.current.delete(event.pointerId)) updateMovement();
  };

  return (
    <section className="archery-controls" aria-label="Archery Ground controls">
      <header className="archery-header">
        <div>
          <p>HARAPPA</p>
          <h1 ref={heading} tabIndex={-1}>Archery Ground</h1>
        </div>
        <button type="button" onClick={exit}>Exit Archery Ground</button>
      </header>
      <div className="archery-lower">
        <p className="archery-result" role="status">{view?.result || 'Choose a target, then prepare your shot.'}</p>
        <div className="archery-panels">
          <section className="archery-panel" aria-label="Varuna">
            <div className="archery-meta">
              <strong>Varuna</strong>
              <span data-testid="varuna-status">{view?.playerStatus ?? 'Entering'}</span>
              <span data-testid="varuna-ammo">{view?.arrows ?? '–'} arrows</span>
            </div>
            <div className="archery-buttons">
              {TARGETS.map(target => <button key={target.id} type="button"
                aria-pressed={view?.target === target.id}
                onClick={() => send({ type: 'target', target: target.id })}>{target.name}</button>)}
              <button type="button" disabled={!view?.canPrepare} onClick={() => send({ type: 'prepare' })}>Prepare Shot</button>
              <button type="button" disabled={!view?.canRelease} onClick={() => send({ type: 'release' })}>Release</button>
            </div>
            <div className="archery-buttons archery-movement" aria-label="Movement and stance">
              {([[-1, '←', 'Move left'], [1, '→', 'Move right']] as const).map(([direction, arrow, label]) =>
                <button key={label} type="button" aria-label={label}
                  onPointerDown={event => hold(direction, event)} onPointerUp={release}
                  onPointerCancel={release} onLostPointerCapture={release}>{arrow}</button>)}
              <button type="button" aria-label="Move to farther lane" onClick={() => send({ type: 'lane', direction: -1 })}>Farther</button>
              <button type="button" aria-label="Move to nearer lane" onClick={() => send({ type: 'lane', direction: 1 })}>Nearer</button>
              <button type="button" aria-pressed={view?.crouching ?? false}
                onClick={() => send({ type: 'stance' })}>Crouch / stand</button>
            </div>
          </section>
          <section className="archery-panel" aria-label="Mithra">
            <div className="archery-meta">
              <button type="button" aria-label="Select Mithra" aria-pressed={view?.mithraSelected ?? false}
                onClick={() => send({ type: 'select-mithra' })}>Mithra</button>
              <span data-testid="mithra-status">{view?.companionStatus ?? 'Entering'}</span>
              <span>{view?.companionArrows ?? '–'} arrows</span>
            </div>
            <div className="archery-buttons">
              {orders.map(([order, label]) => <button type="button" key={order}
                disabled={order !== 'ceasefire' && !view?.mithraSelected}
                onPointerDown={event => {
                  if (event.pointerType !== 'touch') return;
                  event.preventDefault();
                  send({ type: 'order', order });
                }}
                onClick={event => {
                  // A second finger can command while the first holds movement, even when
                  // Chromium suppresses the click that would usually follow a single tap.
                  if (!(event.nativeEvent instanceof PointerEvent) || event.nativeEvent.pointerType !== 'touch') {
                    send({ type: 'order', order });
                  }
                }}>{label}</button>)}
              <button type="button" title="Stand by the rack in the near lane"
                disabled={!view?.canReplenish} onClick={() => send({ type: 'replenish' })}>Replenish arrows</button>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
