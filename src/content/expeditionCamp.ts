import type { TravelFacing } from '../world/expeditionLayout';
import type { ActiveExpedition } from './expedition';
import { available, FOOD, moveStock } from './provisions';

const stages = ['establishing', 'established', 'packing', 'ready'] as const;
export const campActivities = ['meal', 'short-rest', 'overnight'] as const;
export type CampActivity = typeof campActivities[number];
export type CampTime = number | 'overnight';
export const CAMP_MINUTES = { establishing: 30, packing: 30, meal: 30, 'short-rest': 60, overnight: 'overnight' } as const;

export interface CampState {
  siteId: string;
  stage: typeof stages[number];
  activity?: CampActivity;
  ate?: boolean;
}

export interface ExpeditionCamp extends CampState {
  checkpoint: number;
  facing: TravelFacing;
}

export interface CampHistory {
  pitched?: boolean;
  ate?: boolean;
  rested?: boolean;
}

export function readExpeditionCamp(value: unknown): ExpeditionCamp | undefined {
  if (!value || typeof value !== 'object') return;
  const camp = value as Partial<ExpeditionCamp>;
  if (typeof camp.siteId !== 'string' || !camp.siteId || !Number.isSafeInteger(camp.checkpoint) ||
    !camp.stage || !stages.includes(camp.stage) || !camp.facing || !['up', 'down', 'left', 'right'].includes(camp.facing)) return;
  return {
    siteId: camp.siteId, checkpoint: camp.checkpoint!, facing: camp.facing, stage: camp.stage,
    activity: camp.stage === 'established' && camp.activity && campActivities.includes(camp.activity) ? camp.activity : undefined,
    ate: camp.ate === true
  };
}

export function mealShortfall(trip: Pick<ActiveExpedition, 'cargo'>, members: number) {
  return Math.max(0, members - available(trip.cargo, FOOD));
}

export type CampTrip = Pick<ActiveExpedition, 'cargo' | 'campHistory' | 'revision'> & { camp?: CampState };

export function finishCampActivity<T extends CampTrip>(trip: T, activity: CampActivity, members: number): T | undefined {
  const camp = trip.camp;
  if (camp?.stage !== 'established' || camp.activity !== activity) return;
  if (activity === 'meal') {
    if (!Number.isSafeInteger(members) || members < 1 || camp.ate || mealShortfall(trip, members)) return;
    return { ...trip, camp: { ...camp, activity: undefined, ate: true },
      cargo: moveStock(trip.cargo, {}, FOOD, members)!.from,
      campHistory: { ...trip.campHistory, ate: true } };
  }
  return { ...trip, camp: { ...camp, activity: undefined }, campHistory: { ...trip.campHistory, rested: true } };
}

/** The scene may be shutting down or an older command may report twice. */
export function acceptsExpeditionCommit(current: ActiveExpedition | undefined, next: ActiveExpedition, elapsed: number) {
  return !!current && (current.phase === 'outbound' || current.phase === 'arrived' || current.phase === 'returning') &&
    next.id === current.id && next.vehicle === current.vehicle && next.origin === current.origin &&
    next.destination === current.destination && next.revision === (current.revision ?? 0) + 1 && Number.isFinite(elapsed) && elapsed >= 0;
}
