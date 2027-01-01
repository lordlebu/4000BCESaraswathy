import { describe, expect, it } from 'vitest';
import { crosses, opensUp, forBiome } from '../src/content/vehicles';
import { biomes } from '../src/content/species';
describe('vehicles', () => {
  it('cross ground that walking cannot', () => {
    const walkable = new Set(biomes.filter((b) => b.walkable).map((b) => b.id));
    expect(walkable.has('sea')).toBe(false);
    expect(crosses('vehicle_coastal_dhow', 'sea')).toBe(true);
    expect(opensUp('vehicle_coastal_dhow', walkable)).toContain('sea');
    expect(forBiome('sea').length).toBeGreaterThan(0);
  });

});
