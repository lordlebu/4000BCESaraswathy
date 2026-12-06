import Phaser from 'phaser';
import { lookKey, type Look } from '../../content/looks';
import { pointKey } from '../../world/pathfind';
import { atStationCell, stationCell, stationGround, stationLayout, stationPixel } from '../../world/railStationLayout';
import type { Point } from '../../world/types';
import { everySheet, frameOf } from '../characters';
import { EventBus } from '../EventBus';
import { animFor, createCharacterAnimations, dyeSheet, facingFromStep, loadCharacterSheet, type Facing } from '../player';
import { stationArt } from '../railStationArt';

export interface StationMember {
  id: string;
  name: string;
  art: string;
  look?: Look;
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
  private readonly layout: NonNullable<ReturnType<typeof stationLayout>>;
  private readonly ground: ReturnType<typeof stationGround>;
  private figures: Figure[] = [];
  private route: Point[] = [];
  private trail: Point[] = [];
  private keys: { isDown: boolean }[] = [];
  private moves: { figure: Figure; from: Point; to: Point }[] = [];
  private elapsed = 0;

  constructor(private config: { id: string; session: string; members: readonly StationMember[]; returnToPlatform: boolean;
    keyboardTarget: HTMLElement }) {
    super('RailPlatform');
    this.layout = stationLayout(config.id)!;
    this.ground = stationGround(this.layout);
  }

  preload() {
    const art = stationArt[this.layout.asset as keyof typeof stationArt];
    this.load.image('station-ground', art.ground);
    this.load.image('station-foreground', art.foreground);
    const sheets = new Map(everySheet().map(sheet => [sheet.key, sheet]));
    for (const key of new Set(this.config.members.map(member => member.art))) {
      const sheet = sheets.get(key);
      if (sheet) loadCharacterSheet(this, key, sheet.url, frameOf(key));
    }
  }

  create() {
    this.add.image(0, 0, 'station-ground').setOrigin(0);
    const door = stationPixel(this.ground.boarding);
    this.add.ellipse(door.x, door.y, 12, 5, 0xffe8a3, .38).setStrokeStyle(1, 0x9b672f);
    const texture = this.textures.get('station-foreground');
    this.layout.props.forEach(({ base, outline }, index) => {
      const xs = outline.map(([x]) => x!);
      const ys = outline.map(([, y]) => y!);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      texture.add(index, 0, x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1);
      this.add.image(x, y, texture.key, index).setOrigin(0).setDepth(10 + base[1]! + base[3]!);
    });

    const entry = this.config.returnToPlatform ? this.ground.boarding : this.ground.entrance;
    this.trail = Array.from({ length: 1 + FOLLOW_DISTANCE * (this.config.members.length - 1) },
      (_, offset) => ({ x: entry.x - offset, y: entry.y }));
    this.figures = this.config.members.map((member, index) => {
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
    const keyboard = this.input.keyboard;
    this.keys = keyboard ? directions.flatMap(({ arrow, letter }) => [keyboard.addKey(arrow), keyboard.addKey(letter)]) : [];
    const releaseKeys = () => keyboard?.resetKeys();
    this.config.keyboardTarget.addEventListener('blur', releaseKeys);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.config.keyboardTarget.removeEventListener('blur', releaseKeys));
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const leader = this.figures[0]!;
      const inFlight = this.moves[0]?.to;
      const at = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
      this.route = this.ground.path(inFlight ?? leader.cell, stationCell(at));
    });
    this.report();
  }

  update(_time: number, delta: number) {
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
    if (!next || !this.ground.walkable(next)) {
      for (const figure of this.figures) this.animate(figure, false);
      return;
    }
    this.trail.unshift(next);
    this.trail.pop();
    const destinations = new Set([pointKey(next)]);
    this.moves = [{ figure: leader, from: leader.cell, to: next }];
    for (let i = 1; i < this.figures.length; i++) {
      const figure = this.figures[i]!;
      const follow = this.ground.path(figure.cell, this.trail[i * FOLLOW_DISTANCE]!)[0];
      if (follow && !destinations.has(pointKey(follow))) {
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

  private drawFigure(figure: Figure, at: Point) {
    figure.shadow.setPosition(Math.round(at.x), Math.round(at.y)).setDepth(9 + at.y);
    figure.sprite.setPosition(Math.round(at.x), Math.round(at.y)).setDepth(10 + at.y);
  }

  private animate(figure: Figure, walking: boolean) {
    const { key } = animFor(figure.art, figure.facing, walking ? 'walk' : 'idle');
    figure.sprite.play(key, true);
  }

  private report() {
    const at = this.figures[0]!.cell;
    EventBus.emitEvent('rail-platform-state', {
      session: this.config.session, at, boarding: !this.moves.length && atStationCell(at, this.ground.boarding),
      members: this.figures.map(figure => figure.member.id)
    });
  }
}
