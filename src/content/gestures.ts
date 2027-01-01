import type { Material } from './making';

// Illustrations retained for the art inventory.
export type Gesture = 'stoop' | 'stalk' | 'work' | 'fish' | 'rest';
export function gestureFor(
  material: Material,
  isAnimal: (speciesId: string) => boolean,
  isWater: (speciesId: string) => boolean = () => false
): Gesture {
  if (material.wonFrom.length === 0) return 'work';
  if (material.wonFrom.some(isWater)) return 'fish';
  return material.wonFrom.some(isAnimal) ? 'stalk' : 'stoop';
}
