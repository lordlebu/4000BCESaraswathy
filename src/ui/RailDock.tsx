import type { ReactNode } from 'react';
import { ActionDock } from './ActionDock';
import type { TileAction } from './TileActions';

export function railAction(id: string, label: string, onDo: () => void, blocked: string | null = null): TileAction {
  const boarding = id.startsWith('rail-board-') || id === 'rail-reboard' || id === 'rail-leave-region';
  return { id, label, onDo, blocked, mark: null,
    stone: boarding ? 'lapis' : id === 'rail-skip-arrival' ? 'slate' : undefined };
}

export function RailDock({ label, actions, compact, children }: {
  label: string;
  actions: readonly TileAction[];
  compact?: boolean;
  children?: ReactNode;
}) {
  return <ActionDock label={label} height="peek" occupant="railway" className={compact ? 'rail-dock rail-cabin-dock' : 'rail-dock'} actions={actions}>
    {children && <div className="rail-dock-note">{children}</div>}
  </ActionDock>;
}
