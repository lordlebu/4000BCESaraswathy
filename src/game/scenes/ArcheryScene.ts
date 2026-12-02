import Phaser from 'phaser';
import arrowUrl from '../../../assets/archery/arrow.png?url';
import posesUrl from '../../../assets/archery/archers.png?url';
import targetUrl from '../../../assets/archery/target.png?url';
import rackUrl from '../../../assets/archery/rack.png?url';
import boundaryUrl from '../../../assets/archery/boundary.png?url';
import boundaryEndUrl from '../../../assets/archery/boundary-end.png?url';
import anchors from '../../../assets/archery/anchors.json';
import {
  ArcheryRange, TICK, type ActorId, type Archer, type GroundPoint, type RangeCommand
} from '../../world/archery';
import { EventBus, type UiToGame } from '../EventBus';
import { animFor, createCharacterAnimations, dyeSheet, figureScale, forgetSheet, frameOf } from '../player';
import { rangePeople } from '../../content/archeryPeople';
import { lookKey } from '../../content/looks';
import type { RangeId } from '../../content/archeryGround';
import { ARCHERY_RANGES, type GroundArt, type RangeArt } from '../../world/archeryLayout';
import { OVERDRAW_SHEET, TERRAIN_SHEET, FENCE_SIDE, fenceFrame, overdrawFrame, tileFrame } from '../tileTextures';
import { drawProgress, isRaised, poseColumn, poseRow, weaponAnchors, weaponGeometry } from '../archeryPresentation';

const POSES = 'range-archery-poses';
const ARROW = 'range-arrow';
const PROP_URLS = {
  [ARROW]: arrowUrl,
  'range-target': targetUrl, 'range-rack': rackUrl, 'range-boundary': boundaryUrl, 'range-boundary-end': boundaryEndUrl
};
const groundFrame = (art: GroundArt, shade = 0): RangeArt =>
  'biome' in art ? { key: TERRAIN_SHEET, frame: tileFrame(art.biome, shade) }
    : { key: art.key, frame: (art.frame ?? 0) + shade };

const FOOT = { x: .5, y: 1 };
const POSE_FOOT = { x: anchors.foot[0]! / anchors.cell[0]!, y: anchors.foot[1]! / anchors.cell[1]! };
const FOLLOW_THROUGH = .11;
const INK = 0x684535;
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
    sprite: Phaser.GameObjects.Sprite;
    bow: Phaser.GameObjects.Graphics;
    string: Phaser.GameObjects.Graphics;
    arrow: Phaser.GameObjects.Image;
    markers: Phaser.GameObjects.Graphics;
  }>();
  private projectileArt = new Map<number, { arrow: Phaser.GameObjects.Image; effects: Phaser.GameObjects.Graphics }>();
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

  create({ seed, rangeId }: { seed: string; rangeId: RangeId }) {
    const layout = ARCHERY_RANGES[rangeId];
    const ownedSheets = new Set<string>();
    const roster = rangePeople(seed, layout).map(({ actor, look }) => {
      const key = `archery:${lookKey(look)}`;
      const art = dyeSheet(this, actor.art, look, frameOf(actor.art), key);
      if (art === key) ownedSheets.add(key);
      return { ...actor, art };
    });
    this.range = new ArcheryRange(seed, layout, roster);
    this.accumulator = 0;
    this.published = '';
    this.screenState = '';
    this.insets = { top: 48, bottom: 104 };
    this.hasLayout = false;
    this.cameras.main.setBackgroundColor(layout.art.background);
    this.drawCourtyard();
    this.figures.clear();
    this.projectileArt.clear();
    for (const actor of this.range.actors) {
      createCharacterAnimations(this, actor.art);
      this.figures.set(actor.id, {
        sprite: this.add.sprite(0, 0, actor.art, 0).setOrigin(FOOT.x, FOOT.y),
        bow: this.add.graphics(), string: this.add.graphics(),
        arrow: this.add.image(0, 0, ARROW).setOrigin(1, .5).setVisible(false), markers: this.add.graphics()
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
    const { tile: size, width, depth, scenery, cover, targets, rack: supply, gate, art } = this.range.layout;
    const outside = groundFrame(art.outside);
    const textureWidth = this.textures.getFrame(outside.key, outside.frame).width;
    this.add.tileSprite(-576, -576, width + 1152, depth + 1152, outside.key, outside.frame)
      .setOrigin(0).setTileScale(size / textureWidth).setDepth(-3);

    const columns = width / size;
    const rows = depth / size;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const edge = column === 0 || column === columns - 1 || row === 0 || row === rows - 1;
        const entrance = row === gate.row && gate.columns.includes(column);
        const shade = (column * 13 + row * 7 + (column ^ row)) % 4;
        const ground = groundFrame(edge ? art.border : art.floor, shade);
        const x = (column + .5) * size, y = (row + .5) * size;
        this.add.image(x, y, ground.key, ground.frame).setDisplaySize(size, size).setVertexRoundMode('full').setDepth(-2);
        if (edge && !entrance) {
          if (art.boundary === 'timber') {
            const sides = (row === 0 ? FENCE_SIDE.north : 0) | (row === rows - 1 ? FENCE_SIDE.south : 0)
              | (column === 0 ? FENCE_SIDE.west : 0) | (column === columns - 1 ? FENCE_SIDE.east : 0);
            this.add.image(x, y, OVERDRAW_SHEET, fenceFrame(sides)).setDisplaySize(size, size).setDepth(-1);
          } else if (row === 0 || row === rows - 1) {
            this.add.image(x, y, 'range-boundary').setDepth(-1);
          } else {
            for (let offset = 4; offset < size; offset += 8) {
              this.add.image(x, row * size + offset, 'range-boundary-end').setDepth(-1);
            }
          }
        } else if (art.paving && (entrance || art.paving.patches.some(patch =>
          row >= patch.firstRow && row <= patch.lastRow && column >= patch.firstColumn && column <= patch.lastColumn))) {
          this.add.image(x, y, art.paving.key, art.paving.frame).setDisplaySize(size, size).setVertexRoundMode('full').setDepth(-1);
        }
      }
    }

    const furnishing = (x: number, d: number, artRef: RangeArt, width: number) => {
      this.add.ellipse(x, d - 2, width * .76, width * .20, 0x422a22, .19).setDepth(d - .2);
      const image = this.add.image(x, d, artRef.key, artRef.frame).setOrigin(.5, 1).setDepth(d);
      image.setDisplaySize(width, width * image.frame.height / image.frame.width);
    };
    for (const prop of scenery) {
      const picture = 'plant' in prop.art
        ? { key: OVERDRAW_SHEET, frame: overdrawFrame(prop.art.plant === 'reeds-wetland' ? 'wetland' : 'coast', prop.art.variant) ?? 0 }
        : prop.art;
      furnishing(prop.x, prop.d, picture, prop.width);
    }

    const coverWidth = cover.max.x - cover.min.x;
    const coverX = cover.min.x + coverWidth / 2;
    const coverD = cover.max.d;
    const coverArt = 'fence' in art.cover ? { key: OVERDRAW_SHEET, frame: fenceFrame(FENCE_SIDE.south) } : art.cover;
    this.add.ellipse(coverX + 3, coverD, coverWidth + 10, 16, 0x684837, .35).setDepth(coverD - .3);
    this.add.image(coverX, coverD, coverArt.key, coverArt.frame).setOrigin(.5, 1)
      .setDisplaySize(coverWidth, 'fence' in art.cover ? coverWidth : cover.max.z + cover.max.d - cover.min.d).setDepth(coverD);

    for (const target of targets) furnishing(target.x, target.d, art.target, 30);
    furnishing(supply.x, supply.d, art.rack, 34);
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

  private drawArcher(actor: Archer, { sprite, bow, string, arrow }: {
    sprite: Phaser.GameObjects.Sprite; bow: Phaser.GameObjects.Graphics;
    string: Phaser.GameObjects.Graphics; arrow: Phaser.GameObjects.Image;
  }) {
    const scale = figureScale(this.range.layout.tile);
    const row = poseRow(actor.art);
    const footX = Math.round(actor.x), footY = Math.round(projectY(actor.d, actor.z));
    const raised = isRaised(actor.phase) && !actor.moving;
    const posed = row !== undefined && (actor.crouching || (!actor.moving && actor.phase !== 'ready'));
    bow.clear();
    string.clear();
    arrow.setVisible(false);
    sprite.setPosition(footX, footY).setDepth(actor.d);
    if (posed) {
      sprite.stop().setTexture(POSES, row * 16 + poseColumn(actor) * 2 + Number(raised))
        .setOrigin(POSE_FOOT.x, POSE_FOOT.y).setScale(scale).setFlipX(false);
    } else {
      const animation = animFor(actor.art, actor.facing, actor.moving ? 'walk' : 'idle');
      sprite.setOrigin(FOOT.x, FOOT.y).setScale(scale, actor.crouching ? scale * .76 : scale)
        .setFlipX(animation.flipX).play(animation.key, true);
    }

    if (!actor.equipment || (!posed && row !== undefined)) return;
    const facing = AIM_VECTORS[actor.facing];
    const geometry = weaponGeometry(weaponAnchors(actor.art, actor, raised), facing.x, facing.d, drawProgress(actor));
    const [ux, uy] = geometry.forward;
    const [gx, gy] = geometry.grip;
    const layer = actor.d + (actor.facing === 'up' ? -.09 : .09);
    const point = (x: number, y: number) => [footX + x * scale, footY + y * scale] as const;
    const endA = point(gx - ux * 3 - uy * 9, gy - uy * 3 + ux * 9);
    const endB = point(gx - ux * 3 + uy * 9, gy - uy * 3 - ux * 9);
    const grip = point(gx, gy);
    const apex = point(...geometry.string);
    string.setDepth(layer).lineStyle(1, 0xc4ab81, .92).beginPath()
      .moveTo(...endA).lineTo(...apex).lineTo(...endB).strokePath();
    bow.setDepth(layer + .01).lineStyle(3, INK).beginPath().moveTo(...endA).lineTo(...grip).lineTo(...endB).strokePath();
    bow.lineStyle(1.4, 0xe4b977).beginPath().moveTo(...endA).lineTo(...grip).lineTo(...endB).strokePath();
    if (raised && actor.prepared) {
      arrow.setVisible(true).setPosition(...point(...geometry.tip)).setRotation(geometry.angle)
        .setScale(scale).setDepth(layer + .02);
    }
  }

  private draw() {
    const { player, actors, arrows, impacts, layout } = this.range;
    const view = this.range.view();
    const screen = this.frameCamera(player);
    for (const actor of actors) {
      const figure = this.figures.get(actor.id)!;
      const { markers } = figure;
      this.drawArcher(actor, figure);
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
        art = { arrow: this.add.image(0, 0, ARROW).setOrigin(1, .5), effects: this.add.graphics() };
        this.projectileArt.set(shot.id, art);
      }
      const { point, previous } = shot;
      const impact = 'kind' in shot;
      let x = point.x, y = projectY(point.d, point.z);
      let previousX = previous.x, previousY = projectY(previous.d, previous.z);
      if (!impact && shot.age < FOLLOW_THROUGH + TICK) {
        const archer = actors.find(actor => actor.id === shot.owner)!;
        const pose = shot.launchPose;
        const scale = figureScale(layout.tile);
        const facing = AIM_VECTORS[pose.facing];
        const geometry = weaponGeometry(weaponAnchors(archer.art, pose, true), facing.x, facing.d, 1);
        const tipX = Math.round(pose.x) + geometry.tip[0] * scale;
        const tipY = Math.round(projectY(pose.d, pose.z)) + geometry.tip[1] * scale;
        const offsetX = tipX - shot.flight.start.x;
        const offsetY = tipY - projectY(shot.flight.start.d, shot.flight.start.z);
        const blend = (age: number) => Math.max(0, 1 - age / FOLLOW_THROUGH);
        x += offsetX * blend(shot.age);
        y += offsetY * blend(shot.age);
        previousX += offsetX * blend(Math.max(0, shot.age - TICK));
        previousY += offsetY * blend(Math.max(0, shot.age - TICK));
      }
      const flightDepth = (impact ? shot.depth : point.d) + .05;
      art.arrow.setPosition(x, y).setRotation(Math.atan2(y - previousY, x - previousX)).setDepth(flightDepth);
      const g = art.effects.clear();
      if (!impact) g.setDepth(point.d - .15).fillStyle(INK, .35).fillEllipse(x, point.d, 7, 3);
      if (impact && shot.age < .23) {
        const flare = (1 - shot.age / .23) * 8;
        g.setDepth(flightDepth).lineStyle(2, STRING, 1 - shot.age / .23)
          .lineBetween(x - flare, y, x + flare, y).lineBetween(x, y - flare, x, y + flare);
      }
    }
    for (const [id, art] of this.projectileArt) {
      if (active.has(id)) continue;
      art.arrow.destroy();
      art.effects.destroy();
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
