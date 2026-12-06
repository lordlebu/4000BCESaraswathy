import type { Progress } from '../journey';
import { DAY_MS } from '../game/dayNight';
import type { DiaryEventEntry } from './diaryEvents';
import { canReturnWithSoma, SOMA_PERMISSION, SOMA_SPECIMEN } from './somaFieldwork';
import { remove, type Satchel } from './satchel';

import { SOMA_ATELIER, SOMA_FIELDWORK_RETURNED, SOMA_VIGIL_ENTRY, SOMA_VIGIL_STARTED,
  somaVigilTime, type SomaPressings, type SomaVigil } from './somaVigilState';

export function mayBeginSomaVigil(vigil: SomaVigil | undefined, progress: Progress,
  flags: readonly string[], satchel: Satchel, diary: readonly DiaryEventEntry[]) {
  return !vigil && !flags.includes(SOMA_VIGIL_STARTED) && flags.includes(SOMA_FIELDWORK_RETURNED) && flags.includes(SOMA_PERMISSION) &&
    canReturnWithSoma(progress, flags, satchel) && !diary.some(entry => entry.eventId === SOMA_VIGIL_ENTRY);
}

export function beginSomaVigil(vigil: SomaVigil | undefined, progress: Progress, flags: readonly string[],
  satchel: Satchel, diary: readonly DiaryEventEntry[], travelled: number, dawn: number) {
  if (!mayBeginSomaVigil(vigil, progress, flags, satchel, diary) || !Number.isSafeInteger(dawn) ||
      !Number.isSafeInteger(dawn + DAY_MS / 2) || dawn < travelled) return;
  return { vigil: { stage: 'dawn', dawn } satisfies SomaPressings, satchel: remove(satchel, SOMA_SPECIMEN),
    flags: [...flags, SOMA_VIGIL_STARTED], travelled: dawn };
}

export function recoverSomaVigil(vigil: SomaVigil | undefined, travelled: number): SomaPressings | undefined {
  if (vigil?.stage === 'recovery') return { stage: vigil.resume, dawn: travelled, recovered: true };
}

export function advanceSomaVigil(vigil: SomaVigil | undefined, next: 'noon' | 'dusk',
  travelled: number, diary: readonly DiaryEventEntry[]) {
  if (!vigil || vigil.stage !== (next === 'noon' ? 'dawn' : 'noon') || somaVigilTime(vigil) !== travelled ||
    diary.some(entry => entry.eventId === SOMA_VIGIL_ENTRY)) return;
  const at = somaVigilTime(vigil, next);
  const updated = { vigil: { ...vigil, stage: next }, travelled: at, diary };
  if (next === 'noon') return updated;
  const entry: DiaryEventEntry = {
    id: SOMA_VIGIL_ENTRY, eventId: SOMA_VIGIL_ENTRY, origin: 'woven', title: 'The Three Pressings',
    prose: 'We brought Ila notes from Meru’s western shelf and eastern shade, and the one stalk we had leave to take.',
    choiceId: 'kept-vigil', choiceLabel: 'Kept the vigil',
    outcome: 'At the Quiet Atelier we kept watch over the trays through dawn, noon and dusk. We left our field notes beside the day’s observations for Guyuk.',
    day: Math.floor(at / DAY_MS), fieldMapId: SOMA_ATELIER.map, poiId: SOMA_ATELIER.poi, art: null
  };
  return { ...updated, diary: [...diary, entry] };
}
