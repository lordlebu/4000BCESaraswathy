import { yieldsAt } from '../src/content/gathering';
import { gestureFor } from '../src/content/gestures';
import { fieldMaps } from '../src/content/places';
import { isAnimal, isWaterSpecies } from '../src/content/species';
import { buildFieldMap } from '../src/world/fieldMap';

export function gatheringArtRequests() {
  return fieldMaps.flatMap(map => {
    const { world } = buildFieldMap(map);
    const requests = new Map<string, { ground: string; material: ReturnType<typeof yieldsAt>[number] }>();
    world.tiles.forEach((row, y) => row.forEach((tile, x) => {
      // A later resource becomes the first offer when the preceding nodes are depleted.
      for (const material of yieldsAt(world.seed, { x, y }, tile.biome)) {
        const slot = `${tile.biome}:${material.id}`;
        if (!requests.has(slot)) requests.set(slot, { ground: tile.biome, material });
      }
    }));
    return [...requests.values()].map(({ ground, material }) => ({
      map: map.id, ground, material, gesture: gestureFor(material, isAnimal, isWaterSpecies)
    }));
  });
}
