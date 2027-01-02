import type Phaser from 'phaser';
import { forkDistance, lakeRadius, onSlope, section } from '../world/meruAscent';
import { tileHash } from '../world/rng';
import type { World } from '../world/types';
import { depthFor, ROW_SLOT } from './frames';
import { MERU_PROP_FRAMES } from './meruScenery';
import { frameTerrain, groundStep, meadowShift, mirror, noiseField, sampleMaterials } from './meruTerrain';
import { pathMask } from './pathMask';
import type { Placement } from './scenePlan';

// Keep the watch on the visible side of the mist and leave the approach
// free for the last walker in the party. Interactions stay on the POI tiles.
export const ascentCustodians = [
  ['sentinel', 19, 16], ['gardener', 16, 10], ['keeper', 25, 6]
] as const;

export const ASCENT_ART = 'meru:ascent';
const frames = [
  [1, 0, 408, 391], [414, 47, 409, 328], [827, 38, 427, 324],
  [0, 395, 406, 395], [409, 405, 413, 385], [828, 399, 426, 395]
] as const;
export function ascentTerrain(scene: Phaser.Scene, world: World) {
  const atlas = scene.textures.get(ASCENT_ART);
  if (!atlas.has('0')) frames.forEach(([x, y, w, h], i) => atlas.add(i, 0, x, y, w, h));
  const key = 'meru:upper-ground';
  const width = world.width * 32, height = world.height * 32;
  const texture = scene.textures.createCanvas(key, width, height)!;
  const ctx = texture.getContext();
  const image = ctx.createImageData(width, height);
  const paths = pathMask(world, width, height);
  const patches = sampleMaterials(scene);
  const noise = noiseField(world.seed, width, height, 25, 'snowline');
  const detail = noiseField(world.seed, width, height, 7, 'scree');
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  // Interpolate the same cross-sections that bound the walk. Texture noise
  // breaks up the margins without moving a single collision cell.
  for (let y = 0; y < height; y++) {
    const gy = y / 32 - .5;
    const row = Math.floor(gy);
    const lo = section(row), hi = section(row + 1);
    const centre = lo.centre + (hi.centre - lo.centre) * (gy - row);
    const radius = lo.radius + (hi.radius - lo.radius) * (gy - row);
    for (let x = 0; x < width; x++) {
      const gx = x / 32 - .5;
      const n = noise(x, y), grit = detail(x, y);
      const grain = (mirror(y) * 128 + mirror(x)) * 4;
      const at = (y * width + x) * 4;
      const rise = gy + 1.7 * n + .42 * grit;
      const flank = Math.abs(gx - centre) - radius - .76 * Math.sin(gx * .87 + gy);
      const cliff = clamp(.55 + flank * .85 + grit * .25);
      const stone = clamp((52 - rise) * .42) * clamp((rise - 14) * .48);
      const exposure = Math.sin(gy * 2.4 + gx * .9 + n) * .21 + .64 * n + .17 * grit;
      const snow = clamp(Math.min(rise - 15, 41 - rise) * .46) * clamp(.96 + exposure - cliff * .93);
      const shore = Math.min(lakeRadius(gx, gy), forkDistance(gx, gy) * 1.6) + .08 * n + .03 * grit;
      const wet = clamp((1.04 - shore) * 10);
      const deep = clamp((1 - shore) * .55);
      const apron = Math.min(((gx - 24) / 3.9) ** 2 + ((gy - 5) / 1.7) ** 2,
        ((gx - 11) / 2.4) ** 2 + ((gy - 44) / 1.35) ** 2);
      const worn = clamp(.81 - apron * .65 + n * .21 + grit * .09);
      const path = paths[at + 3]! / 255;
      const grass = clamp(.48 + n * .71 + grit * .27 + clamp(1.7 - shore));
      const rock = Math.max(stone, cliff, clamp((1.28 - shore) * 3));
      const green = groundStep(grass);
      const drift = 1 - cliff * .2 + exposure * .12;
      for (let c = 0; c < 3; c++) {
        const i = grain + c;
        // Retain the exact snow blend, including partially covered pixels.
        const greens = snow > 0 ? patches[0]![i]! * (1 - grass) + patches[1]![i]! * grass
          : patches[0]![i]! * (1 - green) + patches[1]![i]! * green + meadowShift(c, green, green) * .68;
        const scree = patches[2]![i]! * (1 - cliff) + patches[3]![i]! * cliff;
        const ground = greens + (scree - greens) * rock;
        const frost = scree * .39 + 142 + c * 12;
        const soil = (ground + (frost - ground) * snow) * drift;
        const trail = Math.max(worn, path * (.9 - snow * .46));
        const water = 94 + 43 * c - deep * (76 - c * 7) + grit * 10 + n * 8;
        image.data[at + c] = (soil + (patches[4]![i]! - soil) * trail) * (1 - wet) + water * wet;
      }
      image.data[at + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return frameTerrain(texture, world, key);
}

export function ascentScenery(world: World) {
  const result: Placement[] = [];
  function place(prop: number | typeof MERU_PROP_FRAMES[number], x: number, y: number, spanTiles: number,
    twinShadow: Placement['twinShadow']) {
    const local = typeof prop === 'number';
    result.push({ x, y, spanTiles, sheet: local ? 'ascentArt' : 'meruArt',
      frame: local ? prop : MERU_PROP_FRAMES.indexOf(prop), depth: depthFor(y, ROW_SLOT.undergrowth),
      name: 'meru:upper-' + prop, twinShadow });
  }
  place('steps', 17, 66, 1.1, 'contact');
  place('moss-ledge', 16, 66, 1.42, 'outcrop');
  place('pale-ledge', 18, 66, 1.33, 'outcrop');
  place(0, 15, 64, 3.5, 'tree');
  place('hearth', 24, 57, .65, 'contact');
  place(1, 24, 56, 2.6, 'wall');
  place(1, 11, 44, 3.5, 'wall');
  place('bench', 14, 45, 1.3, 'contact');
  // A continuous shoulder of the ridge, with broken rock below the snow.
  place(2, 25, 31, 4.6, 'outcrop');
  place('pale-ledge', 23, 32, 2.14, 'outcrop');
  place('talus', 24, 33, 1.21, 'contact');
  place('boulders', 22, 34, .63, 'contact');
  place(3, 13, 21, 3.4, 'outcrop');
  place('talus', 11, 22, 1.45, 'contact');
  place('pale-ledge', 15, 21, 1.74, 'outcrop');
  place('boulders', 17, 15, .66, 'contact');
  place('verge', 19, 14, .83, 'contact');

  // The keeper's path follows the dry side of the watercourse. Leave
  // the threshold, shore and meeting place clear for conversations.
  // Decorative plants have no action, collection target or collision.
  for (const [x, y] of [[10, 7], [12, 8], [14, 6]] as const) {
    result.push({ x, y, sheet: 'meruLotus', frame: 0, spanTiles: .59,
      name: 'meru:blue-lotus', depth: depthFor(y, ROW_SLOT.underfoot) });
  }
  for (const [x, y] of [[12, 10], [15, 5], [20, 34], [14, 44]] as const) {
    result.push({ x, y, sheet: 'meruBrahma', frame: 0, spanTiles: .42,
      name: 'meru:brahmakamalam', depth: depthFor(y, ROW_SLOT.undergrowth) });
  }
  place(4, 16, 8, 2.16, 'wall');
  place('moss-ledge', 14, 9, 1.27, 'outcrop');
  place('verge', 13, 10, .81, 'contact');
  place('juniper', 10, 10, 1.17, 'tree');
  place(0, 9, 9, 2.77, 'tree');
  place('talus', 11, 10, .94, 'contact');
  for (const [x, y, spanTiles] of [[16, 7, .67], [17, 7, .51], [14, 10, .48]] as const) {
    result.push({ x, y, spanTiles, sheet: 'meruSoma', frame: 0, twinShadow: 'contact',
      name: 'meru:custodial-bed', depth: depthFor(y, ROW_SLOT.undergrowth) });
  }
  place(5, 24, 5, 3.3, 'house');
  place(1, 27, 7, 2.13, 'wall');
  place('bench', 26, 6, .88, 'contact');
  place('hearth', 25, 7, .61, 'contact');
  place('moss-ledge', 22, 5, 1.42, 'outcrop');
  place(0, 21, 5, 2.33, 'tree');
  place('verge', 22, 7, .69, 'contact');
  place('juniper', 28, 6, 1.55, 'tree');
  place('talus', 24, 8, .81, 'contact');
  for (const row of world.tiles) for (const tile of row) {
    const { x, y } = tile;
    if (x < 2 || x > 33 || y < 2 || y > 67 || onSlope(tile) || tile.biome !== 'mountains') continue;
    const side = onSlope({ x: x + 1, y }) ? -1 : onSlope({ x: x - 1, y }) ? 1 : 0;
    if (!side) continue;
    const hash = tileHash(world.seed, x, y, 'upper-verge');
    if (hash % 5 > 1 || result.some(p => Math.abs(x - p.x) < 2 && Math.abs(y - p.y) < 2)) continue;
    const size = 1.9 + (hash % 13) / 12;
    if (y > 51 || y < 14) {
      place(hash % 3 ? 'shade-tree' : 0, x + side, y, size, 'tree');
      place('verge', x, y, .8, 'contact');
    } else {
      place(y >= 39 && hash % 3 ? 'scar-ledge' : 'pale-ledge', x + side, y, size, 'outcrop');
      place(y < 39 ? 'boulders' : 'talus', x, y, .95, 'contact');
    }
  }
  return result;
}
