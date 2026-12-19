import Phaser from 'phaser';
import atlas from '../../assets/coast/districts.png?no-inline';
import type { CoastCell } from './coastPlan';
import { depthFor, GRID, ROW_SLOT } from './frames';
import { SHADOW_TEXTURE } from './tileTextures';

export const COAST_ATLAS = 'salt-and-silt:districts';
export function loadDistricts(scene: Phaser.Scene) {
  if (!scene.textures.exists(COAST_ATLAS)) scene.load.spritesheet(COAST_ATLAS, atlas, { frameWidth: 64, frameHeight: 64 });
}

// Art widths in native pixels. POI entrances sit behind the walking lane.
// The display footprint is decorative, with no extra movement blockers.
const sites: Record<string, [number, number]> = {
  poi_lothal_camp: [16, 62], poi_kavik_tower: [17, 72], poi_silted_granary: [18, 64],
  poi_drowned_dockyard: [19, 66], poi_marsh_shrine: [20, 52], poi_eastern_field: [21, 42],
  poi_tide_market: [32, 64], poi_gate_court: [33, 66], poi_drowned_seawall: [34, 58],
  poi_bone_midden: [35, 45], poi_salt_orchard: [36, 57], poi_watch_stair: [37, 59],
  poi_glass_scar: [38, 47], poi_caravan_camp: [39, 58], poi_black_pavement: [40, 47],
  poi_fang_bed: [41, 47], poi_scale_shore: [42, 42], poi_second_gate: [43, 60]
};
const districts: Record<string, [number, number]> = {
  platform: [2, 52], house: [0, 36], kiln: [1, 35], gallery: [3, 40], quay: [4, 34], shelter: [6, 29],
  workshop: [5, 39], dock: [3, 39], buttress: [10, 39], breach: [13, 28],
  ghost: [7, 43], gate: [10, 38], brokenGate: [13, 34], masonry: [10, 37],
  arcade: [11, 37], steps: [12, 36], wall: [13, 36], tent: [14, 32], orchard: [15, 29], ruin: [9, 25],
  cottage: [24, 31], upper: [25, 44], reed: [26, 26], leanTo: [27, 29], repair: [28, 36],
  potter: [29, 37], vacant: [30, 33], column: [23, 31], jetty: [31, 39],
  stoneHut: [44, 29], lodge: [45, 42], patched: [46, 34], windbreak: [47, 28],
  saltTree: [15, 35], shard: [38, 23], outcrop: [40, 29],
  exposure: [40, 21], saltRuin: [9, 34], stall: [32, 36], rampart: [34, 38]
};

export function showDistricts(scene: Phaser.Scene, plan: CoastCell[][],
  own: (sprite: Phaser.GameObjects.Image, x: number, y: number) => void) {
  const texture = scene.textures.get(COAST_ATLAS);
  if (!scene.textures.exists(COAST_ATLAS) || !texture.has('47')) throw new Error('Missing coastal architecture');
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  let sluice: Phaser.GameObjects.Image | undefined;
  const replaced = new Set<string>();
  const foreground: Phaser.GameObjects.Image[] = [];
  for (const [y, row] of plan.entries()) for (const [x, cell] of row.entries()) {
    const { site, district, variant } = cell;
    // Break the long colonnade with two open trading bays. Columns
    // and footings stay aligned along the shared terrace.
    const openBay = district === 'arcade' && plan[y]![x - 1]?.district === 'arcade' &&
      plan[y]![x + 1]?.district === 'arcade';
    const entry = site ? sites[site] : openBay ? districts.stall : district && districts[district];
    if (!entry) {
      if (site) throw new Error('Missing coastal landmark ' + site);
      continue;
    }
    const [frame, width] = entry;
    const tree = district === 'ghost' || district === 'orchard' || district === 'saltTree';
    const span = GRID * (width + (tree ? variant % 12 - 4 : 0)) / 32;
    const height = span * (site === 'poi_kavik_tower' ? 1.26 : district === 'wall' || district === 'quay' ? .74 :
      district === 'buttress' || district === 'arcade' ? 1.12 : 1);
    const cx = (x + .5) * GRID;
    const foot = Math.round((y + (site ? .72 : tree ? 1 : .86)) * GRID);
    const depth = depthFor(y, site ? ROW_SLOT.marker : ROW_SLOT.undergrowth);
    const sprite = scene.add.image(cx, foot, COAST_ATLAS, frame).setOrigin(.5, .94)
      .setDepth(depth).setDisplaySize(span, height).setVertexRoundMode('full');
    if (height > GRID) foreground.push(sprite);
    if (site) {
      if (site === 'poi_eastern_field') sluice = sprite;
      sprite.setName('poi:' + site);
      replaced.add(sprite.name);
    } else {
      sprite.setName('coast:' + district);
      if (tree || district === 'gallery' || district === 'brokenGate' ||
        district === 'leanTo' || district === 'windbreak' || district === 'reed') sprite.setFlipX(Boolean(variant % 2));
      own(sprite, x, y);
    }
    const shade = scene.add.image(cx + 3, foot - 5, SHADOW_TEXTURE)
      .setDepth(depthFor(y, ROW_SLOT.underfoot)).setDisplaySize(span * 1.09, span * .31)
      .setAlpha(tree || district === 'quay' ? .52 : .82);
    own(shade, x, y);
  }
  return {
    replaced,
    plant() { sluice?.setFrame(22); },
    // Only fade the foreground that covers the walker's head, on tile arrival.
    reveal(x: number, y: number) {
      for (const sprite of foreground) {
        const covers = sprite.depth > depthFor(y, ROW_SLOT.walker) &&
          Math.abs(sprite.x - (x + .5) * GRID) < sprite.displayWidth * .46 &&
          sprite.y - .94 * sprite.displayHeight < (y + .85) * GRID;
        sprite.setAlpha(covers ? .55 : 1);
      }
    }
  };
}
