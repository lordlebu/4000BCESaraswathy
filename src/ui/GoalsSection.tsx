// What the traveller could be working towards, at the head of the diary
// (`docs/satchel-and-hearth.md`, phase 8).
//
// The dock has room for one line -- the pin, or the next step -- and this is where the rest are
// listed: what is pinned, the next building stage, who has something new to say, and places not yet
// seen. Anything that can be pinned has its Pin or Unpin button here, so a goal is one tap from
// becoming the line in the dock. A readout otherwise; the rules are `content/goals.ts` and
// `content/guide.ts`, asked by App.

export interface GoalRow {
  /** A stable key. */
  id: string;
  group?: 'prepare' | 'travel' | 'local';
  line: string;
  /** Present when the row can be pinned or unpinned from here. */
  action?: { label: string; onDo: () => void } | null;
  pin?: { on: boolean; label: string; toggle: () => void };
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
            {row.action && <button type="button" className="recipe-pin folio-stone" data-stone="sandstone" aria-label={`${row.action.label}: ${row.line}`} onClick={row.action.onDo}>{row.action.label}</button>}
            {row.pin && (
              <button
                type="button"
                className="recipe-pin folio-stone" data-stone="sandstone"
                aria-pressed={row.pin.on}
                aria-label={`${row.pin.on ? 'Unpin' : 'Pin'} ${row.pin.label}`}
                onClick={row.pin.toggle}
              >
                {row.pin.on ? 'Unpin' : 'Pin'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
