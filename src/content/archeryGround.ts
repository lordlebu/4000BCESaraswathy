/** A free tile already reserved by the shaded courtyard in pre-range Twin Cities bakes. */
export const ARCHERY_POI = 'poi_harappa_archery_ground';
export const ARCHERY_ENTRANCE = { x: 19, y: 17 };

export const RANGE_GATES = {
  harappa: { map: 'field_map_twins', poi: ARCHERY_POI },
  lothal: { map: 'field_map_lothal', poi: 'poi_lothal_camp' }
} as const;
export type RangeId = keyof typeof RANGE_GATES;

export function rangeGateForMap(map: string) {
  return Object.values(RANGE_GATES).find(gate => gate.map === map)?.poi;
}

export function rangeAtGate(map: string, poi: string | null | undefined): RangeId | undefined {
  return (Object.keys(RANGE_GATES) as RangeId[]).find(id => RANGE_GATES[id].map === map && RANGE_GATES[id].poi === poi);
}
