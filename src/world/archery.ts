import { tileHash } from './rng';

export const LANES = [-58, 0, 58] as const;
export const RANGE_WIDTH = 1080;
export const QUIVER = 5;
export const TICK = 1 / 60;

interface Position { x: number; d: number; z: number }
interface Box { min: Position; max: Position }
export type TargetId = 'west' | 'east';
export const TARGETS = [
  { id: 'west', name: 'West target', x: 303, d: 0, z: 39 },
  { id: 'east', name: 'East target', x: 766, d: -58, z: 39 }
] as const satisfies readonly (Position & { id: TargetId; name: string })[];
export const COVER = { min: { x: 650, d: -16, z: 0 }, max: { x: 679, d: 16, z: 33 } };
export const RACK = { x: 548, d: 58 };

type Phase = 'ready' | 'nock' | 'aim' | 'draw' | 'release' | 'recover';
type Order = 'ready' | 'fire' | 'practise' | 'ceasefire';
export type RangeCommand =
  | { type: 'move'; direction: -1 | 0 | 1 }
  | { type: 'lane'; direction: -1 | 1 }
  | { type: 'stance' | 'prepare' | 'release' | 'replenish' | 'select-mithra' }
  | { type: 'target'; target: TargetId }
  | { type: 'order'; order: Order };

interface Archer extends Position {
  id: 'varuna' | 'mithra';
  lane: number;
  facing: -1 | 1;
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
  arrows: number;
  companionArrows: number;
  crouching: boolean;
  canPrepare: boolean;
  canRelease: boolean;
  canReplenish: boolean;
  mithraSelected: boolean;
  result: string;
  hits: number;
}

const PHASE_SECONDS = { nock: .32, aim: .30, draw: .48, release: .14, recover: .55 };
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const towards = (from: number, to: number, step: number) => from + clamp(to - from, -step, step);
const makeArcher = (id: Archer['id'], x: number, lane: number): Archer => ({
  id, x, d: LANES[lane]!, z: 0, lane, facing: 1, crouching: false, moving: false, phase: 'ready',
  prepared: false, age: 0, ammunition: QUIVER, target: 'east', shots: 0, blocked: false
});
const targetOf = (id: TargetId) => TARGETS.find(target => target.id === id)!;
export const releaseHeight = (archer: Pick<Archer, 'z' | 'crouching'>) => archer.z + (archer.crouching ? 28 : 43);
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
  const direction = end.x < archer.x ? -1 : 1;
  const start = { x: archer.x + 13 * direction, d: archer.d, z: releaseHeight(archer) };
  const distance = Math.hypot(end.x - start.x, end.d - start.d);
  const duration = Math.max(.18, distance / 485);
  return { start, end, duration, loft: clamp(distance * .048, 7, 38) };
}

export class ArcheryRange {
  readonly player = makeArcher('varuna', 520, 1);
  readonly companion = makeArcher('mithra', 477, 2);
  readonly arrows: Arrow[] = [];
  readonly impacts: Impact[] = [];
  private commands: RangeCommand[] = [];
  private direction: -1 | 0 | 1 = 0;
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
      { kind: 'friendly', bounds: box(friend, 11, 11, friend.z, friend.z + (friend.crouching ? 35 : 61)) }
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
    archer.facing = targetOf(archer.target).x < archer.x ? -1 : 1;
  }

  private walk(archer: Archer, dx: number) {
    const nextX = clamp(archer.x + dx, 55, RANGE_WIDTH - 55);
    const nextD = towards(archer.d, LANES[archer.lane]!, 110 * TICK);
    const inCover = (x: number, d: number) => x > COVER.min.x - 9 && x < COVER.max.x + 9 &&
      d > COVER.min.d - 7 && d < COVER.max.d + 7;
    const x = inCover(nextX, archer.d) ? archer.x : nextX;
    const d = inCover(x, nextD) ? archer.d : nextD;
    archer.moving = x !== archer.x || d !== archer.d || dx !== 0 || d !== LANES[archer.lane];
    if (archer.moving) this.cancel(archer);
    if (dx) archer.facing = dx < 0 ? -1 : 1;
    archer.x = x;
    archer.d = d;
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
    const spread = Math.max(8, Math.hypot(target.x - archer.x, target.d - archer.d) * .065);
    const roll = (axis: number) => (tileHash(this.seed, archer.shots, axis, salt) / 0xffffffff * 2 - 1) * spread;
    const flight = aimAt(archer, { ...target, d: target.d + roll(0), z: target.z + roll(1) });
    this.arrows.push({ flight, owner: archer.id, age: 0, point: flight.start, previous: flight.start });
    archer.shots++;
    archer.ammunition--;
    archer.prepared = false;
    archer.phase = 'release';
    archer.age = 0;
    this.result = archer.id === 'varuna' ? 'Varuna released.' : 'Mithra released.';
    if (archer.id === 'mithra' && this.order === 'fire') this.order = null;
  }

  private adjacentLane(): number | undefined {
    for (const lane of [this.companion.lane - 1, this.companion.lane + 1]) {
      const depth = LANES[lane];
      if (depth === undefined) continue;
      if (this.clearShot({ ...this.companion, d: depth })) return lane;
    }
  }

  private updateArrows() {
    for (let index = this.arrows.length - 1; index >= 0; index--) {
      const arrow = this.arrows[index]!;
      arrow.age += TICK;
      const next = traceFlight(arrow.flight, arrow.age);
      const collisions = [
        ...this.obstructions(arrow.owner),
        ...TARGETS.map(target => ({ kind: 'target' as const, bounds: box(target, 8, 15, target.z - 15, target.z + 15) })),
        { kind: 'ground' as const, bounds: { min: { x: -200, d: -600, z: -999 }, max: { x: RANGE_WIDTH + 200, d: 600, z: 0 } } }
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
    const turn = commands.some(command => command.type === 'move' && command.direction !== 0);
    const laneChange = commands.some(command => command.type === 'lane');
    for (const command of commands) {
      switch (command.type) {
        case 'move': this.direction = command.direction; break;
        case 'lane': this.player.lane = clamp(this.player.lane + command.direction, 0, LANES.length - 1); break;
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
            this.companion.target = this.player.target;
          }
          this.order = command.order;
          break;
      }
    }
    if (ceasefire) {
      this.order = 'ceasefire';
      this.stopped = true;
      this.cancel(this.player);
      this.cancel(this.companion);
    }
    if (stance) this.player.crouching = !this.player.crouching;
    const interrupted = stance || turn || laneChange;
    if (interrupted) this.cancel(this.player);
    this.walk(this.player, this.direction * (this.player.crouching ? 78 : 150) * TICK);
    this.walk(this.companion, 0);

    if (!ceasefire && !interrupted && commands.some(command => command.type === 'prepare')) {
      this.stopped = false;
      this.prepare(this.player);
    }
    if (this.order && this.order !== 'ceasefire') this.prepare(this.companion);
    this.advance(this.player, !ceasefire && !interrupted && !this.stopped && commands.some(command => command.type === 'release'));
    this.advance(this.companion, this.order === 'fire' || this.order === 'practise');
    if (this.companion.blocked && this.order === 'practise') {
      const next = this.adjacentLane();
      if (next !== undefined) this.companion.lane = next;
    }
    this.updateArrows();
  }

  private atRack() {
    return Math.abs(this.player.x - RACK.x) <= 32 && Math.abs(this.player.d - RACK.d) < 12;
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
      arrows: this.player.ammunition, companionArrows: this.companion.ammunition, crouching: this.player.crouching,
      canPrepare: this.player.phase === 'ready' && !this.player.moving && this.player.ammunition > 0,
      canRelease: this.player.phase === 'draw' && this.player.age >= PHASE_SECONDS.draw && !this.player.blocked,
      canReplenish: this.atRack() && (this.player.ammunition < QUIVER || this.companion.ammunition < QUIVER),
      mithraSelected: this.selected, result: this.result, hits: this.hits
    };
  }
}
