import type { Journey } from '../save';
import { partyMembers } from './expeditionParty';
import { SOMA_EXPEDITION } from './expeditionDefinitions';
import { regionalExpedition, SOMA_ACCEPTED } from './somaExpedition';
import { canReturnWithSoma, SOMA_PERMISSION } from './somaFieldwork';
import { SOMA_FIELDWORK_RETURNED, somaVigilResume } from './somaVigilState';
import { settleSoma, somaReady, somaPartyFits } from './somaTransactions';
import { railProgress } from './railway';
import { MERU_RAIL_SERVICE, type RailAnchor } from './railJourneyState';
import { authorized, railPlatform } from './interregional';

type State = Pick<Journey, 'activeExpedition' | 'expeditionParty' | 'progress' | 'satchel' | 'flags' | 'somaVigil'>;
const { origin, destination } = SOMA_EXPEDITION;

// Use the existing expedition reference as a revision-bound booking. Old passenger
// runs carrying only the expedition ID never acquire credit on reload.
export function somaRailTicket(state: State, from: string, to: string, regrouped: boolean) {
  const { activeExpedition: trip, expeditionParty: party, flags = [] } = state;
  if (!regionalExpedition(trip) || trip.id !== SOMA_EXPEDITION.id || !party || trip.camp || trip.card ||
      !flags.includes(SOMA_ACCEPTED) || somaVigilResume(state.somaVigil)) return;
  const members = partyMembers(party);
  if (!somaPartyFits(members.length)) return;
  if (trip.phase === 'preparing') {
    if (from !== origin.map || to !== destination.map || !somaReady(trip, members.length)) return;
  } else {
    const foot = trip.foot;
    if (trip.phase !== 'arrived' || from !== destination.map || to !== origin.map ||
        !regrouped || !foot || trip.footNeedsRecovery || !flags.includes(SOMA_PERMISSION) ||
        !canReturnWithSoma(state.progress, flags, state.satchel) || !settleSoma(trip, state.satchel)) return;
    const present = new Set([foot.controller, ...foot.companions.map(member => member.id)]);
    if (present.size !== members.length || members.some(member => !present.has(member.id))) return;
  }
  return [trip.id, trip.phase, trip.revision].join('/');
}

// Called inside the verified passenger landing transaction. Rail owns elapsed
// time and the sole passage diary entry. No Base Camp visit is synthesized.
export function settleSomaRail(state: Journey, arrival: RailAnchor, dayMs: number) {
  const { railJourney: run, passage, activeExpedition: trip, expeditionParty: party } = state;
  if (!run || !regionalExpedition(trip) || !party || run.serviceId !== MERU_RAIL_SERVICE ||
      !passage || passage.mode !== 'rail' || passage.phase !== 'active' || passage.id !== run.runId ||
      passage.started !== run.departure || passage.from !== state.fieldMapId || passage.from !== run.origin.map ||
      passage.to !== arrival.map || passage.landing !== railPlatform(arrival.map) || !authorized(passage)) return;
  const stop = railProgress(state, dayMs)?.current;
  if (stop?.event !== 'arrival' || stop.station.id !== arrival.id || stop.station.map !== arrival.map ||
      stop.station.poi !== arrival.poi || state.travelled <= run.departure) return;
  // The explicit ticket attests to regrouping at boarding. The saved roster,
  // expedition revision, cargo and fieldwork must still agree at the stop.
  const ticket = somaRailTicket(state, passage.from, passage.to, true);
  if (!ticket || ticket !== run.expeditionId ||
      run.direction !== (trip.phase === 'preparing' ? 'outbound' : 'returning')) return;
  const manifest = run.manifest.filter(p => p.role === 'party');
  const members = partyMembers(party);
  if (manifest.length !== members.length || members.some(({ id }) => !manifest.some(p =>
    p.id === id && p.boardAt === run.origin.id && p.destination === arrival.id))) return;
  if (trip.phase === 'preparing') {
    return { activeExpedition: { ...trip, phase: 'arrived' as const, revision: trip.revision + 1 } };
  }
  const result = settleSoma(trip, state.satchel);
  if (!result) return;
  return { activeExpedition: result.trip, satchel: result.satchel,
    flags: [...new Set([...(state.flags ?? []), SOMA_FIELDWORK_RETURNED])] };
}
