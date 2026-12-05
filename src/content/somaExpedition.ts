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
  cargo: Satchel;
  issued: boolean;
  elapsed?: number;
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
  return {
    kind: 'regional', id, phase, anchor,
    revision: Number.isSafeInteger(saved.revision) && saved.revision! >= 0 ? saved.revision! : 0,
    issued: saved.issued === true, cargo: phase === 'returned' ? {} : readExpeditionCargo(saved.cargo),
    elapsed: pending && phase !== 'recovery' ? elapsed : undefined
  };
}

export type SomaFog = Partial<Record<typeof SOMA_EXPEDITION.origin.map | typeof SOMA_EXPEDITION.destination.map, string[]>>;

export function somaResumePlace(trip?: ExpeditionRecord) {
  if (!regionalExpedition(trip)) return;
  if (trip.phase === 'arrived' || trip.phase === 'returning') return SOMA_EXPEDITION.destination;
  if (trip.phase === 'outbound' || trip.phase === 'recovery' || trip.anchor === 'origin') return SOMA_EXPEDITION.origin;
}

export const somaController = (character: string) => character === 'mithra' ? 'mithra' : 'varuna';
