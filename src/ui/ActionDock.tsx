import type { ReactNode, Ref } from 'react';
import type { DockHeight } from './surface';
import { TileActions, type TileAction } from './TileActions';

/** A short readout or a readable occupant above the same pinned action rail. */
export function ActionDock({ label, height, occupant, actions, children, className, ref }: {
  label: string;
  height: DockHeight;
  occupant: string;
  actions?: readonly TileAction[];
  children?: ReactNode;
  className?: string;
  ref?: Ref<HTMLElement>;
}) {
  return <section ref={ref} className={className ? `dock ${className} folio-compact` : 'dock folio-compact'} data-height={height}
    data-occupant={occupant} aria-label={label}>
    {children}
    {actions && <TileActions actions={actions} variant="rail" />}
  </section>;
}
