import Phaser from 'phaser';
import { lookKey, type Look } from '../../content/looks';
import type { MeruCoachId } from '../../content/railJourneyState';
import { passengerWaypoint, type RailSeat } from '../../world/railCoachLayout';
import type { RailPreviewFrame } from '../../world/railPreview';
import { pointKey } from '../../world/pathfind';
import { atStationCell, railPartyCells, stationZoom, stationCell, stationPixel, type railWalkingGround,
  type RailWalkProp } from '../../world/railStationLayout';
import type { Point } from '../../world/types';
import { everySheet, frameOf } from '../characters';
import { EventBus } from '../EventBus';
import { railPreviewLight } from '../railExteriorScenery';
import { attachRailCutaway, loadRailCutaway } from '../railCutawayView';
import { animFor, createCharacterAnimations, dyeSheet, facingFromStep, sitFrame, loadCharacterSheet, type Facing } from '../player';

export interface StationMember {
  id: string;
  name: string;
  art: string;
  look?: Look;
}

export interface RailWalkingSpace {
  width: number;
  height: number;
  ground: ReturnType<typeof railWalkingGround>;
  props: readonly RailWalkProp[];
  markers: readonly { id: string; at: Point }[];
  minute?: number;
  art: { lamp?: Point; ground: string; foreground: string; windowFrames?: string; windowMask?: string };
  tableTops?: readonly number[];
  sittingAt?: () => RailSeat | undefined;
  passengerClearance?: readonly Point[];
  turnover?: { id: string; art: string; path: Point[]; start: number }[];
  seated?: readonly { id: string; art: string; at: Point; pose: RailSeat }[];
  windowView?: { url: string; attach: (scene: Phaser.Scene, frameAt?: () => RailPreviewFrame) => () => void };
  cutaway?: { coach: MeruCoachId; frameAt: () => RailPreviewFrame };
  /** Fixed display zoom for a viewport that pans over a larger interior. */
  zoom?: number;
}

interface Figure {
  member: StationMember;
  cell: Point;
  art: string;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  facing: Facing;
}

const STEP_MS = 92;
const FOLLOW_DISTANCE = 3;
const directions = [
  { arrow: 'LEFT', letter: 'A', dx: -1, dy: 0 },
  { arrow: 'RIGHT', letter: 'D', dx: 1, dy: 0 },
  { arrow: 'UP', letter: 'W', dx: 0, dy: -1 },
  { arrow: 'DOWN', letter: 'S', dx: 0, dy: 1 }
] as const;

export class RailPlatformScene extends Phaser.Scene {
  private figures: Figure[] = [];
  private riders: { sprite: Phaser.GameObjects.Sprite; seat: RailSeat; target: Point; art: string }[] = [];
  private nextRider = 0;
  private riderTime = -5000;
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private route: Point[] = [];
  private trail: Point[] = [];
  private keys: { isDown: boolean }[] = [];
  private moves: { figure: Figure; from: Point; to: Point }[] = [];
  private elapsed = 0;
  private drawWindows?: () => void;
  private cutawayFrame?: RailPreviewFrame;

  constructor(private config: { space: RailWalkingSpace; entry: Point; session: string; members: readonly StationMember[];
    keyboardTarget: HTMLElement; onFirstRender?: (hasGround: boolean) => void }) {
    super('RailPlatform');
  }

  preload() {
    const { art, windowView, cutaway } = this.config.space;
    this.load.image('station-ground', art.ground);
    this.load.image('station-foreground', art.foreground);
    if (art.windowFrames) this.load.image('coach-window-frames', art.windowFrames);
    if (art.windowMask) this.load.image('coach-window-mask', art.windowMask);
    if (windowView) this.load.image('rail-window-landscapes', windowView.url);
    if (cutaway) loadRailCutaway(this);
    const sheets = new Map(everySheet().map(sheet => [sheet.key, sheet]));
    for (const key of new Set([...this.config.members, ...(this.config.space.seated ?? []), ...(this.config.space.turnover ?? [])].map(member => member.art))) {
      const sheet = sheets.get(key);
      if (sheet) loadCharacterSheet(this, key, sheet.url, frameOf(key));
    }
  }

  create() {
    const { space, entry, members, onFirstRender } = this.config;
    this.add.image(0, 0, 'station-ground').setOrigin(0);
    if (space.art.windowMask) this.add.image(0, 0, 'coach-window-mask').setOrigin(0).setDepth(1);
    if (space.art.windowFrames) this.add.image(0, 0, 'coach-window-frames').setOrigin(0).setDepth(2);
    this.cutawayFrame = space.cutaway?.frameAt();
    const cutawayFrame = space.cutaway && (() => this.cutawayFrame!);
    this.drawWindows = space.windowView?.attach(this, cutawayFrame);
    for (const { id, at } of space.markers) {
      const door = stationPixel(at);
      if (id === 'board' && !space.zoom) {
        this.add.text(door.x, door.y - 11, 'Coach door', { fontSize: '9px', color: '#fff4ce', backgroundColor: '#493923' })
          .setOrigin(.5, 1).setDepth(space.height + 20);
      }
      if (!space.cutaway || id === 'gangway') {
        this.add.ellipse(door.x, door.y, 12, 5, 0xffe8a3, id === 'board' ? .9 : .38).setStrokeStyle(1, 0x9b672f).setDepth(3);
      }
    }
    const texture = this.textures.get('station-foreground');
    space.props.forEach(({ base, outline }, index) => {
      const xs = outline.map(([x]) => x!);
      const ys = outline.map(([, y]) => y!);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      texture.add(index, 0, x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1);
      this.add.image(x, y, texture.key, index).setOrigin(0).setDepth(10 + base[1]! + base[3]!);
    });

    if (space.art.lamp && space.minute !== undefined) {
      // Paint once in world space so the pool of light follows its post during a pan.
      const { dark, sky, colour } = railPreviewLight(space.minute);
      const alpha = Math.max(sky.alpha, dark * .32);
      if (alpha) {
        const shade = this.textures.createCanvas('platform-dusk', space.width, space.height)!;
        const ctx = shade.getContext();
        ctx.fillStyle = colour;
        ctx.globalAlpha = alpha;
        ctx.fillRect(0, 0, space.width, space.height);
        const { x, y } = space.art.lamp;
        const glow = ctx.createRadialGradient(x, y, 1, x, y, 32);
        glow.addColorStop(0, '#ffdc8c');
        glow.addColorStop(.22, '#ffc36966');
        glow.addColorStop(1, '#ffbb5800');
        ctx.globalAlpha = dark;
        ctx.fillStyle = glow;
        ctx.fillRect(x - 32, y - 32, 64, 64);
        shade.refresh();
        this.add.image(0, 0, shade.key).setOrigin(0).setDepth(space.height + 15);
      }
    }

    if (space.tableTops) {
      // The tabletop hides inward-facing knees, while people walking in the aisle pass in front.
      for (const x of space.tableTops) {
        this.add.image(0, 0, 'station-ground').setOrigin(0).setCrop(x, 28, 26, 20).setDepth(70);
      }
    }

    const seats = new Map<string, Phaser.GameObjects.Sprite>();
    for (const { id, art, at, pose } of space.seated ?? []) {
      const sprite = this.add.sprite(at.x, at.y, art, 0).setOrigin(.5, 1).setDepth(10 + at.y + .1);
      this.drawSeat(sprite, pose, art);
      seats.set(id, sprite);
      const target = passengerWaypoint(at, space.ground.walkable, space.passengerClearance ?? []);
      if (target) {
        createCharacterAnimations(this, art);
        this.riders.push({ sprite, seat: pose, target, art });
      }
    }
    for (const walk of space.turnover ?? []) {
      if (this.motion.matches || performance.now() >= walk.start + 2200) continue;
      const seat = seats.get(walk.id);
      const actor = this.add.sprite(0, 0, walk.art).setOrigin(.5, 1).setVisible(false);
      createCharacterAnimations(this, walk.art);
      seat?.setVisible(false);
      this.tweens.addCounter({ from: 0, to: 1, duration: Math.max(1, walk.start + 2200 - performance.now()),
        onUpdate: () => {
          const t = (performance.now() - walk.start) / 2200;
          const step = Math.max(0, Math.min(.99999, t)) * (walk.path.length - 1);
          const i = Math.floor(step);
          const from = walk.path[i]!, to = walk.path[i + 1]!;
          const x = Math.round(from.x + (to.x - from.x) * (step - i));
          const y = Math.round(from.y + (to.y - from.y) * (step - i));
          // Depth lets party members pass in front. Fade only at the threshold crossed by this rider.
          const entrance = Math.min(1, Math.max(0, t * 9));
          const exit = Math.min(1, Math.max(0, (1 - t) * 9));
          actor.setVisible(!this.motion.matches).setAlpha(seat ? entrance : exit).setPosition(x, y).setDepth(10 + y - .1);
          actor.play(animFor(walk.art, facingFromStep(to.x - from.x, to.y - from.y, 'down'), 'walk').key, true);
        }, onComplete: () => { actor.destroy(); seat?.setVisible(true); }
      });
    }
    if (space.seated) this.config.keyboardTarget.dataset.passengers = space.seated.map(p => p.id).join('|');
    const party = space.zoom ? railPartyCells(entry, members.length, space.ground.walkable)
      : members.map((_, i) => ({ x: entry.x - FOLLOW_DISTANCE * i, y: entry.y }));
    this.trail = Array.from({ length: 1 + FOLLOW_DISTANCE * (members.length - 1) },
      (_, offset) => party[Math.floor(offset / FOLLOW_DISTANCE)]!);
    this.figures = members.map((member, index) => {
      const cell = this.trail[index * FOLLOW_DISTANCE]!;
      const art = member.look
        ? dyeSheet(this, member.art, member.look, frameOf(member.art), `station:${lookKey(member.look)}`)
        : member.art;
      createCharacterAnimations(this, art);
      const sprite = this.add.sprite(0, 0, art, 0).setOrigin(.5, 1);
      const shadow = this.add.ellipse(0, 0, 13, 4, 0x302318, .24);
      const figure: Figure = { member, cell, art, sprite, shadow, facing: 'up' };
      this.drawFigure(figure, stationPixel(cell));
      this.animate(figure, false);
      return figure;
    });
    if (space.zoom) {
      const camera = this.cameras.main;
      const fit = () => {
        const zoom = space.windowView || space.cutaway ? space.zoom! : stationZoom(this.scale.width, this.scale.height);
        camera.setZoom(zoom).setBounds(0, 0, space.width, space.height);
        this.config.keyboardTarget.dataset.zoom = String(zoom);
      };
      fit();
      this.scale.on(Phaser.Scale.Events.RESIZE, fit);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, fit));
      this.cameras.main.startFollow(this.figures[0]!.sprite, true);
    }
    const cutawayReady = !space.cutaway || attachRailCutaway(this, space.cutaway.coach, cutawayFrame!, this.config.keyboardTarget, space.markers);
    if (onFirstRender) this.events.once(Phaser.Scenes.Events.RENDER, () => onFirstRender(cutawayReady && this.textures.exists('station-ground')));
    if (this.config.keyboardTarget.querySelector('.rail-markers')) this.cameras.main.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, () => {
      const { worldView } = this.cameras.main;
      const { dataset } = this.config.keyboardTarget;
      if (dataset.viewLeft !== String(worldView.x)) dataset.viewLeft = String(worldView.x);
      if (dataset.viewTop !== String(worldView.y)) dataset.viewTop = String(worldView.y);
    });
    const keyboard = this.input.keyboard;
    this.keys = keyboard ? directions.flatMap(({ arrow, letter }) => [keyboard.addKey(arrow), keyboard.addKey(letter)]) : [];
    const releaseKeys = () => keyboard?.resetKeys();
    this.config.keyboardTarget.addEventListener('blur', releaseKeys);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.config.keyboardTarget.removeEventListener('blur', releaseKeys));
    const walkToDoor = ({ session, marker = 'board' }: { session: string; marker?: string }) => {
      const board = space.markers.find(m => m.id === marker);
      if (board && session === this.config.session) {
        this.route = space.ground.path(this.moves[0]?.to ?? this.figures[0]!.cell, board.at);
      }
    };
    EventBus.onEvent('walk-to-rail-door', walkToDoor);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => EventBus.offEvent('walk-to-rail-door', walkToDoor));
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const leader = this.figures[0]!;
      const inFlight = this.moves[0]?.to;
      const at = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
      this.route = space.ground.path(inFlight ?? leader.cell, stationCell(at));
    });
    this.report();
  }

  update(_time: number, delta: number) {
    if (this.config.space.cutaway) this.cutawayFrame = this.config.space.cutaway.frameAt();
    this.drawWindows?.();
    this.movePassenger(delta);
    if (this.moves.length) {
      this.elapsed += delta;
      const progress = Math.min(1, this.elapsed / STEP_MS);
      for (const { figure, from, to } of this.moves) {
        const start = stationPixel(from);
        const end = stationPixel(to);
        this.drawFigure(figure, {
          x: Phaser.Math.Linear(start.x, end.x, progress), y: Phaser.Math.Linear(start.y, end.y, progress)
        });
        if (progress === 1) figure.cell = to;
      }
      if (progress < 1) return;
      this.moves = [];
      this.report();
    }

    const leader = this.figures[0]!;
    const keyboard = directions.find((_, i) => this.keys[i * 2]?.isDown || this.keys[i * 2 + 1]?.isDown);
    if (keyboard) this.route = [];
    const next = keyboard ? { x: leader.cell.x + keyboard.dx, y: leader.cell.y + keyboard.dy } : this.route.shift();
    const { ground, zoom } = this.config.space;
    if (!next || !ground.walkable(next)) {
      const pose = this.config.space.sittingAt?.();
      for (const figure of this.figures) {
        if (figure === leader && pose) {
          figure.shadow.setVisible(false);
          this.drawSeat(figure.sprite, pose, figure.member.art);
        } else {
          if (!figure.shadow.visible) this.drawFigure(figure, stationPixel(figure.cell));
          this.animate(figure, false);
        }
      }
      return;
    }
    this.trail.unshift(next);
    this.trail.pop();
    const destinations = new Set(zoom ? this.figures.map(figure => pointKey(figure.cell)) : []);
    destinations.delete(pointKey(leader.cell));
    destinations.add(pointKey(next));
    this.moves = [{ figure: leader, from: leader.cell, to: next }];
    // A leader reversing in a narrow coach aisle can pass a companion without stacking.
    const passing = zoom && this.figures.slice(1).find(figure => atStationCell(next, figure.cell));
    if (passing) {
      this.moves.push({ figure: passing, from: passing.cell, to: leader.cell });
      destinations.add(pointKey(leader.cell));
    }
    for (let i = 1; i < this.figures.length; i++) {
      const figure = this.figures[i]!;
      if (figure === passing) continue;
      const follow = ground.path(figure.cell, this.trail[i * FOLLOW_DISTANCE]!)[0];
      if (follow && !destinations.has(pointKey(follow))) {
        if (zoom) destinations.delete(pointKey(figure.cell));
        destinations.add(pointKey(follow));
        this.moves.push({ figure, from: figure.cell, to: follow });
      } else this.animate(figure, false);
    }
    for (const { figure, from, to } of this.moves) {
      figure.facing = facingFromStep(to.x - from.x, to.y - from.y, figure.facing);
      this.animate(figure, true);
    }
    this.elapsed = 0;
    this.report();
  }

  private movePassenger(delta: number) {
    const rider = this.riders[this.nextRider];
    if (!rider) return;
    this.riderTime += delta;
    if (this.riderTime < 0) return;
    const { sprite, seat, target, art } = rider;
    const beside = (cell: Point) => Math.abs(cell.x - target.x) <= 1 && Math.abs(cell.y - target.y) <= 1;
    if (this.motion.matches || this.riderTime >= 2200 ||
      this.figures.some(f => beside(f.cell)) || this.moves.some(move => beside(move.to))) {
      delete this.config.keyboardTarget.dataset.walkingPassenger;
      sprite.anims.stop();
      this.drawSeat(sprite, seat, art);
      this.nextRider = (this.nextRider + 1) % this.riders.length;
      this.riderTime = -5000;
      return;
    }
    if (!this.config.keyboardTarget.dataset.walkingPassenger) {
      this.config.keyboardTarget.dataset.walkingPassenger = String(this.nextRider);
    }
    const end = stationPixel(target);
    const returning = this.riderTime >= 1500;
    const fraction = returning ? (2200 - this.riderTime) / 700 : Math.min(1, this.riderTime / 700);
    const y = Math.round(seat.y + (end.y - seat.y) * fraction);
    const facing = facingFromStep(0, (end.y - seat.y) * (returning ? -1 : 1), 'down');
    sprite.setPosition(Math.round(seat.x + (end.x - seat.x) * fraction), y).setDepth(10 + y);
    sprite.setCrop().setFlipX(false);
    sprite.play(animFor(art, facing, fraction === 1 ? 'idle' : 'walk').key, true);
  }

  private drawSeat(sprite: Phaser.GameObjects.Sprite, pose: RailSeat, art: string) {
    let { frame, flipX } = sitFrame(pose.facing);
    if (pose.facing === 'left' || pose.facing === 'right') {
      // These sheets contain both profiles. Guyuk's pair is packed in reverse order.
      if (art === 'guyuk') {
        frame = pose.facing === 'left' ? 18 : 19;
        flipX = false;
      } else if (art === 'traveller-pilgrim' || art === 'traveller-carrier') {
        frame = pose.facing === 'right' ? 18 : 19;
        flipX = false;
      }
    }
    const available = sprite.texture.has(String(frame));
    sprite.anims.stop();
    sprite.setFrame(available ? frame : { down: 0, up: 4, right: 8, left: 12 }[pose.facing]).setFlipX(available && flipX)
      .setPosition(pose.x, pose.y).setDepth(10 + pose.depth);
    if (!available) {
      sprite.setPosition(pose.x, pose.y + 6).setCrop(0, 0, sprite.width, sprite.height - 7);
    }
  }

  private drawFigure(figure: Figure, at: Point) {
    figure.shadow.setVisible(true).setPosition(Math.round(at.x), Math.round(at.y)).setDepth(9 + at.y);
    figure.sprite.setPosition(Math.round(at.x), Math.round(at.y)).setDepth(10 + at.y);
  }

  private animate(figure: Figure, walking: boolean) {
    const { key } = animFor(figure.art, figure.facing, walking ? 'walk' : 'idle');
    figure.sprite.setFlipX(false).setCrop().play(key, true);
  }

  private report() {
    const at = this.figures[0]!.cell;
    const settled = !this.moves.length;
    const { markers, width } = this.config.space;
    const zoom = this.cameras.main.zoom;
    const visibleHeight = this.cameras.main.height / zoom;
    const viewTop = Math.max(0, Math.min(this.config.space.height - visibleHeight, stationPixel(at).y - visibleHeight / 2));
    const visibleWidth = this.cameras.main.width / zoom;
    const viewLeft = Math.max(0, Math.min(width - visibleWidth, stationPixel(at).x - visibleWidth / 2));
    EventBus.emitEvent('rail-platform-state', {
      session: this.config.session, at, settled,
      marker: settled ? markers.find(marker => atStationCell(at, marker.at))?.id : undefined,
      members: this.figures.map(figure => figure.member.id), viewLeft, viewTop, zoom
    });
  }
}
