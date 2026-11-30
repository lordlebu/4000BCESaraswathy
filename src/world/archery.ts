import { tileHash } from './rng';

export const RANGE_TILE = 32;
export const RANGE_WIDTH = 18 * RANGE_TILE;
export const RANGE_DEPTH = 14 * RANGE_TILE;
export const QUIVER = 5;
export const TICK = 1 / 60;

export interface GroundPoint { x: number; d: number }
interface Position extends GroundPoint { z: number }
interface Box { min: Position; max: Position }
export type TargetId = 'north' | 'south' | 'west' | 'east';
export const TARGETS = [
  { id: 'north', name: 'North target', x: 288, d: 80, z: 24 },
  { id: 'south', name: 'South target', x: 288, d: 384, z: 24 },
  { id: 'west', name: 'West target', x: 80, d: 256, z: 24 },
  { id: 'east', name: 'East target', x: 496, d: 256, z: 24 }
] as const satisfies readonly (Position & { id: TargetId; name: string })[];
export const COVER = { min: { x: 350, d: 181, z: 0 }, max: { x: 386, d: 206, z: 26 } };
export const RACK = { x: 376, d: 344 };
const WALL = RANGE_TILE + 9;
const COVER_FOOTPRINT: Box = {
  min: { x: COVER.min.x - 9, d: COVER.min.d - 7, z: 0 },
  max: { x: COVER.max.x + 9, d: COVER.max.d + 7, z: 0 }
};
const REPOSITION_OFFSETS = [
  { x: 0, d: -1 }, { x: 1, d: 0 }, { x: 0, d: 1 }, { x: -1, d: 0 },
  { x: 1, d: -1 }, { x: 1, d: 1 }, { x: -1, d: 1 }, { x: -1, d: -1 }
].map(offset => ({ x: offset.x * 36, d: offset.d * 36 }));

type Phase = 'ready' | 'nock' | 'aim' | 'draw' | 'release' | 'recover';
type Order = 'ready' | 'fire' | 'practise' | 'ceasefire';
export type RangeCommand =
  | { type: 'move'; vector: GroundPoint }
  | { type: 'stance' | 'prepare' | 'release' | 'replenish' | 'select-mithra' }
  | { type: 'target'; target: TargetId }
  | { type: 'order'; order: Order };

interface Archer extends Position {
  id: 'varuna' | 'mithra';
  facing: 'up' | 'down' | 'left' | 'right';
  crouching: boolean;
  moving: boolean;
  phase: Phase;
  prepared: boolean;
  age: number;
  ammunition: number;
  target: TargetId;
  shots: number;
  blocked: boolean;
}
type ImpactKind = 'target' | 'cover' | 'friendly' | 'ground';
interface Flight { start: Position; end: Position; duration: number; loft: number }
interface Arrow { flight: Flight; owner: Archer['id']; age: number; point: Position; previous: Position }
interface Impact { kind: ImpactKind; point: Position; previous: Position; age: number }
export interface RangeView {
  target: TargetId;
  playerStatus: string;
  companionStatus: string;
  companionTarget: TargetId | null;
  arrows: number;
  companionArrows: number;
  crouching: boolean;
  preparing: boolean;
  canPrepare: boolean;
  canRelease: boolean;
  canReplenish: boolean;
  mithraSelected: boolean;
  result: string;
  hits: number;
}

const PHASE_SECONDS = { nock: .32, aim: .30, draw: .48, release: .14, recover: .55 };
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const lengthOf = (vector: GroundPoint) => Math.hypot(vector.x, vector.d);
const fromTo = (from: GroundPoint, to: GroundPoint) => ({ x: to.x - from.x, d: to.d - from.d });
const facingFor = (vector: GroundPoint, fallback: Archer['facing']): Archer['facing'] => {
  if (vector.x === 0 && vector.d === 0) return fallback;
  if (Math.abs(vector.x) >= Math.abs(vector.d)) return vector.x < 0 ? 'left' : 'right';
  return vector.d < 0 ? 'up' : 'down';
};
const makeArcher = (id: Archer['id'], x: number, d: number): Archer => ({
  id, x, d, z: 0, facing: 'down', crouching: false, moving: false, phase: 'ready',
  prepared: false, age: 0, ammunition: QUIVER, target: 'east', shots: 0, blocked: false
});
const targetOf = (id: TargetId) => TARGETS.find(target => target.id === id)!;
export const releaseHeight = (archer: Pick<Archer, 'z' | 'crouching'>) => archer.z + (archer.crouching ? 18 : 31);
const box = (at: Position, halfX: number, halfD: number, bottom: number, top: number): Box => ({
  min: { x: at.x - halfX, d: at.d - halfD, z: bottom },
  max: { x: at.x + halfX, d: at.d + halfD, z: top }
});

function segmentEntry(from: Position, to: Position, bounds: Box): number | null {
  let entry = 0;
  let exit = 1;
  for (const axis of ['x', 'd', 'z'] as const) {
    const delta = to[axis] - from[axis];
    if (delta === 0) {
      if (from[axis] < bounds.min[axis] || from[axis] > bounds.max[axis]) return null;
      continue;
    }
    const a = (bounds.min[axis] - from[axis]) / delta;
    const b = (bounds.max[axis] - from[axis]) / delta;
    entry = Math.max(entry, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (entry > exit) return null;
  }
  return entry;
}

function traceFlight(flight: Flight, age: number): Position {
  const t = age / flight.duration;
  return {
    x: flight.start.x + (flight.end.x - flight.start.x) * t,
    d: flight.start.d + (flight.end.d - flight.start.d) * t,
    z: flight.start.z + (flight.end.z - flight.start.z) * t + 4 * flight.loft * t * (1 - t)
  };
}

function aimAt(archer: Archer, end: Position): Flight {
  const delta = fromTo(archer, end);
  const offset = Math.min(.45, 10 / (lengthOf(delta) || 1));
  const start = { x: archer.x + delta.x * offset, d: archer.d + delta.d * offset, z: releaseHeight(archer) };
  const distance = lengthOf(fromTo(start, end));
  const duration = Math.max(.18, distance / 425);
  return { start, end, duration, loft: clamp(distance * .048, 7, 38) };
}

export class ArcheryRange {
  readonly player = makeArcher('varuna', 288, 256);
  readonly companion = makeArcher('mithra', 224, 304);
  readonly arrows: Arrow[] = [];
  readonly impacts: Impact[] = [];
  private commands: RangeCommand[] = [];
  private movement: GroundPoint = { x: 0, d: 0 };
  private companionDestination: GroundPoint | null = null;
  private selected = false;
  private order: Order | null = null;
  private stopped = false;
  private result = '';
  private hits = 0;

  constructor(private readonly seed: string) {}

  command(command: RangeCommand) {
    this.commands.push(command);
  }

  private obstructions(owner: Archer['id']): { kind: ImpactKind; bounds: Box }[] {
    const friend = owner === 'varuna' ? this.companion : this.player;
    return [
      { kind: 'cover', bounds: COVER },
      { kind: 'friendly', bounds: box(friend, 10, 10, friend.z, friend.z + (friend.crouching ? 25 : 42)) }
    ];
  }

  private clearShot(archer: Archer): boolean {
    const flight = aimAt(archer, targetOf(archer.target));
    let previous = flight.start;
    const blockers = this.obstructions(archer.id);
    for (let time = TICK; time < flight.duration + TICK; time += TICK) {
      const next = traceFlight(flight, Math.min(time, flight.duration));
      if (blockers.some(({ bounds }) => segmentEntry(previous, next, bounds) !== null)) return false;
      previous = next;
    }
    return true;
  }

  private cancel(archer: Archer) {
    if (archer.phase === 'release' || archer.phase === 'recover') return;
    archer.phase = 'ready';
    archer.prepared = false;
    archer.age = 0;
    archer.blocked = false;
  }

  private prepare(archer: Archer) {
    if (archer.phase !== 'ready' || archer.moving || !archer.ammunition) return;
    archer.prepared = true;
    archer.phase = 'nock';
    archer.age = 0;
    archer.facing = facingFor(fromTo(archer, targetOf(archer.target)), archer.facing);
  }

  private walk(archer: Archer, vector: GroundPoint) {
    const limit = (archer.crouching ? 78 : 150) * TICK;
    const divisor = Math.max(1, lengthOf(vector) / limit);
    const dx = vector.x / divisor;
    const dd = vector.d / divisor;
    const across = { ...archer, x: clamp(archer.x + dx, WALL, RANGE_WIDTH - WALL) };
    const x = segmentEntry(archer, across, COVER_FOOTPRINT) === null ? across.x : archer.x;
    const from = { ...archer, x };
    const along = { ...from, d: clamp(archer.d + dd, WALL, RANGE_DEPTH - WALL) };
    const d = segmentEntry(from, along, COVER_FOOTPRINT) === null ? along.d : archer.d;
    archer.moving = x !== archer.x || d !== archer.d;
    if (archer.moving) this.cancel(archer);
    archer.facing = facingFor({ x: dx, d: dd }, archer.facing);
    archer.x = x;
    archer.d = d;
  }

  private walkCompanion() {
    const destination = this.companionDestination;
    this.walk(this.companion, destination ? fromTo(this.companion, destination) : { x: 0, d: 0 });
    if (destination && (!this.companion.moving || lengthOf(fromTo(this.companion, destination)) < .01)) {
      this.companionDestination = null;
    }
  }

  private advance(archer: Archer, shouldRelease: boolean) {
    archer.age += TICK;
    if (archer.phase === 'nock' && archer.age >= PHASE_SECONDS.nock) {
      archer.phase = 'aim';
      archer.age = 0;
    } else if (archer.phase === 'aim' && archer.age >= PHASE_SECONDS.aim) {
      archer.phase = 'draw';
      archer.age = 0;
    } else if (archer.phase === 'release' && archer.age >= PHASE_SECONDS.release) {
      archer.phase = 'recover';
      archer.age = 0;
    } else if (archer.phase === 'recover' && archer.age >= PHASE_SECONDS.recover) {
      archer.phase = 'ready';
      archer.age = 0;
    }
    archer.blocked = archer.prepared && (archer.phase === 'aim' || archer.phase === 'draw') && !this.clearShot(archer);
    if (!shouldRelease || archer.phase !== 'draw' || archer.age < PHASE_SECONDS.draw || archer.blocked) return;
    const target = targetOf(archer.target);
    const salt = `range:${archer.id}:${target.id}`;
    const delta = fromTo(archer, target);
    const distance = lengthOf(delta) || 1;
    const spread = Math.max(8, distance * .065);
    const roll = (axis: number) => (tileHash(this.seed, archer.shots, axis, salt) / 0xffffffff * 2 - 1) * spread;
    const lateral = roll(0) / distance;
    const flight = aimAt(archer, { x: target.x - delta.d * lateral, d: target.d + delta.x * lateral, z: target.z + roll(1) });
    this.arrows.push({ flight, owner: archer.id, age: 0, point: flight.start, previous: flight.start });
    archer.shots++;
    archer.ammunition--;
    archer.prepared = false;
    archer.phase = 'release';
    archer.age = 0;
    this.result = archer.id === 'varuna' ? 'Varuna released.' : 'Mithra released.';
    if (archer.id === 'mithra' && this.order === 'fire') this.order = null;
  }

  private clearPosition(): GroundPoint | null {
    const archer = this.companion;
    for (const radius of [1, 2]) {
      for (const offset of REPOSITION_OFFSETS) {
        const point = { ...archer, x: archer.x + offset.x * radius, d: archer.d + offset.d * radius };
        if (point.x < WALL || point.x > RANGE_WIDTH - WALL || point.d < WALL || point.d > RANGE_DEPTH - WALL) continue;
        if (segmentEntry(archer, point, COVER_FOOTPRINT) === null && this.clearShot(point)) return point;
      }
    }
    return null;
  }

  private updateArrows() {
    for (let index = this.arrows.length - 1; index >= 0; index--) {
      const arrow = this.arrows[index]!;
      arrow.age += TICK;
      const next = traceFlight(arrow.flight, arrow.age);
      const collisions = [
        ...this.obstructions(arrow.owner),
        ...TARGETS.map(target => ({ kind: 'target' as const, bounds: box(target, 12, 12, target.z - 13, target.z + 13) })),
        { kind: 'ground' as const, bounds: { min: { x: -200, d: -200, z: -999 }, max: { x: RANGE_WIDTH + 200, d: RANGE_DEPTH + 200, z: 0 } } }
      ].flatMap(({ kind, bounds }) => {
        const t = segmentEntry(arrow.point, next, bounds);
        return t === null ? [] : [{ kind, t }];
      }).sort((a, b) => a.t - b.t);
      const hit = collisions[0];
      arrow.previous = arrow.point;
      if (hit) {
        const at = { ...next };
        for (const axis of ['x', 'd', 'z'] as const) at[axis] = arrow.previous[axis] + (next[axis] - arrow.previous[axis]) * hit.t;
        this.impacts.push({ kind: hit.kind, point: at, previous: arrow.previous, age: 0 });
        this.arrows.splice(index, 1);
        const name = arrow.owner === 'varuna' ? 'Varuna' : 'Mithra';
        if (hit.kind === 'target') this.hits++;
        this.result = hit.kind === 'target' ? `${name} hit the target.` :
          hit.kind === 'cover' ? `${name} hit the cover.` :
          hit.kind === 'friendly' ? 'A practice arrow dropped harmlessly.' : `${name} missed.`;
      } else if (arrow.age > arrow.flight.duration + 1) {
        this.arrows.splice(index, 1);
      } else {
        arrow.point = next;
      }
    }
    for (const impact of this.impacts) impact.age += TICK;
    if (this.impacts.length > 20 || (this.impacts[0]?.age ?? 0) > 12) this.impacts.shift();
  }

  step() {
    const commands = this.commands.splice(0);
    const ceasefire = commands.some(command => command.type === 'order' && command.order === 'ceasefire');
    const stance = commands.some(command => command.type === 'stance');
    const turn = commands.some(command => command.type === 'move' && lengthOf(command.vector) > 0);
    for (const command of commands) {
      switch (command.type) {
        case 'move': this.movement = command.vector; break;
        case 'target':
          if (this.player.target !== command.target) this.cancel(this.player);
          this.player.target = command.target;
          break;
        case 'select-mithra': this.selected = !this.selected; break;
        case 'replenish':
          if (this.atRack()) {
            this.player.ammunition = this.companion.ammunition = QUIVER;
            this.result = 'Practice quivers refilled.';
          }
          break;
        case 'order':
          if (ceasefire || !this.selected) break;
          if (command.order === 'ready' || this.order === null || this.order === 'ceasefire') {
            if (this.companion.target !== this.player.target) this.cancel(this.companion);
            this.companion.target = this.player.target;
            this.companionDestination = null;
          }
          this.order = command.order;
          break;
      }
    }
    if (ceasefire) {
      this.order = 'ceasefire';
      this.stopped = true;
      this.companionDestination = null;
      this.cancel(this.player);
      this.cancel(this.companion);
    }
    if (stance) this.player.crouching = !this.player.crouching;
    const interrupted = stance || turn || lengthOf(this.movement) > 0;
    if (interrupted) this.cancel(this.player);
    const speed = (this.player.crouching ? 78 : 150) * TICK;
    this.walk(this.player, { x: this.movement.x * speed, d: this.movement.d * speed });
    this.walkCompanion();

    if (!ceasefire && !interrupted && commands.some(command => command.type === 'prepare')) {
      this.stopped = false;
      this.prepare(this.player);
    }
    if (this.order && this.order !== 'ceasefire') this.prepare(this.companion);
    this.advance(this.player, !ceasefire && !interrupted && !this.stopped && commands.some(command => command.type === 'release'));
    this.advance(this.companion, this.order === 'fire' || this.order === 'practise');
    if (this.companion.blocked && (this.order === 'fire' || this.order === 'practise')) {
      this.companionDestination = this.clearPosition();
    }
    this.updateArrows();
  }

  private atRack() {
    return lengthOf(fromTo(this.player, RACK)) <= 34;
  }

  view(): RangeView {
    const status = (archer: Archer, stopped: boolean) => {
      if (stopped) return 'Ceasefire acknowledged';
      if (archer.moving) return 'Moving';
      if (archer.blocked) return 'Blocked';
      if (archer.phase === 'recover') return 'Recovering';
      if (archer.phase === 'release') return 'Released';
      if (!archer.ammunition) return 'Out of arrows';
      if (archer.phase === 'draw') return archer.age >= PHASE_SECONDS.draw ? 'Ready to release' : 'Drawing';
      if (archer.phase === 'aim') return 'Aiming';
      if (archer.phase === 'nock') return 'Nocking';
      return 'Ready';
    };
    return {
      target: this.player.target, playerStatus: status(this.player, this.stopped),
      companionStatus: status(this.companion, this.order === 'ceasefire'),
      companionTarget: this.order && this.order !== 'ceasefire' ? this.companion.target : null,
      arrows: this.player.ammunition, companionArrows: this.companion.ammunition, crouching: this.player.crouching,
      preparing: this.player.prepared,
      canPrepare: this.player.phase === 'ready' && lengthOf(this.movement) === 0 && this.player.ammunition > 0,
      canRelease: this.player.phase === 'draw' && this.player.age >= PHASE_SECONDS.draw && !this.player.blocked,
      canReplenish: this.atRack() && (this.player.ammunition < QUIVER || this.companion.ammunition < QUIVER),
      mithraSelected: this.selected, result: this.result, hits: this.hits
    };
  }
}
