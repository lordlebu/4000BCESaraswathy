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
  poi_lothal_camp: [2, 58], poi_silted_granary: [5, 52], poi_drowned_dockyard: [4, 57],
  poi_gate_court: [8, 66], poi_second_gate: [9, 64], poi_tide_market: [11, 59],
  poi_watch_stair: [12, 48], poi_drowned_seawall: [13, 42], poi_caravan_camp: [14, 46],
  poi_salt_orchard: [15, 38]
};
const districts: Record<string, [number, number]> = {
  platform: [2, 52], house: [0, 36], kiln: [1, 35], gallery: [3, 40], quay: [4, 34], shelter: [6, 29],
  workshop: [5, 39], dock: [3, 39], buttress: [10, 39], breach: [13, 28],
  ghost: [7, 43], gate: [10, 38], brokenGate: [13, 34], masonry: [10, 37],
  arcade: [11, 37], steps: [12, 36], wall: [13, 36], tent: [14, 32], orchard: [15, 29], ruin: [9, 25]
};

export function showDistricts(scene: Phaser.Scene, plan: CoastCell[][],
  own: (sprite: Phaser.GameObjects.Image, x: number, y: number) => void) {
  const texture = scene.textures.get(COAST_ATLAS);
  if (!scene.textures.exists(COAST_ATLAS) || !texture.has('15')) throw new Error('Missing coastal architecture');
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  const replaced = new Set<string>();
  const foreground: Phaser.GameObjects.Image[] = [];
  for (const [y, row] of plan.entries()) for (const [x, cell] of row.entries()) {
    const { site, district, variant } = cell;
    const entry = site ? sites[site] : district && districts[district];
    if (!entry) continue;
    const [frame, width] = entry;
    const tree = district === 'ghost' || district === 'orchard';
    const span = GRID * (width + (tree ? variant % 12 - 4 : 0)) / 32;
    const height = span * (district === 'wall' || district === 'quay' ? .74 :
      district === 'buttress' || district === 'arcade' ? 1.12 : 1);
    const cx = (x + .5) * GRID;
    const foot = Math.round((y + (site ? .72 : tree ? 1 : .86)) * GRID);
    const depth = depthFor(y, site ? ROW_SLOT.marker : ROW_SLOT.undergrowth);
    const sprite = scene.add.image(cx, foot, COAST_ATLAS, frame).setOrigin(.5, .94)
      .setDepth(depth).setDisplaySize(span, height).setVertexRoundMode('full');
    if (height > GRID) foreground.push(sprite);
    if (site) {
      sprite.setName('poi:' + site);
      replaced.add(sprite.name);
    } else {
      sprite.setName('coast:' + district);
      if (tree || district === 'gallery' || district === 'brokenGate') sprite.setFlipX(Boolean(variant % 2));
      own(sprite, x, y);
    }
    const shade = scene.add.image(cx + 3, foot - 5, SHADOW_TEXTURE)
      .setDepth(depthFor(y, ROW_SLOT.underfoot)).setDisplaySize(span * 1.09, span * .31)
      .setAlpha(tree || district === 'quay' ? .52 : .82);
    own(shade, x, y);
  }
  return {
    replaced,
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
