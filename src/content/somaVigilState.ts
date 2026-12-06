export const SOMA_ATELIER = { map: 'field_map_aravali', poi: 'poi_quiet_atelier' } as const;
export type SomaVigilStage = 'dawn' | 'noon' | 'dusk';
export interface SomaVigil {
  stage: SomaVigilStage;
  dawn: number;
}

export function readSomaVigil(value: unknown): SomaVigil | undefined {
  if (!value || typeof value !== 'object') return;
  const { stage, dawn } = value as SomaVigil;
  if ((stage === 'dawn' || stage === 'noon' || stage === 'dusk') && Number.isSafeInteger(dawn) && dawn >= 0) {
    return { stage, dawn };
  }
}

export function somaVigilResume(vigil?: SomaVigil) {
  return vigil && vigil.stage !== 'dusk' ? SOMA_ATELIER : undefined;
}

export const somaVigilHours: Record<SomaVigilStage, number> = { dawn: 6, noon: 12, dusk: 18 };
