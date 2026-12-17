import Phaser from 'phaser';
import type { ActiveExpedition } from '../content/expedition';
import type { ExpeditionCampRoutine } from '../world/expeditionCampRoutine';
import type { CampPropKind } from '../world/expeditionCampLayout';
import { campKey, campSmoke } from './campArt';
import { depthFor, placeFrame, ROW_SLOT } from './frames';
import { lampGlowKey, PLACE_SHEET, SHADOW_TEXTURE, TILE_SIZE } from './tileTextures';
import { SITE } from './twinPlaceScenes';
import { bakeTwinScenery, TWIN_SITE_TEXTURE } from './twinSceneryTextures';
import { glowStrength } from './roadLight';

const props = {
  shelter: { key: campKey('drovers', 2), frame: undefined, origin: .93, scale: 1.35 },
  cargo: { key: 'twins-nes-landmarks', frame: 1, origin: 44 / 48, scale: 1.75 },
  hearth: { key: PLACE_SHEET, frame: placeFrame('', 'travel_node')!, origin: .77, scale: .52 },
  mat: { key: TWIN_SITE_TEXTURE, frame: SITE.reedMat, origin: 35 / 40, scale: 2.2 }
};

// The stones and logs come from the existing hearth sprite. These small silhouettes
// sit over its center, with a bright core that stays near the fuel as the tips move.
const FLAME_FRAMES = [
  ['  o  ', '  oo ', ' ooo ', ' oyoo', 'oyyyo', ' ooo '],
  ['   o ', ' o o ', ' ooo ', 'ooyoo', 'oyyyo', ' ooo '],
  [' o   ', ' oo  ', ' oooo', ' oyyo', 'oyyyo', ' ooo '],
  ['     ', '  o  ', ' ooo ', 'ooyoo', 'oyyyo', ' ooo '],
];
const FLAME_LIGHT = [.96, 1, .93, .98];

export const EXPEDITION_SKY_DEPTH = 100_000;

export class ExpeditionCampView {
  private readonly pieces: { kind: CampPropKind; images: Phaser.GameObjects.Image[] }[];
  private readonly smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly flame: Phaser.GameObjects.Graphics;
  private flameFrame = -1;
  private lit = false;

  constructor(scene: Phaser.Scene, private readonly routine: ExpeditionCampRoutine) {
    if (!scene.textures.exists(TWIN_SITE_TEXTURE)) bakeTwinScenery(scene, false);
    this.pieces = routine.site.props.map(prop => {
      const d = prop.d + prop.halfD;
      const depth = depthFor(Math.floor(d), ROW_SLOT.walker) + (d % 1) * 2;
      const art = props[prop.kind];
      const images: Phaser.GameObjects.Image[] = [];
      if (prop.kind === 'shelter' || prop.kind === 'cargo') images.push(scene.add
        .image(prop.x * TILE_SIZE, prop.d * TILE_SIZE, SHADOW_TEXTURE)
        .setDisplaySize(prop.halfX * 2 * TILE_SIZE, prop.halfD * 2 * TILE_SIZE).setDepth(depth - .07));
      images.push(scene.add.image(prop.x * TILE_SIZE, d * TILE_SIZE, art.key, art.frame)
        .setOrigin(.5, art.origin).setScale(art.scale).setDepth(prop.kind === 'mat' ? 90 : depth));
      return { kind: prop.kind, images };
    });
    const hearth = routine.site.props.find(prop => prop.kind === 'hearth')!;
    this.flame = scene.add.graphics({ x: hearth.x * TILE_SIZE, y: hearth.d * TILE_SIZE - 4 })
      .setDepth(EXPEDITION_SKY_DEPTH + 2).setVisible(false);
    this.glow = scene.add.image(hearth.x * TILE_SIZE, hearth.d * TILE_SIZE - 8, lampGlowKey(scene))
      .setScale(2.15, 1.8).setBlendMode(Phaser.BlendModes.ADD).setDepth(EXPEDITION_SKY_DEPTH + 1).setAlpha(0);
    this.smoke = campSmoke(scene, hearth.x * TILE_SIZE, hearth.d * TILE_SIZE - 12, EXPEDITION_SKY_DEPTH + 2);
    this.smoke.stop(true);
  }

  framingBounds(): Phaser.Geom.Rectangle {
    // Use all camp pieces for stable framing as shelter and equipment appear or are packed.
    const bounds = this.pieces[0]!.images.at(-1)!.getBounds();
    for (const { images } of this.pieces.slice(1)) Phaser.Geom.Rectangle.MergeRect(bounds, images.at(-1)!.getBounds());
    return bounds;
  }

  draw(trip: ActiveExpedition, skyAlpha: number, time: number) {
    for (const { kind, images } of this.pieces) {
      const visible = this.routine.visible(kind, trip);
      for (const image of images) image.setVisible(visible);
    }
    const lit = this.routine.visible('hearth', trip);
    if (this.lit !== lit) {
      this.lit = lit;
      this.flame.setVisible(lit);
      if (lit) this.smoke.start();
      else this.smoke.stop(true);
    }
    if (!lit) {
      this.glow.setAlpha(0);
      return;
    }
    const frame = Math.floor(time / 170) % FLAME_FRAMES.length;
    if (this.flameFrame !== frame) {
      this.flameFrame = frame;
      this.flame.clear();
      FLAME_FRAMES[frame]!.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === ' ') continue;
          this.flame.fillStyle(row[x] === 'y' ? 0xffdd8c : 0xe87a32);
          this.flame.fillRect(2 * x - 5, 2 * y - 12, 2, 2);
        }
      });
    }
    this.glow.setAlpha(.8 * glowStrength(skyAlpha) ** 2 * FLAME_LIGHT[frame]!);
  }
}
