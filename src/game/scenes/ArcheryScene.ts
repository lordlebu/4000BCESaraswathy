import Phaser from 'phaser';
import {
  ArcheryRange, COVER, RACK, RANGE_DEPTH, RANGE_TILE, RANGE_WIDTH, TARGETS, TICK, releaseHeight,
  type GroundPoint, type RangeCommand
} from '../../world/archery';
import { EventBus, type UiToGame } from '../EventBus';
import { animFor, createCharacterAnimations, figureScale } from '../player';
import { TWIN_KEYS } from '../twinArt';

const FOOT = { x: .5, y: 1 };
const INK = 0x684535;
const STRAW = 0xe5ba75;
const STRING = 0xffe6a6;
const projectY = (d: number, z = 0) => d - z;
const AIM_VECTORS = {
  up: { x: 0, d: -1 }, down: { x: 0, d: 1 }, left: { x: -1, d: 0 }, right: { x: 1, d: 0 }
};

export class ArcheryScene extends Phaser.Scene {
  private range!: ArcheryRange;
  private accumulator = 0;
  private published = '';
  private screenState = '';
  private insets = { top: 48, bottom: 104 };
  private effects!: Phaser.GameObjects.Graphics;
  private playerSprite!: Phaser.GameObjects.Sprite;
  private mithraSprite!: Phaser.GameObjects.Sprite;
  private playerBow!: Phaser.GameObjects.Graphics;
  private mithraBow!: Phaser.GameObjects.Graphics;

  constructor() {
    super('ArcheryRange');
  }

  create({ seed }: { seed: string }) {
    this.range = new ArcheryRange(seed);
    this.accumulator = 0;
    this.published = '';
    this.screenState = '';
    this.insets = { top: 48, bottom: 104 };
    this.cameras.main.setBackgroundColor(0x8f9365);
    this.drawCourtyard();
    for (const id of ['varuna', 'mithra']) createCharacterAnimations(this, id);
    this.playerSprite = this.add.sprite(0, 0, 'varuna', 0).setOrigin(FOOT.x, FOOT.y);
    this.mithraSprite = this.add.sprite(0, 0, 'mithra', 0).setOrigin(FOOT.x, FOOT.y);
    this.playerBow = this.add.graphics();
    this.mithraBow = this.add.graphics();
    this.effects = this.add.graphics().setDepth(RANGE_DEPTH + 1);

    const onCommand = (command: RangeCommand) => this.range.command(command);
    const onLayout = (insets: UiToGame['archery-layout']) => { this.insets = insets; };
    const onPointer = (pointer: Phaser.Input.Pointer) => {
      const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const mithra = this.range.companion;
      const choices = [
        ...TARGETS.map(target => ({ at: target, top: projectY(target.d, 38), width: 21, command: { type: 'target', target: target.id } as const })),
        { at: mithra, top: projectY(mithra.d, 44), width: 19, command: { type: 'select-mithra' } as const }
      ];
      const choice = choices
        .filter(({ at, top, width }) => Math.abs(point.x - at.x) <= width && point.y >= top - 4 && point.y <= at.d + 6)
        .sort((a, b) => b.at.d - a.at.d)[0];
      if (choice) this.range.command(choice.command);
    };
    EventBus.onEvent('archery-command', onCommand);
    EventBus.onEvent('archery-layout', onLayout);
    this.input.on('pointerdown', onPointer);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.offEvent('archery-command', onCommand);
      EventBus.offEvent('archery-layout', onLayout);
      this.input.off('pointerdown', onPointer);
      this.game.canvas.removeAttribute('data-archery-view');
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

  private drawCourtyard() {
    const size = RANGE_TILE;
    this.add.tileSprite(-576, -576, RANGE_WIDTH + 1152, RANGE_DEPTH + 1152, TWIN_KEYS.ground, 9)
      .setOrigin(0).setTileScale(.25).setDepth(-3);

    const columns = RANGE_WIDTH / size;
    const rows = RANGE_DEPTH / size;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const edge = column === 0 || column === columns - 1 || row === 0 || row === rows - 1;
        const entrance = row === rows - 1 && (column === 8 || column === 9);
        const shade = (column * 13 + row * 7 + (column ^ row)) % 4;
        this.add.image((column + .5) * size, (row + .5) * size, TWIN_KEYS.ground, (edge ? 8 : 28) + shade)
          .setDisplaySize(size, size).setVertexRoundMode('full').setDepth(-2);
        if (edge || (column >= 7 && column <= 10 && (row >= 10 || (row >= 5 && row <= 8)))) {
          this.add.image((column + .5) * size, (row + .5) * size, 'twins-surfaces', edge && !entrance ? 1 : 0)
            .setDisplaySize(size, size).setVertexRoundMode('full').setDepth(-1);
        }
      }
    }

    const furnishing = (x: number, d: number, key: string, frame: number, width: number) => {
      this.add.ellipse(x, d - 2, width * .76, width * .20, 0x422a22, .19).setDepth(d - .2);
      const image = this.add.image(x, d, key, frame).setOrigin(.5, 1).setDepth(d);
      image.setDisplaySize(width, width * image.frame.height / image.frame.width);
    };
    for (const [x, d, frame] of [[72, 41, 0], [136, 38, 2], [430, 38, 1], [498, 40, 3], [73, 462, 1], [506, 460, 0]]) {
      furnishing(x!, d!, TWIN_KEYS.housesDetail, frame!, 55);
    }
    furnishing(174, 50, TWIN_KEYS.courtyard, 0, 65);
    furnishing(563, 80, TWIN_KEYS.courtyard, 0, 68);
    for (const [x, d, frame] of [[26, 142, 0], [32, 345, 1], [538, 162, 0], [550, 349, 1], [225, 34, 0], [175, 444, 0], [418, 446, 0]]) {
      furnishing(x!, d!, 'twins-shrubs', frame!, 37);
    }
    furnishing(248, 438, 'twins-covered-lamp', 0, 16);
    furnishing(328, 438, 'twins-covered-lamp', 0, 16);

    const coverWidth = COVER.max.x - COVER.min.x;
    const coverX = COVER.min.x + coverWidth / 2;
    const coverD = COVER.max.d;
    this.add.ellipse(coverX + 3, coverD, coverWidth + 10, 16, 0x684837, .35).setDepth(coverD - .3);
    this.add.image(coverX, coverD, 'twins-surfaces', 1).setOrigin(.5, 1)
      .setDisplaySize(coverWidth, COVER.max.z + COVER.max.d - COVER.min.d).setDepth(coverD);

    for (const target of TARGETS) {
      const y = projectY(target.d, target.z);
      const marker = this.add.graphics().setDepth(target.d);
      marker.fillStyle(INK, .23).fillEllipse(target.x, target.d, 31, 10);
      marker.lineStyle(3, INK).lineBetween(target.x - 9, target.d, target.x - 3, y + 5)
        .lineBetween(target.x + 9, target.d, target.x + 3, y + 5);
      marker.fillStyle(INK).fillCircle(target.x, y, 14);
      marker.fillStyle(STRAW).fillCircle(target.x, y, 12);
      marker.fillStyle(0xa9634d).fillCircle(target.x, y, 8);
      marker.fillStyle(STRING).fillCircle(target.x, y, 4);
    }

    const rack = this.add.graphics().setDepth(RACK.d);
    rack.fillStyle(INK, .22).fillEllipse(RACK.x, RACK.d, 34, 10);
    rack.fillStyle(INK).fillRect(RACK.x - 16, RACK.d - 17, 32, 16);
    rack.fillStyle(STRAW).fillRect(RACK.x - 16, RACK.d - 17, 32, 4);
    for (const x of [-9, -2, 5, 12]) {
      rack.lineStyle(1.5, STRING).lineBetween(RACK.x + x, RACK.d - 6, RACK.x + x - 5, RACK.d - 25);
    }
  }

  private frameCamera(at: GroundPoint) {
    const camera = this.cameras.main;
    const top = Math.min(this.insets.top, camera.height * .18);
    const bottom = Math.min(this.insets.bottom, camera.height * .48);
    const playable = Math.max(1, camera.height - top - bottom);
    const zoom = Phaser.Math.Clamp(Math.min(camera.width / 370, playable / 368), .78, 2.35);
    const follow = (value: number, half: number, bound: number) =>
      half * 2 >= bound ? bound / 2 : Phaser.Math.Clamp(value, half, bound - half);
    const x = follow(at.x, camera.width / (2 * zoom), RANGE_WIDTH);
    const y = follow(at.d, playable / (2 * zoom), RANGE_DEPTH) + (bottom - top) / (2 * zoom);
    camera.setZoom(zoom).centerOn(x, y);
    return (worldX: number, worldY: number) => [
      Math.round((worldX - x) * zoom + camera.width / 2),
      Math.round((worldY - y) * zoom + camera.height / 2)
    ];
  }

  private drawArcher(actor: ArcheryRange['player'], sprite: Phaser.GameObjects.Sprite, bow: Phaser.GameObjects.Graphics) {
    const scale = figureScale(RANGE_TILE);
    const animation = animFor(actor.id, actor.facing, actor.moving ? 'walk' : 'idle');
    sprite.setPosition(Math.round(actor.x), Math.round(projectY(actor.d, actor.z)))
      .setScale(scale, actor.crouching ? scale * .76 : scale)
      .setDepth(actor.d).setFlipX(animation.flipX);
    sprite.play(animation.key, true);

    const forward = AIM_VECTORS[actor.facing];
    const across = { x: -forward.d, d: forward.x };
    const ready = actor.prepared || actor.phase === 'release';
    const distance = ready ? 12 : -7;
    const x = actor.x + forward.x * distance;
    const d = actor.d + forward.d * distance;
    const y = projectY(d, releaseHeight(actor) - (ready ? 0 : 12));
    bow.clear().setDepth(actor.d + (actor.facing === 'up' ? -.1 : .1));
    const end = 9;
    bow.lineStyle(2, INK).beginPath()
      .moveTo(x - across.x * end, y - across.d * end - 4)
      .lineTo(x + forward.x * 5, y + forward.d * 5)
      .lineTo(x + across.x * end, y + across.d * end + 4).strokePath();
    const draw = actor.phase === 'draw' ? Math.min(10, 3 + actor.age * 14) : 2;
    if (ready) {
      bow.lineStyle(1, STRING).beginPath()
        .moveTo(x - across.x * end, y - across.d * end - 4)
        .lineTo(x - forward.x * draw, y - forward.d * draw)
        .lineTo(x + across.x * end, y + across.d * end + 4).strokePath();
      if (actor.prepared) bow.lineStyle(1.5, STRAW)
        .lineBetween(x - forward.x * draw, y - forward.d * draw, x + forward.x * 9, y + forward.d * 9);
    }
  }

  private draw() {
    const { player, companion, arrows, impacts } = this.range;
    const view = this.range.view();
    const screen = this.frameCamera(player);
    this.drawArcher(player, this.playerSprite, this.playerBow);
    this.drawArcher(companion, this.mithraSprite, this.mithraBow);

    const g = this.effects.clear();
    for (const actor of [player, companion]) {
      g.fillStyle(INK, .18).fillEllipse(actor.x, actor.d + 1, 22, 6);
    }
    const target = TARGETS.find(candidate => candidate.id === view.target)!;
    g.lineStyle(2, STRING).strokeEllipse(target.x, target.d, 34, 13);
    if (view.mithraSelected) g.lineStyle(2, STRING).strokeEllipse(companion.x, companion.d, 28, 10);

    for (const shot of [...arrows, ...impacts]) {
      const { point, previous } = shot;
      const x = point.x, y = projectY(point.d, point.z);
      const dx = x - previous.x, dy = y - projectY(previous.d, previous.z);
      const length = Math.hypot(dx, dy) || 1;
      if (!('kind' in shot)) g.fillStyle(INK, .35).fillEllipse(x, point.d, 7, 3);
      g.lineStyle(2, INK).lineBetween(x - dx / length * 20, y - dy / length * 20, x, y);
      g.lineStyle(2, STRING).lineBetween(x - dx / length * 12, y - dy / length * 12, x, y);
      if ('kind' in shot && shot.age < .23) {
        const flare = (1 - shot.age / .23) * 8;
        g.lineStyle(2, STRING, 1 - shot.age / .23)
          .lineBetween(x - flare, y, x + flare, y).lineBetween(x, y - flare, x, y + flare);
      }
    }
    const positions = JSON.stringify({
      player: { x: Math.round(player.x), d: Math.round(player.d), facing: player.facing },
      targets: Object.fromEntries(TARGETS.map(t => [t.id, screen(t.x, projectY(t.d, t.z))])),
      mithra: screen(companion.x, projectY(companion.d, 18))
    });
    if (positions !== this.screenState) {
      this.screenState = positions;
      this.game.canvas.setAttribute('data-archery-view', positions);
    }
    const serial = JSON.stringify(view);
    if (serial !== this.published) {
      this.published = serial;
      EventBus.emitEvent('archery-status', view);
    }
  }
}
