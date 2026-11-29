import type { EventStranger } from '../content/events';
import { ELAMITE_APPEARANCES } from '../content/elamitePeople';
import { PAINTED_APPEARANCE } from '../content/npcAppearance';
import { bindingCandidates, dedicated, shared, ref, type VisualBinding } from './visualBinding';
import { Artwork } from './Artwork';

const caravanFaces = new Set<string>(Object.values(ELAMITE_APPEARANCES).map(({ portraitId }) => portraitId));

export function strangerFaceBinding(portraitId: string): VisualBinding | undefined {
  if (portraitId === 'enkidu' || caravanFaces.has(portraitId)) {
    return dedicated(ref('caravan-portraits', portraitId));
  }
  return Object.hasOwn(PAINTED_APPEARANCE, portraitId) ? shared(ref('faces', portraitId)) : undefined;
}

export function paintedFaceFor(stranger: EventStranger): string | null {
  return bindingCandidates(strangerFaceBinding(stranger.look.portraitId))[0]?.url ?? null;
}

export interface StrangerFaceProps {
  stranger: EventStranger;
  size?: number;
  frameClassName?: string;
  variant?: 'portrait' | 'action';
}

export function StrangerFace({ stranger, size = 40, variant = 'portrait', frameClassName }: StrangerFaceProps) {
  const className = variant === 'action' ? 'tile-action-portrait' : 'person-portrait';
  return (
    <Artwork
      className={`${className} is-painted stranger-face`}
      sources={bindingCandidates(strangerFaceBinding(stranger.look.portraitId))}
      frame={frameClassName ? image => <div className={frameClassName}>{image}</div> : undefined}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
