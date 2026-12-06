import type Phaser from 'phaser';
import atlas from '../../assets/meru/foothills.png';
import frames from '../../assets/meru/foothills.json?url';
import somaPlant from '../../assets/meru/soma-plant.png?url&no-inline';
import { MERU_BASE_CAMP } from '../content/meru';
import { band } from '../world/classify';
import { MERU_CLEARINGS, MERU_PROFILE } from '../world/meruFoothills';
import { tileHash } from '../world/rng';
import type { World } from '../world/types';
import { TERRAIN_STEP } from './twinTerrain';

export const MERU_ATLAS = 'meru:foothills-art';
export const MERU_SOMA_PLANT = 'meru:soma-plant';
const GROUND = 'meru-foothill-terrain';
const CELL = 32;
const PATCH = CELL * 4;
const MATERIALS = ['meadow', 'moss', 'shale', 'strata', 'earth', 'camp'] as const;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const mirror = (n: number) => {
  const wrap = n % (PATCH * 2);
  return wrap < PATCH ? wrap : PATCH * 2 - wrap - 1;
};

export function loadMeruArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(MERU_ATLAS)) scene.load.atlas(MERU_ATLAS, atlas, frames);
  if (!scene.textures.exists(MERU_SOMA_PLANT)) scene.load.image(MERU_SOMA_PLANT, somaPlant);
}

function sampleMaterials(scene: Phaser.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PATCH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return MATERIALS.map(material => {
    for (let i = 0; i < 16; i++) {
      const frame = scene.textures.getFrame(MERU_ATLAS, `${material}:${i + 1}`);
      ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, CELL, CELL,
        (i % 4) * CELL, Math.floor(i / 4) * CELL, CELL, CELL);
    }
    return ctx.getImageData(0, 0, PATCH, PATCH).data;
  });
}

function pathMask(world: World, width: number, height: number): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.lineCap = 'round';
  for (const [lineWidth, alpha] of [[17, .24], [14, .41], [11, .79]] as const) {
    ctx.lineWidth = lineWidth;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (const row of world.tiles) for (const tile of row) {
      if (!tile.road) continue;
      const x = (tile.x + .5) * CELL;
      const y = (tile.y + .5) * CELL;
      const ends = TERRAIN_STEP.filter(([dx, dy]) => world.tiles[tile.y + dy]?.[tile.x + dx]?.road);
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

function noiseField(seed: string, width: number, height: number, step: number, salt: string) {
  const columns = Math.ceil(width / step) + 1;
  const rows = Math.ceil(height / step) + 1;
  const values = Float32Array.from({ length: columns * rows }, (_, i) =>
    (tileHash(seed, i % columns, Math.floor(i / columns), salt) % 4096) / 2048 - 1);
  return (x: number, y: number) => {
    const gx = x / step, gy = y / step;
    const ix = Math.floor(gx), iy = Math.floor(gy);
    const i = iy * columns + ix;
    const u = ease(gx - ix), v = ease(gy - iy);
    return lerp(lerp(values[i]!, values[i + 1]!, u), lerp(values[i + columns]!, values[i + columns + 1]!, u), v);
  };
}

/** Connects the authored material patches over the actual road and elevation grid at native pixel scale. */
export function bakeMeruTerrain(scene: Phaser.Scene, world: World) {
  const width = world.width * CELL, height = world.height * CELL;
  const texture = scene.textures.createCanvas(GROUND, width, height)!;
  const ctx = texture.getContext();
  const image = ctx.createImageData(width, height);
  const paths = pathMask(world, width, height);
  const patches = sampleMaterials(scene);
  const broad = noiseField(world.seed, width, height, 64, 'meru-grass');
  const grain = noiseField(world.seed, width, height, 7, 'meru-verge');
  const bands = world.tiles.map(row => row.map(tile => band(tile.elevation)));
  const at = (x: number, y: number) => bands[Math.min(world.height - 1, Math.max(0, y))]!
    [Math.min(world.width - 1, Math.max(0, x))]!;
  const xs = patches.map((_, layer) => Uint16Array.from({ length: width }, (_, x) => mirror(x + layer * 13) * 4));
  const ys = patches.map((_, layer) => Uint32Array.from({ length: height }, (_, y) => mirror(y + layer * 21) * PATCH * 4));
  const { [MERU_BASE_CAMP]: base, poi_meru_west_habitat: west, poi_meru_east_habitat: east } = MERU_PROFILE.anchors;
  const [meadow, darkGrass, stone, rock, soil, wornGrass] = patches;
  const index = new Uint32Array(patches.length);
  for (let y = 0; y < height; y++) {
    const wy = y / CELL;
    const ty = Math.floor(wy - .5);
    const v = ease(wy - .5 - ty);
    for (let x = 0; x < width; x++) {
      const wx = x / CELL;
      const tx = Math.floor(wx - .5);
      const u = ease(wx - .5 - tx);
      const rise = lerp(lerp(at(tx, ty), at(tx + 1, ty), u), lerp(at(tx, ty + 1), at(tx + 1, ty + 1), u), v);
      const wave = broad(x, y), detail = grain(x, y);
      const shale = ease(1.15 - ((wx - west.x) / 8.2) ** 2 - ((wy - west.y) / 6.4) ** 2 + wave * .24);
      const moss = ease(1.1 - ((wx - east.x) / 9.4) ** 2 - ((wy - east.y) / 8.1) ** 2 + wave * .22);
      const strata = ease((rise - 1.14) * 1.65 + wave * .19 + detail * .1);
      const scar = ease(1 - ((wx - 25.2) / 7) ** 2 - ((wy - 9) / 3.5) ** 2);
      const court = ease(2.5 * (1 - Math.hypot((wx - base.x - 1.7) / 3.5, (wy - base.y) / 1.75)
        + detail * .11)) * Math.max(ease((wx - base.x - .75) / .65), ease((base.y + 1.88 - wy) / .8));
      let clearing = 0;
      for (const site of MERU_CLEARINGS) {
        clearing = Math.max(clearing, ease(2.3 * (1 - Math.hypot(
          (wx - site.x - .5) / 2.55, (wy - site.y - .5) / 1.96) + detail * .14)));
      }
      const pixel = (y * width + x) * 4;
      const line = paths[pixel + 3]! / 255;
      const trail = clamp(line * (.98 + detail * .2));
      const tone = 1 + .075 * wave - .1 * moss - .15 * strata * scar;
      for (let layer = 0; layer < patches.length; layer++) index[layer] = xs[layer]![x]! + ys[layer]![y]!;
      for (let channel = 0; channel < 3; channel++) {
        const ground = lerp(lerp(lerp(meadow![index[0]! + channel]!, darkGrass![index[1]! + channel]!, moss * .92),
          stone![index[2]! + channel]!, shale * .88), rock![index[3]! + channel]!, strata * .94);
        const earth = soil![index[4]! + channel]!;
        const yard = lerp(lerp(ground, wornGrass![index[5]! + channel]!, clearing * .76), earth, Math.max(court, clearing * .4));
        const track = lerp(earth, stone![index[2]! + channel]!, Math.min(.62, .1 + rise * .2));
        image.data[pixel + channel] = lerp(yard * (1 - line * .06), track, trail) * tone;
      }
      image.data[pixel + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  texture.refresh();
  const frames = world.tiles.map(row => row.map(({ x, y }) => {
    const name = y * world.width + x;
    texture.add(name, 0, x * CELL, y * CELL, CELL, CELL);
    return name;
  }));
  return { key: GROUND, frames };
}
