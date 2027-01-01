import type { Satchel } from '../content/satchel';
import { SOMA_SPECIMEN } from '../content/somaFieldwork';

export interface SatchelStripProps {
  satchel: Satchel;
  /** Opens the full satchel, for the detail this deliberately leaves out. */
  onOpen: () => void;
  /** Takes the strip off the screen. The map sheet's switch brings it back. */
  onHide: () => void;
}

export function SatchelStrip({ satchel, onOpen, onHide }: SatchelStripProps) {
  return <div className="satchel-strip folio-compact">
    <button type="button" className="satchel-strip-open" onClick={onOpen} aria-label="Satchel, open equipment">
      <span className="satchel-strip-empty">{satchel[SOMA_SPECIMEN] ? 'Soma specimen' : 'Equipment'}</span>
    </button>
    <button type="button" className="satchel-strip-hide" onClick={onHide}
      aria-label="Put the satchel away — show it again from the Map sheet">×</button>
  </div>;
}
