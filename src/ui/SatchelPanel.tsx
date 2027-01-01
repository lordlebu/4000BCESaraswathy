import { SOMA_SPECIMEN } from '../content/somaFieldwork';
import type { Satchel } from '../content/satchel';
import { Modal } from './Modal';
import { LedgerHeading } from './MenuSheet';

export function SatchelPanel({ satchel, open, onClose }: {
  satchel: Satchel; open: boolean; onClose: () => void;
}) {
  if (!open) return null;
  return <Modal open label="Satchel" onClose={onClose}>
    <section className="diary diary-filling folio folio-ledger notebook-settings" data-paper="ruled">
      <header className="diary-head">
        <LedgerHeading>Satchel</LedgerHeading>
        <button type="button" className="diary-close folio-stone" onClick={onClose}>Close</button>
      </header>
      <section className="diary-section">
        <h3>Equipment</h3>
        <p>Bow · Unlimited arrows</p>
        <p>Reusable boat at eligible crossings</p>
        {!!satchel[SOMA_SPECIMEN] && <p>Protected Soma specimen · For Ila</p>}
      </section>
    </section>
  </Modal>;
}
