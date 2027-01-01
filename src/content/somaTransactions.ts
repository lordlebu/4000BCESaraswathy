import { SOMA_EXPEDITION } from './expeditionDefinitions';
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
    if (trip.phase === 'preparing') return 'Take the train to Meru Foothills.';
    if (trip.phase === 'returned' && flags.includes(SOMA_FIELDWORK_RETURNED) &&
        !journey.diaryEvents?.some(entry => entry.eventId === SOMA_VIGIL_ENTRY)) return 'Take the field notes to Ila at The Quiet Atelier.';
    if (trip.phase === 'arrived') return 'Return to Meru to resume fieldwork.';
  }
  if (station !== 'station_meru_foothills') return;
  if (trip.phase === 'preparing') return 'Visit Base Camp to begin fieldwork.';
  if (trip.phase !== 'arrived') return;
  if (trip.camp) return 'Resume camp before continuing fieldwork.';
  if (canReturnWithSoma(journey.progress, flags, journey.satchel)) return 'Take the train to The Rail-Head to report to Ila.';
  const work = somaFieldwork(journey.progress, flags);
  if (!work.west || !work.east) return 'Resume the foothill observations. Record both habitats before collecting a specimen.';
  return work.permitted ? 'Check your field notes before taking a single specimen.' : 'Seek permission before taking a specimen.';
}

export function prepareSoma(previous?: ExpeditionRecord): RegionalExpedition | undefined {
  if (previous && previous.phase !== 'returned') {
    return regionalExpedition(previous) && previous.id === SOMA_EXPEDITION.id && previous.phase === 'preparing'
      ? previous : undefined;
  }
  return { kind: 'regional', id: SOMA_EXPEDITION.id, phase: 'preparing', cargo: {},
    revision: (previous?.revision ?? 0) + 1, issued: previous?.issued ?? false };
}
export function somaLeg(trip?: RegionalExpedition) {
  if (!trip || !resolveRegionalExpedition(trip.id) || trip.elapsed === undefined) return undefined;
  if (trip.phase === 'outbound') return { from: SOMA_EXPEDITION.origin, to: SOMA_EXPEDITION.destination, elapsed: trip.elapsed };
  if (trip.phase === 'returning') return { from: SOMA_EXPEDITION.destination, to: SOMA_EXPEDITION.origin, elapsed: trip.elapsed };
}

export function cancelSomaLeg(trip: RegionalExpedition): RegionalExpedition {
  return trip.phase === 'outbound' || trip.phase === 'returning'
    ? { ...trip, phase: trip.phase === 'outbound' ? 'preparing' : 'arrived', elapsed: undefined, revision: trip.revision + 1 }
    : trip;
}

export function settleSoma(trip: RegionalExpedition, satchel: Satchel) {
  if (trip.phase === 'returned') return null;
  const next: RegionalExpedition = { ...trip, phase: 'returned', anchor: trip.phase === 'preparing' ? undefined : 'origin',
    cargo: {}, elapsed: undefined, foot: undefined, camp: undefined, revision: trip.revision + 1 };
  return { trip: next, satchel };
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
