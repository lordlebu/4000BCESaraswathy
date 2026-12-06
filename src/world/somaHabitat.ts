import { protectedSomaHabitat } from '../content/somaFieldwork';
import { MERU_MAP } from '../content/meru';
import type { FieldMapWorld } from './fieldMap';

/** One authored patch per protected site. Its footprint is local scenery and never stamps a tile. */
export function somaPatches(built: FieldMapWorld) {
  if (built.fieldMap.id !== MERU_MAP) return [];
  return built.placed.flatMap(({ poi, at }) => {
    if (!protectedSomaHabitat(built.fieldMap.id, poi.id)) return [];
    // Keep the plant clear of the traveller on the approach tile and the rocks on the eastern side.
    const verge = poi.id === 'poi_meru_west_habitat' ? 1.26 : -.26;
    return [{ poiId: poi.id, approach: at, x: at.x + verge, y: at.y + .67 }];
  });
}
