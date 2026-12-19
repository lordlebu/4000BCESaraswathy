import type { Tile, World } from './types';

// A seed can be shared across maps. Only the confirmed field map identifies
// the dry basin. Reapply on restore rather than introducing a saved tile flag.
export const BASIN = 'field_map_dwarka';
export function habitatFor(map: string): Tile['habitat'] {
  return map === BASIN ? 'dry-basin' : map === 'field_map_lothal' ? 'delta' : undefined;
}

export function applyHabitat(world: World, map: string) {
  const habitat = habitatFor(map);
  if (habitat) for (const row of world.tiles) for (const tile of row) tile.habitat = habitat;
}
