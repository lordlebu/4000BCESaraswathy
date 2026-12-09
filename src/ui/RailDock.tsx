import type { ReactNode } from 'react';
import { ActionDock } from './ActionDock';
import type { TileAction } from './TileActions';

export function railAction(id: string, label: string, onDo: () => void, blocked: string | null = null): TileAction {
  return { id, label, onDo, blocked, mark: null };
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
