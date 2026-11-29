import type { EventStranger } from '../content/events';
import { art } from './art';
import { Artwork } from './Artwork';

export function paintedFaceFor(stranger: EventStranger): string | null {
  const { portraitId } = stranger.look;
  return art('caravan-portraits', portraitId) ?? art('faces', portraitId);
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
      sources={[paintedFaceFor(stranger)]}
      frame={frameClassName ? image => <div className={frameClassName}>{image}</div> : undefined}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
