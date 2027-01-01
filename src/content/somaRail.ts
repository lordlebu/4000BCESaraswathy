import type { Journey } from '../save';
import { SOMA_EXPEDITION } from './expeditionDefinitions';
import { regionalExpedition, SOMA_ACCEPTED, SOMA_INCOMPLETE } from './somaExpedition';
import { canReturnWithSoma, SOMA_PERMISSION } from './somaFieldwork';
import { SOMA_FIELDWORK_RETURNED, somaVigilResume } from './somaVigilState';
import { railProgress } from './railway';
import { MERU_RAIL_SERVICE, type RailAnchor } from './railJourneyState';
import { authorized, railPlatform } from './interregional';

const { origin, destination } = SOMA_EXPEDITION;

// Called inside the verified passenger landing transaction. Rail owns elapsed
// time and the sole passage diary entry. No Base Camp visit is synthesized.
export function settleSomaRail(state: Journey, arrival: RailAnchor, dayMs: number) {
  const { railJourney: run, passage, activeExpedition: trip } = state;
  if (!run || !regionalExpedition(trip) || trip.id !== SOMA_EXPEDITION.id ||
      !state.flags?.includes(SOMA_ACCEPTED) || somaVigilResume(state.somaVigil) || run.serviceId !== MERU_RAIL_SERVICE ||
      !passage || passage.mode !== 'rail' || passage.phase !== 'active' || passage.id !== run.runId ||
      passage.started !== run.departure || passage.from !== state.fieldMapId || passage.from !== run.origin.map ||
      passage.to !== arrival.map || passage.landing !== railPlatform(arrival.map) || !authorized(passage)) return;
  const stop = railProgress(state, dayMs)?.current;
  if (stop?.event !== 'arrival' || stop.station.id !== arrival.id || stop.station.map !== arrival.map ||
      stop.station.poi !== arrival.poi || state.travelled <= run.departure) return;
  // Legacy preparation can arrive by ordinary rail. New journeys begin locally at Base Camp.
  if (arrival.map === destination.map && trip.phase === 'preparing') {
    return { activeExpedition: { ...trip, phase: 'arrived' as const, cargo: {}, revision: trip.revision + 1 } };
  }
  if (arrival.map !== origin.map || trip.phase !== 'arrived') return;
  const complete = state.flags.includes(SOMA_PERMISSION) &&
    canReturnWithSoma(state.progress, state.flags, state.satchel);
  return {
    activeExpedition: { ...trip, phase: 'returned' as const, anchor: 'origin' as const,
      foot: undefined, camp: undefined, cargo: {}, revision: trip.revision + 1 },
    flags: [...new Set([...state.flags, complete ? SOMA_FIELDWORK_RETURNED : SOMA_INCOMPLETE])]
  };
}
