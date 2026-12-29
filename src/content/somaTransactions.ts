import {
  loadEssentials, grantExpeditionSupplies, moveExpeditionSupplies, provisioned, refundExpeditionSupplies, requiredCargo
} from './expedition';
import { HARAPPA_WORKSHOP, SOMA_EXPEDITION } from './expeditionDefinitions';
import { regionalExpedition, resolveRegionalExpedition, type ExpeditionRecord, type RegionalExpedition } from './somaExpedition';
import type { Journey } from '../save';
import { canReturnWithSoma, somaFieldwork } from './somaFieldwork';
import { SOMA_FIELDWORK_RETURNED, SOMA_VIGIL_ENTRY } from './somaVigilState';
import type { Satchel } from './satchel';

// Advice only. An intermediate stop cannot settle a leg or transfer cargo.
export function somaStationObjective(station: string,
  journey: Pick<Journey, 'activeExpedition' | 'flags' | 'progress' | 'satchel' | 'diaryEvents'>) {
  const trip = journey.activeExpedition;
  if (!regionalExpedition(trip) || trip.id !== SOMA_EXPEDITION.id) return;
  const flags = journey.flags ?? [];
  if (station === 'station_aravali_rail_head') {
    if (trip.phase === 'preparing') return 'Prepare the party at The Rail-Head. Travel on foot or book Soma boarding for the foothills.';
    if (trip.phase === 'returned' && flags.includes(SOMA_FIELDWORK_RETURNED) &&
        !journey.diaryEvents?.some(entry => entry.eventId === SOMA_VIGIL_ENTRY)) return 'Take the field notes to Ila at The Quiet Atelier.';
    if (trip.phase === 'arrived') return 'Return from Meru by expedition train or on foot from Base Camp.';
  }
  if (station !== 'station_meru_foothills') return;
  if (trip.phase === 'preparing') return 'The expedition still begins at The Rail-Head. Passenger travel leaves its supplies packed.';
  if (trip.phase !== 'arrived') return;
  if (trip.camp) return 'Resume camp before continuing fieldwork.';
  if (canReturnWithSoma(journey.progress, flags, journey.satchel)) return 'Regroup for Soma boarding or return on foot from Base Camp to bring the specimen to Ila.';
  const work = somaFieldwork(journey.progress, flags);
  if (!work.west || !work.east) return 'Resume the foothill observations. Record both habitats before collecting a specimen.';
  return work.permitted ? 'Check your field notes before taking a single specimen.' : 'Seek permission before taking a specimen.';
}

// Preparation and the configurable transfer profile load with the expedition interface.
export const somaPreparation = {
  transfer: { id: 'narrated-foot', hours: 120 },
  objective: { instruction: 'Prepare the party and reach Base Camp for the foothill observations.' },
  supplies: [
    { id: 'item_prepared_food', label: 'Prepared food', quantity: 'party' },
    { id: 'item_water_skin', label: 'Water skin', quantity: 1 },
    { id: 'item_reed_mat', label: 'Reed mat', quantity: 0 }
  ]
} as const;

export const somaPartyFits = (members: number) => Number.isInteger(members) && members >= 2 && members <= 4;
export const somaReady = (trip: RegionalExpedition, members: number) => trip.phase === 'preparing' &&
  resolveRegionalExpedition(trip.id) && somaPartyFits(members) && provisioned(somaPreparation, trip.cargo, members);

export function prepareSoma(previous?: ExpeditionRecord): RegionalExpedition | undefined {
  if (previous && previous.phase !== 'returned') {
    return regionalExpedition(previous) && previous.id === SOMA_EXPEDITION.id && previous.phase === 'preparing'
      ? previous : undefined;
  }
  return { kind: 'regional', id: SOMA_EXPEDITION.id, phase: 'preparing', cargo: {},
    revision: (previous?.revision ?? 0) + 1, issued: previous?.issued ?? false };
}

export function fillSomaSupplies(trip: RegionalExpedition, satchel: Satchel, members: number) {
  if (trip.phase !== 'preparing' || !resolveRegionalExpedition(trip.id) || !somaPartyFits(members)) return null;
  return loadEssentials(trip, satchel, somaPreparation, members);
}

export function issueSomaSupplies(trip: RegionalExpedition, satchel: Satchel, members: number) {
  if (trip.phase !== 'preparing' || !resolveRegionalExpedition(trip.id) || !somaPartyFits(members)) return null;
  return grantExpeditionSupplies(trip, satchel, requiredCargo(HARAPPA_WORKSHOP, members));
}

export function transferSomaSupplies(trip: RegionalExpedition, satchel: Satchel, id: string, amount: number) {
  if ((trip.phase !== 'preparing' && trip.phase !== 'arrived') || !resolveRegionalExpedition(trip.id) ||
      !somaPreparation.supplies.some(supply => supply.id === id)) return null;
  return moveExpeditionSupplies(trip, satchel, id, amount);
}

export function somaLeg(trip?: RegionalExpedition) {
  if (!trip || !resolveRegionalExpedition(trip.id) || trip.elapsed === undefined) return undefined;
  if (trip.phase === 'outbound') return { from: SOMA_EXPEDITION.origin, to: SOMA_EXPEDITION.destination, elapsed: trip.elapsed };
  if (trip.phase === 'returning') return { from: SOMA_EXPEDITION.destination, to: SOMA_EXPEDITION.origin, elapsed: trip.elapsed };
}

export function confirmSomaLeg(trip: RegionalExpedition, map: string, poi: string | null, members: number, elapsed: number) {
  if (!Number.isSafeInteger(elapsed) || elapsed <= 0 || !resolveRegionalExpedition(trip.id) || !somaPartyFits(members)) return;
  if (trip.phase === 'preparing' && map === SOMA_EXPEDITION.origin.map && poi === SOMA_EXPEDITION.origin.poi &&
      somaReady(trip, members)) return { ...trip, phase: 'outbound' as const, revision: trip.revision + 1, elapsed };
  if (trip.phase === 'arrived' && !trip.camp && map === SOMA_EXPEDITION.destination.map && poi === SOMA_EXPEDITION.destination.poi)
    return { ...trip, phase: 'returning' as const, revision: trip.revision + 1, elapsed };
}

export function cancelSomaLeg(trip: RegionalExpedition): RegionalExpedition {
  return trip.phase === 'outbound' || trip.phase === 'returning'
    ? { ...trip, phase: trip.phase === 'outbound' ? 'preparing' : 'arrived', elapsed: undefined, revision: trip.revision + 1 }
    : trip;
}

export function settleSoma(trip: RegionalExpedition, satchel: Satchel) {
  if (trip.phase === 'returned') return null;
  const refunded = refundExpeditionSupplies(trip.cargo, satchel);
  if (!refunded) return null;
  const next: RegionalExpedition = { ...trip, phase: 'returned', anchor: trip.phase === 'preparing' ? undefined : 'origin',
    cargo: {}, elapsed: undefined, foot: undefined, camp: undefined, revision: trip.revision + 1 };
  return { trip: next, satchel: refunded };
}

export function finishSomaLeg(trip: RegionalExpedition, arrival: { revision: number; map: string; poi: string }, satchel: Satchel) {
  const leg = somaLeg(trip);
  if (!leg || arrival.revision !== trip.revision || arrival.map !== leg.to.map || arrival.poi !== leg.to.poi) return;
  if (trip.phase === 'returning') {
    const settled = settleSoma(trip, satchel);
    return settled ? { ...settled, elapsed: leg.elapsed, incomplete: true } : undefined;
  }
  const next: RegionalExpedition = { ...trip, phase: 'arrived', elapsed: undefined, revision: trip.revision + 1 };
  return { trip: next, satchel, elapsed: leg.elapsed, incomplete: false };
}
