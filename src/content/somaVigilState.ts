import { DAY_MS } from '../game/dayNight';
import type { DiaryEventEntry } from './diaryEvents';
import { SOMA_COLLECTED, SOMA_PERMISSION, SOMA_SPECIMEN } from './somaFieldwork';
import type { Satchel } from './satchel';

export const SOMA_ATELIER = { map: 'field_map_aravali', poi: 'poi_quiet_atelier' } as const;
export const SOMA_FIELDWORK_RETURNED = 'soma:fieldwork-returned';
export const SOMA_VIGIL_STARTED = 'soma:vigil-started';
export const SOMA_VIGIL_ENTRY = 'meru-soma-three-pressings';
export type SomaVigilStage = 'dawn' | 'noon' | 'dusk';
export interface SomaPressings {
  stage: SomaVigilStage;
  dawn: number;
  /** During a recovered vigil, dawn holds the unchanged journey clock. */
  recovered?: true;
}
export type SomaVigil = SomaPressings | { stage: 'recovery'; resume: 'dawn' | 'noon' };

export const somaVigilHours: Record<SomaVigilStage, number> = { dawn: 6, noon: 12, dusk: 18 };

export function somaVigilTime(vigil: SomaPressings, stage = vigil.stage): number {
  return vigil.recovered ? vigil.dawn : vigil.dawn + (somaVigilHours[stage] - somaVigilHours.dawn) * DAY_MS / 24;
}

export function readSomaVigil(value: unknown, travelled: number, flags: readonly string[],
  satchel: Satchel, diary: readonly DiaryEventEntry[]): SomaVigil | undefined {
  const raw = value && typeof value === 'object' ? value as { stage?: unknown; dawn?: unknown;
    recovered?: unknown; resume?: unknown } : {};
  const { stage, dawn, recovered } = raw;
  let pressing: SomaPressings | undefined;
  if ((stage === 'dawn' || stage === 'noon' || stage === 'dusk') && typeof dawn === 'number' && dawn >= 0) {
    if (recovered === true && Number.isFinite(dawn)) pressing = { stage, dawn, recovered };
    if (!recovered && Number.isSafeInteger(dawn) && Number.isSafeInteger(dawn + DAY_MS / 2)) pressing = { stage, dawn };
  }
  const at = pressing ? somaVigilTime(pressing) : undefined;
  if (diary.some(entry => entry.eventId === SOMA_VIGIL_ENTRY)) {
    return pressing?.stage === 'dusk' && at !== undefined && at <= travelled ? pressing : undefined;
  }
  // Older saves have no receipt. A successful fieldwork return and the missing one-use
  // specimen are the legacy evidence of consumption. A specimen still held can begin normally.
  if (!flags.includes(SOMA_VIGIL_STARTED) && (satchel[SOMA_SPECIMEN] ||
    ![SOMA_FIELDWORK_RETURNED, SOMA_PERMISSION, SOMA_COLLECTED].every(flag => flags.includes(flag)))) return;
  if (pressing && pressing.stage !== 'dusk' && at === travelled) return pressing;
  const resume = stage === 'noon' || stage === 'dusk' || raw.resume === 'noon' ? 'noon' : 'dawn';
  return { stage: 'recovery', resume };
}

export function somaVigilResume(vigil?: SomaVigil) {
  return vigil && vigil.stage !== 'dusk' ? SOMA_ATELIER : undefined;
}
