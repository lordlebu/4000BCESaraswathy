import { campActivities, CAMP_MINUTES, finishCampActivity, mealShortfall,
  type CampActivity, type CampState } from './expeditionCamp';
import type { RegionalExpedition } from './somaExpedition';

export const somaClearings = ['poi_meru_west_clearing', 'poi_meru_east_clearing'] as const;
export type SomaCampAction = 'pitch' | 'pack' | 'cancel' | CampActivity;

export function readSomaCamp(value: unknown): CampState | undefined {
  if (!value || typeof value !== 'object') return;
  const { siteId, stage, activity, ate } = value as CampState;
  if (!somaClearings.some(id => id === siteId) || !['establishing', 'established', 'packing'].includes(stage)) return;
  return { siteId, stage, ate: ate === true,
    activity: stage === 'established' && activity && campActivities.includes(activity) ? activity : undefined };
}

export function changeSomaCamp(trip: RegionalExpedition, site: string | undefined, action: SomaCampAction, members: number) {
  if (trip.phase !== 'arrived') return;
  const camp = trip.camp;
  const next = (value?: CampState) => ({ ...trip, camp: value, revision: trip.revision + 1 });
  if (action === 'cancel') {
    if (camp?.stage === 'establishing') return next();
    if (camp?.stage === 'packing' || camp?.activity) return next({ ...camp, stage: 'established', activity: undefined });
    return;
  }
  if (!site || !somaClearings.some(id => id === site)) return;
  if (action === 'pitch' && !camp) return next({ siteId: site, stage: 'establishing' });
  if (camp?.siteId !== site || camp.stage !== 'established' || camp.activity) return;
  if (action === 'pack') return next({ ...camp, stage: 'packing' });
  if (!campActivities.some(activity => activity === action) ||
      action === 'meal' && (camp.ate || mealShortfall(trip, members))) return;
  return next({ ...camp, activity: action as CampActivity });
}

export function settleSomaCamp(trip: RegionalExpedition, revision: number, members: number) {
  if (trip.phase !== 'arrived' || trip.revision !== revision || !trip.camp) return;
  const { camp } = trip;
  const next = { ...trip, revision: revision + 1 };
  if (camp.stage === 'establishing') return { trip: { ...next,
    camp: { ...camp, stage: 'established' as const }, campHistory: { ...next.campHistory, pitched: true } }, time: CAMP_MINUTES.establishing };
  if (camp.stage === 'packing') return { trip: { ...next, camp: undefined }, time: CAMP_MINUTES.packing };
  if (!camp.activity) return;
  const completed = finishCampActivity(next, camp.activity, members);
  if (completed) return { trip: completed, time: CAMP_MINUTES[camp.activity] };
}
