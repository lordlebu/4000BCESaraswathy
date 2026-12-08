import { MERU_COACH_B } from './railJourneyState';
import { RAIL_VENDOR } from './railPassengers';
import { railProgress } from './railway';
import { add, count, holds, remove } from './satchel';
import { DAY_MS } from '../game/dayNight';
import type { Journey } from '../save';

export interface RailVendorOffer {
  id: string;
  payment: { id: string; quantity: number };
  goods: { id: string; quantity: number };
  limit: number;
}

// Only owner-approved terms belong in this catalog.
export const railVendorOffers: readonly RailVendorOffer[] = [];

export function exchangeWithRailVendor(current: Journey, offer: RailVendorOffer, quotedSold: number) {
  const run = current.railJourney;
  if (!run || run.serviceVersion !== 3 || run.direction !== 'outbound' || run.onPlatform || run.vendorSales === null) return;
  const progress = railProgress(current, DAY_MS);
  if (progress?.current.event !== 'departure' ||
    !progress.onboard.some(p => p.id === RAIL_VENDOR && p.role === 'vendor' && p.coachId === MERU_COACH_B && p.place === 11 &&
      p.boardAt === run.lastStop.id && p.destination === progress.terminal.station.id)) return;
  const sold = run.vendorSales?.[offer.id] ?? 0;
  const { goods, payment } = offer;
  if (![offer.limit, payment.quantity, goods.quantity].every(n => Number.isSafeInteger(n) && n > 0)) return;
  if (!Number.isSafeInteger(sold) || sold < 0 || sold !== quotedSold || sold >= offer.limit || !holds(current.satchel, payment.id, payment.quantity) ||
    !Number.isSafeInteger(count(current.satchel, goods.id) + goods.quantity)) return;
  return { ...current, satchel: add(remove(current.satchel, payment.id, payment.quantity), goods.id, goods.quantity),
    railJourney: { ...run, vendorSales: { ...run.vendorSales, [offer.id]: sold + 1 } } };
}
