import type Phaser from 'phaser';
import brook from '../../assets/meru/woodland.png?no-inline';
import shelf from '../../assets/meru/granite.png?no-inline';
import meadowBank from '../../assets/railway/foothills.webp?no-inline';
import atlas from '../../assets/meru/field.png';
import frames from '../../assets/meru/field.json?url';
import somaPlant from '../../assets/meru/soma-plant.png?url&no-inline';
import { MERU_BASE_CAMP, MERU_GATE } from '../content/meru';
import { band } from '../world/classify';
import { MERU_CLEARINGS, MERU_PROFILE } from '../world/meruFoothills';
import { tileHash } from '../world/rng';
import type { World } from '../world/types';
import { isFace, westernRunoff } from './meruScenery';
import { pathMask } from './pathMask';

export const MERU_ATLAS = 'meru:foothills-art';
export const MERU_SOMA_PLANT = 'meru:soma-plant';
export const MERU_SITES = {
  meruShelf: 'meru:shelf'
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
  if (!scene.textures.exists(MERU_SOMA_PLANT)) scene.load.image(MERU_SOMA_PLANT, somaPlant);
  loadGroundProps(scene);
}

export function loadGroundProps(scene: Phaser.Scene): void {
  if (!scene.textures.exists(MERU_ATLAS)) scene.load.atlas(MERU_ATLAS, atlas, frames);
}

export function loadMeruArt(scene: Phaser.Scene): void {
  loadFoothillAtlas(scene);
  if (!scene.textures.exists(MERU_SITES.meruShelf)) scene.load.image(MERU_SITES.meruShelf, shelf);
  if (!scene.textures.exists(BROOK)) scene.load.image(BROOK, brook);
  if (!scene.textures.exists(BANK)) scene.load.image(BANK, meadowBank);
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

// Work only in the narrow strip beside each segment. Rounded joins allow
// variable-width banks and continuous weathering at right-angle cliff turns.
function groundMargins(world: World, width: number, height: number) {
  const brook = new Uint8Array(width * height);
  const rim = new Uint8Array(width * height);
  function stroke(field: Uint8Array, x: number, y: number, endX: number, endY: number, radius: number) {
    const dx = endX - x, dy = endY - y;
    const length2 = dx * dx + dy * dy;
    const left = Math.max(0, Math.floor(CELL * (Math.min(x, endX) - radius)));
    const top = Math.max(0, Math.floor(CELL * (Math.min(y, endY) - radius)));
    const right = Math.min(width, CELL * (Math.max(x, endX) + radius));
    const bottom = Math.min(height, CELL * (Math.max(y, endY) + radius));
    for (let j = top; j < bottom; j++) for (let i = left; i < right; i++) {
      const u = i / CELL - x, v = j / CELL - y;
      const t = clamp((u * dx + v * dy) / length2);
      const k = j * width + i;
      field[k] = Math.max(field[k]!, 255 * (1 - Math.sqrt((u - t * dx) ** 2 + (v - t * dy) ** 2) / radius));
    }
  }
  const flow = westernRunoff(world);
  for (let i = 1; i < flow.length; i++) {
    const a = flow[i - 1]!, b = flow[i]!;
    stroke(brook, a.x + .5, a.y + .5, b.x + .5, b.y + .5, 1.04);
  }
  for (const row of world.tiles) for (const tile of row) {
    const { x, y } = tile;
    if (isFace(tile, world.tiles[y + 1]?.[x])) stroke(rim, x, y + 1, x + 1, y + 1, .92);
    for (const edge of [x, x + 1]) {
      if (isFace(tile, row[edge === x ? x - 1 : x + 1])) stroke(rim, edge, y, edge, y + 1, .92);
    }
  }
  return { brook, rim };
}

// Discrete intermediate pigments on the native 32px grid. No random draws.
export function groundStep(weight: number) {
  return Math.round(clamp(weight) * 4) / 4;
}

export function meadowShift(channel: number, green: number, shade: number) {
  if (channel === 0) return -12 - green * 23 - shade * 9;
  if (channel === 1) return 18 + green * 12;
  return 6 + green * 24 + shade * 17;
}

export function bakeMeruTerrain(scene: Phaser.Scene, world: World) {
  const width = world.width * CELL, height = world.height * CELL;
  const texture = scene.textures.createCanvas(GROUND, width, height)!;
  const ctx = texture.getContext();
  const image = ctx.createImageData(width, height);
  // Worn ground, not a new road. The reserved station apron stays open to foot traffic.
  const station = MERU_PROFILE.anchors.poi_station_meru_foothills;
  const paths = pathMask(world, width, height, 1.32, tile => Boolean(tile.road) ||
    (tile.x === station.x && tile.y <= station.y && tile.y >= MERU_GATE.y));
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
  const { brook: stream, rim } = groundMargins(world, width, height);
  const patches = sampleMaterials(scene);
  const broad = noiseField(world.seed, width, height, 64, 'meru-grass');
  const curve = noiseField(world.seed, width, height, CELL * 2, 'western-tread');
  const grain = noiseField(world.seed, width, height, 7, 'meru-verge');
  const bands = world.tiles.map(row => row.map(tile => band(tile.elevation)));
  const at = (x: number, y: number) => bands[Math.min(world.height - 1, Math.max(0, y))]!
    [Math.min(world.width - 1, Math.max(0, x))]!;
  const xs = patches.map((_, layer) => Uint16Array.from({ length: width }, (_, x) => mirror(x + layer * 13) * 4));
  const ys = patches.map((_, layer) => Uint32Array.from({ length: height }, (_, y) => mirror(y + layer * 21) * PATCH * 4));
  const { poi_meru_north_lookout: lookout, [MERU_BASE_CAMP]: base, poi_meru_west_habitat: west, poi_meru_east_habitat: east } = MERU_PROFILE.anchors;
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
      // The sheltered catchment follows the east trail down to its clearing.
      const hollow = ease(1.18 - ((wx - east.x + 2.1) / 6.4) ** 2 - ((wy - east.y - 7) / 7.5) ** 2 + wave * .3);
      // A shaded funnel above camp opens onto the warmer working yard.
      const woodland = ease(1.34 - ((wx - MERU_GATE.x - .32) / 4.5) ** 2
        - ((wy - MERU_GATE.y + .54) / 2.18) ** 2 + wave * .28 + detail * .16);
      const moss = Math.max(woodland, hollow * .88, ease(1.1 - ((wx - east.x) / 9.4) ** 2 - ((wy - east.y) / 8.1) ** 2 + wave * .22));
      const strata = ease((rise - 1.14) * 1.65 + wave * .19 + detail * .1);
      const scar = ease(1 - ((wx - lookout.x - 1.2) / 7) ** 2 - ((wy - lookout.y + 1) / 3.5) ** 2);
      const rubble = scar * ease(.8 + wave * .42 + detail * .28);
      const hearthYard = ease(1.85 * (1 - Math.hypot((wx - base.x + 1.03) / 2.27,
        (wy - base.y - .24) / 1.18) + wave * .21 + detail * .14));
      const court = Math.max(hearthYard, ease(1.85 * (1 - Math.hypot((wx - base.x - 1.7) / 3.5, (wy - base.y) / 1.75)
        + wave * .18 + detail * .11)) * Math.max(ease((wx - base.x - .75) / .65), ease((base.y + 1.88 - wy) / .8)));
      let clearing = 0;
      for (const site of MERU_CLEARINGS) {
        clearing = Math.max(clearing, ease(1.65 * (1 - Math.hypot(
          (wx - site.x - .5) / 3.28, (wy - site.y - .5) / 2.21) + wave * .26 + detail * .11)));
      }
      // Gravel fans out from the terminal.
      const apron = ease(1.65 * (1 - Math.hypot((wx - station.x + .62) / 3.9,
        (wy - station.y - .58) / 1.47) + wave * .21 + detail * .09));
      // The service yard links the baggage, kitchen and workbench around the main approach.
      const service = ease(1.9 * (1 - Math.hypot((wx - base.x - 2.32) / 2.42,
        (wy - base.y - 1.3) / 2.02) + wave * .17 + detail * .08));
      // A foot-worn spur reaches each campsite without granting road sight.
      const bend = MERU_CLEARINGS[wx < base.x ? 0 : 1];
      const across = (wx - bend.x - .5) * (bend.x < base.x ? 1 : -1);
      const along = clamp(across / 3);
      const spur = ease(1.45 - Math.abs(wy - bend.y - .5 - along * along * 1.45 + wave * .19) * 3.25)
        * clamp(across + .5) * clamp(3.5 - across);
      const lowland = ease((wy - 14) / 9) * ease((31 - wx) / 4);
      const windrow = ease(.63 + wave * .58 + detail * .36 - .45 * clearing);
      const grass = lowland * windrow * (1 - strata);
      const bx = (304 + x + Math.round(8 * wave)) % 304, by = (96 + y + Math.round(6 * wave)) % 96;
      const blade = (Math.min(by, 95 - by) * 152 + Math.min(bx, 303 - bx)) * 4;
      const pixel = (y * width + x) * 4;
      // Bend the tread between fixed landings. Displace less than half
      // a cell so the visible path stays on its original traversable tiles.
      const winding = curve(x, y);
      const verge = (1 - Math.max(court, apron, service)) * (1 - rim[y * width + x]! / 255);
      const sway = verge * (7 * winding + 4 * wave + 3 * detail)
        + (1 - verge) * (1.9 * wave + 2 * detail);
      const sx = Math.min(width - 1, Math.max(0, Math.round(x + sway)));
      const sy = Math.min(height - 1, Math.max(0, Math.round(y - sway)));
      const crossing = paths[pixel + 3]! / 255;
      const drift = (7 * wave + 4 * winding + detail) * (1 - crossing);
      const ridge = rim[y * width + x]! / 255;
      const scree = ridge * ease(ridge + .38 + detail * .48) * (1 - crossing);
      const wetX = Math.min(width - 1, Math.max(0, Math.round(x + drift)));
      const wetY = Math.min(height - 1, Math.max(0, Math.round(y - drift)));
      const wet = stream[wetY * width + wetX]! / 255;
      const margin = wet ? ease(wet * 1.65 + detail * .18) : 0;
      const depth = wet ? ease((wet - .59 + wave * .09) * 2.5) * (1 - crossing * .78) : 0;
      const water = wet ? ease((wet - .675 + .07 * wave + .043 * detail - crossing * .04) * 7) : 0;
      const ripple = wet ? grain(x * .78, mirror(Math.floor(y * 2.4))) : 0;
      const line = Math.max(spur * .8, paths[(sy * width + sx) * 4 + 3]! / 255);
      const trail = groundStep(line * (1.12 + detail * .42 + wave * .16));
      const grassBand = groundStep(.54 + wave * .42 + detail * .27 + moss * .25);
      const shade = groundStep(moss * .93);
      const wear = groundStep(Math.max(court, clearing * (.4 - hollow * .2), apron * .86, service * .72));
      const gravel = groundStep(Math.max(strata * .94, scree * .93, rubble));
      const edge = groundStep(Math.max(clearing * .74, line * (1.7 - trail), wear * .92));
      const shaleBand = groundStep(shale * .88);
      const slope = lerp(at(tx, ty + 1) - at(tx, ty), at(tx + 1, ty + 1) - at(tx + 1, ty), u);
      // A cool shadow under the granite lip grades into a sunlit stone bench.
      const lip = ease(-slope) * v * (1 - v) * 4 * Math.max(shale, moss, scar, scree);
      const tone = 1 - scree * (.23 - detail * .13) - lip * .24 + .11 * wave + .16 * slope * v * (1 - v) * 4 - .1 * moss - .15 * strata * scar;
      for (let layer = 0; layer < patches.length; layer++) index[layer] = xs[layer]![x]! + ys[layer]![y]!;
      for (let channel = 0; channel < 3; channel++) {
        const turf = lerp(meadow![index[0]! + channel]!, bank[blade + channel]!, grass * .28)
          + meadowShift(channel, grassBand, shade);
        const ground = lerp(lerp(lerp(turf, darkGrass![index[1]! + channel]!, shade * .64),
          stone![index[2]! + channel]!, shaleBand), rock![index[3]! + channel]!, gravel);
        const earth = soil![index[4]! + channel]!;
        const yard = lerp(lerp(ground, wornGrass![index[5]! + channel]!, edge * .74), earth, wear);
        const track = lerp(earth, stone![index[2]! + channel]!, clamp(.09 + rise * .21 + rubble * .38 + wave * .14 + detail * .12));
        const dry = lerp(yard * (1 - line * .10), track * (1.11 - moss * .16 + .06 * detail), trail * (1 - wear * .65));
        if (!wet) {
          image.data[pixel + channel] = dry * tone;
          continue;
        }
        const bankStone = stone![index[2]! + channel]! * (.81 + detail * .28);
        const damp = lerp(darkGrass![index[1]! + channel]!, earth, crossing);
        const shore = lerp(lerp(dry, damp * .83, margin), bankStone, ease((wet - .33 + .13 * detail) * 2.3));
        const flow = lerp(deep[channel]!, riffle[channel]!, ease(1 - depth + detail * .23 + ripple * .33));
        const shallow = lerp(flow, foam[channel]!, ease((ripple - .43) * 2.3 + trail * .25));
        image.data[pixel + channel] = lerp(shore, shallow, water) * tone;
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
