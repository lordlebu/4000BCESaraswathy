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
  platform: [2, 44], house: [0, 32], kiln: [1, 32], gallery: [3, 34], quay: [4, 30], shelter: [6, 29],
  ghost: [7, 39], gate: [12, 32], brokenGate: [13, 31], masonry: [10, 34],
  arcade: [11, 32], steps: [12, 32], wall: [13, 34], tent: [14, 32], orchard: [15, 29], ruin: [9, 25]
};

export function showDistricts(scene: Phaser.Scene, plan: CoastCell[][],
  own: (sprite: Phaser.GameObjects.Image, x: number, y: number) => void) {
  const texture = scene.textures.get(COAST_ATLAS);
  if (!scene.textures.exists(COAST_ATLAS) || !texture.has('15')) throw new Error('Missing coastal architecture');
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  const replaced = new Set<string>();
  for (const [y, row] of plan.entries()) for (const [x, cell] of row.entries()) {
    const { site, district, variant } = cell;
    const entry = site ? sites[site] : district && districts[district];
    if (!entry) continue;
    const [frame, width] = entry;
    const span = GRID * width / 32;
    const cx = (x + .5) * GRID;
    const foot = Math.round((y + (site ? .72 : .97)) * GRID);
    const depth = depthFor(y, site ? ROW_SLOT.marker : ROW_SLOT.undergrowth);
    const sprite = scene.add.image(cx, foot, COAST_ATLAS, frame).setOrigin(.5, .94)
      .setDepth(depth).setDisplaySize(span, span).setVertexRoundMode('full');
    if (site) {
      sprite.setName('poi:' + site);
      replaced.add(sprite.name);
    } else {
      sprite.setName('coast:' + district);
      if (district === 'orchard' || district === 'ghost') sprite.setFlipX(Boolean(variant % 2));
      own(sprite, x, y);
    }
    const shade = scene.add.image(cx + 3, foot - 5, SHADOW_TEXTURE)
      .setDepth(depth - .2).setDisplaySize(span * .96, span * .23).setAlpha(.71);
    own(shade, x, y);
  }
  return replaced;
}
