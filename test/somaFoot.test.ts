import { describe, expect, it } from 'vitest';
import { fieldMap } from '../src/content/places';
import { MERU_MAP } from '../src/content/meru';
import { readSomaFoot, type SomaFootState } from '../src/content/somaFoot';
import { worldFor } from '../src/world/bake';
import { somaGatheringSpots } from '../src/world/somaGathering';
import { somaFootStep, validateSomaFoot } from '../src/world/somaFoot';
import { pointKey } from '../src/world/pathfind';

const base = { x: 24, y: 28 };
const blocked = new Set<string>();
const built = worldFor(fieldMap(MERU_MAP)!, 'foot-party');
const slots = somaGatheringSpots(built, 'poi_meru_base_camp', base, blocked, 3);

describe('Meru foot party', () => {
  it.each([2, 3, 4])('can restore a distinct formation of %s people', count => {
    const ids = ['varuna', 'mithra', 'trainee-1', 'trainee-2'].slice(0, count);
    const companions = ids.slice(1).map((id, i) => ({ id, at: slots[i]!, order: 'follow' as const }));
    const state: SomaFootState = { controller: 'varuna', at: base, companions };
    expect(readSomaFoot(state)).toEqual(state);
    expect(validateSomaFoot(built.world, blocked, base, state, ids)).toBe(true);
    expect(validateSomaFoot(built.world, blocked, base, { ...state, at: slots[0]! }, ids)).toBe(false);
    expect(validateSomaFoot(built.world, blocked, base, { ...state, at: { x: 24, y: 29 } }, ids)).toBe(false);
  });

  it('honours Hold and finds a legal first step towards a distant companion without stepping on another actor', () => {
    const from = { x: 13, y: 24 };
    const taken = new Set([pointKey(base)]);
    expect(somaFootStep(built.world, blocked, taken, from, base, 'hold')).toBeUndefined();
    const next = somaFootStep(built.world, blocked, taken, from, base, 'regroup')!;
    expect(Math.abs(next.x - from.x) + Math.abs(next.y - from.y)).toBe(1);
    taken.add(pointKey(next));
    const alternate = somaFootStep(built.world, blocked, taken, from, base, 'regroup');
    expect(alternate).not.toEqual(next);
  });
});
