import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../src/journey';
import { canReturnWithSoma, collectSomaSample, protectedSomaHabitat, SOMA_COLLECTED, SOMA_PERMISSION, SOMA_SPECIMEN } from '../src/content/somaFieldwork';
import { floraIn } from '../src/content/species';
import { fieldMap } from '../src/content/places';
import { MERU_MAP } from '../src/content/meru';
import { worldFor } from '../src/world/bake';
import { somaPatches } from '../src/world/somaHabitat';

const west = 'poi_meru_west_habitat', east = 'poi_meru_east_habitat';
const progress = { ...emptyProgress(), rungs: { discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 } };

describe('protected Soma specimen', () => {
  it('places a stable patch at each canon habitat and excludes ambient spawning', () => {
    const first = somaPatches(worldFor(fieldMap(MERU_MAP)!, 'soma-patches'));
    expect(first.map(site => site.poiId).sort()).toEqual([east, west]);
    expect(somaPatches(worldFor(fieldMap(MERU_MAP)!, 'soma-patches'))).toEqual(first);
    expect(somaPatches(worldFor(fieldMap('field_map_aravali')!, 'soma-patches'))).toEqual([]);
    expect(['hills', 'mountains'].flatMap(b => floraIn(b as 'hills' | 'mountains')).some(s => s.id === 'soma')).toBe(false);
    expect(protectedSomaHabitat(MERU_MAP, 'poi_meru_north_lookout')).toBe(false);
    expect(protectedSomaHabitat('field_map_aravali', west)).toBe(false);
  });

  it('requires the specimen in the satchel on return even though its entitlement stays spent', () => {
    const flags = [SOMA_PERMISSION, SOMA_COLLECTED];
    expect(canReturnWithSoma(progress, [SOMA_COLLECTED], { [SOMA_SPECIMEN]: 1 })).toBe(false);
    expect(canReturnWithSoma(progress, flags, {})).toBe(false);
    expect(canReturnWithSoma(progress, flags, { [SOMA_SPECIMEN]: 1 })).toBe(true);
    expect(canReturnWithSoma(emptyProgress(), flags, { [SOMA_SPECIMEN]: 1 })).toBe(false);
  });

  it('requires both notebook observations and leave, then preserves the entitlement independently of inventory', () => {
    expect(collectSomaSample(MERU_MAP, west, emptyProgress(), [SOMA_PERMISSION], {})).toBeUndefined();
    expect(collectSomaSample(MERU_MAP, east, progress, [], {})).toBeUndefined();
    const collected = collectSomaSample(MERU_MAP, east, progress, [SOMA_PERMISSION], {})!;
    expect(collected.satchel).toEqual({ [SOMA_SPECIMEN]: 1 });
    expect(collected.flags).toContain(SOMA_COLLECTED);
    expect(collectSomaSample(MERU_MAP, west, progress, collected.flags, {})).toBeUndefined();
    expect(collectSomaSample(MERU_MAP, west, progress, [SOMA_PERMISSION], { [SOMA_SPECIMEN]: Number.MAX_SAFE_INTEGER })).toBeUndefined();
  });
});
