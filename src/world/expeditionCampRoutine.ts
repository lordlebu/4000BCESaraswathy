import { CAMP_MINUTES, finishCampActivity, type CampTime, type CampTrip } from '../content/expeditionCamp';
import type { ExpeditionDuty } from '../content/expeditionParty';
import type { GroundPoint } from './archeryLayout';
import { ENCOUNTER_TICK, separation } from './encounterMovement';
import type { CampSite, CampWork } from './expeditionCampLayout';
import type { TravelWalker } from './expeditionTravel';

const setup: readonly CampWork[] = ['shelter', 'cargo', 'hearth'];
const pack: readonly CampWork[] = ['hearth', 'cargo', 'shelter'];
const preferences: Record<CampWork, ExpeditionDuty> = { shelter: 'leadership', cargo: 'supplies', hearth: 'supplies' };
const workLabels = { shelter: 'Preparing shelter', cargo: 'Unloading equipment', hearth: 'Tending the hearth' };
const packLabels = { shelter: 'Packing shelter', cargo: 'Loading equipment', hearth: 'Clearing the hearth' };
const WORK_SECONDS = 1.35;

interface Assignment {
  at: GroundPoint;
  doing: string;
  sitting?: boolean;
}

export class ExpeditionCampRoutine {
  assignments = new Map<string, Assignment>();
  private key = '';
  private workIndex = 0;
  private workTime = 0;
  private routineTime = 0;
  private worker: string | undefined;
  private footSeats = new Map<string, GroundPoint>();

  constructor(readonly site: CampSite, private onFoot = false) {}

  visible(kind: CampWork | 'mat', trip: CampTrip): boolean {
    this.sync(trip);
    const stage = trip.camp?.stage;
    const piece = kind === 'mat' ? 'cargo' : kind;
    if (stage === 'establishing') return setup.indexOf(piece) < this.workIndex;
    if (stage === 'packing') return pack.indexOf(piece) >= this.workIndex;
    return stage === 'established';
  }

  private sync(trip: CampTrip) {
    const camp = trip.camp;
    const key = `${camp?.stage}:${camp?.activity ?? ''}:${trip.revision ?? 0}`;
    if (this.key !== key) {
      this.key = key;
      this.workIndex = 0;
      this.workTime = 0;
      this.worker = undefined;
      this.footSeats.clear();
    }
  }

  step<T extends CampTrip>(trip: T, walkers: readonly Pick<TravelWalker, 'id' | 'duty' | 'order' | 'x' | 'd'>[],
    controlled: string | null, elapsed = ENCOUNTER_TICK): { next: T; time: CampTime } | undefined {
    this.assignments.clear();
    const camp = trip.camp;
    if (!camp || camp.stage === 'ready') return;
    this.sync(trip);
    this.routineTime += elapsed;
    const available = walkers.filter(actor => actor.id !== controlled && !actor.order);
    const work = camp.stage === 'establishing' ? setup : camp.stage === 'packing' ? pack : undefined;
    const task = work?.[this.workIndex];
    const set = (actor: Pick<TravelWalker, 'id' | 'x' | 'd'>, at: GroundPoint, doing: string, sitting = false) => {
      const arrived = separation(actor, at) < .13;
      this.assignments.set(actor.id, { at, doing: arrived ? doing : `Walking · ${doing.toLowerCase()}`, sitting: sitting && arrived });
      return arrived;
    };

    if (task) {
      const eligible = available.find(actor => actor.id === this.worker) ??
        available.find(actor => actor.duty === preferences[task]) ?? available[0];
      if (eligible?.id !== this.worker) this.workTime = 0;
      this.worker = eligible?.id;
      const target = this.site.work[task];
      const label = this.onFoot && task === 'cargo' ? (camp.stage === 'packing' ? 'Rolling the bedding' : 'Laying out the bedding') :
        camp.stage === 'packing' ? packLabels[task] : workLabels[task];
      if (eligible && set(eligible, target, label)) this.workTime += elapsed;
      if (this.workTime >= WORK_SECONDS) {
        this.workTime = 0;
        this.workIndex++;
        this.worker = undefined;
        if (this.workIndex === work?.length) {
          if (camp.stage === 'establishing') return {
            next: { ...trip, camp: { ...camp, stage: 'established' }, campHistory: { ...trip.campHistory, pitched: true } },
            time: CAMP_MINUTES.establishing
          };
          return { next: { ...trip, camp: { ...camp, stage: 'ready' } }, time: CAMP_MINUTES.packing };
        }
      }
    }

    if (camp.activity) {
      const label = camp.activity === 'meal' ? 'Sharing a meal' : 'Resting';
      if (this.onFoot && (this.footSeats.size !== available.length || available.some(actor => !this.footSeats.has(actor.id)))) {
        this.footSeats.clear();
        const seats = this.site.seats.filter(seat => !walkers.some(actor =>
          (actor.id === controlled || actor.order) && separation(actor, seat) < .13));
        for (const actor of available) {
          const index = seats.findIndex(seat => separation(actor, seat) < .13);
          if (index >= 0) this.footSeats.set(actor.id, seats.splice(index, 1)[0]!);
        }
        for (const actor of available) {
          if (this.footSeats.has(actor.id)) continue;
          seats.sort((a, b) => separation(actor, a) - separation(actor, b));
          const seat = seats.shift();
          if (seat) this.footSeats.set(actor.id, seat);
        }
      }
      let ready = true;
      for (const [i, actor] of walkers.entries()) {
        if (actor.id === controlled || actor.order) {
          if (separation(actor, this.site.area) > 1.75) ready = false;
        } else {
          const seat = this.onFoot ? this.footSeats.get(actor.id) : this.site.seats[i];
          if (!seat || !set(actor, seat, label, true)) ready = false;
        }
      }
      if (ready) this.workTime += elapsed;
      if (this.workTime >= WORK_SECONDS + .8) {
        const next = finishCampActivity(trip, camp.activity, walkers.length);
        if (next) return { next, time: CAMP_MINUTES[camp.activity] };
      }
      return;
    }

    const watching = !work ? available.find(actor => actor.duty === 'archery' || actor.duty === 'scouting') ?? available[0] : undefined;
    const hearth = !work ? available.find(actor => actor !== watching && actor.duty === 'supplies') ??
      available.find(actor => actor !== watching) : undefined;
    for (const [i, actor] of walkers.entries()) {
      if (!available.includes(actor) || this.assignments.has(actor.id)) continue;
      if (actor === watching) set(actor, this.site.watch, 'Keeping watch');
      else if (actor === hearth && Math.floor(this.routineTime / 7) % 2 === 0) set(actor, this.site.work.hearth, 'Tending the hearth');
      else set(actor, this.site.seats[i]!, 'Resting', camp.stage === 'established');
    }
    return;
  }
}
