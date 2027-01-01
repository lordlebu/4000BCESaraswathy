import { metSpecies } from './species';
import type { Progress } from '../journey';
import { add, count, type Satchel } from './satchel';
import { MERU_MAP } from './meru';

export const SOMA_SPECIMEN = 'material_soma_stalk';
export const SOMA_PERMISSION = 'soma:specimen-permitted';
export const SOMA_COLLECTED = 'soma:specimen-collected';
export const somaHabitatNotes = {
  poi_meru_west_habitat: 'discovery_meru_western_stalks',
  poi_meru_east_habitat: 'discovery_meru_eastern_stalks'
} as const;

export function protectedSomaHabitat(map: string, poi?: string | null): poi is keyof typeof somaHabitatNotes {
  const soma = metSpecies('soma');
  const restriction = soma && 'growthForm' in soma ? soma.encounterSites : undefined;
  return soma?.placement === 'encounter' && map === MERU_MAP && restriction?.fieldMap === map &&
    Boolean(poi && Object.hasOwn(somaHabitatNotes, poi) && restriction.pointsOfInterest.includes(poi));
}

export function somaFieldwork(progress: Progress, flags: readonly string[]) {
  const visited = (id: string) => (progress.rungs[id] ?? -1) >= 0;
  return {
    west: visited(somaHabitatNotes.poi_meru_west_habitat),
    east: visited(somaHabitatNotes.poi_meru_east_habitat),
    permitted: flags.includes(SOMA_PERMISSION),
    collected: flags.includes(SOMA_COLLECTED)
  };
}

export function canReturnWithSoma(progress: Progress, flags: readonly string[], satchel: Satchel) {
  const work = somaFieldwork(progress, flags);
  return work.west && work.east && work.permitted && work.collected && count(satchel, SOMA_SPECIMEN) > 0;
}

export function collectSomaSample(map: string, poi: string | null, progress: Progress,
  flags: readonly string[], satchel: Satchel) {
  const work = somaFieldwork(progress, flags);
  if (!protectedSomaHabitat(map, poi) || !work.west || !work.east || !work.permitted || work.collected ||
      count(satchel, SOMA_SPECIMEN) > 0 || !Number.isSafeInteger(count(satchel, SOMA_SPECIMEN) + 1)) return;
  return { satchel: add(satchel, SOMA_SPECIMEN), flags: [...flags, SOMA_COLLECTED] };
}
