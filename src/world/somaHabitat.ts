import { protectedSomaHabitat } from '../content/somaFieldwork';
import type { FieldMapWorld } from './fieldMap';
import { tileHash } from './rng';

/** One authored patch per protected site. Its footprint is local scenery and never stamps a tile. */
export function somaPatches(built: FieldMapWorld) {
  return built.placed.flatMap(({ poi, at }) => {
    if (!protectedSomaHabitat(built.fieldMap.id, poi.id)) return [];
    const edge = tileHash(built.world.seed, at.x, at.y, 'soma-protected-patch') % 2 ? .24 : .76;
    return [{ poiId: poi.id, approach: at, x: at.x + edge, y: at.y + .26 }];
  });
}
