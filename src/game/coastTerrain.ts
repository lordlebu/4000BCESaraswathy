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
  desert: [197, 163, 126], coast: [223, 206, 175], lava_field: [98, 93, 100],
  settlement: [143, 129, 119], river: [101, 137, 143], hills: [145, 117, 100], plains: [161, 144, 111]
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
  const soil = plan.map(row => row.map(c => c.district === 'saline' ? [194, 169, 135] :
    c.district === 'paddy' ? [124, 150, 104] : (wet ? ground : mineral)[c.biome]!));
  const mix = new Float32Array(3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cell = plan[y >> 5]![x >> 5]!;
    const swell = broad(x, y), grit = grain(x, y);
    const u = Math.min(world.width - 1, Math.max(0, x / 32 - .5 + .22 * swell + .06 * grit));
    const v = Math.min(world.height - 1, Math.max(0, y / 32 - .5 - .17 * swell + .08 * grit));
    sampleSoil(soil, u, v, mix);
    const i = 4 * (y * w + x);
    const patch = patches[wet ? (swell > .25 ? 0 : 1) : (swell > .25 ? 2 : 3)]!;
    const k = (mirror(y) * 128 + mirror(x)) * 4;
    const tone = (patch[k]! - (wet ? 110 : 135)) * .45 + swell * 13 + grit * 6;
    const road = cell.road;
    const line = road && road !== 'deck' ? path[i + 3]! / 255 : 0;
    const track = road && road !== 'deck' ? tracks[road] : null;
    const rut = road === 'gravel' && line > .63 && line < .94;
    // Off-centre stones sink into the wet track, leaving gaps of open silt.
    const pebble = (road === 'ford' || road === 'pebbles') && line > .55 && grit > -.3;
    const dx = (x + Math.floor(y / 4) * 3 + Math.round(2 * swell)) % 7 - 3;
    const dy = y % 4 - 2;
    const relief = pebble && dx * dx + 3 * dy * dy < 7 ? (dy < 0 ? 49 : dy > 0 ? -18 : 22) : 0;
    const seam = road === 'brick' && (y % 4 === 0 || (x + (y >> 2) * 4) % 9 === 0);
    const shade = tone + relief - (rut ? 19 : seam ? line * 18 : 0);
    for (let j = 0; j < 3; j++) {
      ink.data[i + j] = mix[j]! * (1 - line) + (track?.[j] ?? 0) * line + shade;
    }
    ink.data[i + 3] = 255;
  }
  ctx.putImageData(ink, 0, 0);
  for (const [y, row] of plan.entries()) for (const [x, cell] of row.entries()) paintDistrict(ctx, x, y, cell);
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
    let planted = false;
    return { ...frameTerrain(texture, world, key), plan, restore() {
      if (planted) return;
      sow(texture.getContext(), plan);
      texture.refresh();
      planted = true;
    } };
  } catch (error) {
    scene.textures.remove(key);
    throw error;
  }
}
