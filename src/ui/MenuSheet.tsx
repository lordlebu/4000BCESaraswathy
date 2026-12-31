import { Ornament } from './Ornament';
import type { ReactNode } from 'react';
import { Modal } from './Modal';
import { NotebookMark } from './NotebookMark';

type LedgerSeal = 'elephant' | 'rhino';

export function LedgerHeading({ children, seal }: { children: ReactNode; seal?: LedgerSeal }) {
  return <h2 className="ledger-heading">
    {seal ? <Ornament kind={seal} /> : <NotebookMark kind="section" />}
    {children}
    <Ornament kind="studded" />
  </h2>;
}

/** The same paper and heading also serve live controls that stay beside their scene. */
export function SheetPanel({ title, onClose, children, className, bodyClassName, label, id, seal }: {
  title: string; onClose: () => void; children: ReactNode; className?: string; label?: string;
  id?: string; bodyClassName?: string; seal?: LedgerSeal;
}) {
  const content = <>
    <LedgerHeading seal={seal}>{title}</LedgerHeading>
    {children}
    <button type="button" className="offer folio-stone" data-stone="slate" onClick={onClose}>Close</button>
  </>;
  return <section id={id} aria-label={label} data-paper="ruled"
    className={`diary menu-sheet folio folio-ledger notebook-settings ${className ?? ''}`.trim()}>
    {bodyClassName ? <div className={bodyClassName}>{content}</div> : content}
  </section>;
}

export function MenuSheet({ title, onClose, children, seal, className, compact = false }: {
  title: string; onClose: () => void; children: ReactNode; compact?: boolean; className?: string; seal?: LedgerSeal;
}) {
  return <Modal open label={title} onClose={onClose} closeOnBackdrop>
    <SheetPanel seal={seal} title={title} onClose={onClose} className={[compact && 'menu-sheet-compact', className].filter(Boolean).join(' ')}>{children}</SheetPanel>
  </Modal>;
}
