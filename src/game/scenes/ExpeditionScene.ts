import Phaser from 'phaser';
import vehicleUrl from '../../../assets/expedition-vehicle.png?no-inline';
import { rangePeople } from '../../content/archeryPeople';
import { EXPEDITION_WALKERS, type ExpeditionParty } from '../../content/expeditionParty';
import type { ActiveExpedition } from '../../content/expedition';
import { stepCostOn } from '../../content/species';
import type { World } from '../../world/types';
import { ENCOUNTER_TICK } from '../../world/encounterMovement';
import { ExpeditionTravel, type TravelCommand, type TravelMember } from '../../world/expeditionTravel';
import { EventBus } from '../EventBus';
import { travelTimeMs } from '../dayNight';
import { depthFor, ROW_SLOT, runSides } from '../frames';
import { animFor, createCharacterAnimations, dyeSheet, figureScale, forgetSheet, frameOf } from '../player';
import { SHADOW_TEXTURE, TILE_SIZE } from '../tileTextures';
import { lookKey } from '../../content/looks';
import { characterFor } from '../characters';
import { bakeTerrainProfile } from '../twinTerrainTextures';
import { expeditionTerrainProfile } from '../twinTerrain';
import { TWIN_KEYS } from '../twinArt';
import { offsetTravel, VEHICLE_PARTS, type ExpeditionLayout, type TravelScenery } from '../../world/expeditionLayout';

const VEHICLE = 'expedition-vehicle';
const TERRAIN = 'expedition-terrain';
const directionFrame = { down: 0, up: 1, right: 2, left: 3 };
const componentRows = { cart: 0, ox: 1, yoke: 4, cargo: 5 } as const;
type VehicleComponent = keyof typeof componentRows;
const components = Object.keys(componentRows) as VehicleComponent[];
const vehicleOrigin = { x: .5, y: 40 / 64 };

const WALKER_SCALE = Math.max(1, figureScale(TILE_SIZE) - 1);
const footDepth = (d: number) => depthFor(Math.floor(d), ROW_SLOT.walker) + (d % 1) * 2;

export class ExpeditionScene extends Phaser.Scene {
  private travel!: ExpeditionTravel;
  private rig = new Map<VehicleComponent, Phaser.GameObjects.Image>();
  private cartShadow!: Phaser.GameObjects.Image;
  private oxShadow!: Phaser.GameObjects.Image;
  private terrainTiles: { x: number; y: number; images: Phaser.GameObjects.Image[] }[] = [];
  private cullKey = '';
  private strideTime = 0;
  private figures = new Map<string, { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image }>();
  private accumulator = 0;
  private report = '';
  private nextReport = 0;
  private inset = 140;

  constructor() {
    super('FirstExpedition');
  }

  preload() {
    if (!this.textures.exists(VEHICLE)) this.load.spritesheet(VEHICLE, vehicleUrl, { frameWidth: 80, frameHeight: 64 });
  }

  create({ seed, world, trip, party }: {
    seed: string; world: World; trip: ActiveExpedition; party: ExpeditionParty;
  }) {
    this.accumulator = 0;
    this.report = '';
    this.nextReport = 0;
    this.inset = 140;
    this.cullKey = '';
    this.strideTime = 0;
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

    this.drawLocalMap(this.travel.layout);
    this.cameras.main.setBackgroundColor('#9b9561');
    this.cartShadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .96, TILE_SIZE * .34);
    this.oxShadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .76, TILE_SIZE * .29);
    this.rig.clear();
    for (const part of components) this.rig.set(part, this.add.image(0, 0, VEHICLE)
      .setOrigin(vehicleOrigin.x, vehicleOrigin.y).setScale(WALKER_SCALE));
    this.textures.get(VEHICLE).setFilter(Phaser.Textures.FilterMode.NEAREST);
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
      this.rig.clear();
      this.terrainTiles = [];
      this.textures.remove(TERRAIN);
    });
    this.draw(0);
  }

  private drawLocalMap(layout: ExpeditionLayout) {
    const { terrain, road, scenery } = layout;
    const atlas = bakeTerrainProfile(this, terrain, expeditionTerrainProfile(), TERRAIN);
    this.textures.get(atlas.key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.terrainTiles = [];
    const connected = (x: number, y: number) => road.has(`${x},${y}`);
    for (const row of terrain.tiles) for (const tile of row) {
      const { x, y } = tile;
      const add = (key: string, frame: number, depth: number) => this.add
        .image((x + .5) * TILE_SIZE, (y + .5) * TILE_SIZE, key, frame)
        .setDisplaySize(TILE_SIZE, TILE_SIZE).setDepth(depth).setVertexRoundMode('full');
      const images = [add(atlas.key, atlas.frames[y]![x]!, 0)];
      if (tile.road) {
        const mask = runSides(x, y, connected);
        images.push(tile.biome === 'settlement' ? add('twins-roads', 32 + mask, 70) : add(TWIN_KEYS.routes, mask, 70));
      }
      this.terrainTiles.push({ x, y, images });
    }
    for (const prop of scenery) {
      const art = sceneryArt(prop);
      const x = prop.x * TILE_SIZE;
      const y = prop.d * TILE_SIZE;
      const depth = footDepth(prop.d + prop.halfD);
      if (prop.solid) this.add.image(x, y, SHADOW_TEXTURE)
        .setDisplaySize(prop.halfX * 2 * TILE_SIZE, prop.halfD * 2 * TILE_SIZE).setDepth(depth - .07);
      this.add.image(x, y + prop.halfD * TILE_SIZE, art.key, art.frame).setOrigin(.5, 1)
        .setScale(art.scale).setDepth(depth);
    }
  }

  private drawVehicle() {
    const { cart, cartFacing, state, trip } = this.travel;
    const ox = offsetTravel(cart, cartFacing, VEHICLE_PARTS.ox.along);
    const cartDepth = footDepth(cart.d + .34);
    const oxDepth = footDepth(ox.d + .25);
    for (const part of components) {
      const image = this.rig.get(part)!;
      const at = offsetTravel(cart, cartFacing, part === 'cargo' ? 0 : VEHICLE_PARTS[part].along);
      const stride = part === 'ox' && state === 'Travelling' ? 1 + Math.floor(this.strideTime / 145) % 2 : 0;
      const depth = part === 'ox' ? oxDepth : part === 'yoke' ? Math.min(cartDepth, oxDepth) - .04
        : cartDepth + (part === 'cargo' ? .02 : 0);
      image.setPosition(Math.round(at.x * TILE_SIZE), Math.round(at.d * TILE_SIZE))
        .setFrame((componentRows[part] + stride) * 4 + directionFrame[cartFacing]).setDepth(depth)
        .setVisible(part !== 'cargo' || Object.values(trip.cargo).some(quantity => quantity > 0));
    }
    this.cartShadow.setPosition(cart.x * TILE_SIZE, cart.d * TILE_SIZE).setDepth(cartDepth - .08);
    this.oxShadow.setPosition(ox.x * TILE_SIZE, ox.d * TILE_SIZE).setDepth(oxDepth - .08);
  }

  update(time: number, elapsed: number) {
    // Keep the fixed simulation pace under the renderer's smoothed frame delta.
    this.accumulator += Math.min(this.game.loop.rawDelta || elapsed, 180) / 1000;
    while (this.accumulator >= ENCOUNTER_TICK) {
      this.travel.step();
      if (this.travel.trip.phase === 'returned') return;
      this.accumulator -= ENCOUNTER_TICK;
    }
    if (this.travel.state === 'Travelling') this.strideTime += elapsed;
    this.draw(time);
  }

  private draw(time: number) {
    const travel = this.travel;
    this.drawVehicle();
    for (const actor of travel.walkers) {
      const { sprite, shadow } = this.figures.get(actor.id)!;
      const depth = footDepth(actor.d);
      sprite.setPosition(Math.round(actor.x * TILE_SIZE), Math.round(actor.d * TILE_SIZE)).setDepth(depth);
      shadow.setPosition(sprite.x, sprite.y).setDepth(depth - .1);
      const motion = animFor(actor.art, actor.facing, actor.moving ? 'walk' : 'idle');
      sprite.setFlipX(motion.flipX).play(motion.key, true);
    }
    const camera = this.cameras.main;
    const zoom = Math.min(.85, Math.max(.56, camera.width / (TILE_SIZE * 12)));
    const followed = travel.walkers.find(actor => actor.id === travel.controlled) ?? travel.cart;
    const { width, height } = travel.layout.terrain;
    const centre = (p: number, high: number, half: number) =>
      high < half * 2 ? high / 2 : Math.max(half, Math.min(high - half, p));
    const cx = centre(followed.x * TILE_SIZE, width * TILE_SIZE, camera.width / zoom / 2);
    const cy = centre(followed.d * TILE_SIZE + this.inset / zoom / 2, height * TILE_SIZE, camera.height / zoom / 2);
    camera.setZoom(zoom).centerOn(cx, cy);
    const left = Math.floor((cx - camera.width / zoom / 2) / TILE_SIZE) - 1;
    const right = Math.ceil((cx + camera.width / zoom / 2) / TILE_SIZE) + 1;
    const top = Math.floor((cy - camera.height / zoom / 2) / TILE_SIZE) - 1;
    const bottom = Math.ceil((cy + camera.height / zoom / 2) / TILE_SIZE) + 1;
    const cullKey = `${left}:${right}:${top}:${bottom}`;
    if (cullKey !== this.cullKey) {
      this.cullKey = cullKey;
      for (const { x, y, images } of this.terrainTiles) {
        const visible = x >= left && x <= right && y >= top && y <= bottom;
        for (const image of images) image.setVisible(visible);
      }
    }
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

function sceneryArt(prop: TravelScenery) {
  switch (prop.kind) {
    case 'workshop': return { key: TWIN_KEYS.objects, frame: 0, scale: 1.17 };
    case 'home': return { key: TWIN_KEYS.housesDetail, frame: prop.variant, scale: 1.3 };
    case 'tree': return { key: TWIN_KEYS.courtyard, frame: 0, scale: .78 };
    case 'garden': return { key: TWIN_KEYS.details, frame: 8, scale: .64 };
    case 'vessels': return { key: TWIN_KEYS.details, frame: 5 + prop.variant, scale: .72 };
    case 'scrub': return { key: 'twins-shrubs', frame: prop.variant, scale: .42 };
  }
}
