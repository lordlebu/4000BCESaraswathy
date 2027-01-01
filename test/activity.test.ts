import { describe, expect, it } from 'vitest';
import {
  gestureFor,
} from '../src/content/gestures';
import type { Material } from '../src/content/making';

const material = (over: Partial<Material> = {}): Material =>
  ({
    id: 'material_test',
    name: 'Reed fibre',
    classes: ['fibre'],
    foundIn: ['wetlands'],
    rarity: 'common',
    renews: 'fast',
    wonFrom: ['river-reed'],
    description: 'A test material.',
    ...over
  }) as Material;

const isAnimal = (id: string) => id.startsWith('beast-') || id.startsWith('fish-');
const isWater = (id: string) => id.startsWith('fish-');
describe('which gesture a material asks for', () => {
  it('reads won_from and nothing else', () => {
    expect(gestureFor(material({ wonFrom: ['river-reed'] }), isAnimal, isWater)).toBe('stoop');
    expect(gestureFor(material({ wonFrom: ['beast-manta'] }), isAnimal, isWater)).toBe('stalk');
    expect(gestureFor(material({ wonFrom: [] }), isAnimal, isWater)).toBe('work');
  });

  /**
   * **Class is deliberately not consulted, and this is the guard for that.**
   *
   * Keying on class looks richer -- `bone` and `hide` obviously mean an animal -- but it
   * disagrees with `won_from` on real canon entities, and `won_from` is the field the lint
   * checks. A bone with no living source is something you dig out of the ground, and that is
   * the honest answer rather than an awkward case.
   */
  it('does not let a class overrule an absent source', () => {
    const fossilBone = material({ classes: ['bone'], wonFrom: [] });
    expect(gestureFor(fossilBone, isAnimal)).toBe('work');

    const plantOil = material({ classes: ['oil'], wonFrom: ['sesame'] });
    expect(gestureFor(plantOil, isAnimal)).toBe('stoop');
  });

  it('stalks anything with an animal among its sources', () => {
    const both = material({ wonFrom: ['river-reed', 'beast-manta'] });
    expect(gestureFor(both, isAnimal, isWater)).toBe('stalk');
  });

  /**
   * **Water is tested before animal, and this is the guard for the order.**
   *
   * Everything fished is also an animal, so testing the broader predicate first makes `fish`
   * unreachable -- and it would fail silently, as a sawfish stalked across a riverbed.
   */
  it('fishes for a water species rather than stalking it', () => {
    expect(gestureFor(material({ wonFrom: ['fish-sawfish'] }), isAnimal, isWater)).toBe('fish');
  });

  /** An older caller that knows nothing about water still gets the behaviour it always had. */
  it('falls back to stalking when no water predicate is given', () => {
    expect(gestureFor(material({ wonFrom: ['fish-sawfish'] }), isAnimal)).toBe('stalk');
  });
});
