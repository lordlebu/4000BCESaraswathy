import Phaser from 'phaser';
import type { CampTrip } from '../../content/expeditionCamp';
import type { CampProp, CampPropKind, CampSite } from '../../world/expeditionCampLayout';
import type { ExpeditionCampRoutine } from '../../world/expeditionCampRoutine';
import { pointKey } from '../../world/pathfind';
import { campPropTile } from '../../world/somaCampLayout';
import { campKey, campSmoke } from '../campArt';
import { depthFor, ROW_SLOT } from '../frames';
import { MERU_ATLAS } from '../meruTerrain';
import { addTwinStaticShadow } from '../twinCourtyardShadow';
import { TILE_SIZE } from '../tileTextures';

const art: Partial<Record<CampPropKind, { key: string; frame?: string; width: number }>> = {
  shelter: { key: campKey('adventurers', 1), width: .94 },
  cargo: { key: campKey('adventurers', 2), width: .63 },
  hearth: { key: MERU_ATLAS, frame: 'hearth', width: .64 }
};

export class SomaCampView {
  private readonly pieces: { prop: CampProp; image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image | null }[];
  private smoke?: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private readonly scene: Phaser.Scene, site: CampSite) {
    this.pieces = site.props.flatMap(prop => {
      const visual = art[prop.kind];
      if (!visual) return [];
      const y = (prop.d + .36) * TILE_SIZE;
      const image = scene.add.image(prop.x * TILE_SIZE, y, visual.key, visual.frame)
        .setOrigin(.5, 1).setDepth(depthFor(Math.floor(prop.d), ROW_SLOT.walker))
        .setVisible(false).setName(`soma-camp:${prop.kind}`);
      image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
      image.setScale(TILE_SIZE * visual.width / image.width);
      const shadow = addTwinStaticShadow(scene, image, prop.kind === 'shelter' ? 'wall' : 'contact', true);
      shadow?.setVisible(false);
      return [{ prop, image, shadow }];
    });
  }

  draw(trip: CampTrip, routine: ExpeditionCampRoutine, seen: ReadonlySet<string>, occupied: ReadonlySet<string>) {
    let fire: Phaser.GameObjects.Image | undefined;
    for (const { prop, image, shadow } of this.pieces) {
      const key = pointKey(campPropTile(prop));
      const visible = routine.visible(prop.kind, trip) && seen.has(key) && !occupied.has(key);
      image.setVisible(visible);
      shadow?.setVisible(visible);
      if (visible && prop.kind === 'hearth') fire = image;
    }
    if (fire && !this.smoke) this.smoke = campSmoke(this.scene, fire.x, fire.y - 12, fire.depth + 1);
    if (!fire && this.smoke) {
      this.smoke.destroy();
      this.smoke = undefined;
    }
  }

  destroy() {
    for (const { image, shadow } of this.pieces) {
      image.destroy();
      shadow?.destroy();
    }
    this.smoke?.destroy();
  }
}
