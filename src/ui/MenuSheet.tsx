import type { ReactNode } from 'react';
import { Modal } from './Modal';
import { NotebookMark } from './NotebookMark';

/** The same paper and heading also serve live controls that stay beside their scene. */
export function SheetPanel({ title, onClose, children, className, bodyClassName, label, id }: {
  title: string; onClose: () => void; children: ReactNode; className?: string; label?: string;
  id?: string; bodyClassName?: string;
}) {
  const content = <>
    <h2><NotebookMark kind="section" /> {title}</h2>
    {children}
    <button type="button" className="offer folio-stone" data-stone="slate" onClick={onClose}>Close</button>
  </>;
  return <section id={id} aria-label={label} data-paper="ruled"
    className={`diary menu-sheet folio folio-ledger notebook-settings ${className ?? ''}`.trim()}>
    {bodyClassName ? <div className={bodyClassName}>{content}</div> : content}
  </section>;
}

export function MenuSheet({ title, onClose, children, compact = false }: {
  title: string; onClose: () => void; children: ReactNode; compact?: boolean;
}) {
  return <Modal open label={title} onClose={onClose} closeOnBackdrop>
    <SheetPanel title={title} onClose={onClose} className={compact ? 'menu-sheet-compact' : undefined}>{children}</SheetPanel>
  </Modal>;
}
