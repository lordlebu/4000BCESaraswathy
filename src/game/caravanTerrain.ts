import type { ExpeditionLayout } from '../world/expeditionLayout';
import { tileHash } from '../world/rng';
import { pathMask } from './pathMask';

// Follow the actual wheel line, softening corners across half the distance to
// each neighbouring checkpoint. The rounded apex stays within the road width.
function wheelLine(layout: ExpeditionLayout, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const points = [...layout.checkpoints];
  if (points[0]!.x > points.at(-1)!.x) points.reverse();
  ctx.moveTo(0, points[0]!.d * 32);
  for (const [i, p] of points.entries()) {
    const next = points[i+1] ?? p;
    ctx.quadraticCurveTo(p.x * 32, p.d * 32, (p.x + next.x) * 16, (p.d + next.d) * 16);
  }
  ctx.lineTo(width, points.at(-1)!.d * 32);
  for (const [size, alpha] of [[40,.16],[32,.36],[25,.72],[17,.88]] as const) {
    ctx.lineWidth = size;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }
  return ctx.getImageData(0,0,width,height).data;
}

// Bake once on scene entry. None of these marks changes the signed road,
// changes a walking surface or introduces an obstacle.
export function caravanGround(ctx: CanvasRenderingContext2D, layout: ExpeditionLayout) {
  const { terrain, layBy } = layout;
  const { width: w, height: h } = ctx.canvas;
  const line = wheelLine(layout,w,h);
  const trail = pathMask(terrain,w,h,.86,t => Boolean(layout.trails?.has(t.x + ',' + t.y)));
  const ink = ctx.createImageData(w,h);
  const phase = tileHash(terrain.seed,0,0,'bank') % 63;
  const centre = layBy?.area;
  const bound = (n: number, max: number) => Math.max(0, Math.min(max - 1, Math.round(n)));
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const tile = terrain.tiles[y>>5]![x>>5]!;
    if (tile.biome === 'river') continue;
    // Moisture follows the shared river axis across map boundaries. Carry a
    // band of olive alluvium through the sandy middle reaches.
    const alluvium = Math.max(0, 1 - Math.abs(tile.moisture - .37) * 5);
    const dry = tile.biome === 'desert';
    const bank = Math.sin(x/43+y/31+phase) + Math.cos(y/19-x/37);
    const ripple = Math.sin(y/6 + x/11) + Math.cos(x/4-y/8);
    const grain = ((Math.imul(x+31,73856093) ^ Math.imul(y+17,19349663)) >>> 9) % 11 - 5;
    const u = bound(x + 4*Math.sin(y/37+phase) + ripple + grain*.19,w);
    const v = bound(y + 4*Math.sin(x/41+phase) + ripple + grain*.19,h);
    const k = (v*w+u)*4+3;
    const edge = line[k]! / 255;
    const bed = Math.min(1,edge * (dry ? 1.26 : .98) + edge*(bank*.16+ripple*.09));
    const yard = centre ? Math.max(0,1 - ((u/32-centre.x)/2.32)**2 - ((v/32-centre.d)/1.9)**2) : 0;
    const wear = Math.max(bed,trail[k]!/380,yard*.86);
    const i = (y*w+x)*4;
    const value = bank*6+ripple*2+grain*.64 + (edge > .6 && edge < .94 ? -12 : 0);
    if (wear > 0) {
      ink.data[i] = (dry ? 197 : 184)+value;
      ink.data[i+1] = (dry ? 149 : 142)+value;
      ink.data[i+2] = 90+value;
      ink.data[i+3] = 221*wear;
    } else {
      const lush = tile.moisture > .48;
      ink.data[i] = (dry ? 223 - 93*alluvium : lush ? 68 : 145)+value;
      ink.data[i+1] = (dry ? 151 - 12*alluvium : lush ? 134 : 149)+value;
      ink.data[i+2] = (dry ? 97 : 81)+value;
      ink.data[i+3] = 71+alluvium*45+bank*24+ripple*8;
    }
  }
  ctx.putImageData(ink,0,0);
}
