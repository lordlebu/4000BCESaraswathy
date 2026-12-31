import { ManuscriptSpine, Ornament } from './Ornament';
import { useRef, type ReactNode } from 'react';
import { Modal } from './Modal';
import { GoalsSection, type GoalRow } from './GoalsSection';
import { SettlingSection } from './SettlingSection';
import type { SettlingRoad } from '../content/settlingRoad';

export function GoalsPanel({ open, rows, journey, returning, track, immediate, bearing, onRelated, road, canEnd, tabs, onEnding, onClose }: {
  open: boolean;
  returning?: boolean;
  journey?: ReturnType<typeof import('../content/adventures').adventures>;
  track?: (choice: import('../content/adventures').Tracking) => void;
  immediate?: GoalRow['action'];
  bearing?: string;
  onRelated?: (id: string) => void;
  rows: readonly GoalRow[];
  road: SettlingRoad | null;
  canEnd: boolean;
  tabs?: ReactNode;
  onEnding: () => void;
  onClose: () => void;
}) {
  const relatedButton = useRef<HTMLButtonElement>(null);
  if (!open) return null;
  const { current, threads = [], paused, lock } = journey ?? {};
  const alternatives = threads.filter(t => t !== current && t !== paused);
  const nearby = rows.filter(r => !r.group || r.group === 'local');
  const travel = rows.filter(r => r.group === 'travel');
  const preparation = rows.filter(r => r.group === 'prepare');
  const leads = current ? [] : nearby.slice(0, 3);
  const more = nearby.slice(leads.length);
  return <Modal open initialFocus={returning ? relatedButton : undefined} label="Goals" onClose={onClose}>
    <section className="diary diary-filling goals-panel folio folio-bound notebook-settings" data-paper="layered">
      <ManuscriptSpine />
      {tabs}
      <header className="diary-head">
        <Ornament kind="double" />
        <div><h2>Goals</h2><p className="diary-sub">What the journey can become next.</p></div>
        <button type="button" className="diary-close folio-stone" data-stone="slate" onClick={onClose}>Close</button></header>
      {current && <section className="diary-section adventure">
        <h3>Current adventure</h3>
        <strong>{current.title}</strong>
        <p>{current.phase} · {current.line}</p>
        {bearing && <p>{bearing}</p>}
        {immediate && <button className="folio-stone" onClick={immediate.onDo}>{immediate.label}</button>}
        <button className="folio-stone" ref={relatedButton} onClick={() => onRelated?.(current.id)}>Related diary</button>
        {!lock && <button className="folio-stone" onClick={() => track?.({ id: current.id, paused: true })}>Pause tracking</button>}
      </section>}
      {lock && <p>{lock}</p>}
      {paused && !lock && <button className="folio-stone" onClick={() => track?.({ id: paused.id })}>Resume · {paused.title}</button>}
      <GoalsSection rows={leads} heading="Nearby clues and opportunities" />
      {more.length > 0 && <details><summary>{current ? 'Nearby clues and opportunities' : 'More nearby clues'} ({more.length})</summary>
        <GoalsSection rows={more} heading="Local leads" />
      </details>}
      {preparation.length > 0 && <details><summary>Preparation and settlement ({preparation.length})</summary>
        <GoalsSection rows={preparation} heading="Materials and plans" />
      </details>}
      {alternatives.length + travel.length > 0 && <details>
        <summary>Other known adventures and travel ({alternatives.length + travel.length})</summary>
        {alternatives.map(t => <div className="adventure" key={t.id}>
          <strong>{t.title}</strong> · {t.phase}
          <button className="folio-stone" disabled={!!lock} onClick={() => track?.({ id: t.id })}>Follow · {t.title}</button>
        </div>)}
        <GoalsSection rows={travel} heading="Travel" />
      </details>}
      {current && road ? <details><summary>Settlement history and plans</summary>
        <SettlingSection road={road} />
      </details> : <SettlingSection road={road} />}
      {canEnd && <section className="diary-section"><h3>If you stopped here</h3>
        <button type="button" className="ending-open folio-stone" data-stone="sandstone" onClick={onEnding}>See who would come</button>
      </section>}
    </section>
  </Modal>;
}
