import type { Point, World } from '../world/types';

/** Framing and sight for a continuous walking scene. Panels only shift the follow offset. */
export const trailView = { across: 10, portrait: 6, down: 7, tilePixels: 85, sight: 4, figureScale: 2 };

// Reserve one row for the regional journal. Keep this independent of the
// expanded panel height so reading a page never triggers a zoom change.
export const regionalView = { ...trailView, down: trailView.down + 1 };

export function fieldFit(width: number, height: number, tile: number, view?: typeof trailView) {
  if (!view) return width / (tile * 16);
  const across = Math.max(view.portrait, Math.min(view.across, width / view.tilePixels));
  return Math.min(width / across, height / view.down) / tile;
}

/** The outer ring is remembered in the same save as the ground underfoot. */
export function revealGround(world: World, at: Point, sight: number,
  reveal: (x: number, y: number, visible: boolean) => void) {
  for (let dy = -sight - 1; dy <= sight + 1; dy++) {
    for (let dx = -sight - 1; dx <= sight + 1; dx++) {
      const x = at.x + dx, y = at.y + dy;
      if (x < 0 || y < 0 || x >= world.width || y >= world.height) continue;
      const distance = Math.hypot(dx, dy);
      if (distance <= sight + 1) reveal(x, y, distance <= sight);
    }
  }
}
