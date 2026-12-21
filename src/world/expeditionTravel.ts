import { roadExpedition, roadGround, roadWaypoint, type RoadTransport } from './expeditionTransport';
import { deliverCargo, type ActiveExpedition } from '../content/expedition';
import type { ExpeditionDuty } from '../content/expeditionParty';
import { acceptsRecipient, ENCOUNTER_TICK, limitedGroundStep, separation, type ExpeditionRecipient } from './encounterMovement';
import type { GroundPoint } from './archeryLayout';
import type { Point, Tile, World } from './types';
import {
  buildExpeditionLayout, facingBetween, vehicleAreaClear, footprintsOverlap, offsetTravel, overlapsFootprint, PARTY_SPACING,
  vehicleFootprints, WALKER_CLEARANCE,
  type ExpeditionLayout, type TravelFacing, type TravelFootprint
} from './expeditionLayout';
import { findPath } from './pathfind';
import { CAMP_MINUTES, mealShortfall, type CampActivity, type CampTime } from '../content/expeditionCamp';
import { ExpeditionCampRoutine } from './expeditionCampRoutine';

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
  order: 'hold' | 'follow' | 'regroup' | 'withdraw' | null;
  activity?: string;
  sitting?: boolean;
}

import { roadside, type RoadsideAction } from '../content/roadside';

export type TravelCommand =
  | { type: 'practice'; territorial?: boolean }
  | { type: 'wait-dawn' }
  | { type: 'roadside'; action: RoadsideAction }
  | { type: 'continue' | 'halt' | 'return' | 'deliver' | 'halt-at-campsite' | 'make-camp' | 'pack-camp' | 'cancel-activity' }
  | { type: 'cancel-camp-setup' | 'pack-and-regroup' }
  | { type: 'camp-activity'; activity: CampActivity }
  | { type: 'control'; id: 'varuna' | 'mithra' | null }
  | { type: 'move'; vector: GroundPoint }
  | { type: 'order'; order: NonNullable<TravelWalker['order']> | 'resume-duties'; recipient: ExpeditionRecipient };

export interface TravelView {
  trip: ActiveExpedition;
  cart: GroundPoint;
  cartFacing: Facing;
  state: 'Halted' | 'Travelling' | 'Waiting for the party' | 'Route blocked' | 'At destination';
  controlled: string | null;
  walkers: readonly TravelWalker[];
  campsite?: { checkpoint: number; atStop: boolean; canPitch: boolean; guiding: boolean };
  formedUp: boolean;
  clock?: string;
}

const delta = (from: GroundPoint, to: GroundPoint) => ({ x: to.x - from.x, d: to.d - from.d });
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
  readonly transport: RoadTransport;
  cartFacing: Facing = 'down';
  controlled: string | null = null;
  state: TravelView['state'];
  private running = false;
  private motion = { x: 0, d: 0 };
  private segmentEnd: number | null = null;
  private guidingToCamp = false;
  private readonly solids: readonly TravelFootprint[];
  private readonly placementBlocked: boolean;
  private vehicle: readonly TravelFootprint[];
  private turning: readonly TravelFootprint[] = [];
  private formationFacing: Facing;
  private navigation: Tile[][] | undefined;
  private readonly detours = new Map<string, GroundPoint>();
  private campNavigation: Tile[][] | undefined;
  private readonly campPaths = new Map<string, { goal: GroundPoint; way: GroundPoint[]; retry: number }>();
  readonly campRoutine?: ExpeditionCampRoutine;

  constructor(public trip: ActiveExpedition, private readonly world: World, members: readonly TravelMember[],
    private readonly commit: (trip: ActiveExpedition, crossed: Point | null, time?: CampTime) => void) {
    const plan = roadExpedition(trip);
    if (!plan) throw new Error('No road transport for this expedition.');
    this.transport = plan.transport;
    this.layout = buildExpeditionLayout(world, trip.route, plan.definition, this.transport);
    this.cart = { ...this.layout.checkpoints[trip.checkpoint]! };
    const direction = trip.phase === 'returning' ? -1 : 1;
    const next = this.layout.checkpoints[trip.checkpoint + direction];
    const previous = this.layout.checkpoints[trip.checkpoint - direction];
    this.cartFacing = trip.camp?.facing ?? (next ? facingBetween(this.cart, next) : previous ? facingBetween(previous, this.cart) : 'down');
    this.formationFacing = this.cartFacing;
    this.vehicle = vehicleFootprints(this.transport, this.cart, this.cartFacing);
    this.solids = this.layout.scenery.filter(prop => prop.solid);
    const site = this.layout.campSite;
    const validCamp = !trip.camp || site?.id === trip.camp.siteId && site.checkpoint === trip.checkpoint &&
      !site.props.some(prop => this.solids.some(solid => footprintsOverlap(prop, solid, WALKER_CLEARANCE)));
    if (site && validCamp) this.campRoutine = new ExpeditionCampRoutine(site);
    this.state = trip.phase === 'arrived' ? 'At destination' : 'Halted';
    this.walkers = [];
    for (const [i, member] of members.entries()) {
      const walker: TravelWalker = { ...member, ...this.cart, facing: 'down', moving: false, order: null };
      const start = this.spot(walker, i, this.walkers);
      if (start) this.walkers.push({ ...walker, ...start });
    }
    this.placementBlocked = this.walkers.length !== members.length || !validCamp;
    if (this.placementBlocked || !this.vehicleClear(this.vehicle)) this.blockRoute();
  }

  clearShot(pos: GroundPoint) {
    // Actor coordinates use the expanded layout, not the signed route grid.
    return roadGround(this.transport,this.layout.terrain.tiles[Math.floor(pos.d)]?.[Math.floor(pos.x)]) &&
      !this.vehicle.some(p => overlapsFootprint(pos,p,.08)) &&
      !this.solids.some(p => overlapsFootprint(pos,p,.08));
  }

  private vehicleClear(parts: readonly TravelFootprint[]) {
    return parts.every(part => vehicleAreaClear(this.layout, this.transport, part));
  }

  private blockRoute() {
    this.running = false;
    this.turning = [];
    this.state = 'Route blocked';
  }

  private standable(pos: GroundPoint) {
    const tile = this.layout.terrain.tiles[Math.floor(pos.d)]?.[Math.floor(pos.x)];
    return roadGround(this.transport, tile) && !this.solids.some(prop => overlapsFootprint(pos, prop, WALKER_CLEARANCE)) &&
      !this.vehicle.some(part => overlapsFootprint(pos, part, WALKER_CLEARANCE)) &&
      !this.campProps.some(prop => prop.solid && overlapsFootprint(pos, prop, WALKER_CLEARANCE));
  }

  private get campProps() {
    return this.trip.camp && this.trip.camp.stage !== 'ready' ? this.campRoutine?.site.props ?? [] : [];
  }

  private get formedUp() {
    return this.walkers.every(walker => separation(walker, this.cart) <= 3.4);
  }

  private get campsite(): TravelView['campsite'] {
    const site = this.campRoutine?.site;
    if (!site) return;
    const atStop = !this.running && this.state !== 'Route blocked' && this.trip.checkpoint === site.checkpoint &&
      separation(this.cart, this.layout.checkpoints[site.checkpoint]!) < .001;
    return { checkpoint: site.checkpoint, atStop, guiding: this.guidingToCamp, canPitch: atStop && this.formedUp &&
      this.walkers.every(walker => !site.props.some(prop => prop.solid && overlapsFootprint(walker, prop, WALKER_CLEARANCE))) };
  }

  waitForLight() {
    const { campsite, formedUp, trip } = this.view();
    if (!campsite?.atStop || (!trip.camp && !formedUp) || trip.camp && !['ready', 'established'].includes(trip.camp.stage) ||
        trip.camp?.activity || this.state === 'Travelling' || this.state === 'Route blocked') return;
    this.publish(this.trip, null, 'overnight');
  }

  private publish(next: ActiveExpedition, crossed: Point | null = null, time?: CampTime) {
    this.trip = { ...next, revision: (this.trip.revision ?? 0) + 1 };
    this.commit(this.trip, crossed, time);
  }

  private spot(walker: TravelWalker, i: number, occupied: readonly GroundPoint[]) {
    const along = walker.order === 'withdraw' ? -2.2 : walker.order === 'regroup' || walker.order === 'follow' ? -.8 : formations[walker.duty];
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
    if (command.type !== 'move') {
      this.detours.clear();
      this.campPaths.clear();
    }
    const camp = this.trip.camp;
    const ready = !camp || camp.stage === 'ready' && this.formedUp;
    switch (command.type) {
      case 'roadside': {
        if (!this.campsite?.atStop || !this.formedUp) break;
        const result = roadside(this.trip, command.action);
        if (result) this.publish(result, null, command.action.type === 'transfer' || command.action.type === 'spend' ? 0 : 10);
        break;
      }
      case 'continue':
        if (!ready || this.state === 'Route blocked' || this.trip.phase === 'arrived' || this.trip.phase === 'returned') break;
        for (const walker of this.walkers) walker.order = null;
        if (camp) this.publish({ ...this.trip, camp: undefined });
        this.guidingToCamp = false;
        this.running = true;
        break;
      case 'halt':
        this.guidingToCamp = false;
        this.running = false;
        break;
      case 'return':
        if (!ready || this.state === 'Route blocked' || this.trip.phase === 'returned' || this.trip.phase === 'returning') break;
        for (const walker of this.walkers) walker.order = null;
        this.guidingToCamp = false;
        this.running = true;
        this.publish({ ...this.trip, phase: 'returning', camp: undefined });
        break;
      case 'deliver': {
        const next = deliverCargo(this.trip);
        if (next !== this.trip) this.publish(next);
        break;
      }
      case 'halt-at-campsite':
        if (ready && this.campsite && this.state !== 'Route blocked' && !this.campsite.atStop &&
          this.trip.phase !== 'returned' && this.trip.phase !== 'arrived') {
          if (camp) this.publish({ ...this.trip, camp: undefined });
          for (const walker of this.walkers) walker.order = null;
          this.guidingToCamp = true;
          this.running = true;
        }
        break;
      case 'make-camp':
        if ((!camp || camp.stage === 'ready') && this.campsite?.canPitch && this.campRoutine) {
          const { id, checkpoint } = this.campRoutine.site;
          this.publish({ ...this.trip, camp: { siteId: id, checkpoint, facing: this.cartFacing, stage: 'establishing' } });
        }
        break;
      case 'pack-camp':
        if (this.state !== 'Route blocked' && camp?.stage === 'established' && !camp.activity)
          this.publish({ ...this.trip, camp: { ...camp, stage: 'packing' } });
        break;
      case 'cancel-camp-setup':
      case 'pack-and-regroup': {
        const packing = command.type === 'pack-and-regroup';
        if (this.state === 'Route blocked' || !camp || camp.stage !== (packing ? 'packing' : 'establishing')) break;
        // Give the whole party back to convoy movement so held or manually controlled walkers can rejoin.
        this.controlled = null;
        this.motion = { x: 0, d: 0 };
        for (const walker of this.walkers) walker.order = null;
        this.publish({ ...this.trip, camp: { ...camp, stage: 'ready' } }, null,
          packing ? CAMP_MINUTES.packing : undefined);
        break;
      }
      case 'camp-activity':
        if (this.state !== 'Route blocked' && camp?.stage === 'established' && !camp.activity &&
          (command.activity !== 'meal' || !camp.ate && !mealShortfall(this.trip, this.walkers.length)))
          this.publish({ ...this.trip, camp: { ...camp, activity: command.activity } });
        break;
      case 'cancel-activity':
        if (camp?.activity) this.publish({ ...this.trip, camp: { ...camp, activity: undefined } });
        break;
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
        for (const walker of members) walker.order = command.order === 'resume-duties' ? null : command.order;
        if ((command.order === 'regroup' || command.order === 'withdraw') && members.length) {
          this.guidingToCamp = false;
          this.running = false;
        }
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
    if (walker.moving) walker.facing = facingBetween(walker, { x, d });
    Object.assign(walker, { x, d });
  }

  // A step inside the clearing cannot run a route tick or strand the shooter
  // beyond the distance at which the quiver and formation remain available.
  drillStep(vector:GroundPoint){
    const lead=this.walkers.find(w=>w.id==='varuna');
    if(!lead||!this.campsite?.atStop||this.running)return;
    const step=limitedGroundStep(vector,2.75*ENCOUNTER_TICK);
    const next={x:lead.x+step.x,d:lead.d+step.d};
    if(separation(next,this.cart)<3.35 || separation(next,this.cart)<separation(lead,this.cart))
      this.walk(lead,step,true);
    else lead.moving=false;
  }

  private advanceCart() {
    if (this.trip.phase === 'returned') return;
    if (this.placementBlocked) {
      this.blockRoute();
      return;
    }
    if (!this.running) {
      if (this.state !== 'Route blocked') this.state = this.trip.phase === 'arrived' ? 'At destination' : 'Halted';
      return;
    }
    const { checkpoint, route, phase } = this.trip;
    const returning = phase === 'returning';
    const goal = this.guidingToCamp ? this.campRoutine!.site.checkpoint : returning ? 0 : route.length - 1;
    const atCheckpoint = separation(this.cart, this.layout.checkpoints[checkpoint]!) < .001;
    const wanted = checkpoint + Math.sign(goal - checkpoint);
    const next = !atCheckpoint && this.segmentEnd !== wanted ? checkpoint : wanted;
    const tile = route[next];
    const ground = tile && this.world.tiles[tile.y]?.[tile.x];
    if (!roadWaypoint(this.transport, ground, next === 0 || next === route.length - 1)) {
      this.blockRoute();
      return;
    }
    const destination = this.layout.checkpoints[next]!;
    const vector = delta(this.cart, destination);
    const direction = vector.x || vector.d ? facingBetween(this.cart, destination) : this.cartFacing;
    const step = limitedGroundStep(vector, this.transport.speed * ENCOUNTER_TICK);
    const position = { x: this.cart.x + step.x, d: this.cart.d + step.d };
    const parts = vehicleFootprints(this.transport, position, direction);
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
    if (atCheckpoint && next !== checkpoint) this.segmentEnd = next;
    Object.assign(this.cart, position);
    if (separation(this.cart, destination) > .001) return;
    Object.assign(this.cart, destination);
    const after = this.guidingToCamp ? phase : returning && next === 0 ? 'returned'
      : !returning && next === route.length - 1 ? 'arrived' : phase;
    if (next === goal) {
      this.running = false;
      this.guidingToCamp = false;
    }
    this.segmentEnd = null;
    if (next !== checkpoint || after !== phase) this.publish({ ...this.trip, checkpoint: next, phase: after, visited: after === 'arrived' || this.trip.visited },
      next === checkpoint ? null : tile);
  }

  step() {
    this.advanceCart();
    const routine = this.state === 'Route blocked' ? undefined : this.campRoutine;
    const change = routine?.step(this.trip, this.walkers, this.controlled);
    if (change) {
      this.detours.clear();
      this.campPaths.clear();
      this.publish(change.next, null, change.time);
    }
    const reserved: GroundPoint[] = this.walkers.filter(walker => walker.id === this.controlled || walker.order === 'hold');
    for (const [index, walker] of this.walkers.entries()) {
      const task = routine?.assignments.get(walker.id);
      walker.activity = task?.doing;
      walker.sitting = task?.sitting;
      if (walker.id === this.controlled) {
        this.walk(walker, this.motion, true);
      } else if (walker.order === 'hold') {
        walker.moving = false;
      } else if (task) {
        this.walkCampPath(walker, task.at);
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
        if (walker.order === 'withdraw' && separation(walker, destination) < .025) walker.order = 'hold';
        if (walker.order === 'regroup' && separation(walker, destination) < .025) walker.order = null;
      }
    }
  }

  private walkCampPath(walker: TravelWalker, goal: GroundPoint) {
    if (separation(walker, goal) < .045) {
      walker.moving = false;
      return;
    }
    const scale = 4;
    const cell = (at: GroundPoint) => ({ x: Math.floor(at.x * scale), y: Math.floor(at.d * scale) });
    const centre = ({ x, y }: Point) => ({ x: (x + .5) / scale, d: (y + .5) / scale });
    let path = this.campPaths.get(walker.id);
    if (!path || path.goal !== goal || path.retry >= 20) {
      const { terrain } = this.layout;
      this.campNavigation ??= Array.from({ length: terrain.height * scale }, (_, y) =>
        Array.from({ length: terrain.width * scale }, (_, x) =>
          ({ ...terrain.tiles[Math.floor(y / scale)]![Math.floor(x / scale)]!, x, y })));
      const end = cell(goal);
      const route = findPath(this.campNavigation, terrain.width * scale, terrain.height * scale, cell(walker), end,
        tile => {
          const at = tile.x === end.x && tile.y === end.y ? goal : centre(tile);
          return this.standable(at) && this.walkers.every(other => other === walker || separation(at, other) >= PARTY_SPACING);
        });
      const way = route.map(centre);
      if (way.length) way[way.length - 1] = goal;
      path = { goal, way, retry: 0 };
      this.campPaths.set(walker.id, path);
    }
    if (path.way[0] && separation(walker, path.way[0]) < .034) path.way.shift();
    const waypoint = path.way[0];
    if (!waypoint && separation(walker, goal) > .36) {
      walker.activity = 'Waiting for a clear path';
      walker.moving = false;
      path.retry++;
      return;
    }
    this.walk(walker, delta(walker, waypoint ?? goal), false);
    path.retry = walker.moving ? 0 : path.retry + 1;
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
      state: this.state, controlled: this.controlled, walkers: this.walkers, campsite: this.campsite, formedUp: this.formedUp };
  }
}
