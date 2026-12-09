import type { ReactNode } from 'react';
import { Modal } from './Modal';

/** The same paper and heading also serve live controls that stay beside their scene. */
export function SheetPanel({ title, onClose, children, className, label, id }: {
  title: string; onClose: () => void; children: ReactNode; className?: string; label?: string;
  id?: string;
}) {
  return <section id={id} aria-label={label} className={className ? `diary menu-sheet ${className}` : 'diary menu-sheet'}>
    <h2>{title}</h2>
    {children}
    <button type="button" className="offer" onClick={onClose}>Close</button>
  </section>;
}

export function MenuSheet({ title, onClose, children, compact = false }: {
  title: string; onClose: () => void; children: ReactNode; compact?: boolean;
}) {
  return <Modal open label={title} onClose={onClose} closeOnBackdrop>
    <SheetPanel title={title} onClose={onClose} className={compact ? 'menu-sheet-compact' : undefined}>{children}</SheetPanel>
  </Modal>;
}
