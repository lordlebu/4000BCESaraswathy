import { cartGround, deliverCargo, type ActiveExpedition } from '../content/expedition';
import type { ExpeditionDuty } from '../content/expeditionParty';
import { acceptsRecipient, ENCOUNTER_TICK, limitedGroundStep, separation, type ExpeditionRecipient } from './encounterMovement';
import type { GroundPoint } from './archeryLayout';
import type { Point, Tile, World } from './types';
import {
  buildExpeditionLayout, cartGroundUnder, footprintsOverlap, offsetTravel, overlapsFootprint, PARTY_SPACING,
  vehicleFootprints, WALKER_CLEARANCE,
  type ExpeditionLayout, type TravelFacing, type TravelFootprint
} from './expeditionLayout';
import { findPath } from './pathfind';

export interface TravelMember {
  id: string;
  name: string;
  duty: ExpeditionDuty;
  art: string;
  portraitId?: string;
}

type Facing = TravelFacing;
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

const delta = (from: GroundPoint, to: GroundPoint) => ({ x: to.x - from.x, d: to.d - from.d });
const facing = (by: GroundPoint): Facing => Math.abs(by.x) >= Math.abs(by.d)
  ? by.x >= 0 ? 'right' : 'left' : by.d >= 0 ? 'down' : 'up';

const formations: Record<ExpeditionDuty, number> = {
  scouting: 1.8, leadership: .05, archery: -1.3, supplies: -.74
};

const NAV_SCALE = 2;
const navPoint = (p: GroundPoint): Point => ({ x: Math.floor(p.x * NAV_SCALE), y: Math.floor(p.d * NAV_SCALE) });
const navCentre = ({ x, y }: Point): GroundPoint => ({ x: (x + .5) / NAV_SCALE, d: (y + .5) / NAV_SCALE });
const fallbackOffsets = Array.from({ length: 13 * 13 }, (_, i) => ({ x: (i % 13 - 6) / 2, d: (Math.floor(i / 13) - 6) / 2 }))
  .filter(({ x, d }) => x * x + d * d <= 3.2 ** 2)
  .sort((a, b) => Math.hypot(a.x, a.d) - Math.hypot(b.x, b.d));

export class ExpeditionTravel {
  readonly walkers: TravelWalker[];
  readonly cart: GroundPoint;
  readonly layout: ExpeditionLayout;
  cartFacing: Facing = 'down';
  controlled: string | null = null;
  state: TravelView['state'];
  private running = false;
  private motion = { x: 0, d: 0 };
  private returnTarget: number | null = null;
  private readonly solids: readonly TravelFootprint[];
  private readonly placementBlocked: boolean;
  private vehicle: readonly TravelFootprint[];
  private turning: readonly TravelFootprint[] = [];
  private formationFacing: Facing;
  private navigation: Tile[][] | undefined;
  private readonly detours = new Map<string, GroundPoint>();

  constructor(public trip: ActiveExpedition, private readonly world: World, members: readonly TravelMember[],
    private readonly commit: (trip: ActiveExpedition, crossed: Point | null) => void) {
    this.layout = buildExpeditionLayout(world, trip.route);
    this.cart = { ...this.layout.checkpoints[trip.checkpoint]! };
    const direction = trip.phase === 'returning' ? -1 : 1;
    const next = this.layout.checkpoints[trip.checkpoint + direction];
    const previous = this.layout.checkpoints[trip.checkpoint - direction];
    this.cartFacing = next ? facing(delta(this.cart, next)) : previous ? facing(delta(previous, this.cart)) : 'down';
    this.formationFacing = this.cartFacing;
    this.vehicle = vehicleFootprints(this.cart, this.cartFacing);
    this.solids = this.layout.scenery.filter(prop => prop.solid);
    this.state = trip.phase === 'arrived' ? 'At the workshop' : 'Halted';
    this.walkers = [];
    for (const [i, member] of members.entries()) {
      const walker: TravelWalker = { ...member, ...this.cart, facing: 'down', moving: false, order: null };
      const start = this.spot(walker, i, this.walkers);
      if (start) this.walkers.push({ ...walker, ...start });
    }
    this.placementBlocked = this.walkers.length !== members.length;
    if (this.placementBlocked || !this.vehicleClear(this.vehicle)) this.blockRoute();
  }

  private vehicleClear(parts: readonly TravelFootprint[]) {
    return parts.every(part => cartGroundUnder(this.layout.terrain.tiles, part) &&
      !this.solids.some(prop => footprintsOverlap(prop, part)));
  }

  private blockRoute() {
    this.running = false;
    this.turning = [];
    this.state = 'Route blocked';
  }

  private standable(pos: GroundPoint) {
    const tile = this.layout.terrain.tiles[Math.floor(pos.d)]?.[Math.floor(pos.x)];
    return cartGround(tile) && !this.solids.some(prop => overlapsFootprint(pos, prop, WALKER_CLEARANCE)) &&
      !this.vehicle.some(part => overlapsFootprint(pos, part, WALKER_CLEARANCE));
  }

  private spot(walker: TravelWalker, i: number, occupied: readonly GroundPoint[]) {
    const along = walker.order === 'regroup' || walker.order === 'follow' ? -.8 : formations[walker.duty];
    const side = (i % 2 ? 1 : -1) * (.94 + Math.floor(i / 2) * .53);
    const slots = [
      [along, side], [along, -side], [-.85, side], [-.85, -side],
      [-1.48, -.75], [-1.48, .75], [.08, -1.72], [.08, 1.72], [1.65, -1.38], [1.65, 1.38]
    ];
    const available = (pos: GroundPoint) => this.standable(pos) &&
      !this.turning.some(part => overlapsFootprint(pos, part, WALKER_CLEARANCE)) &&
      occupied.every(other => separation(pos, other) >= PARTY_SPACING + .06);
    for (const [longitudinal, lateral] of slots) {
      const pos = offsetTravel(this.cart, this.formationFacing, longitudinal!, lateral!);
      if (available(pos)) return pos;
    }
    if (available(walker) && separation(this.cart, walker) <= 3.2) return { x: walker.x, d: walker.d };
    for (const offset of fallbackOffsets) {
      const pos = { x: this.cart.x + offset.x, d: this.cart.d + offset.d };
      if (available(pos)) return pos;
    }
    return undefined;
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
    const step = limitedGroundStep(vector, (manual ? 2.75 : 2.52) * ENCOUNTER_TICK);
    const clear = (to: GroundPoint) => this.standable(to) &&
      (!manual || separation(to, this.cart) <= (this.running ? 3.9 : 5.1) || separation(to, this.cart) < separation(walker, this.cart)) &&
      this.walkers.every(other => other === walker || separation(to, other) >= PARTY_SPACING ||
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
    if (this.placementBlocked) {
      this.blockRoute();
      return;
    }
    if (!this.running) {
      if (this.state !== 'Route blocked') this.state = this.trip.phase === 'arrived' ? 'At the workshop' : 'Halted';
      return;
    }
    const { checkpoint, route, phase } = this.trip;
    const returning = phase === 'returning';
    const atCheckpoint = separation(this.cart, this.layout.checkpoints[checkpoint]!) < .001;
    if (returning && this.returnTarget === null) this.returnTarget = Math.max(0, atCheckpoint ? checkpoint - 1 : checkpoint);
    const next = returning ? this.returnTarget! : checkpoint + 1;
    const tile = route[next];
    const ground = tile && this.world.tiles[tile.y]?.[tile.x];
    if (!cartGround(ground) || (!ground?.road && next !== 0 && next !== route.length - 1)) {
      this.blockRoute();
      return;
    }
    const destination = this.layout.checkpoints[next]!;
    const vector = delta(this.cart, destination);
    const direction = vector.x || vector.d ? facing(vector) : this.cartFacing;
    const step = limitedGroundStep(vector, 1.55 * ENCOUNTER_TICK);
    const position = { x: this.cart.x + step.x, d: this.cart.d + step.d };
    const parts = vehicleFootprints(position, direction);
    if (!this.vehicleClear(parts)) {
      this.blockRoute();
      return;
    }
    this.formationFacing = direction;
    this.turning = direction === this.cartFacing ? [] : parts;
    if (this.walkers.some(walker => separation(this.cart, walker) > 3.6 ||
        parts.some(part => overlapsFootprint(walker, part, WALKER_CLEARANCE)))) {
      this.state = 'Waiting for the party';
      return;
    }
    this.state = 'Travelling';
    this.cartFacing = direction;
    this.vehicle = parts;
    this.turning = [];
    Object.assign(this.cart, position);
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
    const reserved: GroundPoint[] = this.walkers.filter(walker => walker.id === this.controlled || walker.order === 'hold');
    for (const [index, walker] of this.walkers.entries()) {
      if (walker.id === this.controlled) {
        this.walk(walker, this.motion, true);
      } else if (walker.order === 'hold') {
        walker.moving = false;
      } else {
        const destination = this.spot(walker, index, reserved);
        if (!destination) {
          this.detours.delete(walker.id);
          reserved.push(walker);
          walker.moving = false;
          continue;
        }
        reserved.push(destination);
        let waypoint = this.detours.get(walker.id);
        if (waypoint && !this.standable(waypoint)) {
          this.detours.delete(walker.id);
          waypoint = undefined;
        }
        const vector = delta(walker, waypoint ?? destination);
        this.walk(walker, vector, false);
        if (!walker.moving && Math.hypot(vector.x, vector.d) > .04) {
          const next = this.detour(walker, destination);
          if (next) this.detours.set(walker.id, next);
          this.walk(walker, { x: -vector.d, d: vector.x }, false);
          if (!walker.moving) this.walk(walker, { x: vector.d, d: -vector.x }, false);
        }
        if (waypoint && separation(walker, waypoint) < .12) this.detours.delete(walker.id);
        if (walker.order === 'regroup' && separation(walker, destination) < .025) walker.order = null;
      }
    }
  }

  private detour(walker: TravelWalker, destination: GroundPoint) {
    const { terrain } = this.layout;
    this.navigation ??= Array.from({ length: terrain.height * NAV_SCALE }, (_, y) =>
      Array.from({ length: terrain.width * NAV_SCALE }, (_, x) =>
        ({ ...terrain.tiles[Math.floor(y / NAV_SCALE)]![Math.floor(x / NAV_SCALE)]!, x, y })));
    const target = navPoint(destination);
    const next = findPath(this.navigation, terrain.width * NAV_SCALE, terrain.height * NAV_SCALE,
      navPoint(walker), target, tile => this.standable(navCentre(tile)))[0];
    return next ? navCentre(next) : undefined;
  }

  view(): TravelView {
    return { trip: this.trip, cart: this.cart, cartFacing: this.cartFacing,
      state: this.state, controlled: this.controlled, walkers: this.walkers };
  }
}
