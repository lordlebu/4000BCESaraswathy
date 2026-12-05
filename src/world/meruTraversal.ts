import { band } from './classify';
import type { Tile } from './types';

export type MeruGrade = 'level' | 'slope' | 'ascent' | 'cliff';

/** Both directions use the same grade. The northern rim is open only along an existing trail. */
export function meruGrade(from: Tile, to: Tile): MeruGrade {
  const fromBand = band(from.elevation);
  const toBand = band(to.elevation);
  if (fromBand === toBand) return 'level';
  if (from.road && to.road) return 'ascent';
  return Math.max(fromBand, toBand) === 2 ? 'cliff' : 'slope';
}

export const meruEdgeAllowed = (from: Tile, to: Tile): boolean => meruGrade(from, to) !== 'cliff';
