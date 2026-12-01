import Phaser from 'phaser';
import posesUrl from '../../../assets/archery/archers.png?url';
import targetUrl from '../../../assets/archery/target.png?url';
import rackUrl from '../../../assets/archery/rack.png?url';
import boundaryUrl from '../../../assets/archery/boundary.png?url';
import boundaryEndUrl from '../../../assets/archery/boundary-end.png?url';
import anchors from '../../../assets/archery/anchors.json';
import {
  ArcheryRange, TICK, releaseHeight, type ActorId, type Archer, type GroundPoint, type RangeCommand
} from '../../world/archery';
import { EventBus, type UiToGame } from '../EventBus';
import { animFor, createCharacterAnimations, dyeSheet, figureScale, forgetSheet, frameOf } from '../player';
import { rangePeople } from '../../content/archeryPeople';
import { lookKey } from '../../content/looks';
import { TWIN_KEYS } from '../twinArt';

const SCENERY_ART = {
  houses: TWIN_KEYS.housesDetail, neem: TWIN_KEYS.courtyard, shrubs: 'twins-shrubs', lamp: 'twins-covered-lamp'
};

const POSES = 'range-archery-poses';
const PROP_URLS = {
  'range-target': targetUrl, 'range-rack': rackUrl, 'range-boundary': boundaryUrl, 'range-boundary-end': boundaryEndUrl
};
const POSE_ROWS: Readonly<Record<string, number>> = {
  varuna: 0, mithra: 1, 'archery:traveller-adult-m~dark~indigo~indigo': 2
};
const DIRECTIONS = { down: 0, up: 1, right: 2, left: 3 };
const poseColumn = (facing: Archer['facing'], crouching: boolean) => DIRECTIONS[facing] * 2 + Number(crouching);
const FOOT = { x: .5, y: 1 };
const POSE_FOOT = { x: anchors.foot[0]! / anchors.cell[0]!, y: anchors.foot[1]! / anchors.cell[1]! };
const FOLLOW_THROUGH = .11;
const DRAWN_TIP = 16;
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
  private hasLayout = false;
  private figures = new Map<ActorId, {
    sprite: Phaser.GameObjects.Sprite; bow: Phaser.GameObjects.Graphics; markers: Phaser.GameObjects.Graphics;
  }>();
  private projectileArt = new Map<number, { shaft: Phaser.GameObjects.Graphics; shadow: Phaser.GameObjects.Graphics }>();
  private targetRing!: Phaser.GameObjects.Graphics;

  constructor() {
    super('ArcheryRange');
  }

  preload() {
    if (!this.textures.exists(POSES)) {
      this.load.spritesheet(POSES, posesUrl, { frameWidth: anchors.cell[0]!, frameHeight: anchors.cell[1]! });
    }
    for (const [key, url] of Object.entries(PROP_URLS)) if (!this.textures.exists(key)) this.load.image(key, url);
  }

  create({ seed }: { seed: string }) {
    const ownedSheets = new Set<string>();
    const roster = rangePeople(seed).map(({ actor, look }) => {
      const key = `archery:${lookKey(look)}`;
      const art = dyeSheet(this, actor.art, look, frameOf(actor.art), key);
      if (art === key) ownedSheets.add(key);
      return { ...actor, art };
    });
    this.range = new ArcheryRange(seed, undefined, roster);
    this.accumulator = 0;
    this.published = '';
    this.screenState = '';
    this.insets = { top: 48, bottom: 104 };
    this.hasLayout = false;
    this.cameras.main.setBackgroundColor(0x8f9365);
    this.drawCourtyard();
    this.figures.clear();
    this.projectileArt.clear();
    for (const actor of this.range.actors) {
      createCharacterAnimations(this, actor.art);
      this.figures.set(actor.id, {
        sprite: this.add.sprite(0, 0, actor.art, 0).setOrigin(FOOT.x, FOOT.y),
        bow: this.add.graphics(), markers: this.add.graphics()
      });
    }
    this.targetRing = this.add.graphics();

    const onCommand = (command: RangeCommand) => this.range.command(command);
    const onLayout = (insets: UiToGame['archery-layout']) => {
      this.insets = insets;
      this.hasLayout = true;
    };
    let pickingPoint = false;
    const onPickPoint = ({ enabled }: UiToGame['archery-pick-point']) => { pickingPoint = enabled; };
    const onPointer = (pointer: Phaser.Input.Pointer) => {
      const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      if (pickingPoint) {
        pickingPoint = false;
        this.range.command({ type: 'move-here', point: { x: point.x, d: point.y } });
        EventBus.emitEvent('archery-point-picked', undefined);
        return;
      }
      const choices = [
        ...this.range.layout.targets.map(target => ({ at: target, top: projectY(target.d, 38), width: 21,
          command: { type: 'target', target: target.id } as const })),
        ...this.range.actors.filter(actor => actor !== this.range.player).map(actor => ({
          at: actor, top: projectY(actor.d, actor.z + 44), width: 19, command: { type: 'select', actorId: actor.id } as const
        }))
      ];
      const choice = choices
        .filter(({ at, top, width }) => Math.abs(point.x - at.x) <= width && point.y >= top - 4 && point.y <= at.d + 6)
        .sort((a, b) => b.at.d - a.at.d)[0];
      if (choice) this.range.command(choice.command);
    };
    EventBus.onEvent('archery-command', onCommand);
    EventBus.onEvent('archery-layout', onLayout);
    EventBus.onEvent('archery-pick-point', onPickPoint);
    this.input.on('pointerdown', onPointer);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.offEvent('archery-command', onCommand);
      EventBus.offEvent('archery-layout', onLayout);
      EventBus.offEvent('archery-pick-point', onPickPoint);
      for (const key of ownedSheets) forgetSheet(this, key);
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
    const { tile: size, width, depth, scenery, cover, targets, rack: supply } = this.range.layout;
    this.add.tileSprite(-576, -576, width + 1152, depth + 1152, TWIN_KEYS.ground, 9)
      .setOrigin(0).setTileScale(.25).setDepth(-3);

    const columns = width / size;
    const rows = depth / size;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const edge = column === 0 || column === columns - 1 || row === 0 || row === rows - 1;
        const entrance = row === rows - 1 && (column === 8 || column === 9);
        const shade = (column * 13 + row * 7 + (column ^ row)) % 4;
        this.add.image((column + .5) * size, (row + .5) * size, TWIN_KEYS.ground, (edge ? 8 : 28) + shade)
          .setDisplaySize(size, size).setVertexRoundMode('full').setDepth(-2);
        if (edge && !entrance) {
          if (row === 0 || row === rows - 1) {
            this.add.image((column + .5) * size, (row + .5) * size, 'range-boundary').setDepth(-1);
          } else {
            for (let offset = 4; offset < size; offset += 8) {
              this.add.image((column + .5) * size, row * size + offset, 'range-boundary-end').setDepth(-1);
            }
          }
        } else if (entrance || (column >= 7 && column <= 10 && (row >= 10 || (row >= 5 && row <= 8)))) {
          this.add.image((column + .5) * size, (row + .5) * size, 'twins-surfaces', 0)
            .setDisplaySize(size, size).setVertexRoundMode('full').setDepth(-1);
        }
      }
    }

    const furnishing = (x: number, d: number, key: string, frame: number, width: number) => {
      this.add.ellipse(x, d - 2, width * .76, width * .20, 0x422a22, .19).setDepth(d - .2);
      const image = this.add.image(x, d, key, frame).setOrigin(.5, 1).setDepth(d);
      image.setDisplaySize(width, width * image.frame.height / image.frame.width);
    };
    for (const prop of scenery) furnishing(prop.x, prop.d, SCENERY_ART[prop.art], prop.frame, prop.width);

    const coverWidth = cover.max.x - cover.min.x;
    const coverX = cover.min.x + coverWidth / 2;
    const coverD = cover.max.d;
    this.add.ellipse(coverX + 3, coverD, coverWidth + 10, 16, 0x684837, .35).setDepth(coverD - .3);
    this.add.image(coverX, coverD, 'twins-surfaces', 1).setOrigin(.5, 1)
      .setDisplaySize(coverWidth, cover.max.z + cover.max.d - cover.min.d).setDepth(coverD);

    for (const target of targets) furnishing(target.x, target.d, 'range-target', 0, 30);
    furnishing(supply.x, supply.d, 'range-rack', 0, 34);
  }

  private frameCamera(at: GroundPoint) {
    const camera = this.cameras.main;
    const { width, depth } = this.range.layout;
    const top = Math.min(this.insets.top, camera.height * .18);
    const bottom = Math.min(this.insets.bottom, camera.height * .48);
    const playable = Math.max(1, camera.height - top - bottom);
    const zoom = Phaser.Math.Clamp(Math.min(camera.width / 370, playable / 368), .78, 2.35);
    const follow = (value: number, half: number, bound: number) =>
      half * 2 >= bound ? bound / 2 : Phaser.Math.Clamp(value, half, bound - half);
    const x = follow(at.x, camera.width / (2 * zoom), width);
    const y = follow(at.d, playable / (2 * zoom), depth) + (bottom - top) / (2 * zoom);
    camera.setZoom(zoom).centerOn(x, y);
    return (worldX: number, worldY: number) => [
      Math.round((worldX - x) * zoom + camera.width / 2),
      Math.round((worldY - y) * zoom + camera.height / 2)
    ];
  }

  private drawArcher(actor: Archer, sprite: Phaser.GameObjects.Sprite, bow: Phaser.GameObjects.Graphics) {
    const scale = figureScale(this.range.layout.tile);
    const row = POSE_ROWS[actor.art];
    const footX = Math.round(actor.x);
    const footY = Math.round(projectY(actor.d, actor.z));
    const hasPose = row !== undefined && this.textures.exists(POSES);
    const posed = hasPose && (actor.crouching || (!actor.moving && actor.phase !== 'ready'));
    bow.clear();
    sprite.setPosition(footX, footY).setDepth(actor.d);
    if (posed) {
      const lowered = actor.phase === 'ready' || actor.phase === 'nock' || actor.phase === 'recover';
      const column = poseColumn(actor.facing, actor.crouching);
      sprite.stop().setTexture(POSES, row * 16 + column * 2 + Number(!lowered))
        .setOrigin(POSE_FOOT.x, POSE_FOOT.y).setScale(scale).setFlipX(false);
      if (actor.phase === 'aim' || actor.phase === 'draw') {
        const [gripX, gripY] = anchors.grips[row]![column]!;
        const target = this.range.layout.targets.find(candidate => candidate.id === actor.target)!;
        const dx = target.x - actor.x, dy = target.d - actor.d;
        const length = Math.hypot(dx, dy) || 1;
        const front = actor.phase === 'draw' ? DRAWN_TIP : 11;
        const back = actor.phase === 'draw' ? Math.min(7, actor.age * 14) : 0;
        const bx = footX + gripX! * scale, by = footY + gripY! * scale;
        const layer = actor.facing === 'up' ? -.1 : .1;
        bow.setDepth(actor.d + layer).lineStyle(1.5, STRAW)
          .lineBetween(bx - dx / length * back, by - dy / length * back, bx + dx / length * front, by + dy / length * front);
      }
      return;
    }

    const animation = animFor(actor.art, actor.facing, actor.moving ? 'walk' : 'idle');
    sprite.setOrigin(FOOT.x, FOOT.y).setScale(scale, actor.crouching ? scale * .76 : scale)
      .setFlipX(animation.flipX).play(animation.key, true);

    if (!actor.equipment || hasPose) return;
    const forward = AIM_VECTORS[actor.facing];
    const across = { x: -forward.d, d: forward.x };
    const ready = actor.prepared || actor.phase === 'release';
    const distance = ready ? 12 : -7;
    const x = actor.x + forward.x * distance;
    const d = actor.d + forward.d * distance;
    const y = projectY(d, releaseHeight(actor) - (ready ? 0 : 12));
    bow.setDepth(actor.d + (actor.facing === 'up' ? -.1 : .1));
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
    const { player, actors, arrows, impacts, layout } = this.range;
    const view = this.range.view();
    const screen = this.frameCamera(player);
    for (const actor of actors) {
      const { sprite, bow, markers } = this.figures.get(actor.id)!;
      this.drawArcher(actor, sprite, bow);
      markers.clear().setDepth(actor.d - .2).fillStyle(INK, .18).fillEllipse(actor.x, actor.d + 1, 22, 6);
      if (view.selectedIds.includes(actor.id)) markers.lineStyle(2, STRING).strokeEllipse(actor.x, actor.d, 28, 10);
    }
    const target = layout.targets.find(candidate => candidate.id === view.target)!;
    this.targetRing.clear().setDepth(target.d + .1).lineStyle(2, STRING).strokeEllipse(target.x, target.d, 34, 13);

    const active = new Set<number>();
    for (const shot of [...arrows, ...impacts]) {
      active.add(shot.id);
      let art = this.projectileArt.get(shot.id);
      if (!art) {
        art = { shaft: this.add.graphics(), shadow: this.add.graphics() };
        this.projectileArt.set(shot.id, art);
      }
      const { point, previous } = shot;
      const impact = 'kind' in shot;
      let x = point.x, y = projectY(point.d, point.z);
      let previousX = previous.x, previousY = projectY(previous.d, previous.z);
      if (!impact && shot.age < FOLLOW_THROUGH + TICK) {
        const archer = actors.find(actor => actor.id === shot.owner)!;
        const row = POSE_ROWS[archer.art];
        if (row !== undefined) {
          // The short visual departure joins the authored grip to the existing collision path.
          const pose = shot.launchPose;
          const scale = figureScale(layout.tile);
          const [gripX, gripY] = anchors.grips[row]![poseColumn(pose.facing, pose.crouching)]!;
          const aimX = shot.flight.end.x - pose.x, aimY = shot.flight.end.d - pose.d;
          const aimLength = Math.hypot(aimX, aimY) || 1;
          const tipX = Math.round(pose.x) + gripX! * scale + aimX / aimLength * DRAWN_TIP;
          const tipY = Math.round(projectY(pose.d, pose.z)) + gripY! * scale + aimY / aimLength * DRAWN_TIP;
          const offsetX = tipX - shot.flight.start.x;
          const offsetY = tipY - projectY(shot.flight.start.d, shot.flight.start.z);
          const blend = (age: number) => Math.max(0, 1 - age / FOLLOW_THROUGH);
          x += offsetX * blend(shot.age);
          y += offsetY * blend(shot.age);
          previousX += offsetX * blend(Math.max(0, shot.age - TICK));
          previousY += offsetY * blend(Math.max(0, shot.age - TICK));
        }
      }
      const dx = x - previousX, dy = y - previousY;
      const length = Math.hypot(dx, dy) || 1;
      art.shadow.clear().setDepth(point.d - .15);
      if (!impact) art.shadow.fillStyle(INK, .35).fillEllipse(x, point.d, 7, 3);
      const g = art.shaft.clear().setDepth((impact ? shot.depth : point.d) + .05);
      g.lineStyle(2, INK).lineBetween(x - dx / length * 20, y - dy / length * 20, x, y);
      g.lineStyle(2, STRING).lineBetween(x - dx / length * 12, y - dy / length * 12, x, y);
      if (impact && shot.age < .23) {
        const flare = (1 - shot.age / .23) * 8;
        g.lineStyle(2, STRING, 1 - shot.age / .23)
          .lineBetween(x - flare, y, x + flare, y).lineBetween(x, y - flare, x, y + flare);
      }
    }
    for (const [id, art] of this.projectileArt) {
      if (active.has(id)) continue;
      art.shaft.destroy();
      art.shadow.destroy();
      this.projectileArt.delete(id);
    }
    const positions = JSON.stringify({
      controlledId: player.id,
      player: { x: Math.round(player.x), d: Math.round(player.d), facing: player.facing },
      playerPose: {
        texture: this.figures.get(player.id)!.sprite.texture.key,
        frame: this.figures.get(player.id)!.sprite.frame.name,
        phase: player.phase
      },
      targets: Object.fromEntries(layout.targets.map(t => [t.id, screen(t.x, projectY(t.d, t.z))])),
      actors: Object.fromEntries(actors.map(actor => [actor.id, screen(actor.x, projectY(actor.d, actor.z + 18))])),
      ground: Object.fromEntries(actors.map(actor => [actor.id, { x: Math.round(actor.x), d: Math.round(actor.d) }])),
      stations: Object.fromEntries(layout.stations.map(station => [station.id, screen(station.x, station.d)]))
    });
    // Before the roster fills the dock, the temporary framing can put targets
    // tens of pixels from the positions they occupy once the controls are ready.
    if (this.hasLayout && positions !== this.screenState) {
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
