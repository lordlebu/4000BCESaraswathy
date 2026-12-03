import type { GroundPoint } from './archeryLayout';

export const ENCOUNTER_TICK = 1 / 60;
export const separation = (from: GroundPoint, to: GroundPoint) => Math.hypot(to.x - from.x, to.d - from.d);

export function limitedGroundStep(vector: GroundPoint, limit: number): GroundPoint {
  const divisor = Math.max(1, Math.hypot(vector.x, vector.d) / limit);
  return { x: vector.x / divisor, d: vector.d / divisor };
}

export type ExpeditionRecipient = { type: 'all' } | { type: 'individual'; actorId: string };

export function acceptsRecipient(recipient: ExpeditionRecipient, id: string, controlled: string | null) {
  return id !== controlled && (recipient.type === 'all' || recipient.actorId === id);
}
