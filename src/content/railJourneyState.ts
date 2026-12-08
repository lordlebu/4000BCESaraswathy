export const MERU_RAIL_SERVICE = 'rail_service_aravali_meru';
export const MERU_COACH_A = 'meru-coach-a';
export const MERU_COACH_B = 'meru-coach-b';
export type MeruCoachId = typeof MERU_COACH_A | typeof MERU_COACH_B;

export interface RailInteriorPosition {
  runId: string;
  coachId: MeruCoachId;
  at: { x: number; y: number };
}

export interface RailAnchor {
  id: string;
  map: string;
  poi: string;
}

export type RailDirection = 'outbound' | 'returning';
export interface RailPassenger {
  id: string;
  role: 'party' | 'passenger' | 'hawker' | 'vendor';
  boardAt: string;
  destination: string;
}

export interface RailPassengerAssignment extends RailPassenger {
  coachId: string;
  place?: number;
}

/** Only committed stops and passenger assignments cross the save boundary. */
export interface RailJourney {
  serviceId: string;
  serviceVersion: number;
  runId: string;
  direction: RailDirection;
  checkpoint: number;
  departure: number;
  origin: RailAnchor;
  lastStop: RailAnchor;
  manifest: readonly RailPassengerAssignment[];
  expeditionId?: string;
  /** Omitted before the first exchange. Damaged receipts disable sales for this run. */
  vendorSales?: Record<string, number> | null;
  onPlatform?: true;
  needsRecovery?: true;
}

const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const whole = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const object = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

export function readRailInteriorPosition(value: unknown, runId: string | undefined): RailInteriorPosition | undefined {
  const raw = object(value);
  const at = object(raw?.at);
  if (!raw || !runId || raw.runId !== runId || !at || !whole(at.x) || !whole(at.y) ||
    (raw.coachId !== MERU_COACH_A && raw.coachId !== MERU_COACH_B)) return;
  return { runId, coachId: raw.coachId, at: { x: at.x, y: at.y } };
}

function anchor(value: unknown): RailAnchor | undefined {
  const raw = object(value);
  if (raw && text(raw.id) && text(raw.map) && text(raw.poi)) return { id: raw.id, map: raw.map, poi: raw.poi };
}

function passenger(value: unknown): RailPassengerAssignment | undefined {
  const raw = object(value);
  if (!raw || !text(raw.id) || !text(raw.boardAt) || !text(raw.destination) || !text(raw.coachId)) return;
  const { role } = raw;
  if (role === 'party' || role === 'passenger' || role === 'hawker' || role === 'vendor') {
    return { id: raw.id, role, boardAt: raw.boardAt, destination: raw.destination, coachId: raw.coachId, place: raw.place === undefined ? undefined : whole(raw.place) ? raw.place : -1 };
  }
}

/** The lazy service rules verify routes and clocks before resuming. Keep safe anchors on corruption. */
export function readRailJourney(value: unknown): RailJourney | undefined {
  const raw = object(value);
  if (!raw || !text(raw.runId) || !text(raw.serviceId)) return;
  const savedOrigin = anchor(raw.origin);
  const savedLastStop = anchor(raw.lastStop);
  const origin = savedOrigin ?? savedLastStop;
  if (!origin) return;
  const manifest = Array.isArray(raw.manifest) ? raw.manifest.flatMap(entry => passenger(entry) ?? []) : [];
  const sales = object(raw.vendorSales);
  const vendorSales = raw.vendorSales === undefined ? undefined :
    sales && Object.values(sales).every(whole) ? sales as Record<string, number> : null;
  const needsRecovery = raw.needsRecovery === true || !savedOrigin || !savedLastStop ||
    (raw.direction !== 'outbound' && raw.direction !== 'returning') || !whole(raw.serviceVersion) ||
    !whole(raw.checkpoint) || !whole(raw.departure) || !Array.isArray(raw.manifest) || manifest.length !== raw.manifest.length;
  return {
    serviceId: raw.serviceId, runId: raw.runId, serviceVersion: whole(raw.serviceVersion) ? raw.serviceVersion : 0,
    direction: raw.direction === 'returning' ? 'returning' : 'outbound', checkpoint: whole(raw.checkpoint) ? raw.checkpoint : 0,
    departure: whole(raw.departure) ? raw.departure : 0, origin, lastStop: savedLastStop ?? origin, manifest,
    vendorSales, onPlatform: raw.onPlatform === true ? true : undefined,
    expeditionId: text(raw.expeditionId) ? raw.expeditionId : undefined, needsRecovery: needsRecovery ? true : undefined
  };
}
