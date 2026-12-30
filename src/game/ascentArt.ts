import type Phaser from 'phaser';
import { onSlope } from '../world/meruAscent';
import { tileHash } from '../world/rng';
import type { World } from '../world/types';
import { depthFor, ROW_SLOT } from './frames';
import { MERU_PROP_FRAMES } from './meruScenery';
import { frameTerrain, mirror, noiseField, sampleMaterials } from './meruTerrain';
import { pathMask } from './pathMask';
import type { Placement } from './scenePlan';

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
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const n = noise(x, y);
    const row = world.tiles[Math.floor(y / 32)]!;
    const tile = row[Math.floor(x / 32)]!;
    const bank = tile.biome === 'river', cliff = tile.biome === 'mountains';
    const rise = y / 32 + 1.5 * n;
    const snow = Math.max(0, Math.min(1, rise - 15, 40 - rise));
    const base = cliff ? 3 : bank ? 1 : snow || rise < 51 && rise > 39 && n > -.2 ? 2 : n > .1 ? 0 : 1;
    const at = (y * width + x) * 4;
    const grain = (mirror(y) * 128 + mirror(x)) * 4;
    const path = paths[at + 3]! / 255;
    for (let c = 0; c < 3; c++) {
      const v = patches[base]![grain + c]!;
      const ground = bank ? v * .41 + 25 + c * 44 : v * (cliff ? .75 : 1);
      const ice = v * .54 + (cliff ? 40 : 122) + c * 13;
      image.data[at + c] = (ground + (ice - ground) * snow) * (1 - path) + patches[4]![grain + c]! * path;
    }
    image.data[at + 3] = 255;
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
  place(0, 15, 64, 3.5, 'tree');
  place('hearth', 24, 57, 1, 'contact');
  place('shelter', 22, 57, 2.6, 'wall');
  place(1, 11, 44, 3.5, 'wall');
  place('bench', 14, 45, 1.3, 'contact');
  place(2, 23, 32, 4.3, 'outcrop');
  place(3, 13, 21, 3.8, 'outcrop');
  place('steps', 18, 14, 1.2, 'contact');
  place(4, 15, 8, 2.1, 'wall');
  place(5, 24, 5, 4, 'house');
  place('store', 27, 6, 1.9, 'wall');
  for (const row of world.tiles) for (const tile of row) {
    const { x, y } = tile;
    if (x < 2 || x > 33 || y < 2 || y > 67 || onSlope(tile) || tile.biome !== 'mountains') continue;
    const side = onSlope({ x: x + 1, y }) ? -1 : onSlope({ x: x - 1, y }) ? 1 : 0;
    if (!side) continue;
    const hash = tileHash(world.seed, x, y, 'upper-verge');
    if (hash % 5 > 1) continue;
    const size = 1.9 + (hash % 13) / 12;
    if (y > 51 || y < 14) {
      place(hash % 3 ? 'shade-tree' : 0, x + side, y, size, 'tree');
      place('verge', x, y, .8, 'contact');
    } else {
      place(y < 39 && hash % 3 ? 2 : 'pale-ledge', x + side, y, size, 'outcrop');
      place('talus', x, y, .95, 'contact');
    }
  }
  return result;
}
