import type { ReactNode } from 'react';
import { Modal } from './Modal';

/** An on-demand menu using the ordinary diary paper and modal focus handling. */
export function MenuSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <Modal open label={title} onClose={onClose} closeOnBackdrop>
    <section className="diary menu-sheet">
      <h2>{title}</h2>
      {children}
      <button type="button" className="offer" onClick={onClose}>Close</button>
    </section>
  </Modal>;
}
