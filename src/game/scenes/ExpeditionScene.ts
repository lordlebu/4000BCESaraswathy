import Phaser from 'phaser';
import wagonUrl from '../../../assets/twins/caravan/open.png?no-inline';
import { rangePeople } from '../../content/archeryPeople';
import { EXPEDITION_WALKERS, type ExpeditionParty } from '../../content/expeditionParty';
import type { ActiveExpedition } from '../../content/expedition';
import { stepCostOn } from '../../content/species';
import type { World } from '../../world/types';
import { ENCOUNTER_TICK } from '../../world/encounterMovement';
import { ExpeditionTravel, type TravelCommand, type TravelMember } from '../../world/expeditionTravel';
import { EventBus } from '../EventBus';
import { travelTimeMs } from '../dayNight';
import { depthFor, ROW_SLOT } from '../frames';
import { animFor, createCharacterAnimations, dyeSheet, figureScale, forgetSheet, frameOf } from '../player';
import { SHADOW_TEXTURE, TILE_SIZE } from '../tileTextures';
import { lookKey } from '../../content/looks';
import { characterFor } from '../characters';

export interface ExpeditionLandImage {
  x: number;
  y: number;
  key: string;
  frame: string | number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  depth: number;
  flipX: boolean;
  alpha: number;
}

const WAGON = 'expedition-wagon-review';
const wagonFrame = { down: 0, up: 1, right: 2, left: 3 };
const WALKER_SCALE = Math.max(1, figureScale(TILE_SIZE) - 1);
const footDepth = (d: number) => depthFor(Math.floor(d), ROW_SLOT.walker) + (d % 1) * 2;

export class ExpeditionScene extends Phaser.Scene {
  private travel!: ExpeditionTravel;
  private cart!: Phaser.GameObjects.Image;
  private cartShadow!: Phaser.GameObjects.Image;
  private figures = new Map<string, { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image }>();
  private accumulator = 0;
  private report = '';
  private nextReport = 0;
  private inset = 140;

  constructor() {
    super('FirstExpedition');
  }

  preload() {
    if (!this.textures.exists(WAGON)) this.load.spritesheet(WAGON, wagonUrl, { frameWidth: 112, frameHeight: 88 });
  }

  create({ seed, world, trip, party, landscape }: {
    seed: string; world: World; trip: ActiveExpedition; party: ExpeditionParty; landscape: readonly ExpeditionLandImage[];
  }) {
    this.accumulator = 0;
    this.report = '';
    this.nextReport = 0;
    this.inset = 140;
    const owned = new Set<string>();
    const members: TravelMember[] = EXPEDITION_WALKERS.map(id => ({ ...characterFor(id), id, art: id, duty: party.duties[id] }));
    const people = rangePeople(seed);
    for (const recruit of party.recruits) {
      const person = people.find(({ profile }) => profile.key === recruit.id);
      if (!person) continue;
      const { actor, look } = person;
      const key = `expedition:${lookKey(look)}`;
      const art = dyeSheet(this, actor.art, look, frameOf(actor.art), key);
      if (key === art) owned.add(key);
      members.push({ id: recruit.id, name: actor.name, art, portraitId: actor.portraitId, duty: recruit.duty });
    }
    this.travel = new ExpeditionTravel(trip, world, members, (next, crossed) =>
      EventBus.emitEvent('expedition-checkpoint', {
        trip: next, elapsed: crossed ? travelTimeMs(stepCostOn(world.tiles[crossed.y]![crossed.x]!)) : 0
      }));

    for (const item of landscape) {
      this.add.image(item.x, item.y, item.key, item.frame).setOrigin(item.originX, item.originY)
        .setDisplaySize(item.width, item.height).setDepth(item.depth).setFlipX(item.flipX).setAlpha(item.alpha)
        .setVertexRoundMode('full');
    }
    this.cameras.main.setBackgroundColor('#9b9561');
    this.cartShadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .8, TILE_SIZE * .24);
    this.cart = this.add.image(0, 0, WAGON).setOrigin(.5, .89).setScale(WALKER_SCALE * .72);
    this.cart.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.figures.clear();
    for (const actor of members) {
      createCharacterAnimations(this, actor.art);
      const sprite = this.add.sprite(0, 0, actor.art, 0).setOrigin(.5, 1).setScale(WALKER_SCALE);
      const shadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .45, TILE_SIZE * .17);
      this.figures.set(actor.id, { sprite, shadow });
    }
    const onCommand = (command: TravelCommand) => this.travel.command(command);
    const onLayout = (inset: number) => { this.inset = inset; };
    EventBus.onEvent('expedition-command', onCommand);
    EventBus.onEvent('expedition-inset', onLayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.offEvent('expedition-command', onCommand);
      EventBus.offEvent('expedition-inset', onLayout);
      for (const key of owned) forgetSheet(this, key);
      this.figures.clear();
    });
    this.draw(0);
  }

  update(time: number, elapsed: number) {
    // Keep the fixed simulation pace under the renderer's smoothed frame delta.
    this.accumulator += Math.min(this.game.loop.rawDelta || elapsed, 180) / 1000;
    while (this.accumulator >= ENCOUNTER_TICK) {
      this.travel.step();
      if (this.travel.trip.phase === 'returned') return;
      this.accumulator -= ENCOUNTER_TICK;
    }
    this.draw(time);
  }

  private draw(time: number) {
    const travel = this.travel;
    const { x, d } = travel.cart;
    const depth = footDepth(d);
    this.cart.setPosition(Math.round(x * TILE_SIZE), Math.round(d * TILE_SIZE))
      .setFrame(wagonFrame[travel.cartFacing]).setDepth(depth);
    this.cartShadow.setPosition(this.cart.x, this.cart.y).setDepth(depth - .1);
    for (const actor of travel.walkers) {
      const { sprite, shadow } = this.figures.get(actor.id)!;
      const depth = footDepth(actor.d);
      sprite.setPosition(Math.round(actor.x * TILE_SIZE), Math.round(actor.d * TILE_SIZE)).setDepth(depth);
      shadow.setPosition(sprite.x, sprite.y).setDepth(depth - .1);
      const motion = animFor(actor.art, actor.facing, actor.moving ? 'walk' : 'idle');
      sprite.setFlipX(motion.flipX).play(motion.key, true);
    }
    const camera = this.cameras.main;
    const zoom = Math.min(1, Math.max(.56, camera.width / (TILE_SIZE * 10)));
    const followed = travel.walkers.find(actor => actor.id === travel.controlled) ?? travel.cart;
    const { left, right, top, bottom } = travel.bounds;
    const centre = (p: number, low: number, high: number, half: number) =>
      high - low < half * 2 ? (low + high) / 2 : Math.max(low + half, Math.min(high - half, p));
    camera.setZoom(zoom).centerOn(
      centre(followed.x * TILE_SIZE, left * TILE_SIZE, (right + 1) * TILE_SIZE, camera.width / zoom / 2),
      centre(followed.d * TILE_SIZE + this.inset / zoom / 2,
        top * TILE_SIZE, (bottom + 1) * TILE_SIZE, camera.height / zoom / 2)
    );
    if (time < this.nextReport) return;
    this.nextReport = time + 110;
    const view = travel.view();
    const report = JSON.stringify([view.trip.phase, view.trip.checkpoint, view.trip.delivered, view.state, view.controlled,
      ...view.walkers.map(actor => [actor.id, actor.moving, actor.order])]);
    if (report !== this.report) {
      this.report = report;
      EventBus.emitEvent('expedition-status', { ...view, walkers: view.walkers.map(actor => ({ ...actor })) });
    }
  }
}
