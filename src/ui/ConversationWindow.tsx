import type { ReactNode } from 'react';
import { Modal } from './Modal';

/** Presentation only. Each caller owns its dialogue, choices and dismissal. */
export function ConversationWindow({ label, onClose, children }: {
  label: string; onClose: () => void; children: ReactNode;
}) {
  return <Modal open label={label} onClose={onClose} veilClassName="diary-veil activity-veil conversation-veil">
    {children}
  </Modal>;
}
