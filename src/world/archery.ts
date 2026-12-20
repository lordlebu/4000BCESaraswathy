import { tileHash } from './rng';
import { acceptsRecipient, ENCOUNTER_TICK, limitedGroundStep, type ExpeditionRecipient } from './encounterMovement';
export type { ExpeditionRecipient } from './encounterMovement';
import { EXPEDITION_TRAINEES, EXPEDITION_WALKERS, type ExpeditionParty } from '../content/expeditionParty';

import { box, HARAPPA_RANGE, type Box, type GroundPoint, type Position, type RangeLayout, type TargetId } from './archeryLayout';

import { quiverSize } from '../content/roadside';
export const QUIVER = quiverSize;
export interface PracticeStock {
  quivers: Record<string, number>;
  spend: (id: string) => boolean;
}
export const TICK = ENCOUNTER_TICK;
export type { GroundPoint, TargetId } from './archeryLayout';
const REPOSITION_OFFSETS = [
  { x: 0, d: -1 }, { x: 1, d: 0 }, { x: 0, d: 1 }, { x: -1, d: 0 },
  { x: 1, d: -1 }, { x: 1, d: 1 }, { x: -1, d: 1 }, { x: -1, d: -1 }
];

type Phase = 'ready' | 'nock' | 'aim' | 'draw' | 'release' | 'recover';
type ShootingOrder = 'ready' | 'fire' | 'practise';
type PositionOrder = 'move' | 'follow' | 'regroup' | 'withdraw';
export type CompanionPositionOrder = Exclude<PositionOrder, 'move'> | 'hold';
type Order = ShootingOrder | PositionOrder;
const shootingOrder = (order: Order | 'hold' | null): order is ShootingOrder =>
  order === 'ready' || order === 'fire' || order === 'practise';
export type ActorId = string;
export type RangeCommand =
  | { type: 'move'; vector: GroundPoint }
  | { type: 'stance' | 'prepare' | 'release' | 'replenish' | 'ceasefire' }
  | { type: 'select'; actorId: ActorId }
  | { type: 'select-group' | 'selected-ceasefire' | 'resume-training' }
  | { type: 'assign-target'; target: TargetId }
  | { type: 'move-here'; point: GroundPoint }
  | { type: 'control'; actorId: ActorId }
  | { type: 'target'; target: TargetId }
  | { type: 'order'; order: ShootingOrder | CompanionPositionOrder }
  | { type: 'expedition-order'; order: CompanionPositionOrder; recipient: ExpeditionRecipient };

export interface ActorSpec {
  id: ActorId;
  name: string;
  art: string;
  portraitId?: string;
  spawn: GroundPoint;
  controllable: boolean;
  equipment: 'practice-bow' | null;
  competency: number;
  training?: { target: TargetId; delay: number };
}

export interface Archer extends Position, Omit<ActorSpec, 'spawn'> {
  order: Order | null;
  destination: GroundPoint | null;
  waypoint: GroundPoint | null;
  followAnchor: GroundPoint | null;
  explicitTarget: boolean;
  pathBlocked: boolean;
  stopped: boolean;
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
type ImpactKind = 'target' | 'cover' | 'scenery' | 'friendly' | 'ground';
interface Obstruction { kind: ImpactKind; bounds: Box; depth?: number; targetId?: TargetId }
interface Flight { start: Position; end: Position; duration: number; loft: number }
interface Arrow {
  id: number;
  flight: Flight;
  owner: Archer['id'];
  launchPose: Pick<Archer, 'x' | 'd' | 'z' | 'facing' | 'crouching' | 'target'>;
  training: boolean;
  age: number;
  point: Position;
  previous: Position;
}
export interface Impact { id: number; kind: ImpactKind; targetId?: TargetId; depth: number; point: Position; previous: Position; age: number }
export interface RangeView {
  rangeId: RangeLayout['id'];
  target: TargetId;
  playerStatus: string;
  controlledId: ActorId;
  actors: readonly ActorView[];
  arrows: number;
  crouching: boolean;
  preparing: boolean;
  canPrepare: boolean;
  canRelease: boolean;
  canReplenish: boolean;
  selectedIds: readonly ActorId[];
  result: string;
  hits: number;
}

export interface ActorView {
  id: ActorId;
  name: string;
  portraitId?: string;
  status: string;
  ammunition: number;
  assignedTarget: TargetId | null;
  controllable: boolean;
  equipped: boolean;
  canTrain: boolean;
}

type Training = { mode: 'rest' | 'practice' | 'replenish'; remaining: number; stopAfter: number; home: GroundPoint };

export const PHASE_SECONDS = { nock: .32, aim: .30, draw: .48, release: .14, recover: .55 };
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const lengthOf = (vector: GroundPoint) => Math.hypot(vector.x, vector.d);
const fromTo = (from: GroundPoint, to: GroundPoint) => ({ x: to.x - from.x, d: to.d - from.d });
const facingFor = (vector: GroundPoint, fallback: Archer['facing']): Archer['facing'] => {
  if (vector.x === 0 && vector.d === 0) return fallback;
  if (Math.abs(vector.x) >= Math.abs(vector.d)) return vector.x < 0 ? 'left' : 'right';
  return vector.d < 0 ? 'up' : 'down';
};
const makeArcher = ({ spawn, ...actor }: ActorSpec, target: TargetId): Archer => ({
  ...actor, ...spawn, z: 0, facing: 'down', crouching: false, moving: false, phase: 'ready',
  prepared: false, age: 0, ammunition: actor.equipment ? QUIVER : 0, target, shots: 0, blocked: false,
  order: null, destination: null, waypoint: null, followAnchor: null, stopped: false, explicitTarget: false, pathBlocked: false
});

export const releaseHeight = (archer: Pick<Archer, 'z' | 'crouching'>) => archer.z + (archer.crouching ? 18 : 31);

export function segmentEntry(from: Position, to: Position, bounds: Box): number | null {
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

export function traceFlight(flight: Flight, age: number): Position {
  const t = age / flight.duration;
  return {
    x: flight.start.x + (flight.end.x - flight.start.x) * t,
    d: flight.start.d + (flight.end.d - flight.start.d) * t,
    z: flight.start.z + (flight.end.z - flight.start.z) * t + 4 * flight.loft * t * (1 - t)
  };
}

export function aimAt(archer: Position & Pick<Archer,"crouching">, end: Position): Flight {
  const delta = fromTo(archer, end);
  const offset = Math.min(.45, 10 / (lengthOf(delta) || 1));
  const start = { x: archer.x + delta.x * offset, d: archer.d + delta.d * offset, z: releaseHeight(archer) };
  const distance = lengthOf(fromTo(start, end));
  const duration = Math.max(.18, distance / 425);
  return { start, end, duration, loft: clamp(distance * .048, 7, 38) };
}

export class ArcheryRange {
  readonly actors: readonly Archer[];
  readonly arrows: Arrow[] = [];
  readonly impacts: Impact[] = [];
  private readonly training = new Map<ActorId, Training>();
  private readonly footprints: readonly Box[];
  private readonly byId: ReadonlyMap<ActorId, Archer>;
  private controlledId: ActorId;
  private selectedIds = new Set<ActorId>();
  private expeditionMembers = new Set<ActorId>();
  private commands: RangeCommand[] = [];
  private movement: GroundPoint = { x: 0, d: 0 };
  private nextArrow = 0;
  private result = '';
  private hits = 0;

  constructor(private readonly seed: string, readonly layout: RangeLayout = HARAPPA_RANGE,
    extraActors: readonly ActorSpec[] = [], private readonly stock?: PracticeStock) {
    const roster: readonly ActorSpec[] = [
      { id: 'varuna', name: 'Varuna', art: 'varuna', spawn: layout.spawns.varuna,
        controllable: true, equipment: 'practice-bow', competency: 3 },
      { id: 'mithra', name: 'Mithra', art: 'mithra', spawn: layout.spawns.mithra,
        controllable: true, equipment: 'practice-bow', competency: 3 },
      ...extraActors
    ];
    const target = layout.defaultTarget;
    this.actors = roster.map(spec => makeArcher(spec, target));
    for (const actor of this.actors) {
      if (stock) actor.ammunition = stock.quivers[actor.id] ?? 0;
      else this.resumeTraining(actor);
    }
    this.footprints = [...layout.solids.map(solid => solid.bounds), ...layout.targetFootprints].map(bounds => ({
      min: { x: bounds.min.x - 9, d: bounds.min.d - 7, z: 0 },
      max: { x: bounds.max.x + 9, d: bounds.max.d + 7, z: 0 }
    }));
    this.byId = new Map(this.actors.map(actor => [actor.id, actor]));
    this.controlledId = this.actors.find(actor => actor.controllable)!.id;
  }

  get player() { return this.byId.get(this.controlledId)!; }

  command(command: RangeCommand) {
    this.commands.push(command);
  }

  setExpeditionParty(party: ExpeditionParty | undefined) {
    if (this.layout.id !== HARAPPA_RANGE.id) return;
    const members = new Set<ActorId>(party ? EXPEDITION_WALKERS : []);
    for (const { id, actorId } of EXPEDITION_TRAINEES) {
      if (party?.recruits.some(recruit => recruit.id === id)) members.add(actorId);
      else if (this.expeditionMembers.has(actorId)) {
        const trainee = this.byId.get(actorId);
        if (trainee) this.resumeTraining(trainee);
      }
    }
    this.expeditionMembers = members;
  }

  private targetOf(id: TargetId) {
    return this.layout.targets.find(target => target.id === id)!;
  }

  private obstructions(owner: ActorId): Obstruction[] {
    return [
      ...this.layout.solids,
      ...this.actors.filter(actor => actor.id !== owner).map(actor => ({
        kind: 'friendly' as const, bounds: box(actor, 10, 10, actor.z, actor.z + (actor.crouching ? 25 : 42))
      }))
    ];
  }

  private clearShot(archer: Archer): boolean {
    const flight = aimAt(archer, this.targetOf(archer.target));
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
    if (!archer.equipment || archer.phase !== 'ready' || archer.moving || !archer.ammunition) return;
    archer.prepared = true;
    archer.phase = 'nock';
    archer.age = 0;
    archer.facing = facingFor(fromTo(archer, this.targetOf(archer.target)), archer.facing);
  }

  private walk(archer: Archer, vector: GroundPoint) {
    const limit = (archer.crouching ? 78 : 150) * TICK;
    const { x: dx, d: dd } = limitedGroundStep(vector, limit);
    const bounds = this.layout.bounds;
    const across = { x: clamp(archer.x + dx, bounds.min.x, bounds.max.x), d: archer.d };
    const x = this.canTraverse(archer, archer, across) ? across.x : archer.x;
    const from = { x, d: archer.d };
    const along = { x, d: clamp(archer.d + dd, bounds.min.d, bounds.max.d) };
    const d = this.canTraverse(archer, from, along) ? along.d : archer.d;
    archer.moving = x !== archer.x || d !== archer.d;
    if (archer.moving) this.cancel(archer);
    archer.facing = facingFor({ x: dx, d: dd }, archer.facing);
    archer.x = x;
    archer.d = d;
  }

  private canTraverse(archer: Archer, from: GroundPoint, to: GroundPoint): boolean {
    const start = { ...from, z: 0 };
    const end = { ...to, z: 0 };
    if (this.footprints.some(bounds => segmentEntry(start, end, bounds) !== null)) return false;
    const step = fromTo(from, to);
    const distance = step.x * step.x + step.d * step.d;
    if (!distance) return true;
    return this.actors.every(other => {
      if (other === archer) return true;
      const relative = fromTo(from, other);
      const nearest = clamp((relative.x * step.x + relative.d * step.d) / distance, 0, 1);
      return Math.hypot(relative.x - step.x * nearest, relative.d - step.d * nearest) >= 18 ||
        (nearest === 0 && lengthOf(fromTo(to, other)) > lengthOf(relative));
    });
  }

  private withinBounds({ x, d }: GroundPoint) {
    const { min, max } = this.layout.bounds;
    return x >= min.x && x <= max.x && d >= min.d && d <= max.d;
  }

  private available(archer: Archer, point: GroundPoint) {
    if (!this.withinBounds(point)) return false;
    const position = { ...point, z: 0 };
    if (this.footprints.some(bounds => segmentEntry(position, position, bounds) !== null)) return false;
    return this.actors.every(other => other === archer ||
      (lengthOf(fromTo(point, other)) >= 22 && (!other.destination || lengthOf(fromTo(point, other.destination)) >= 22)));
  }

  private reserve(archer: Archer, desired: GroundPoint): GroundPoint | null {
    const { min, max } = this.layout.bounds;
    const anchor = { x: clamp(desired.x, min.x, max.x), d: clamp(desired.d, min.d, max.d) };
    if (this.available(archer, anchor)) return anchor;
    for (const radius of [24, 48, 72]) {
      for (const offset of REPOSITION_OFFSETS) {
        const point = { x: anchor.x + offset.x * radius, d: anchor.d + offset.d * radius };
        if (this.available(archer, point)) return point;
      }
    }
    return null;
  }

  /** The shortest visible route through obstacle corners, recalculated only on obstruction. */
  private routeWaypoint(archer: Archer, destination: GroundPoint): GroundPoint | null {
    if (this.canTraverse(archer, archer, destination)) return destination;
    const corners = [...this.footprints, ...this.actors.filter(other => other !== archer).map(other => box(other, 19, 19, 0, 0))]
      .flatMap(({ min, max }) => [
        { x: min.x - 2, d: min.d - 2 }, { x: max.x + 2, d: min.d - 2 },
        { x: min.x - 2, d: max.d + 2 }, { x: max.x + 2, d: max.d + 2 }
      ]).filter(point => this.withinBounds(point));
    const nodes = [archer, destination, ...corners];
    const costs = nodes.map(() => Infinity);
    const first = nodes.map(() => -1);
    const open = new Set(nodes.keys());
    costs[0] = 0;
    while (open.size) {
      let best = -1;
      let cost = Infinity;
      for (const i of open) if (costs[i]! < cost) { best = i; cost = costs[i]!; }
      if (best < 0) break;
      if (best === 1) return nodes[first[best]!]!;
      open.delete(best);
      for (const i of open) {
        const next = cost + lengthOf(fromTo(nodes[best]!, nodes[i]!));
        if (next >= costs[i]! || !this.canTraverse(archer, nodes[best]!, nodes[i]!)) continue;
        costs[i] = next;
        first[i] = best === 0 ? i : first[best]!;
      }
    }
    return null;
  }

  private setDestination(archer: Archer, desired: GroundPoint) {
    archer.destination = this.reserve(archer, desired);
    archer.waypoint = null;
    archer.pathBlocked = archer.destination === null;
  }

  private clearDestination(archer: Archer) {
    archer.destination = null;
    archer.waypoint = null;
    archer.pathBlocked = false;
  }

  private walkOrder(archer: Archer) {
    if (archer.order === 'follow') {
      const leader = this.player;
      if (!archer.followAnchor || lengthOf(fromTo(archer.followAnchor, leader)) >= 24) {
        archer.followAnchor = { x: leader.x, d: leader.d };
        this.setDestination(archer, leader);
      }
    }
    const destination = archer.destination;
    if (destination && (!archer.waypoint || !this.canTraverse(archer, archer, archer.waypoint))) {
      archer.waypoint = this.routeWaypoint(archer, destination);
    }
    const waypoint = archer.waypoint;
    this.walk(archer, waypoint ? fromTo(archer, waypoint) : { x: 0, d: 0 });
    if (!destination) return;
    archer.pathBlocked = !archer.moving && lengthOf(fromTo(archer, destination)) >= .01;
    if (waypoint && lengthOf(fromTo(archer, waypoint)) < .01) archer.waypoint = null;
    if (lengthOf(fromTo(archer, destination)) < .01) {
      this.clearDestination(archer);
      if (archer.order === 'move' || archer.order === 'regroup' || archer.order === 'withdraw') archer.order = null;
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
    const target = this.targetOf(archer.target);
    const salt = `range:${archer.id}:${target.id}`;
    const delta = fromTo(archer, target);
    const distance = lengthOf(delta) || 1;
    const spread = Math.max(8, distance * .065) * (1 + (3 - archer.competency) * .10);
    const roll = (axis: number) => (tileHash(this.seed, archer.shots, axis, salt) / 0xffffffff * 2 - 1) * spread;
    const lateral = roll(0) / distance;
    const flight = aimAt(archer, { x: target.x - delta.d * lateral, d: target.d + delta.x * lateral, z: target.z + roll(1) });
    const training = this.training.has(archer.id);
    const { x, d, z, facing, crouching } = archer;
    if (this.stock && !this.stock.spend(archer.id)) return;
    this.arrows.push({
      id: this.nextArrow++, flight, owner: archer.id, launchPose: { x, d, z, facing, crouching, target: target.id },
      training, age: 0, point: flight.start, previous: flight.start
    });
    archer.shots++;
    archer.ammunition--;
    archer.prepared = false;
    archer.phase = 'release';
    archer.age = 0;
    if (!training) this.result = `${archer.name} released.`;
    if (archer.order === 'fire') archer.order = null;
  }

  private clearPosition(archer: Archer): GroundPoint | null {
    for (const radius of [1, 2]) {
      for (const offset of REPOSITION_OFFSETS) {
        const point = { ...archer, x: archer.x + offset.x * radius * 36, d: archer.d + offset.d * radius * 36 };
        if (this.available(archer, point) && this.canTraverse(archer, archer, point) && this.clearShot(point)) return point;
      }
    }
    return null;
  }

  private updateArrows() {
    for (let index = this.arrows.length - 1; index >= 0; index--) {
      const arrow = this.arrows[index]!;
      arrow.age += TICK;
      const next = traceFlight(arrow.flight, arrow.age);
      const blockers: Obstruction[] = [
        ...this.obstructions(arrow.owner),
        ...this.layout.targets.map(target => ({ kind: 'target' as const, targetId: target.id, depth: target.d,
          bounds: box(target, 12, 12, target.z - 13, target.z + 13) })),
        { kind: 'ground' as const, bounds: { min: { x: -200, d: -200, z: -999 }, max: { x: this.layout.width + 200, d: this.layout.depth + 200, z: 0 } } }
      ];
      const collisions = blockers.flatMap(({ kind, bounds, depth, targetId }) => {
        const t = segmentEntry(arrow.point, next, bounds);
        return t === null ? [] : [{ kind, t, depth, targetId }];
      }).sort((a, b) => a.t - b.t);
      const hit = collisions[0];
      arrow.previous = arrow.point;
      if (hit) {
        const at = { ...next };
        for (const axis of ['x', 'd', 'z'] as const) at[axis] = arrow.previous[axis] + (next[axis] - arrow.previous[axis]) * hit.t;
        const point = hit.kind === 'friendly' ? { ...at, z: 0 } : at;
        this.impacts.push({ id: arrow.id, kind: hit.kind, targetId: hit.targetId, depth: hit.depth ?? at.d,
          point, previous: arrow.previous, age: 0 });
        this.arrows.splice(index, 1);
        const name = this.byId.get(arrow.owner)!.name;
        if (hit.kind === 'target') this.hits++;
        if (!arrow.training) this.result = hit.kind === 'target' ? `${name} hit the target.` :
          hit.kind === 'cover' ? `${name} hit the cover.` :
          hit.kind === 'scenery' ? `${name} hit an obstacle.` :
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

  private switchControl(id: ActorId) {
    const next = this.byId.get(id);
    if (!next?.controllable || next === this.player) return false;
    for (const actor of [this.player, next]) {
      this.cancel(actor);
      actor.order = null;
      this.clearDestination(actor);
      actor.stopped = false;
    }
    this.controlledId = id;
    this.selectedIds.delete(id);
    this.movement = { x: 0, d: 0 };
    return true;
  }

  private commandable() {
    return this.actors.filter(actor => actor !== this.player && actor.equipment);
  }

  private selectedArchers() {
    return this.commandable().filter(actor => this.selectedIds.has(actor.id));
  }

  private resumeTraining(actor: Archer) {
    if (!actor.training) return;
    this.cancel(actor);
    this.clearDestination(actor);
    actor.order = null;
    actor.stopped = false;
    actor.explicitTarget = false;
    this.training.set(actor.id, {
      mode: 'rest', remaining: actor.training.delay, stopAfter: actor.shots, home: { x: actor.x, d: actor.d }
    });
  }

  private suspendTraining(actor: Archer) {
    if (!this.training.delete(actor.id)) return;
    this.cancel(actor);
    this.clearDestination(actor);
    actor.order = null;
  }

  private updateTraining(actor: Archer) {
    const routine = this.training.get(actor.id);
    if (!routine) return;
    if (routine.mode === 'practice') {
      if (actor.shots < routine.stopAfter && actor.ammunition > 0) return;
      actor.order = null;
      this.clearDestination(actor);
      routine.mode = 'rest';
      routine.remaining = 3;
      return;
    }
    if (routine.mode === 'rest') {
      if (actor.destination) return;
      routine.remaining -= TICK;
      if (routine.remaining > 0 || actor.phase !== 'ready') return;
      if (actor.ammunition) {
        actor.target = actor.training!.target;
        actor.order = 'practise';
        routine.mode = 'practice';
        routine.stopAfter = actor.shots + 2;
        return;
      }
      routine.mode = 'replenish';
    }
    if (!actor.destination && this.atRack(actor)) {
      if (this.stock) return;
      actor.ammunition = QUIVER;
      this.clearDestination(actor);
      routine.mode = 'rest';
      routine.remaining = 3;
      this.setDestination(actor, routine.home);
    } else if (!actor.destination) {
      const { rack } = this.layout;
      const slots = REPOSITION_OFFSETS.slice(0, 4)
        .map(offset => ({ x: rack.x + offset.x * 28, d: rack.d + offset.d * 28 }))
        .sort((a, b) => lengthOf(fromTo(actor, a)) - lengthOf(fromTo(actor, b)));
      const slot = slots.find(point => this.available(actor, point));
      if (slot) this.setDestination(actor, slot);
    }
  }

  private orderActor(actor: Archer, order: Extract<RangeCommand, { type: 'order' }>['order']) {
    this.suspendTraining(actor);
    if (shootingOrder(order)) {
      if (!actor.explicitTarget && (order === 'ready' || !shootingOrder(actor.order))) {
        if (actor.target !== this.player.target) this.cancel(actor);
        actor.target = this.player.target;
      }
      if (!shootingOrder(actor.order)) this.clearDestination(actor);
      actor.order = order;
    } else {
      this.cancel(actor);
      this.clearDestination(actor);
      actor.order = order === 'hold' ? null : order;
      actor.followAnchor = null;
      if (order === 'regroup') this.setDestination(actor, this.player);
      if (order === 'withdraw') this.setDestination(actor, this.layout.stations.find(station => station.id === 'entrance')!);
    }
    actor.stopped = false;
  }

  private stopShooting(actor: Archer) {
    this.suspendTraining(actor);
    this.cancel(actor);
    actor.stopped = true;
    if (!shootingOrder(actor.order)) return;
    actor.order = null;
    this.clearDestination(actor);
  }

  step() {
    const commands = this.commands.splice(0);
    const ceasefire = commands.some(command => command.type === 'ceasefire');
    const stoppedIds = new Set<ActorId>();
    if (ceasefire) for (const actor of this.actors) stoppedIds.add(actor.id);
    const control = commands.find(command => command.type === 'control');
    const switched = control !== undefined && this.switchControl(control.actorId);
    const stance = !switched && commands.some(command => command.type === 'stance');
    const turn = !switched && commands.some(command => command.type === 'move' && lengthOf(command.vector) > 0);
    const player = this.player;
    for (const command of commands) {
      switch (command.type) {
        case 'move':
          if (!switched) this.movement = command.vector;
          break;
        case 'target':
          if (switched || !this.layout.targets.some(target => target.id === command.target)) break;
          if (player.target !== command.target) this.cancel(player);
          player.target = command.target;
          break;
        case 'select': {
          const actor = this.byId.get(command.actorId);
          if (!actor || actor === player) break;
          if (!actor.equipment || this.actors.some(other => !other.equipment && this.selectedIds.has(other.id))) {
            const selected = this.selectedIds.has(actor.id);
            this.selectedIds.clear();
            if (!selected) this.selectedIds.add(actor.id);
          } else if (this.selectedIds.has(actor.id)) this.selectedIds.delete(actor.id);
          else this.selectedIds.add(actor.id);
          break;
        }
        case 'select-group': {
          const crew = this.commandable();
          const allSelected = crew.every(actor => this.selectedIds.has(actor.id));
          this.selectedIds = new Set(allSelected ? [] : crew.map(actor => actor.id));
          break;
        }
        case 'selected-ceasefire':
          for (const actor of this.selectedArchers()) stoppedIds.add(actor.id);
          break;
        case 'resume-training':
          for (const actor of this.selectedArchers()) this.resumeTraining(actor);
          break;
        case 'assign-target':
          if (!this.layout.targets.some(target => target.id === command.target)) break;
          for (const actor of this.selectedArchers()) {
            this.suspendTraining(actor);
            if (actor.target !== command.target) {
              this.cancel(actor);
              if (shootingOrder(actor.order)) this.clearDestination(actor);
            }
            actor.target = command.target;
            actor.explicitTarget = true;
          }
          break;
        case 'move-here': {
          const selected = this.selectedArchers();
          for (const actor of selected) {
            this.suspendTraining(actor);
            this.clearDestination(actor);
          }
          for (const actor of selected) {
            this.cancel(actor);
            actor.order = 'move';
            actor.stopped = false;
            this.setDestination(actor, command.point);
          }
          break;
        }
        case 'replenish':
          if (!this.stock && !switched && this.atRack()) {
            for (const actor of this.actors) if (actor.equipment) actor.ammunition = QUIVER;
            this.result = 'Practice quivers refilled.';
          }
          break;
        case 'order':
        case 'expedition-order': {
          if (switched) break;
          const actors = command.type === 'order' ? this.selectedArchers() : this.commandable().filter(actor =>
            this.expeditionMembers.has(actor.id) &&
              acceptsRecipient(command.recipient, actor.id, this.controlledId)
          );
          for (const actor of actors) this.orderActor(actor, command.order);
          break;
        }
      }
    }
    for (const actor of this.actors) if (stoppedIds.has(actor.id) && actor.equipment) this.stopShooting(actor);

    if (stance) player.crouching = !player.crouching;
    const interrupted = switched || stance || turn || lengthOf(this.movement) > 0;
    if (interrupted) this.cancel(player);
    const speed = (player.crouching ? 78 : 150) * TICK;
    this.walk(player, { x: this.movement.x * speed, d: this.movement.d * speed });
    const autonomous = this.actors.filter(actor => actor !== player);
    for (const actor of autonomous) {
      this.updateTraining(actor);
      this.walkOrder(actor);
    }

    if (!ceasefire && !interrupted && commands.some(command => command.type === 'prepare')) {
      player.stopped = false;
      this.prepare(player);
    }
    for (const actor of autonomous) if (shootingOrder(actor.order) && !actor.destination) this.prepare(actor);
    this.advance(player, !ceasefire && !interrupted && !player.stopped && commands.some(command => command.type === 'release'));
    for (const actor of autonomous) {
      const firing = actor.order === 'fire' || actor.order === 'practise';
      this.advance(actor, firing);
      if (firing && actor.blocked && !actor.destination) actor.destination = this.clearPosition(actor);
    }
    this.updateArrows();
  }

  private atRack(actor = this.player) {
    return lengthOf(fromTo(actor, this.layout.rack)) <= this.layout.rack.radius;
  }

  view(): RangeView {
    const status = (archer: Archer) => {
      const routine = this.training.get(archer.id);
      if (routine?.mode === 'replenish') return archer.pathBlocked ? 'Rack blocked' : 'Fetching arrows';
      if (archer.moving) return 'Moving';
      if (archer.blocked || archer.pathBlocked) return 'Blocked';
      if (archer.stopped) return 'Ceasefire acknowledged';
      if (archer.phase === 'recover') return 'Recovering';
      if (archer.phase === 'release') return 'Released';
      if (routine?.mode === 'rest') return 'Resting';
      if (archer.equipment && !archer.ammunition) return 'Out of arrows';
      if (archer.phase === 'draw') return archer.age >= PHASE_SECONDS.draw ? 'Ready to release' : 'Drawing';
      if (archer.phase === 'aim') return 'Aiming';
      if (archer.phase === 'nock') return 'Nocking';
      return 'Ready';
    };
    const player = this.player;
    return {
      rangeId: this.layout.id, target: player.target, playerStatus: status(player), controlledId: player.id,
      actors: this.actors.map(actor => ({
        id: actor.id, name: actor.name, portraitId: actor.portraitId, status: status(actor), ammunition: actor.ammunition,
        assignedTarget: shootingOrder(actor.order) || actor.explicitTarget ? actor.target : null,
        controllable: actor.controllable, equipped: Boolean(actor.equipment), canTrain: Boolean(actor.training)
      })),
      arrows: player.ammunition, crouching: player.crouching, preparing: player.prepared,
      canPrepare: player.phase === 'ready' && lengthOf(this.movement) === 0 && player.ammunition > 0,
      canRelease: player.phase === 'draw' && player.age >= PHASE_SECONDS.draw && !player.blocked,
      canReplenish: !this.stock && this.atRack() && this.actors.some(actor => actor.equipment && actor.ammunition < QUIVER),
      selectedIds: [...this.selectedIds], result: this.result, hits: this.hits
    };
  }
}
