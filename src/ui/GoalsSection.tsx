export interface GoalRow {
  /** A stable key. */
  id: string;
  group?: 'travel' | 'local';
  line: string;
  action?: { label: string; onDo: () => void } | null;
}

export function GoalsSection({ rows, heading }: { rows: readonly GoalRow[]; heading?: string }) {
  if (rows.length === 0) return null;
  return (
    <section className="diary-section goals">
      <h3 id={heading ? undefined : "notebook-goals"} tabIndex={-1}>{heading ?? "Goals"}</h3>
      <ul className="goal-list">
        {rows.map((row) => (
          <li key={row.id} className="goal-row">
            <span className="goal-line">{row.line}</span>
            {row.action && <button type="button" className="folio-stone" data-stone="sandstone" aria-label={`${row.action.label}: ${row.line}`} onClick={row.action.onDo}>{row.action.label}</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
