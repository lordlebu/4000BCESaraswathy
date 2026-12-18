import type { FieldSprite } from './caravanScenery';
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
export function caravanGround(ctx: CanvasRenderingContext2D, layout: ExpeditionLayout,
  plants: FieldSprite[], materials: Uint8ClampedArray[]) {
  const { terrain, layBy } = layout;
  const { width: w, height: h } = ctx.canvas;
  const line = wheelLine(layout,w,h);
  const trail = pathMask(terrain,w,h,.86,t => Boolean(layout.trails?.has(t.x + ',' + t.y)));
  const ink = ctx.createImageData(w,h);
  // Reuse the approved meadow, moss, shale and cultivated earth patches
  // from the foothills. The influence falls off before the wheel ruts.
  const influence = new Uint8Array(w*h);
  const material = new Uint8Array(w*h);
  for (const plant of plants) {
    if (!plant.shadow) continue;
    const cultivated = plant.art.startsWith('orchard') || plant.art === 'woven-bed';
    const layer = cultivated ? 4 : plant.art === 'boulders' || plant.art === 'termite-spire' ? 2 : 1;
    const x0 = Math.round(plant.x*32), y0 = Math.round(plant.d*32);
    const rx = cultivated ? 58 : 44, ry = cultivated ? 42 : 31;
    for (let y=Math.max(0,y0-ry); y<Math.min(h,y0+ry); y++) {
      for (let x=Math.max(0,x0-rx); x<Math.min(w,x0+rx); x++) {
        const weight = Math.floor(255*(1-((x-x0)/rx)**2-((y-y0)/ry)**2));
        if (weight <= influence[y*w+x]!) continue;
        influence[y*w+x] = weight;
        material[y*w+x] = layer;
      }
    }
  }
  const phase = tileHash(terrain.seed,0,0,'bank') % 63;
  const centre = layBy?.area;
  const bound = (n: number, max: number) => Math.max(0, Math.min(max - 1, Math.round(n)));
  // Sample broad banks between cell centres. The warp displaces colour only,
  // leaving collision, overdraw placement and the wheel line independent.
  const soil = terrain.tiles.map(row => row.map(tile => {
    const arid = tile.biome === 'desert' ? 1 : 0;
    const water = tile.biome === 'river' ? 1 : 0;
    const silt = Math.max(0, 1 - Math.abs(tile.moisture - .37) * 5);
    const lush = Math.max(0, Math.min(1, (tile.moisture - .4) * 4));
    return [arid, water, 159 + arid*(58-58*silt) - lush*38 - water*49,
      160 + arid*(9-19*silt) - lush*7 - water*20, 91 + arid*14 - lush*5, silt];
  }));
  const blend = new Float32Array(6);
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const bank = Math.sin(x/43+y/31+phase) + Math.cos(y/19-x/37);
    const ripple = Math.sin(y/6 + x/11) + Math.cos(x/4-y/8);
    const grain = ((Math.imul(x+31,73856093) ^ Math.imul(y+17,19349663)) >>> 9) % 11 - 5;
    const u = bound(x + 4*Math.sin(y/37+phase) + ripple + grain*.19,w);
    const v = bound(y + 4*Math.sin(x/41+phase) + ripple + grain*.19,h);
    const sx = Math.max(0,Math.min(terrain.width-1, u/32-.5 + .38*bank + .06*ripple));
    const sy = Math.max(0,Math.min(terrain.height-1, v/32-.5 + .29*Math.cos(x/17+y/23) + .07*ripple));
    sampleSoil(soil, sx, sy, blend);
    const dry = blend[0]!, water = blend[1]!;
    if (water >= 1) continue;
    const k = (v*w+u)*4+3;
    const edge = line[k]! / 255;
    const bed = Math.min(1,edge * (.98 + dry*.28) + edge*(bank*.16+ripple*.09));
    const yard = centre ? Math.max(0,1 - ((u/32-centre.x)/2.32)**2 - ((v/32-centre.d)/1.9)**2) : 0;
    const wear = Math.max(bed,trail[k]!/380,yard*.86);
    const i = (y*w+x)*4;
    const value = bank*6+ripple*2+grain*.64 + (edge > .6 && edge < .94 ? -12 : 0);
    const mix = Math.min(1,wear*1.15);
    const rim = 4*(dry*(1-dry) + water*(1-water));
    const cover = Math.min(245, 109 + blend[5]!*23 + bank*17 + ripple*7 + rim*156);
    ink.data[i] = blend[2]!*(1-mix) + (184+dry*13)*mix + value;
    ink.data[i+1] = blend[3]!*(1-mix) + (142+dry*7)*mix + value;
    ink.data[i+2] = blend[4]!*(1-mix) + 90*mix + value;
    const zone = v*w+u;
    const strength = influence[zone]!/255;
    const layer = material[zone]!;
    const patch = materials[layer]!;
    const pixel = (((y+layer*23)&127)*128 + ((x+layer*11)&127))*4;
    const amount = (.28 + strength*.68)*(1-mix)*(1-water);
    for (let c=0; c<3; c++) {
      ink.data[i+c] = ink.data[i+c]!*(1-amount) + patch[pixel+c]!*amount;
    }
    ink.data[i+3] = Math.max((cover+strength*80)*(1-water), 226*wear);
  }
  ctx.putImageData(ink,0,0);
}

export function sampleSoil(soil: number[][][], sx: number, sy: number, blend: Float32Array) {
  const left = Math.floor(sx), right = Math.ceil(sx), top = Math.floor(sy), bottom = Math.ceil(sy);
  const a = soil[top]![left]!, b = soil[top]![right]!, c = soil[bottom]![left]!, d = soil[bottom]![right]!;
  const fx = sx-left, fy = sy-top;
  for (let j=0; j<blend.length; j++) {
    blend[j] = (a[j]!*(1-fx)+b[j]!*fx)*(1-fy)+(c[j]!*(1-fx)+d[j]!*fx)*fy;
  }
}
