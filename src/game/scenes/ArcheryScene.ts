import Phaser from 'phaser';
import {
  ArcheryRange, COVER, LANES, RACK, RANGE_WIDTH, TARGETS, TICK, releaseHeight, type RangeCommand
} from '../../world/archery';
import { EventBus } from '../EventBus';
import { sitFrame } from '../player';

const GROUND_Y = 260;
const PALETTE = { brass: 0xf3c57c, cream: 0xffe4b2, shadow: 0x67513f, brick: 0xad6750 };
const screenY = (d: number, z = 0) => GROUND_Y + d - z;

export class ArcheryScene extends Phaser.Scene {
  private range!: ArcheryRange;
  private accumulator = 0;
  private published = '';
  private motion!: Phaser.GameObjects.Graphics;
  private playerSprite!: Phaser.GameObjects.Image;
  private companionSprite!: Phaser.GameObjects.Image;

  constructor() {
    super('ArcheryRange');
  }

  create({ seed }: { seed: string }) {
    this.range = new ArcheryRange(seed);
    this.accumulator = 0;
    this.published = '';
    this.scroll = NaN;
    this.cameras.main.setBackgroundColor(0xbcd6d4);
    this.drawYard();
    this.playerSprite = this.add.image(0, 0, 'varuna', 8).setOrigin(.5, .92).setScale(1.52);
    this.companionSprite = this.add.image(0, 0, 'mithra', 8).setOrigin(.5, .92).setScale(1.52);
    this.motion = this.add.graphics().setDepth(8);
    this.bowLayer = this.add.graphics().setDepth(11);

    const onCommand = (command: RangeCommand) => this.range.command(command);
    EventBus.onEvent('archery-command', onCommand);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.offEvent('archery-command', onCommand);
      this.game.canvas.removeAttribute('data-archery-scroll');
    });
    this.draw();
  }

  update(_time: number, elapsed: number) {
    this.accumulator += Math.min(elapsed, 80) / 1000;
    while (this.accumulator >= TICK) {
      this.range.step();
      this.accumulator -= TICK;
    }
    this.draw();
  }

  private drawYard() {
    // Temporary pixel-style silhouettes. These four graphics have no input or collision component.
    const sky = this.add.graphics().setScrollFactor(0);
    sky.fillStyle(0xc8ded3).fillRect(-1100, -450, 4200, 615);
    sky.fillStyle(0xd9e4ce).fillRect(-1100, 101, 4200, 90);
    sky.fillStyle(0xf8e4b5).fillCircle(298, 70, 29);
    for (const x of [55, 330, 630, 950, 1270]) {
      sky.fillStyle(0xe9ead0).fillRect(x, 114, 90, 7).fillRect(x + 17, 108, 42, 8);
    }

    const hills = this.add.graphics().setScrollFactor(.15, 1);
    for (let x = -360; x < RANGE_WIDTH + 340; x += 260) {
      hills.fillStyle(0x9cb8ad);
      hills.beginPath().moveTo(x, 164).lineTo(x + 90, 105).lineTo(x + 118, 105)
        .lineTo(x + 186, 132).lineTo(x + 320, 164).closePath().fillPath();
      hills.fillStyle(0x89a797);
      hills.beginPath().moveTo(x, 174).lineTo(x + 55, 139).lineTo(x + 140, 127)
        .lineTo(x + 248, 174).closePath().fillPath();
    }

    const architecture = this.add.graphics().setScrollFactor(.33, 1);
    for (const [x, width, top] of [[-60, 124, 118], [82, 86, 138], [250, 120, 132],
      [422, 112, 106], [544, 144, 127], [756, 155, 119], [1020, 160, 110]] as const) {
      architecture.fillStyle(0xb69370).fillRect(x, top, width, 179 - top);
      architecture.fillStyle(0xc6a17a).fillRect(x - 4, top, width + 8, 6);
      architecture.fillStyle(0xb6876a).fillRect(x, top + 24, width, 4);
      for (let inset = 12; inset < width - 11; inset += 24) {
        architecture.fillStyle(0x887768).fillRect(x + inset, top + 13, 7, 12);
      }
    }

    const trees = this.add.graphics().setScrollFactor(.49, 1);
    for (let x = -45; x < RANGE_WIDTH + 550; x += 148) {
      const top = x % 3 === 0 ? 129 : 145;
      trees.fillStyle(0x766d50).fillRect(x + 2, top + 19, 6, 177 - top);
      trees.fillStyle(0x75947b).fillRect(x - 17, top + 9, 39, 17).fillRect(x - 11, top, 24, 15);
      trees.fillStyle(0x89a284).fillRect(x - 10, top + 3, 24, 10).fillRect(x + 9, top + 12, 15, 10);
    }

    const yard = this.add.graphics();
    yard.fillStyle(0x8b8c65).fillRect(-1100, 171, 4200, 15);
    yard.fillStyle(0xccae85).fillRect(-1100, 186, 4200, 870);
    yard.fillStyle(0xd5b990).fillRect(-30, 187, RANGE_WIDTH + 60, 50);
    yard.fillStyle(0xe0c296).fillRect(-30, 238, RANGE_WIDTH + 60, 56);
    yard.fillStyle(0xd0ab7e).fillRect(-30, 295, RANGE_WIDTH + 60, 57);
    yard.fillStyle(0xb99a71).fillRect(-1100, 354, 4200, 800);
    yard.fillStyle(0xb48462).fillRect(-20, 237, RANGE_WIDTH + 40, 1).fillRect(-20, 294, RANGE_WIDTH + 40, 1);
    for (let x = 90; x < RANGE_WIDTH; x += 40) {
      yard.fillStyle(0xe6c397).fillRect(x, 211 + x % 11, 8, 2).fillRect(x + 11, 308 + x % 17, 7, 2);
    }
    for (const x of [55, RANGE_WIDTH - 55]) {
      for (const d of LANES) {
        const y = screenY(d);
        yard.fillStyle(0x9e7454).fillEllipse(x + 4, y + 5, 26, 9);
        yard.fillStyle(0x98664b).fillRect(x - 5, y - 25, 10, 26);
        yard.fillStyle(0xd3a17b).fillRect(x - 6, y - 25, 12, 4);
      }
    }

    const cover = this.add.graphics().setDepth(3);
    const coverBottom = screenY(0);
    const coverTop = screenY(0, COVER.max.z);
    const width = COVER.max.x - COVER.min.x;
    cover.fillStyle(0x9a6c58, .4).fillEllipse(COVER.min.x + width / 2, coverBottom + 4, width + 18, 30);
    cover.fillStyle(0x99745f).fillRect(COVER.min.x, coverTop, width, coverBottom - coverTop);
    cover.fillStyle(0xc38767).fillRect(COVER.min.x, coverTop, width, 7);
    for (let y = coverTop + 12; y < coverBottom; y += 10) {
      cover.fillStyle(0x765847).fillRect(COVER.min.x, y, width, 1).fillRect(COVER.min.x + 10 + y % 9, y - 9, 1, 9);
    }
    const rack = this.add.graphics().setDepth(6);
    const rackY = screenY(RACK.d);
    rack.fillStyle(0x795640).fillRect(RACK.x - 18, rackY - 22, 36, 24);
    rack.fillStyle(0xc19a68).fillRect(RACK.x - 19, rackY - 24, 38, 7).fillRect(RACK.x - 18, rackY - 5, 36, 3);
    for (const x of [-9, -2, 5, 12]) {
      rack.lineStyle(2, 0xffdb91).lineBetween(RACK.x + x, rackY - 8, RACK.x + x - 6, rackY - 34);
    }
    this.add.text(RACK.x, rackY + 12, 'Arrow rack', { color: '#503b2b', fontFamily: 'monospace', fontSize: '11px' })
      .setOrigin(.5, 0).setDepth(6);
  }

  private draw() {
    const { player, companion, arrows, impacts } = this.range;
    const view = this.range.view();
    const camera = this.cameras.main;
    const zoom = Math.max(.76, Math.min(1.65, camera.width / 532, (camera.height - 124) / 320));
    const halfWidth = camera.width / (2 * zoom);
    const centre = halfWidth >= RANGE_WIDTH / 2 ? RANGE_WIDTH / 2 :
      Phaser.Math.Clamp(player.x, halfWidth, RANGE_WIDTH - halfWidth);
    camera.setZoom(zoom).centerOn(centre, camera.height < 510 ? 280 : 248);
    const scroll = Math.round(centre - halfWidth);
    if (scroll !== this.scroll) {
      this.scroll = scroll;
      this.game.canvas.setAttribute('data-archery-scroll', String(scroll));
    }

    const g = this.motion.clear();
    for (const target of TARGETS) {
      const y = screenY(target.d, target.z);
      g.fillStyle(0x866345, .38).fillEllipse(target.x + 5, screenY(target.d) + 4, 44, 10);
      g.lineStyle(3, 0x956a45).lineBetween(target.x - 12, screenY(target.d), target.x, y + 7)
        .lineBetween(target.x + 12, screenY(target.d), target.x, y + 7);
      g.fillStyle(0x9e6346).fillCircle(target.x, y, 17);
      g.fillStyle(0xe4b975).fillCircle(target.x, y, 14);
      g.fillStyle(0xb2714e).fillCircle(target.x, y, 9);
      g.fillStyle(0xf4d390).fillCircle(target.x, y, 5);
      if (view.target === target.id) g.lineStyle(2, 0xffefc3).strokeCircle(target.x, y, 21);
    }

    for (const [actor, sprite] of [[player, this.playerSprite], [companion, this.companionSprite]] as const) {
      const base = actor.facing === 1 ? 8 : 12;
      const pose = actor.crouching ? sitFrame(actor.facing === 1 ? 'right' : 'left') : {
        frame: base + (actor.moving ? Math.floor(this.time.now / 130) % 4 : 0), flipX: false
      };
      sprite.setPosition(Math.round(actor.x), Math.round(screenY(actor.d, actor.z)))
        .setFrame(pose.frame).setFlipX(pose.flipX).setDepth(9 + actor.d / 100);
      const y = screenY(actor.d);
      g.fillStyle(PALETTE.shadow, .33).fillEllipse(actor.x, y + 2, 34, 8);
      if (actor === companion && view.mithraSelected) g.lineStyle(2, 0xffe5a1).strokeEllipse(actor.x, y + 2, 36, 10);
    }

    // Bows and arrow nocks are drawn in front of the temporary poses with their world anchors.
    const bows = this.bowLayer;
    bows.clear();
    for (const actor of [player, companion]) {
      const x = actor.x + actor.facing * 15;
      const y = screenY(actor.d, releaseHeight(actor));
      const ready = actor.prepared || actor.phase === 'release';
      const radius = ready ? 14 : 10;
      const bowX = ready ? x : actor.x - actor.facing * 12;
      const bowY = ready ? y : y + 12;
      bows.lineStyle(2, PALETTE.shadow).beginPath().moveTo(bowX - actor.facing * 4, bowY - radius)
        .lineTo(bowX + actor.facing * 5, bowY - radius * .6)
        .lineTo(bowX + actor.facing * 7, bowY)
        .lineTo(bowX + actor.facing * 5, bowY + radius * .6)
        .lineTo(bowX - actor.facing * 4, bowY + radius).strokePath();
      if (ready) {
        bows.lineStyle(4, actor.id === 'varuna' ? 0xf0d1a0 : 0xcca47b)
          .lineBetween(actor.x + actor.facing * 5, y + 5, bowX + actor.facing * 2, y);
      }
      const pull = actor.phase === 'draw' ? Math.min(14, 4 + actor.age * 22) : 2;
      bows.lineStyle(1, PALETTE.cream).beginPath().moveTo(bowX - actor.facing * 4, bowY - radius)
        .lineTo(bowX - actor.facing * pull, bowY).lineTo(bowX - actor.facing * 4, bowY + radius).strokePath();
      if (actor.prepared) bows.lineStyle(2, PALETTE.brass)
        .lineBetween(bowX - actor.facing * pull, bowY, bowX + actor.facing * 10, bowY);
    }
    for (const shot of [...arrows, ...impacts]) {
      const { point, previous } = shot;
      const x = point.x, y = screenY(point.d, point.z);
      const dx = x - previous.x, dy = y - screenY(previous.d, previous.z);
      const length = Math.hypot(dx, dy) || 1;
      bows.lineStyle(2, PALETTE.shadow).lineBetween(x - dx / length * 28, y - dy / length * 28, x, y);
      bows.lineStyle(2, PALETTE.cream).lineBetween(x - dx / length * 16, y - dy / length * 16, x, y);
      if ('kind' in shot && shot.age < .23) {
        const flare = (1 - shot.age / .23) * 10;
        bows.lineStyle(2, PALETTE.cream, 1 - shot.age / .23)
          .lineBetween(x - flare, y, x + flare, y).lineBetween(x, y - flare, x, y + flare);
      }
    }
    const serial = JSON.stringify(view);
    if (serial !== this.published) {
      this.published = serial;
      EventBus.emitEvent('archery-status', view);
    }
  }

  private bowLayer!: Phaser.GameObjects.Graphics;
  private scroll = NaN;
}
