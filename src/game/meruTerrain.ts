import type Phaser from 'phaser';
import station from '../../assets/meru/station.png?no-inline';
import kitchen from '../../assets/meru/camp.png?no-inline';
import brook from '../../assets/meru/woodland.png?no-inline';
import shelf from '../../assets/meru/granite.png?no-inline';
import meadowBank from '../../assets/railway/foothills.webp?no-inline';
import atlas from '../../assets/meru/foothills.png';
import frames from '../../assets/meru/foothills.json?url';
import somaPlant from '../../assets/meru/soma-plant.png?url&no-inline';
import { MERU_BASE_CAMP } from '../content/meru';
import { band } from '../world/classify';
import { MERU_CLEARINGS, MERU_PROFILE } from '../world/meruFoothills';
import { tileHash } from '../world/rng';
import type { World } from '../world/types';
import { westernRunoff } from './meruScenery';
import { pathMask } from './pathMask';

export const MERU_ATLAS = 'meru:foothills-art';
export const MERU_SOMA_PLANT = 'meru:soma-plant';
export const MERU_SITES = {
  meruPlatform: 'meru:platform', meruKitchen: 'meru:kitchen', meruShelf: 'meru:shelf'
} as const;
const BROOK = 'meru:brook';
const BANK = 'meru:station-meadow';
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
export const mirror = (n: number) => {
  const wrap = n % (PATCH * 2);
  return wrap < PATCH ? wrap : PATCH * 2 - wrap - 1;
};

export function loadFoothillAtlas(scene: Phaser.Scene): void {
  if (!scene.textures.exists(MERU_ATLAS)) scene.load.atlas(MERU_ATLAS, atlas, frames);
}

export function loadMeruArt(scene: Phaser.Scene): void {
  loadFoothillAtlas(scene);
  const images = { meruPlatform: station, meruKitchen: kitchen, meruShelf: shelf };
  for (const key of Object.keys(images) as (keyof typeof images)[]) {
    const texture = MERU_SITES[key];
    if (!scene.textures.exists(texture)) scene.load.image(texture, images[key]);
  }
  if (!scene.textures.exists(BROOK)) scene.load.image(BROOK, brook);
  if (!scene.textures.exists(BANK)) scene.load.image(BANK, meadowBank);
  if (!scene.textures.exists(MERU_SOMA_PLANT)) scene.load.image(MERU_SOMA_PLANT, somaPlant);
}

export function sampleMaterials(scene: Phaser.Scene) {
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

export function noiseField(seed: string, width: number, height: number, step: number, salt: string) {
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
  // Worn ground, not a new road. The reserved station apron stays open to foot traffic.
  const station = MERU_PROFILE.anchors.poi_station_meru_foothills;
  const paths = pathMask(world, width, height, 1.32, tile => Boolean(tile.road) ||
    (tile.x === station.x && tile.y <= station.y && tile.y >= MERU_PROFILE.anchors[MERU_BASE_CAMP].y));
  // Sample only grass and flowers below the railway path. Mirror the swath
  // into the drier foothill meadow, leaving the trail and rock faces exposed.
  const bankImage = scene.textures.get(BANK).getSourceImage() as CanvasImageSource;
  ctx.drawImage(bankImage, 71, 210, 152, 48, 0, 0, 152, 48);
  const bank = ctx.getImageData(0, 0, 152, 48).data;
  // Separate the current from the reference bank. Only its water pixels
  // supply material to the downhill channel, with the same mask as the trails.
  const water = scene.textures.get(BROOK).getSourceImage() as CanvasImageSource;
  const sample = (x: number, y: number) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.drawImage(water, x, y, 1, 1, 0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data;
  };
  const deep = sample(130, 138), riffle = sample(123, 136), foam = sample(131, 145);
  const runoff = new Set(westernRunoff(world));
  const stream = pathMask(world, width, height, .86, tile => runoff.has(tile));
  const patches = sampleMaterials(scene);
  const broad = noiseField(world.seed, width, height, 64, 'meru-grass');
  const curve = noiseField(world.seed, width, height, CELL * 2, 'western-tread');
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
      // Gravel fans out from the terminal. A worn spur joins the western bend to the fire.
      const apron = ease(2 * (1 - Math.hypot((wx - station.x + .6) / 3.05,
        (wy - station.y - .45) / 1.38) + detail * .12));
      const bend = MERU_CLEARINGS[0];
      // The stream bank joins the clearing to the bend on its south side.
      // Fade the painted spur into the dirt already present on the woodland sprite.
      const along = clamp((wx - bend.x - .5) / 3);
      const spur = ease(1.6 - Math.abs(wy - bend.y - .5 - along * along * 1.45 + wave * .12) * 3.5)
        * clamp(wx - bend.x) * clamp(bend.x + 4 - wx);
      const lowland = ease((wy - 14) / 9) * ease((31 - wx) / 4);
      const windrow = ease(.63 + wave * .58 + detail * .36 - .45 * clearing);
      const grass = lowland * windrow * (1 - strata);
      const bx = (304 + x + Math.round(8 * wave)) % 304, by = (96 + y + Math.round(6 * wave)) % 96;
      const blade = (Math.min(by, 95 - by) * 152 + Math.min(bx, 303 - bx)) * 4;
      const pixel = (y * width + x) * 4;
      // Bend the tread between fixed landings. Displace less than half
      // a cell so the visible path stays on its original traversable tiles.
      const westTrail = ease((base.x - wx) / 3) * ease((wy - west.y + 1) / 4);
      const sway = lowland * (4 * wave + detail) + westTrail * 9 * curve(x, y);
      const sx = Math.min(width - 1, Math.max(0, Math.round(x + sway)));
      const sy = Math.min(height - 1, Math.max(0, Math.round(y - sway)));
      const drift = 10 * wave + 3 * detail;
      const wetX = Math.min(width - 1, Math.max(0, Math.round(x + drift)));
      const wetY = Math.min(height - 1, Math.max(0, Math.round(y - drift)));
      const wet = stream[(wetY * width + wetX) * 4 + 3]! / 255;
      const ripple = wet ? grain(x * .78, mirror(Math.floor(y * 2.4))) : 0;
      const line = Math.max(spur * .8, paths[(sy * width + sx) * 4 + 3]! / 255);
      const trail = ease(line * (1.14 + detail * .27));
      const slope = lerp(at(tx, ty + 1) - at(tx, ty), at(tx + 1, ty + 1) - at(tx + 1, ty), u);
      // A cool shadow under the granite lip grades into a sunlit stone bench.
      const lip = ease(-slope) * v * (1 - v) * 4 * shale;
      const tone = 1 - lip * .24 + .11 * wave + .16 * slope * v * (1 - v) * 4 - .1 * moss - .15 * strata * scar;
      for (let layer = 0; layer < patches.length; layer++) index[layer] = xs[layer]![x]! + ys[layer]![y]!;
      for (let channel = 0; channel < 3; channel++) {
        const turf = lerp(meadow![index[0]! + channel]!, bank[blade + channel]!, grass);
        const ground = lerp(lerp(lerp(turf, darkGrass![index[1]! + channel]!, moss * .92),
          stone![index[2]! + channel]!, shale * .88), rock![index[3]! + channel]!, strata * .94);
        const earth = soil![index[4]! + channel]!;
        const yard = lerp(lerp(ground, wornGrass![index[5]! + channel]!, clearing * .76), earth, Math.max(court, clearing * .4, apron * .86));
        const track = lerp(earth, stone![index[2]! + channel]!, Math.min(.62, .1 + rise * .2));
        const dry = lerp(yard * (1 - line * .24), track * 1.18, trail);
        if (!wet) {
          image.data[pixel + channel] = dry * tone;
          continue;
        }
        const bankStone = stone![index[2]! + channel]! * (.66 + detail * .18);
        const shore = lerp(dry, bankStone, ease(wet * 3));
        const flow = lerp(deep[channel]!, riffle[channel]!, ease(.88 - wet * .66 + detail + ripple));
        const shallow = lerp(flow, foam[channel]!, ease((ripple - .43) * 2.3 + trail * .25));
        image.data[pixel + channel] = lerp(shore, shallow, ease((wet - .3 + detail * .16) * 1.77)) * tone;
      }
      image.data[pixel + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return frameTerrain(texture, world, GROUND);
}

export function frameTerrain(texture: Phaser.Textures.CanvasTexture, world: World, key: string) {
  texture.refresh();
  const frames = world.tiles.map(row => row.map(({ x, y }) => {
    const name = y * world.width + x;
    texture.add(name, 0, x * CELL, y * CELL, CELL, CELL);
    return name;
  }));
  return { key, frames };
}
