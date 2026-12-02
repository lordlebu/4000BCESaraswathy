/** A free tile already reserved by the shaded courtyard in pre-range Twin Cities bakes. */
export const ARCHERY_POI = 'poi_harappa_archery_ground';
export const ARCHERY_ENTRANCE = { x: 19, y: 17 };

export const RANGE_GATES = {
  harappa: { map: 'field_map_twins', poi: ARCHERY_POI, region: 'region_saraswati_twin_valley' },
  lothal: { map: 'field_map_lothal', poi: 'poi_lothal_camp', region: 'region_saraswati_delta' },
  dwarka: { map: 'field_map_dwarka', poi: 'poi_caravan_camp', region: 'region_saraswati_delta' },
  narmada: { map: 'field_map_narmada', poi: 'poi_high_camp', region: 'region_narmada_plateau' },
  aravali: { map: 'field_map_aravali', poi: 'poi_nomad_ground', region: 'region_aravali' }
} as const;
export type RangeId = keyof typeof RANGE_GATES;

export function rangeGateForMap(map: string) {
  return Object.values(RANGE_GATES).find(gate => gate.map === map)?.poi;
}

export function rangeAtGate(map: string, poi: string | null | undefined): RangeId | undefined {
  return (Object.keys(RANGE_GATES) as RangeId[]).find(id => RANGE_GATES[id].map === map && RANGE_GATES[id].poi === poi);
}
