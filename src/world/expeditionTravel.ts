import { cartGround, deliverCargo, type ActiveExpedition } from '../content/expedition';
import type { ExpeditionDuty } from '../content/expeditionParty';
import { acceptsRecipient, ENCOUNTER_TICK, limitedGroundStep, separation, type ExpeditionRecipient } from './encounterMovement';
import type { GroundPoint } from './archeryLayout';
import type { Point, World } from './types';
import { findPath } from './pathfind';

export interface TravelMember {
  id: string;
  name: string;
  duty: ExpeditionDuty;
  art: string;
  portraitId?: string;
}

type Facing = 'up' | 'down' | 'left' | 'right';
export interface TravelWalker extends TravelMember, GroundPoint {
  facing: Facing;
  moving: boolean;
  order: 'hold' | 'follow' | 'regroup' | null;
}

export type TravelCommand =
  | { type: 'continue' | 'halt' | 'return' | 'deliver' }
  | { type: 'control'; id: 'varuna' | 'mithra' | null }
  | { type: 'move'; vector: GroundPoint }
  | { type: 'order'; order: NonNullable<TravelWalker['order']>; recipient: ExpeditionRecipient };

export interface TravelView {
  trip: ActiveExpedition;
  cart: GroundPoint;
  cartFacing: Facing;
  state: 'Halted' | 'Travelling' | 'Waiting for the party' | 'Route blocked' | 'At the workshop';
  controlled: string | null;
  walkers: readonly TravelWalker[];
}

const point = ({ x, y }: Point): GroundPoint => ({ x: x + .5, d: y + .53 });
const delta = (from: GroundPoint, to: GroundPoint) => ({ x: to.x - from.x, d: to.d - from.d });
const facing = (by: GroundPoint): Facing => Math.abs(by.x) >= Math.abs(by.d)
  ? by.x >= 0 ? 'right' : 'left' : by.d >= 0 ? 'down' : 'up';

const formations: Record<ExpeditionDuty, number> = {
  scouting: .76, leadership: -.26, archery: -.69, supplies: -.45
};

export function corridor(route: readonly Point[], world: World) {
  const xs = route.map(p => p.x);
  const ys = route.map(p => p.y);
  return {
    left: Math.max(0, Math.min(...xs) - 2), right: Math.min(world.width - 1, Math.max(...xs) + 2),
    top: Math.max(0, Math.min(...ys) - 2), bottom: Math.min(world.height - 1, Math.max(...ys) + 2)
  };
}

export class ExpeditionTravel {
  readonly walkers: TravelWalker[];
  readonly cart: GroundPoint;
  readonly bounds: ReturnType<typeof corridor>;
  cartFacing: Facing = 'down';
  controlled: string | null = null;
  state: TravelView['state'];
  private running = false;
  private motion = { x: 0, d: 0 };
  private returnTarget: number | null = null;
  private readonly lots: Set<string>;
  private readonly detours = new Map<string, GroundPoint>();

  constructor(public trip: ActiveExpedition, private readonly world: World, members: readonly TravelMember[],
    private readonly commit: (trip: ActiveExpedition, crossed: Point | null) => void) {
    this.cart = point(trip.route[trip.checkpoint]!);
    this.state = trip.phase === 'arrived' ? 'At the workshop' : 'Halted';
    this.bounds = corridor(trip.route, world);
    this.lots = new Set(world.twinRegion?.residentialLots?.map(p => `${p.x},${p.y}`));
    this.walkers = members.map(member => ({ ...member, ...this.cart, facing: 'down', moving: false, order: null }));
    // Spawn sequentially so the same reserved space cannot be used by two walkers.
    const placed: TravelWalker[] = [];
    for (const [i, walker] of this.walkers.entries()) {
      Object.assign(walker, this.spot(walker, i, placed));
      placed.push(walker);
    }
  }

  private groundAt(pos: GroundPoint) {
    const x = Math.floor(pos.x);
    const y = Math.floor(pos.d);
    const { left, right, top, bottom } = this.bounds;
    return x >= left && x <= right && y >= top && y <= bottom ? this.world.tiles[y]?.[x] : undefined;
  }

  private standable(pos: GroundPoint) {
    const tile = this.groundAt(pos);
    return Boolean(tile && cartGround(tile) && (tile.road || !this.lots.has(`${tile.x},${tile.y}`)));
  }

  private spot(walker: TravelWalker, i: number, occupied: readonly GroundPoint[]) {
    const northSouth = this.cartFacing === 'up' || this.cartFacing === 'down';
    const sign = this.cartFacing === 'up' || this.cartFacing === 'left' ? -1 : 1;
    const along = (walker.order === 'regroup' || walker.order === 'follow' || this.state === 'Waiting for the party'
      ? -.27 : formations[walker.duty]) * sign;
    const side = (i % 2 ? 1 : -1) * (.41 + Math.floor(i / 2) * .27);
    const ideal = northSouth ? { x: side, d: along } : { x: along, d: side };
    const slots = [ideal, { x: -ideal.x, d: ideal.d }, { x: ideal.x, d: -ideal.d },
      { x: -.34, d: -.33 }, { x: .34, d: -.33 }, { x: -.34, d: .33 }, { x: .34, d: .33 },
      { x: 0, d: -.64 }, { x: 0, d: .63 }, { x: -.65, d: 0 }, { x: .65, d: 0 }];
    return slots.map(s => ({ x: this.cart.x + s.x, d: this.cart.d + s.d })).find(pos =>
      this.standable(pos) && occupied.every(other => separation(pos, other) >= .24)) ?? walker;
  }

  command(command: TravelCommand) {
    if (command.type !== 'move') this.detours.clear();
    switch (command.type) {
      case 'continue':
        if (this.trip.phase === 'arrived' || this.trip.phase === 'returned') break;
        for (const walker of this.walkers) walker.order = null;
        this.running = true;
        break;
      case 'halt':
        this.running = false;
        break;
      case 'return':
        if (this.trip.phase === 'returned' || this.trip.phase === 'returning') break;
        this.trip = { ...this.trip, phase: 'returning' };
        for (const walker of this.walkers) walker.order = null;
        this.running = true;
        this.commit(this.trip, null);
        break;
      case 'deliver': {
        const next = deliverCargo(this.trip);
        if (next !== this.trip) this.commit(this.trip = next, null);
        break;
      }
      case 'control':
        if (command.id && !this.walkers.some(walker => walker.id === command.id)) break;
        this.controlled = command.id;
        this.motion = { x: 0, d: 0 };
        for (const walker of this.walkers) if (walker.id === command.id) walker.order = null;
        break;
      case 'move':
        this.motion = command.vector;
        break;
      case 'order': {
        const members = this.walkers.filter(walker => acceptsRecipient(command.recipient, walker.id, this.controlled));
        for (const walker of members) walker.order = command.order;
        if (command.order === 'regroup' && members.length) this.running = false;
        break;
      }
    }
  }

  private walk(walker: TravelWalker, vector: GroundPoint, manual: boolean) {
    const step = limitedGroundStep(vector, (manual ? 1.38 : 1.26) * ENCOUNTER_TICK);
    const clear = (to: GroundPoint) => this.standable(to) &&
      (!manual || separation(to, this.cart) <= 1.8 || separation(to, this.cart) < separation(walker, this.cart)) &&
      this.walkers.every(other => other === walker || separation(to, other) >= .23 ||
        separation(to, other) > separation(walker, other));
    const across = { x: walker.x + step.x, d: walker.d };
    const x = clear(across) ? across.x : walker.x;
    const along = { x, d: walker.d + step.d };
    const d = clear(along) ? along.d : walker.d;
    walker.moving = x !== walker.x || d !== walker.d;
    if (walker.moving) walker.facing = facing(delta(walker, { x, d }));
    Object.assign(walker, { x, d });
  }

  private advanceCart() {
    if (this.trip.phase === 'returned') return;
    if (!this.running) {
      if (this.state !== 'Route blocked') this.state = this.trip.phase === 'arrived' ? 'At the workshop' : 'Halted';
      return;
    }
    const { checkpoint, route, phase } = this.trip;
    const returning = phase === 'returning';
    const atCheckpoint = separation(this.cart, point(route[checkpoint]!)) < .001;
    if (returning && this.returnTarget === null) this.returnTarget = Math.max(0, atCheckpoint ? checkpoint - 1 : checkpoint);
    const next = returning ? this.returnTarget! : checkpoint + 1;
    const tile = route[next];
    const ground = tile && this.world.tiles[tile.y]?.[tile.x];
    if (!cartGround(ground) || (!ground?.road && next !== 0 && next !== route.length - 1)) {
      this.running = false;
      this.state = 'Route blocked';
      return;
    }
    const destination = point(tile);
    if (this.walkers.some(walker => separation(this.cart, walker) > 1.39)) {
      this.state = 'Waiting for the party';
      return;
    }
    this.state = 'Travelling';
    const vector = delta(this.cart, destination);
    if (vector.x || vector.d) this.cartFacing = facing(vector);
    const step = limitedGroundStep(vector, .7 * ENCOUNTER_TICK);
    this.cart.x += step.x;
    this.cart.d += step.d;
    if (separation(this.cart, destination) > .001) return;
    Object.assign(this.cart, destination);
    const after = returning && next === 0 ? 'returned' : !returning && next === route.length - 1 ? 'arrived' : phase;
    if (after === 'arrived' || after === 'returned') this.running = false;
    this.returnTarget = null;
    this.trip = { ...this.trip, checkpoint: next, phase: after };
    this.commit(this.trip, next === checkpoint ? null : tile);
  }

  step() {
    this.advanceCart();
    const reserved: GroundPoint[] = [];
    for (const [index, walker] of this.walkers.entries()) {
      if (walker.id === this.controlled) {
        this.walk(walker, this.motion, true);
        reserved.push(walker);
      } else if (walker.order === 'hold') {
        walker.moving = false;
        reserved.push(walker);
      } else {
        const destination = this.spot(walker, index, reserved);
        reserved.push(destination);
        let waypoint = this.detours.get(walker.id);
        const from = { x: Math.floor(walker.x), y: Math.floor(walker.d) };
        const to = { x: Math.floor(destination.x), y: Math.floor(destination.d) };
        if (!waypoint && (from.x !== to.x || from.y !== to.y)) {
          const { tiles, width, height } = this.world;
          const next = findPath(tiles, width, height, from, to, tile => this.standable(point(tile)))[0];
          if (next) {
            const flank = (index % 2 ? 1 : -1) * (.12 + Math.floor(index / 2) * .23);
            waypoint = { x: next.x + .5 + (next.x === from.x ? flank : 0),
              d: next.y + .5 + (next.y === from.y ? flank : 0) };
            this.detours.set(walker.id, waypoint);
          }
        }
        const vector = delta(walker, waypoint ?? destination);
        this.walk(walker, vector, false);
        if (!walker.moving && Math.hypot(vector.x, vector.d) > .035) {
          this.walk(walker, { x: -vector.d, d: vector.x }, false);
          if (!walker.moving) this.walk(walker, { x: vector.d, d: -vector.x }, false);
        }
        if (waypoint && Math.floor(walker.x) === Math.floor(waypoint.x) && Math.floor(walker.d) === Math.floor(waypoint.d)) {
          this.detours.delete(walker.id);
        }
        if (walker.order === 'regroup' && separation(walker, destination) < .025) walker.order = null;
      }
    }
  }

  view(): TravelView {
    return { trip: this.trip, cart: this.cart, cartFacing: this.cartFacing,
      state: this.state, controlled: this.controlled, walkers: this.walkers };
  }
}
