import type { CampHistory, CampState } from './expeditionCamp';
import { readSomaCamp } from './somaCamp';
import { readSomaFoot, type SomaController, type SomaFootState } from './somaFoot';
import { readActiveExpedition, readExpeditionCargo, type ActiveExpedition } from './expedition';
import { SOMA_EXPEDITION } from './expeditionDefinitions';
import type { Satchel } from './satchel';

export const SOMA_ACCEPTED = 'soma:invitation-accepted';
export const SOMA_INCOMPLETE = 'soma:returned-incomplete';
const phases = ['preparing', 'outbound', 'arrived', 'returning', 'returned', 'recovery'] as const;

export interface RegionalExpedition {
  kind: 'regional';
  id: string;
  phase: typeof phases[number];
  revision: number;
  /** The leg owns its supplies and revision. A card cannot advance the expedition. */
  card?: 'departure' | 'active' | 'arrival';
  cargo: Satchel;
  issued: boolean;
  elapsed?: number;
  foot?: SomaFootState;
  footNeedsRecovery?: true;
  camp?: CampState;
  campHistory?: CampHistory;
  anchor?: 'origin' | 'destination';
}

export type ExpeditionRecord = ActiveExpedition | RegionalExpedition;

export const regionalExpedition = (trip?: ExpeditionRecord): trip is RegionalExpedition => trip?.kind === 'regional';
export const vehicleExpedition = (trip?: ExpeditionRecord) => regionalExpedition(trip) ? undefined : trip;

export function resolveRegionalExpedition(id: string) {
  return id === SOMA_EXPEDITION.id ? SOMA_EXPEDITION : undefined;
}

export function readExpeditionRecord(value: unknown): ExpeditionRecord | undefined {
  if (!value || typeof value !== 'object') return;
  const saved = value as Partial<RegionalExpedition>;
  if (saved.kind !== 'regional') return readActiveExpedition(value);
  const id = typeof saved.id === 'string' ? saved.id : '';
  const elapsed = Number.isSafeInteger(saved.elapsed) && saved.elapsed! > 0 ? saved.elapsed : undefined;
  const valid = resolveRegionalExpedition(id) && saved.phase && phases.includes(saved.phase);
  const pending = saved.phase === 'outbound' || saved.phase === 'returning';
  const phase = valid && (!pending || elapsed !== undefined) ? saved.phase! : 'recovery';
  const anchor = saved.anchor === 'origin' && phase === 'returned' ? 'origin' : undefined;
  const walking = phase === 'arrived' || phase === 'returning';
  const foot = walking ? readSomaFoot(saved.foot) : undefined;
  return {
    kind: 'regional', id, phase, anchor,
    card: pending && phase !== 'recovery' && (saved.card === 'departure' || saved.card === 'active')
      ? saved.card : saved.card === 'arrival' && (phase === 'arrived' || anchor === 'origin') ? 'arrival' : undefined,
    foot,
    footNeedsRecovery: walking && (saved.footNeedsRecovery === true || saved.foot != null && !foot) ? true : undefined,
    camp: phase === 'arrived' ? readSomaCamp(saved.camp) : undefined,
    campHistory: saved.campHistory && { pitched: saved.campHistory.pitched === true, ate: saved.campHistory.ate === true,
      rested: saved.campHistory.rested === true },
    revision: Number.isSafeInteger(saved.revision) && saved.revision! >= 0 ? saved.revision! : 0,
    issued: saved.issued === true, cargo: phase === 'returned' ? {} : readExpeditionCargo(saved.cargo),
    elapsed: pending && phase !== 'recovery' ? elapsed : undefined
  };
}

export type SomaFog = Partial<Record<typeof SOMA_EXPEDITION.origin.map | typeof SOMA_EXPEDITION.destination.map | 'field_map_narmada', string[]>>;

export function somaResumePlace(trip?: ExpeditionRecord) {
  if (!regionalExpedition(trip)) return;
  if (trip.phase === 'arrived' || trip.phase === 'returning') return SOMA_EXPEDITION.destination;
  if (trip.phase === 'outbound' || trip.phase === 'recovery' || trip.anchor === 'origin') return SOMA_EXPEDITION.origin;
}

export const somaController = (character: string): SomaController => character === 'mithra' ? 'mithra' : 'varuna';
