import type { ComponentProps } from 'react';
import { Ornament } from './Ornament';

export function NarrativeCorners() {
  return <span className="narrative-corners" aria-hidden="true">
    <Ornament kind="engraved" /><Ornament kind="engraved" />
  </span>;
}

export function NarrativePaper({ className = '', children, ...props }: ComponentProps<'div'>) {
  return (
    <div {...props} className={`activity-body narrative-paper folio folio-framed notebook-settings ${className}`} data-paper="fibre">
      <NarrativeCorners />
      {children}
    </div>
  );
}

/** A small maker's seal and rule use the existing space below the event passage. */
export function NarrativeDivider() {
  return <span className="narrative-divider" aria-hidden="true">
    <Ornament kind="bull" /><Ornament kind="diamond" />
  </span>;
}
