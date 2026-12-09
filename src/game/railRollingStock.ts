import type { RailPreviewFrame } from '../world/railPreview';

export const RAIL_CONTACT_ROW = 26;

export function drawRailTrack(target: CanvasRenderingContext2D, track: HTMLImageElement,
  y: number, distance: number) {
  for (let x = -((distance % track.width + track.width) % track.width); x < target.canvas.width; x += track.width) {
    target.drawImage(track, x, y);
  }
}

export function railWheelPhase(frame: RailPreviewFrame, distance: number) {
  if (frame.reduced) return 0;
  if (frame.sceneryPosition === undefined &&
    (frame.phase === 'Parked' || frame.phase === 'Station stop' || frame.phase === 'Arrived')) return 0;
  return ((Math.floor(distance / 2) % 4) + 4) % 4;
}
