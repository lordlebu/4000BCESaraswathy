import type { Progress } from '../journey';
import type { DiaryEventEntry } from './diaryEvents';
import { canReturnWithSoma, SOMA_PERMISSION, SOMA_SPECIMEN } from './somaFieldwork';
import { remove, type Satchel } from './satchel';

import { SOMA_ATELIER, somaVigilHours, type SomaVigil } from './somaVigilState';

export const SOMA_FIELDWORK_RETURNED = 'soma:fieldwork-returned';
export const SOMA_VIGIL_ENTRY = 'meru-soma-three-pressings';

export function mayBeginSomaVigil(vigil: SomaVigil | undefined, progress: Progress,
  flags: readonly string[], satchel: Satchel, diary: readonly DiaryEventEntry[]) {
  return !vigil && flags.includes(SOMA_FIELDWORK_RETURNED) && flags.includes(SOMA_PERMISSION) &&
    canReturnWithSoma(progress, flags, satchel) && !diary.some(entry => entry.eventId === SOMA_VIGIL_ENTRY);
}

export function beginSomaVigil(vigil: SomaVigil | undefined, progress: Progress, flags: readonly string[],
  satchel: Satchel, diary: readonly DiaryEventEntry[], travelled: number, dawn: number) {
  if (!mayBeginSomaVigil(vigil, progress, flags, satchel, diary) || !Number.isSafeInteger(dawn) || dawn < travelled) return;
  return { vigil: { stage: 'dawn', dawn } satisfies SomaVigil, satchel: remove(satchel, SOMA_SPECIMEN), travelled: dawn };
}

export function advanceSomaVigil(vigil: SomaVigil | undefined, next: 'noon' | 'dusk',
  travelled: number, dayMs: number, diary: readonly DiaryEventEntry[]) {
  if (!vigil || vigil.stage !== (next === 'noon' ? 'dawn' : 'noon')) return;
  const at = vigil.dawn + (somaVigilHours[next] - somaVigilHours.dawn) * dayMs / 24;
  if (!Number.isSafeInteger(at) || at < travelled) return;
  const updated = { vigil: { ...vigil, stage: next }, travelled: at, diary };
  if (next === 'noon' || diary.some(entry => entry.eventId === SOMA_VIGIL_ENTRY)) return updated;
  const entry: DiaryEventEntry = {
    id: SOMA_VIGIL_ENTRY, eventId: SOMA_VIGIL_ENTRY, origin: 'woven', title: 'The Three Pressings',
    prose: 'We brought Ila notes from Meru’s western shelf and eastern shade, and the one stalk we had leave to take.',
    choiceId: 'kept-vigil', choiceLabel: 'Kept the vigil',
    outcome: 'At the Quiet Atelier we kept watch over the trays through dawn, noon and dusk. We left our field notes beside the day’s observations for Guyuk.',
    day: Math.floor(at / dayMs), fieldMapId: SOMA_ATELIER.map, poiId: SOMA_ATELIER.poi, art: null
  };
  return { ...updated, diary: [...diary, entry] };
}
