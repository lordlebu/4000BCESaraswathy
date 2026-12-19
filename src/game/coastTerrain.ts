import type Phaser from 'phaser';
import type { FieldMapWorld } from '../world/fieldMap';
import { DELTA } from '../world/saltAndSilt';
import { sampleSoil } from './caravanTerrain';
import { coastPlan, crossing, type CoastCell } from './coastPlan';
import { frameTerrain, mirror, noiseField, sampleMaterials } from './meruTerrain';
import { pathMask } from './pathMask';
import { paintDistrict, sow } from './coastDetails';

const ground: Record<string, number[]> = {
  sea: [53, 107, 124], river: [82, 138, 142], wetland: [110, 139, 107],
  forest: [82, 113, 79], hills: [150, 127, 100], plains: [163, 169, 93],
  settlement: [188, 139, 94], coast: [162, 154, 114]
};
const mineral: Record<string, number[]> = {
  desert: [190, 162, 137], coast: [216, 205, 186], lava_field: [99, 96, 109],
  settlement: [151, 137, 124], river: [101, 137, 143], hills: [145, 117, 100], plains: [161, 144, 111]
};
const tracks = {
  ford: [127, 148, 141], pebbles: [135, 120, 89], earth: [187, 145, 92],
  salt: [188, 161, 132], paving: [137, 124, 117], brick: [167, 105, 75], gravel: [178, 141, 101]
};

// Only the baked biome, coordinates and seed contribute to the colour field.
export function paintCoast(ctx: CanvasRenderingContext2D, built: FieldMapWorld,
  plan: CoastCell[][], patches: Uint8ClampedArray[]) {
  const { world } = built;
  const wet = built.fieldMap.id === DELTA;
  const w = world.width * 32, h = world.height * 32;
  const ink = ctx.createImageData(w, h);
  const path = pathMask(world, w, h, 1, crossing);
  const broad = noiseField(world.seed, w, h, 62, 'coast:bank');
  const grain = noiseField(world.seed, w, h, 8, 'coast:sediment');
  const shoal = noiseField(world.seed, w, h, 22, 'coast:shoal');
  const soil = plan.map((row, y) => row.map((c, x) => {
    const colour = c.district === 'basin' ? [52, 114, 129] : c.district === 'saline' ? [194, 169, 135] :
      c.district === 'paddy' ? [108, 144, 112] : (wet ? ground : mineral)[c.biome]!;
    const water = c.district === 'basin' || c.biome === 'sea' || c.biome === 'river';
    let depth = 0;
    if (water) {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const neighbour = plan[y + j]?.[x + i];
        if (neighbour?.biome === 'sea' || neighbour?.biome === 'river' || neighbour?.district === 'basin') depth++;
      }
    }
    // Feed deposits into the same warped soil sampler as the surrounding
    // biome. Their contours follow the authored groups, including gaps.
    let deposit: number[] | undefined;
    switch (c.district) {
      case 'column': case 'vacant': case 'kiln': case 'potter': deposit = [156, 78, 55]; break;
      case 'jetty': case 'quay': case 'dock': deposit = [66, 127, 130]; break;
      case 'ghost': case 'gallery': deposit = [72, 113, 86]; break;
      case 'shard': deposit = [58, 104, 109]; break;
      case 'debris': case 'shingle': case 'trackway': case 'exposure': deposit = [194, 153, 96]; break;
      case 'outcrop': case 'saltRuin': deposit = [63, 57, 75]; break;
      case 'furrow': case 'saltTree': case 'orchard': case 'breach': case 'rampart': deposit = [239, 225, 204]; break;
    }
    const bed = deposit && !water ? deposit.map((value, i) => .42 * value + .58 * colour[i]!) : colour;
    return [...bed, depth / 9, c.biome === 'coast' ? 1 : 0, c.biome === 'lava_field' ? 1 : 0,
      c.biome === 'wetland' ? 1 : 0];
  }));
  const mix = new Float32Array(7);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cell = plan[y >> 5]![x >> 5]!;
    const swell = broad(x, y), grit = grain(x, y);
    const u = Math.min(world.width - 1, Math.max(0, x / 32 - .5 + .22 * swell + .06 * grit));
    const v = Math.min(world.height - 1, Math.max(0, y / 32 - .5 - .17 * swell + .08 * grit));
    sampleSoil(soil, u, v, mix);
    const i = 4 * (y * w + x);
    const bank = shoal(x, y);
    const k = (mirror(y) * 128 + mirror(x)) * 4;
    const strata = wet ? patches[1]! : patches[3]!;
    const mineralPatch = patches[2]!;
    const patch = strata[k]! + (mineralPatch[k]! - strata[k]!) * (.5 + .44 * swell);
    const deep = mix[3]!, brine = mix[4]!, rock = mix[5]!, marsh = mix[6]!;
    const flood = marsh * Math.max(0, Math.min(1, .26 + .85 * swell + .48 * bank + .17 * grit));
    // Pale ridges follow the receding waterline across the old sea floor.
    const strand = wet ? 0 : brine * Math.sin(y * .31 + x * .092 + swell * 6 + bank * 2);
    const salt = wet ? 0 : Math.min(1, brine + Math.max(0, .7 * swell + .35 * bank - .21) * (1 - rock));
    const crust = salt * Math.max(0, 1 - 13 * Math.abs(bank + .25 * grit - .4 * swell));
    const tone = 13 * strand + (patch - (wet ? 117 : 135)) * (.48 - .36 * deep) + swell * 11 + grit * 5 + bank * 5;
    mix[0] += -37 * deep - 28 * flood + 13 * salt;
    mix[1] += -16 * deep + 4 * flood + 16 * salt;
    mix[2] += 12 * deep + 25 * flood + 21 * salt;
    // Staggered hexagonal jointing, warped in world coordinates rather than repeated per tile.
    let joint = 0;
    if (rock > .2 && swell + .35 * grit > -.55) {
      const v = y + bank * 3, row = Math.floor(v / 12);
      const dx = Math.abs((x + 16 + (row & 1) * 7 + swell * 5 + grit) % 14 - 7);
      const dy = Math.abs(v - row * 12 - 6);
      const edge = dy < 4 ? 7 - dx : Math.abs(dy - 8 + dx * 4 / 7);
      joint = rock * Math.max(0, Math.min(1, 1.1 + 1.8 * swell + .3 * grit)) * (edge < .62 ? -24 : edge < 1.32 && dx > 2 ? 13 : 0);
    }
    const road = cell.road;
    const line = road && road !== 'deck' ? Math.min(1, path[i + 3]! / 255 * (1.02 + grit * .32 + bank * .18)) : 0;
    const track = road && road !== 'deck' ? tracks[road] : null;
    const rut = road === 'gravel' && line > .63 && line < .94;
    // Off-centre stones sink into the wet track, leaving gaps of open silt.
    let relief = 0;
    if ((road === 'ford' || road === 'pebbles') && line > .22 && bank + grit > -.52) {
      const bx = Math.floor(x / 7), by = Math.floor(y / 5);
      const hash = (Math.imul(bx, 73856093) ^ Math.imul(by, 19349663) ^ Math.imul(bx * by, 31337)) >>> 0;
      const dx = x % 7 - 2 - hash % 3, dy = y % 5 - 1 - (hash >> 3 & 1);
      const radius = 2 + (hash >> 7 & 3) + Math.round(2 * bank);
      if (dx * dx + 2 * dy * dy <= radius) relief = line * (dy < 0 ? 58 : dy > 0 ? -17 : 24) * (.82 + .38 * bank);
    }
    const seam = road === 'brick' && (y % 4 === 0 || (x + (y >> 2) * 4) % 9 === 0);
    const drowned = (road === 'ford' || road === 'pebbles') ? Math.max(0, Math.min(.82, .3 + bank + .4 * swell)) : 0;
    const shade = tone + (joint + 23 * crust) * (1 - line) + relief - (rut ? 19 : seam ? line * 18 : 0);
    for (let j = 0; j < 3; j++) {
      const pigment = mix[j]! * (1 - line) + (track?.[j] ?? 0) * line;
      ink.data[i + j] = pigment + shade + drowned * line * (ground.river![j]! - pigment - relief);
    }
    ink.data[i + 3] = 255;
  }
  ctx.putImageData(ink, 0, 0);
  for (const [y, row] of plan.entries()) for (const x of row.keys()) paintDistrict(ctx, x, y, plan);
}

export function bakeCoast(scene: Phaser.Scene, built: FieldMapWorld) {
  const { world } = built;
  const key = 'coast-review';
  const gl = 'gl' in scene.game.renderer ? scene.game.renderer.gl : null;
  if (gl && Math.max(world.width, world.height) * 32 > gl.getParameter(gl.MAX_TEXTURE_SIZE)) {
    throw new Error('Coastal preview exceeds texture limit');
  }
  const texture = scene.textures.createCanvas(key, world.width * 32, world.height * 32);
  if (!texture) throw new Error('Cannot allocate coastal review texture');
  try {
    const plan = coastPlan(built);
    paintCoast(texture.getContext(), built, plan, sampleMaterials(scene));
    let planted = false, disposed = false;
    return { ...frameTerrain(texture, world, key), plan,
      get sown() { return planted; },
      dispose() {
        if (!disposed) scene.textures.remove(key);
        disposed = true;
      },
      restore() {
        if (disposed || planted) return;
        sow(texture.getContext(), plan);
        texture.refresh();
        planted = true;
      }
    };
  } catch (error) {
    scene.textures.remove(key);
    throw error;
  }
}
