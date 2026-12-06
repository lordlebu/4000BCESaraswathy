import type { Point } from '../world/types';

export const somaOrders = ['follow', 'hold', 'regroup', 'withdraw'] as const;
export type SomaOrder = typeof somaOrders[number];
export type SomaController = 'varuna' | 'mithra';

export interface SomaFootState {
  controller: SomaController;
  at: Point;
  companions: { id: string; at: Point; order: SomaOrder }[];
}

export type SomaFootCommand =
  | { type: 'control'; actor: SomaController }
  | { type: 'order'; recipient: { type: 'all' } | { type: 'individual'; actorId: string }; order: SomaOrder }
  | { type: 'recover' };

export interface SomaFootView {
  state: SomaFootState;
  separated: string[];
  regrouped: boolean;
  recovery?: true;
  campSite?: string;
  campDuties?: Record<string, string>;
}

export function readSomaFoot(value: unknown): SomaFootState | undefined {
  if (!value || typeof value !== 'object') return;
  const saved = value as Partial<SomaFootState>;
  const point = (p?: Point) => p && Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y);
  const { controller, at, companions } = saved;
  if ((controller !== 'varuna' && controller !== 'mithra') || !point(at) || !Array.isArray(companions) ||
      !companions.length || companions.length > 3 || companions.some(row => !row || typeof row.id !== 'string' ||
      !point(row.at) || !somaOrders.includes(row.order))) return;
  if (new Set(companions.map(row => row.id)).size !== companions.length || companions.some(row => row.id === controller)) return;
  return { controller, at: at!, companions };
}
