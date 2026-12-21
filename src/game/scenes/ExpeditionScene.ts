import { territorialArt, territory } from '../../content/territory';
import { groundY, uprightFoot } from '../groundContact';
import { glowStrength } from '../roadLight';
import { daylightName, practiceOpen } from '../worldTime';
import { createRig, drawRig } from '../cartRenderer';
import { roadProfile } from '../../content/roadside';
import Phaser from 'phaser';
import floraAtlas from '../../../assets/caravan-flora.png?no-inline';
import floraFrames from '../../../assets/caravan-flora.json?url&no-inline';
import { caravanScenery, type FieldArt } from '../caravanScenery';
import { MERU_ATLAS, loadFoothillAtlas, sampleMaterials } from '../meruTerrain';
import { CartWheels, expeditionVehicleArt, type ExpeditionVehicleArt } from '../expeditionVehicleArt';
import { rangePeople } from '../../content/archeryPeople';
import { EXPEDITION_WALKERS, type ExpeditionParty } from '../../content/expeditionParty';
import type { ActiveExpedition } from '../../content/expedition';
import { stepCostOn } from '../../content/species';
import type { BiomeId, World } from '../../world/types';
import { ExpeditionClock } from '../expeditionClock';
import { ExpeditionTravel, type TravelCommand, type TravelMember } from '../../world/expeditionTravel';
import { EventBus } from '../EventBus';
import { DAY_MS, phaseAt, skyAt, travelTimeMs } from '../dayNight';
import { restUntilMorning } from '../fatigue';
import { ExpeditionCampView, EXPEDITION_SKY_DEPTH } from '../expeditionCampView';
import { fitCampFrame } from '../expeditionFraming';
import { depthFor, ROW_SLOT, runSides, overdrawFrame } from '../frames';
import { animFor, createCharacterAnimations, dyeSheet, figureScale, forgetSheet, frameOf } from '../player';
import { SHADOW_TEXTURE, TILE_SIZE, OVERDRAW_SHEET, FLORA_SHEET } from '../tileTextures';
import { lookKey } from '../../content/looks';
import { characterFor } from '../characters';
import { bakeTerrainProfile } from '../twinTerrainTextures';
import { expeditionTerrainProfile, TERRAIN_STEP } from '../twinTerrain';
import { caravanGround } from '../caravanTerrain';
import { tileHash } from '../../world/rng';
import { caravanRoad, crossSegment, type Stretch } from '../../world/caravan';
import { loadTwinArt, TWIN_KEYS } from '../twinArt';
import { type ExpeditionLayout, type TravelScenery } from '../../world/expeditionLayout';

const RIVER_ART = 'caravan-flora';
const TERRAIN = 'expedition-terrain';
const VERGE_TONES = 'expedition-verge-tones';
const ROAD = 'expedition-road-surface';
const WALKER_SCALE = Math.max(1, figureScale(TILE_SIZE) - 1);
const footDepth = (d: number) => depthFor(Math.floor(d), ROW_SLOT.walker) + (d % 1) * 2;

export class ExpeditionScene extends Phaser.Scene {
  private interregional = false;
  private travel!: ExpeditionTravel;
  private rigArt!: ExpeditionVehicleArt;
  private rig: Phaser.GameObjects.Image[] = [];
  private rigShadows = new Map<string, Phaser.GameObjects.Image>();
  private terrainTiles: { x: number; y: number; images: Phaser.GameObjects.Image[] }[] = [];
  private cullKey = '';
  private strideTime = 0;
  private wheels = new CartWheels();
  private challenge = false;
  private sidestep={x:0,d:0,left:0};
  private figures = new Map<string, { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image }>();
  private ticks = new ExpeditionClock();
  private changingSegment = false;
  private report = '';
  private nextReport = 0;
  private inset = { top: 48, bottom: 140 };
  private camp?: ExpeditionCampView;
  private sky!: Phaser.GameObjects.Rectangle;
  private travelled = 0;
  private phaseOrigin = () => 0;
  private lastLight = -1;

  clockMinute() {
    return (phaseAt(this.travelled, this.phaseOrigin()) * 1440 + 360) % 1440;
  }

  constructor() {
    super('ExpeditionTravel');
  }

  init({ trip }: { trip: ActiveExpedition }) {
    this.interregional = Boolean(trip.caravan);
    this.rigArt = expeditionVehicleArt(trip.vehicle);
  }

  preload() {
    if (this.interregional) {
      if (!this.textures.exists(RIVER_ART)) this.load.atlas(RIVER_ART, floraAtlas, floraFrames);
      loadFoothillAtlas(this);
    }
    loadTwinArt(this, new Set([TWIN_KEYS.ground, TWIN_KEYS.highlandGround, ...(this.interregional ? [] : [TWIN_KEYS.courtyard]),
      'twins-nes-landmarks','twins-surfaces','twins-homes-painted','twins-shrubs','twins-dry-props']));
    const { texture, url, frameWidth, frameHeight } = this.rigArt;
    if (!this.textures.exists(texture)) this.load.spritesheet(texture, url, { frameWidth, frameHeight });
  }

  create({ seed, world, trip, party, session, travelled, phaseOrigin, road: previousRoad }: {
    seed: string; world: World; trip: ActiveExpedition; party: ExpeditionParty;
    session: number; travelled: number; phaseOrigin: () => number; road?: Stretch[];
  }) {
    const road = previousRoad ?? (trip.caravan && caravanRoad(trip, trip.caravan.seed));
    if (road && trip.caravan) world = road[trip.caravan.segment]!.world;
    this.ticks = new ExpeditionClock();
    this.changingSegment = false;
    this.travelled = travelled;
    this.phaseOrigin = phaseOrigin;
    this.report = '';
    this.nextReport = 0;
    this.inset = { top: 48, bottom: 140 };
    this.cullKey = '';
    this.strideTime = 0;
    this.wheels = new CartWheels();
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
      const dawn = () => restUntilMorning(this.travelled, this.phaseOrigin()).travelledMs - this.travelled || DAY_MS;
      const elapsed = time === 'overnight' ? dawn() : time !== undefined ? time * DAY_MS / 1440
        : crossed ? travelTimeMs(stepCostOn(world.tiles[crossed.y]![crossed.x]!)) : 0;
      this.travelled += elapsed;
      const transition = road && crossSegment(next, road);
      if (transition && transition !== next) {
        this.changingSegment = true;
        next = transition;
        this.scene.restart({ seed, world, trip: next, party, session, travelled: this.travelled, phaseOrigin, road });
      }
      EventBus.emitEvent('expedition-checkpoint', {
        trip: next, elapsed, session, members: next.phase === 'returned' ? members.map(actor => actor.name) : undefined
      });
    });

    this.drawLocalMap(this.travel.layout);
    const { width, height } = this.travel.layout.terrain;
    this.sky = this.add.rectangle(0, 0, width * TILE_SIZE, height * TILE_SIZE).setOrigin(0).setDepth(EXPEDITION_SKY_DEPTH);
    this.camp = this.travel.campRoutine ? new ExpeditionCampView(this, this.travel.campRoutine) : undefined;
    this.cameras.main.setBackgroundColor('#9b9561');
    const { texture, anchors } = this.rigArt;
    for (const [name, { shadow }] of Object.entries(anchors)) {
      if (shadow) this.rigShadows.set(name, this.add.image(0, 0, SHADOW_TEXTURE)
        .setDisplaySize(TILE_SIZE * shadow[0], TILE_SIZE * shadow[1]));
    }
    this.rig = createRig(this, this.rigArt);
    this.textures.get(texture).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.figures.clear();
    for (const actor of this.travel.walkers) {
      createCharacterAnimations(this, actor.art);
      const sprite = this.add.sprite(0, 0, actor.art, 0).setOrigin(uprightFoot.x, uprightFoot.y).setScale(WALKER_SCALE);
      const shadow = this.add.image(0, 0, SHADOW_TEXTURE).setDisplaySize(TILE_SIZE * .45, TILE_SIZE * .17);
      this.figures.set(actor.id, { sprite, shadow });
    }
    const onCommand = (command: TravelCommand) => {
      if(this.challenge) return;
      if (command.type === 'wait-dawn') {
        if (!practiceOpen(this.clockMinute())) this.travel.waitForLight();
        return;
      }
      if (command.type !== 'practice') return this.travel.command(command);
      const { trip, campsite, formedUp } = this.travel.view();
      if (!practiceOpen(this.clockMinute()) || !trip.caravan || !roadProfile(trip)?.activities.includes('practice') || trip.camp || !campsite?.atStop || !formedUp) return;
      const profile=roadProfile(trip);
      if(command.territorial && (!territorialArt || !profile || !territory(profile.map,profile.biome)))return;
      const run = this.travel;
      const actor = this.figures.get('varuna')!.sprite;
      this.sidestep.left=0;
      this.challenge = true;
      EventBus.emitEvent('local-challenge', {
        scene:this,actor,territorial:!!command.territorial,scale:TILE_SIZE/32,
        friends:[...this.figures.values()].map(f=>f.sprite).filter(sprite=>sprite!==actor),
        clear:(x,y)=>run.clearShot({x:x/TILE_SIZE,d:y/TILE_SIZE}),
        moving:()=>this.sidestep.left>0,
        move:(x,d)=>{if(this.challenge)this.sidestep={x,d,left:10};},
        road:{
          ammo:()=>run.trip.caravan?.quivers.varuna ?? 0,
          spend:()=>{
            if(this.travel!==run || !this.challenge) return false;
            const before=run.trip;
            run.command({type:'roadside',action:{type:'spend',actor:'varuna'}});
            return run.trip!==before;
          }
        },
        close:()=>{
          this.challenge=false;
          this.sidestep.left=0;
          run.command({type:'order',order:'regroup',recipient:{type:'all'}});
        }
      });
    };
    const onLayout = (inset: { top: number; bottom: number }) => { this.inset = inset; };
    EventBus.onEvent('expedition-command', onCommand);
    EventBus.onEvent('expedition-inset', onLayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if(this.challenge) EventBus.emitEvent('local-challenge',undefined);
      this.challenge=false;
      this.sidestep.left=0;
      EventBus.offEvent('expedition-command', onCommand);
      EventBus.offEvent('expedition-inset', onLayout);
      for (const key of owned) forgetSheet(this, key);
      this.figures.clear();
      this.rig = [];
      this.rigShadows.clear();
      this.terrainTiles = [];
      this.textures.remove(TERRAIN);
      if (this.textures.exists(VERGE_TONES)) this.textures.remove(VERGE_TONES);
      this.textures.remove(ROAD);
    });
    const suspend = () => { if (document.hidden) this.ticks.advance(0, true); };
    document.addEventListener('visibilitychange', suspend);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('visibilitychange', suspend));
    this.draw(0);
  }

  private drawLocalMap(layout: ExpeditionLayout) {
    const { terrain, road, scenery } = layout;
    const profile = this.interregional && roadProfile(this.travel.trip);
    const planting = profile && caravanScenery(layout, profile.biome);
    const atlas = bakeTerrainProfile(this, terrain, expeditionTerrainProfile(), TERRAIN);
    this.textures.get(atlas.key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (planting) {
      // All three layers are static for this segment. Composite once at native
      // resolution instead of blending two screen-sized washes over every frame.
      const w = terrain.width * 32, h = terrain.height * 32;
      const texture = this.textures.createCanvas(ROAD, w, h)!;
      const ctx = texture.getContext();
      caravanGround(ctx, layout, planting, sampleMaterials(this));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'destination-over';
      ctx.globalAlpha = .53;
      ctx.drawImage(vergeCanvas(terrain, true), 0, 0, w, h);
      ctx.globalAlpha = 1;
      for (const row of terrain.tiles) for (const { x, y } of row) {
        const frame = this.textures.getFrame(atlas.key, atlas.frames[y]![x]!);
        ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, 32, 32, x * 32, y * 32, 32, 32);
      }
      ctx.restore();
      texture.refresh();
      texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.add.image(0,0,ROAD).setOrigin(0).setDisplaySize(terrain.width*TILE_SIZE,terrain.height*TILE_SIZE).setDepth(65);
    } else {
      const verge = this.textures.addCanvas(VERGE_TONES, vergeCanvas(terrain, false))!;
      verge.setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.add.image(0, 0, VERGE_TONES).setOrigin(0)
        .setDisplaySize(terrain.width * TILE_SIZE, terrain.height * TILE_SIZE).setDepth(10);
      bakeRoadSurface(this);
    }
    this.terrainTiles = [];
    const connected = (x: number, y: number) => road.has(`${x},${y}`);
    for (const row of terrain.tiles) for (const tile of row) {
      const { x, y } = tile;
      const add = (key: string, frame: number, depth: number) => this.add
        .image((x + .5) * TILE_SIZE, (y + .5) * TILE_SIZE, key, frame)
        .setDisplaySize(TILE_SIZE, TILE_SIZE).setDepth(depth).setVertexRoundMode('full');
      const images = planting ? [] : [add(atlas.key, atlas.frames[y]![x]!, 0)];
      if (this.travel.trip.caravan && !tile.road && !layout.trails?.has(x + ',' + y)) {
        const roll = tileHash(terrain.seed,x,y,'blades');
        const patch = Math.sin(x*.83+y*.5) + Math.cos(y*1.1-x*.36);
        const camp = layout.layBy?.area;
        const clear = camp && Math.abs(x+.5-camp.x)<2 && Math.abs(y+.5-camp.d)<1.75;
        const silt = tile.biome === 'desert' && tile.moisture > .27;
        const frame = overdrawFrame(silt ? 'plains' : tile.biome, roll);
        if (!clear && frame !== null && roll%10 < (tile.biome === 'desert' && !silt ? 3 : 6) + 2*patch) {
          const tuft = add(OVERDRAW_SHEET,frame,75).setScale(.48 + ((roll>>8)&7)*.058);
          tuft.x += ((roll>>14)&31)-16;
          tuft.y += ((roll>>19)&31)-16;
          images.push(tuft);
        }
      }
      if (tile.road && !this.travel.trip.caravan) {
        const mask = runSides(x, y, connected);
        images.push(add(ROAD, mask, 65));
        if (tile.biome === 'settlement' && (x + y * 2) % 3 !== 0) {
          images.push(add('twins-surfaces', 0, 70)
            .setDisplaySize(TILE_SIZE * .54, TILE_SIZE * .54).setOrigin(.5, .68).setAlpha(.67));
        }
      }
      this.terrainTiles.push({ x, y, images });
    }
    if (planting) {
      const filtered = new Set<string>();
      for (const prop of planting) {
        const art = fieldArt(prop.art);
        const x = prop.x*TILE_SIZE, y = prop.d*TILE_SIZE;
        const depth = footDepth(prop.d);
        const images = this.terrainTiles[Math.floor(prop.d)*terrain.width + Math.floor(prop.x)]!.images;
        if (prop.shadow) images.push(this.add.image(x,y-5,SHADOW_TEXTURE)
          .setDisplaySize(Math.max(.52,prop.shadow)*TILE_SIZE, TILE_SIZE*.22).setDepth(depth-.07));
        const image = this.add.image(x,y,art.key,art.frame).setOrigin(.5,art.base).setScale(art.scale)
          .setDepth(prop.shadow ? depth : 81);
        if (!filtered.has(art.key)) {
          image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
          filtered.add(art.key);
        }
        images.push(image);
      }
      return;
    }
    for (const prop of scenery) {
      const art = workshopArt(prop);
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
    const { cart, cartFacing, state, trip, transport } = this.travel;
    drawRig(this.rigArt, this.rig, this.rigShadows, this.wheels, {
      cart, cartFacing, cargo: trip.cargo, moving: state === 'Travelling',
      strideTime: this.strideTime, along: name => transport.parts[name]!.along
    });
  }

  update(time: number, elapsed: number) {
    const count = this.ticks.advance(this.game.loop.rawDelta || elapsed, document.hidden);
    for (let i = 0; i < count; i++) {
      if(this.challenge){
        if(this.sidestep.left>0){
          this.travel.drillStep(this.sidestep);
          this.sidestep.left--;
        }else this.travel.drillStep({x:0,d:0});
        continue;
      }
      const { x, d } = this.travel.cart;
      this.travel.step();
      this.wheels.advance(TILE_SIZE * (this.travel.cart.x - x), TILE_SIZE * (this.travel.cart.d - d));
      if (this.changingSegment || this.travel.trip.phase === 'returned') return;
    }
    if (this.travel.state === 'Travelling') this.strideTime += elapsed;
    this.draw(time);
  }

  private draw(time: number) {
    const travel = this.travel;
    this.drawVehicle();
    const phase = phaseAt(this.travelled, this.phaseOrigin());
    const sky = skyAt(phase);
    if (this.lastLight !== Math.floor(phase * 48)) {
      this.lastLight = Math.floor(phase * 48);
      EventBus.emitEvent('sky-changed', { phase, label: sky.label });
    }
    // Expedition terrain has no exploration fog. Deepen the existing wash as night
    // settles, keeping the original dawn and daylight colors and visible road edges.
    const darkness = glowStrength(sky.alpha) ** 2;
    this.sky.setFillStyle(sky.colour, sky.alpha + .32 * darkness);
    this.camp?.draw(travel.trip, sky.alpha, time);
    for (const actor of travel.walkers) {
      const { sprite, shadow } = this.figures.get(actor.id)!;
      const depth = footDepth(actor.d);
      sprite.setPosition(Math.round(actor.x * TILE_SIZE), groundY(actor.d * TILE_SIZE));
      shadow.setPosition(sprite.x, sprite.y);
      if (sprite.depth !== depth) {
        sprite.setDepth(depth);
        shadow.setDepth(depth - .1);
      }
      const motion = animFor(actor.art, actor.facing, actor.moving ? 'walk' : actor.sitting ? 'sit' : 'idle');
      sprite.setFlipX(motion.flipX).play(motion.key, true);
    }
    const camera = this.cameras.main;
    const baseZoom = travel.trip.caravan ? Math.min(.72, Math.max(.46, camera.width / (TILE_SIZE * 16)))
      : Math.min(.85, Math.max(.56, camera.width / (TILE_SIZE * 12)));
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
    const bottom = Math.ceil((cy + camera.height / zoom / 2) / TILE_SIZE) + (this.interregional ? 2 : 1);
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
    view.clock = daylightName(minutes);
    const report = JSON.stringify([view.trip.revision, view.state, view.controlled, view.campsite, view.formedUp,
      ...view.walkers.map(actor => [actor.id, actor.moving, actor.order, actor.activity])]);
    if (report !== this.report) {
      this.report = report;
      EventBus.emitEvent('expedition-status', { ...view, walkers: view.walkers.map(actor => ({ ...actor })) });
    }
  }
}

function fieldArt(art: FieldArt) {
  switch (art) {
    case 'shade-tree': return { key: MERU_ATLAS, frame: art, scale: 3.25, base: 1 };
    case 'boulders': return { key: MERU_ATLAS, frame: art, scale: 3, base: 1 };
    case 'verge': return { key: MERU_ATLAS, frame: art, scale: 2, base: 1 };
    case 'shelter': return { key: MERU_ATLAS, frame: art, scale: 3.5, base: 1 };
    case 'scrub-a':
    case 'scrub-b': return { key: FLORA_SHEET, frame: art === 'scrub-a' ? 2 : 3, scale: .48, base: 1 };
    case 'grass': return { key: 'twins-nes-landmarks', frame: 10, scale: .8, base: .92 };
    case 'pebbles': return { key: 'twins-dry-props', frame: 3, scale: .63, base: 1 };
    case 'shade':
    case 'well': return { key: 'twins-nes-landmarks', frame: art === 'shade' ? 3 : 12, scale: 2.1, base: .94 };
    default: return { key: RIVER_ART, frame: art, scale: 2, base: .96 };
  }
}

// The local workshop keeps its approved courtyard art.
function workshopArt(prop: TravelScenery) {
  const potteryCourt = 'twins-nes-landmarks';
  switch (prop.kind) {
    case 'well': return { key: potteryCourt, frame: 12, scale: 2.1, base: .94 };
    case 'shrub': return { key: 'twins-shrubs', frame: prop.variant, scale: .46, base: 1 };
    case 'stone': return { key: 'twins-dry-props', frame: 3, scale: .64 + prop.variant * .16, base: 1 };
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

function vergeCanvas(terrain: World, organic: boolean) {
  const step = 12;
  const atlas = document.createElement('canvas');
  atlas.width = terrain.width * step;
  atlas.height = terrain.height * step;
  const ctx = atlas.getContext('2d')!;
  const pixels = ctx.createImageData(atlas.width, atlas.height);
  const colours = terrain.tiles.map(row => row.map(tile => vergeColours[tile.biome] ?? [170, 165, 112, 0]));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < pixels.height; y++) for (let x = 0; x < pixels.width; x++) {
    const across = Phaser.Math.Clamp((x + .5) / step - .5 + Math.sin(y / 13) * .19 + (organic ? .48*Math.sin(y/5+x/11) : 0), 0, terrain.width - 1);
    const along = Phaser.Math.Clamp((y + .5) / step - .5 + Math.sin(x / 19) * .19 + (organic ? .48*Math.cos(x/6-y/14) : 0), 0, terrain.height - 1);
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
  return atlas;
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
