import type { World, Tile } from '../world/types';
import { TERRAIN_STEP } from './twinTerrain';

const CELL = 32;
export function pathMask(world: World, width: number, height: number,
  scale = 1, path = (tile: Tile) => Boolean(tile.road)): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.lineCap = 'round';
  for (const [lineWidth, alpha] of [[17, .24], [14, .41], [11, .79]] as const) {
    ctx.lineWidth = lineWidth * scale;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (const row of world.tiles) for (const tile of row) {
      if (!path(tile)) continue;
      const x = (tile.x + .5) * CELL;
      const y = (tile.y + .5) * CELL;
      const ends = TERRAIN_STEP.filter(([dx, dy]) => {
        const other = world.tiles[tile.y + dy]?.[tile.x + dx];
        return other && path(other);
      });
      if (ends.length === 2) {
        const [a, b] = ends;
        ctx.moveTo(x + a![0] * CELL / 2, y + a![1] * CELL / 2);
        ctx.quadraticCurveTo(x, y, x + b![0] * CELL / 2, y + b![1] * CELL / 2);
      } else for (const [dx, dy] of ends) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx * CELL / 2, y + dy * CELL / 2);
      }
    }
    ctx.stroke();
  }
  return ctx.getImageData(0, 0, width, height).data;
}
