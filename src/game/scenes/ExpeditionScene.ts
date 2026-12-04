import Phaser from 'phaser';
import vehicleUrl from '../../../assets/expedition-vehicle.png?no-inline';
import { rangePeople } from '../../content/archeryPeople';
import { EXPEDITION_WALKERS, type ExpeditionParty } from '../../content/expeditionParty';
import type { ActiveExpedition } from '../../content/expedition';
import { stepCostOn } from '../../content/species';
import type { BiomeId, World } from '../../world/types';
import { ENCOUNTER_TICK } from '../../world/encounterMovement';
import { ExpeditionTravel, type TravelCommand, type TravelMember } from '../../world/expeditionTravel';
import { EventBus } from '../EventBus';
import { DAY_MS, phaseAt, skyAt, travelTimeMs } from '../dayNight';
import { restUntilMorning } from '../fatigue';
import { ExpeditionCampView, EXPEDITION_SKY_DEPTH } from '../expeditionCampView';
import { fitCampFrame } from '../expeditionFraming';
import { depthFor, ROW_SLOT, runSides } from '../frames';
import { animFor, createCharacterAnimations, dyeSheet, figureScale, forgetSheet, frameOf } from '../player';
import { SHADOW_TEXTURE, TILE_SIZE } from '../tileTextures';
import { lookKey } from '../../content/looks';
import { characterFor } from '../characters';
import { bakeTerrainProfile } from '../twinTerrainTextures';
import { expeditionTerrainProfile, TERRAIN_STEP } from '../twinTerrain';
import { TWIN_KEYS } from '../twinArt';
import { offsetTravel, VEHICLE_PARTS, type ExpeditionLayout, type TravelScenery } from '../../world/expeditionLayout';

const VEHICLE = 'expedition-vehicle';
const TERRAIN = 'expedition-terrain';
const VERGE_TONES = 'expedition-verge-tones';
const ROAD = 'expedition-road-surface';
const directionFrame = { down: 0, up: 1, right: 2, left: 3 };
const componentRows = { cart: 0, ox: 1, yoke: 4, cargo: 5, shafts: 6 } as const;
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
  private inset = { top: 48, bottom: 140 };
  private camp?: ExpeditionCampView;
  private sky!: Phaser.GameObjects.Rectangle;
  private travelled = 0;
  private phaseOrigin = 0;

  constructor() {
    super('FirstExpedition');
  }

  preload() {
    if (!this.textures.exists(VEHICLE)) this.load.spritesheet(VEHICLE, vehicleUrl, { frameWidth: 80, frameHeight: 64 });
  }

  create({ seed, world, trip, party, session, travelled, phaseOrigin }: {
    seed: string; world: World; trip: ActiveExpedition; party: ExpeditionParty;
    session: number; travelled: number; phaseOrigin: number;
  }) {
    this.accumulator = 0;
    this.travelled = travelled;
    this.phaseOrigin = phaseOrigin;
    this.report = '';
    this.nextReport = 0;
    this.inset = { top: 48, bottom: 140 };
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
    this.travel = new ExpeditionTravel(trip, world, members, (next, crossed, time) => {
      const dawn = () => restUntilMorning(this.travelled, this.phaseOrigin).travelledMs - this.travelled || DAY_MS;
      const elapsed = time === 'overnight' ? dawn() : time !== undefined ? time * DAY_MS / 1440
        : crossed ? travelTimeMs(stepCostOn(world.tiles[crossed.y]![crossed.x]!)) : 0;
      this.travelled += elapsed;
      EventBus.emitEvent('expedition-checkpoint', {
        trip: next, elapsed, session, members: next.phase === 'returned' ? members.map(actor => actor.name) : undefined
      });
    });

    this.drawLocalMap(this.travel.layout);
    const { width, height } = this.travel.layout.terrain;
    this.sky = this.add.rectangle(0, 0, width * TILE_SIZE, height * TILE_SIZE).setOrigin(0).setDepth(EXPEDITION_SKY_DEPTH);
    this.camp = this.travel.campRoutine ? new ExpeditionCampView(this, this.travel.campRoutine) : undefined;
    this.cameras.main.setBackgroundColor('#9b9561');
    this.cartShadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .96, TILE_SIZE * .34);
    this.oxShadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .76, TILE_SIZE * .29);
    this.rig.clear();
    for (const part of components) this.rig.set(part, this.add.image(0, 0, VEHICLE)
      .setOrigin(vehicleOrigin.x, vehicleOrigin.y).setScale(WALKER_SCALE));
    this.textures.get(VEHICLE).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.figures.clear();
    for (const actor of this.travel.walkers) {
      createCharacterAnimations(this, actor.art);
      const sprite = this.add.sprite(0, 0, actor.art, 0).setOrigin(.5, 1).setScale(WALKER_SCALE);
      const shadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .45, TILE_SIZE * .17);
      this.figures.set(actor.id, { sprite, shadow });
    }
    const onCommand = (command: TravelCommand) => this.travel.command(command);
    const onLayout = (inset: { top: number; bottom: number }) => { this.inset = inset; };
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
      this.textures.remove(VERGE_TONES);
      this.textures.remove(ROAD);
    });
    this.draw(0);
  }

  private drawLocalMap(layout: ExpeditionLayout) {
    const { terrain, road, scenery } = layout;
    const atlas = bakeTerrainProfile(this, terrain, expeditionTerrainProfile(), TERRAIN);
    this.textures.get(atlas.key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    bakeVergeTones(this, terrain);
    this.add.image(0, 0, VERGE_TONES).setOrigin(0)
      .setDisplaySize(terrain.width * TILE_SIZE, terrain.height * TILE_SIZE).setDepth(10);
    bakeRoadSurface(this);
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
        images.push(add(ROAD, mask, 65));
        if (tile.biome === 'settlement' && (x + y * 2) % 3 !== 0) {
          images.push(add('twins-surfaces', 0, 70)
            .setDisplaySize(TILE_SIZE * .54, TILE_SIZE * .54).setOrigin(.5, .68).setAlpha(.67));
        }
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
      this.add.image(x, y + prop.halfD * TILE_SIZE, art.key, art.frame).setOrigin(.5, art.base)
        .setScale(art.scale).setDepth(depth).texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }

  private drawVehicle() {
    const { cart, cartFacing, state, trip } = this.travel;
    const ox = offsetTravel(cart, cartFacing, VEHICLE_PARTS.ox.along);
    const cartDepth = footDepth(cart.d + .34);
    const oxDepth = footDepth(ox.d + .25);
    for (const part of components) {
      const image = this.rig.get(part)!;
      const hitch = part === 'yoke' || part === 'shafts';
      const along = hitch ? VEHICLE_PARTS.yoke.along : part === 'cargo' ? 0 : VEHICLE_PARTS[part].along;
      const at = offsetTravel(cart, cartFacing, along);
      const moving = state === 'Travelling';
      const step = Math.floor(this.strideTime / 145) % 2;
      const row = part === 'ox' && moving ? 2 + step : part === 'cart' && moving && step ? 7 : componentRows[part];
      const depth = part === 'ox' ? oxDepth : hitch ? Math.min(cartDepth, oxDepth) - (part === 'yoke' ? .04 : .05)
        : cartDepth + (part === 'cargo' ? .02 : 0);
      image.setPosition(Math.round(at.x * TILE_SIZE), Math.round(at.d * TILE_SIZE))
        .setFrame(row * 4 + directionFrame[cartFacing]).setDepth(depth)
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
    const phase = phaseAt(this.travelled, this.phaseOrigin);
    const sky = skyAt(phase);
    this.sky.setFillStyle(sky.colour, sky.alpha);
    this.camp?.draw(travel.trip, sky.alpha);
    for (const actor of travel.walkers) {
      const { sprite, shadow } = this.figures.get(actor.id)!;
      const depth = footDepth(actor.d);
      sprite.setPosition(Math.round(actor.x * TILE_SIZE), Math.round(actor.d * TILE_SIZE)).setDepth(depth);
      shadow.setPosition(sprite.x, sprite.y).setDepth(depth - .1);
      const motion = animFor(actor.art, actor.facing, actor.moving ? 'walk' : actor.sitting ? 'sit' : 'idle');
      sprite.setFlipX(motion.flipX).play(motion.key, true);
    }
    const camera = this.cameras.main;
    const baseZoom = Math.min(.85, Math.max(.56, camera.width / (TILE_SIZE * 12)));
    const { width, height } = travel.layout.terrain;
    const centre = (p: number, high: number, half: number) =>
      high < half * 2 ? high / 2 : Math.max(half, Math.min(high - half, p));
    const campBounds = travel.trip.camp && travel.trip.camp.stage !== 'ready' ? this.camp?.framingBounds() : undefined;
    let cx: number;
    let cy: number;
    let zoom = baseZoom;
    if (campBounds) {
      // Include the complete rig and the party even when direct control or a companion order moves them.
      for (const image of this.rig.values()) Phaser.Geom.Rectangle.MergeRect(campBounds, image.getBounds());
      for (const { sprite } of this.figures.values()) Phaser.Geom.Rectangle.MergeRect(campBounds, sprite.getBounds());
      ({ x: cx, y: cy, zoom } = fitCampFrame(campBounds, { width: camera.width, height: camera.height, ...this.inset }, baseZoom));
    } else {
      const followed = travel.walkers.find(actor => actor.id === travel.controlled) ?? travel.cart;
      cx = centre(followed.x * TILE_SIZE, width * TILE_SIZE, camera.width / zoom / 2);
      cy = centre(followed.d * TILE_SIZE + this.inset.bottom / zoom / 2, height * TILE_SIZE, camera.height / zoom / 2);
    }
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
    const minutes = Math.floor((phase * 1440 + 360) % 1440);
    view.clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    const report = JSON.stringify([view.trip.revision, view.state, view.controlled, view.campsite, view.formedUp,
      ...view.walkers.map(actor => [actor.id, actor.moving, actor.order, actor.activity])]);
    if (report !== this.report) {
      this.report = report;
      EventBus.emitEvent('expedition-status', { ...view, walkers: view.walkers.map(actor => ({ ...actor })) });
    }
  }
}

function sceneryArt(prop: TravelScenery) {
  const potteryCourt = 'twins-nes-landmarks';
  switch (prop.kind) {
    case 'workshop': return { key: potteryCourt, frame: 0, scale: 3.2, base: 44 / 48 };
    case 'home': return { key: 'twins-homes-painted', frame: Number(prop.variant === 1), scale: 1.13, base: 136 / 144 };
    case 'tree': return { key: TWIN_KEYS.courtyard, frame: 0, scale: .77 + prop.variant * .085, base: 1 };
    case 'garden': return { key: potteryCourt, frame: prop.variant % 2 ? 5 : 6, scale: 1.7, base: 44 / 48 };
    case 'vessels': return { key: potteryCourt, frame: 1, scale: 1.66, base: 44 / 48 };
    case 'shade': return { key: potteryCourt, frame: 3, scale: 2.1, base: 44 / 48 };
    case 'grasses': return { key: potteryCourt, frame: prop.variant === 1 ? 15 : 10, scale: .62 + prop.variant * .14, base: 44 / 48 };
  }
}

const vergeColours: Partial<Record<BiomeId, readonly [number, number, number, number]>> = {
  settlement: [180, 152, 110, 204], desert: [194, 173, 118, 204], plains: [158, 163, 108, 204],
  hills: [157, 157, 115, 204]
};

function bakeVergeTones(scene: Phaser.Scene, terrain: World) {
  const step = 12;
  const atlas = scene.textures.createCanvas(VERGE_TONES, terrain.width * step, terrain.height * step)!;
  const ctx = atlas.getContext();
  const pixels = ctx.createImageData(atlas.width, atlas.height);
  const colours = terrain.tiles.map(row => row.map(tile => vergeColours[tile.biome] ?? [170, 165, 112, 0]));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < pixels.height; y++) for (let x = 0; x < pixels.width; x++) {
    const across = Phaser.Math.Clamp((x + .5) / step - .5 + Math.sin(y / 13) * .19, 0, terrain.width - 1);
    const along = Phaser.Math.Clamp((y + .5) / step - .5 + Math.sin(x / 19) * .19, 0, terrain.height - 1);
    const west = Math.floor(across), east = Math.ceil(across);
    const north = Math.floor(along), south = Math.ceil(along);
    const u = smooth(across - west), v = smooth(along - north);
    const a = colours[north]![west]!, b = colours[north]![east]!;
    const c = colours[south]![west]!, d = colours[south]![east]!;
    for (let channel = 0; channel < 4; channel++) {
      pixels.data[(y * pixels.width + x) * 4 + channel] =
        (a[channel]! * (1 - u) + b[channel]! * u) * (1 - v) + (c[channel]! * (1 - u) + d[channel]! * u) * v;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  atlas.refresh();
  atlas.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

// A broad worn shoulder follows the linked road segments and fades into the existing ground.
// Keep the same width at frame edges so bends and straight stretches join without seams.
function bakeRoadSurface(scene: Phaser.Scene) {
  const size = 32;
  const atlas = scene.textures.createCanvas(ROAD, size * 16, size)!;
  const ctx = atlas.getContext();
  for (let mask = 0; mask < 16; mask++) {
    const pixels = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + .5 - size / 2;
      const dy = y + .5 - size / 2;
      let distance = Math.hypot(dx, dy);
      for (const [side, [ax, ay]] of TERRAIN_STEP.entries()) {
        if ((mask & (1 << side)) && dx * ax + dy * ay >= 0) {
          distance = Math.min(distance, Math.abs(dx * ay - dy * ax));
        }
      }
      const variation = (Math.floor(x / 2) * 7 + Math.floor(y / 2) * 11) % 5;
      const alpha = Math.round(210 * Math.min(1, Math.max(0, (14.2 + variation * .28 - distance) / 5)));
      pixels.data.set([185 + variation * 2, 150 + variation * 2, 111 + variation, alpha], (y * size + x) * 4);
    }
    ctx.putImageData(pixels, mask * size, 0);
    atlas.add(mask, 0, mask * size, 0, size, size);
  }
  atlas.refresh();
  atlas.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
