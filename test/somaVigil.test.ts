import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../src/journey';
import { SOMA_COLLECTED, SOMA_PERMISSION, SOMA_SPECIMEN, collectSomaSample } from '../src/content/somaFieldwork';
import { advanceSomaVigil, beginSomaVigil, recoverSomaVigil } from '../src/content/somaVigil';
import { readSomaVigil, somaVigilResume, SOMA_ATELIER, SOMA_FIELDWORK_RETURNED, SOMA_VIGIL_ENTRY,
  SOMA_VIGIL_STARTED } from '../src/content/somaVigilState';
import { DAY_MS } from '../src/game/dayNight';

const notes = { ...emptyProgress(), rungs: { discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 } };
const satchel = { [SOMA_SPECIMEN]: 1, item_water_skin: 1 };
const flags = [SOMA_COLLECTED, SOMA_PERMISSION, SOMA_FIELDWORK_RETURNED];
const dawn = 3 * DAY_MS;
const begin = () => beginSomaVigil(undefined, notes, flags, satchel, [], dawn - 1, dawn, DAY_MS)!;

describe('the Three Pressings', () => {
  it('requires the returned field notes, permission and the specimen before committing at dawn', () => {
    expect(beginSomaVigil(undefined, notes, flags.slice(0, 2), satchel, [], dawn, dawn, DAY_MS)).toBeUndefined();
    expect(beginSomaVigil(undefined, emptyProgress(), flags, satchel, [], dawn, dawn, DAY_MS)).toBeUndefined();
    expect(beginSomaVigil(undefined, notes, flags, {}, [], dawn, dawn, DAY_MS)).toBeUndefined();
    expect(beginSomaVigil(undefined, notes, flags, satchel, [], dawn, dawn - 1, DAY_MS)).toBeUndefined();
    const started = begin();
    expect(started).toEqual({ vigil: { stage: 'dawn', dawn }, satchel: { item_water_skin: 1 },
      flags: [...flags, SOMA_VIGIL_STARTED], travelled: dawn });
    expect(satchel[SOMA_SPECIMEN]).toBe(1);
    expect(beginSomaVigil(started.vigil, notes, flags, satchel, [], dawn, dawn, DAY_MS)).toBeUndefined();
    expect(collectSomaSample('field_map_meru_foothills', 'poi_meru_west_habitat', notes, flags, started.satchel)).toBeUndefined();
  });

  it('resumes each stage and ends on the same vigil day with one diary entry', () => {
    const started = begin();
    expect(somaVigilResume(readSomaVigil(started.vigil, dawn, DAY_MS, flags, started.satchel, []))).toEqual(SOMA_ATELIER);
    expect(advanceSomaVigil(started.vigil, 'dusk', dawn, DAY_MS, [])).toBeUndefined();
    const noon = advanceSomaVigil(started.vigil, 'noon', dawn, DAY_MS, [])!;
    expect(noon.travelled).toBe(dawn + DAY_MS / 4);
    expect(noon.diary).toHaveLength(0);
    expect(advanceSomaVigil(noon.vigil, 'noon', noon.travelled, DAY_MS, [])).toBeUndefined();
    const dusk = advanceSomaVigil(noon.vigil, 'dusk', noon.travelled, DAY_MS, [])!;
    expect(dusk.travelled).toBe(dawn + DAY_MS / 2);
    expect(dusk.diary).toEqual([expect.objectContaining({ eventId: SOMA_VIGIL_ENTRY, poiId: SOMA_ATELIER.poi, day: 3 })]);
    expect(advanceSomaVigil(noon.vigil, 'dusk', noon.travelled, DAY_MS, dusk.diary)).toBeUndefined();
    expect(advanceSomaVigil(dusk.vigil, 'dusk', dusk.travelled, DAY_MS, dusk.diary)).toBeUndefined();
    expect(somaVigilResume(dusk.vigil)).toBeUndefined();
  });

  it('recovers a lost checkpoint only when the commitment is evidenced', () => {
    const started = begin();
    expect(readSomaVigil(undefined, dawn, DAY_MS, [], {}, [])).toBeUndefined();
    expect(readSomaVigil({ stage: 'done', dawn }, dawn, DAY_MS, flags, satchel, [])).toBeUndefined();
    expect(readSomaVigil(undefined, dawn, DAY_MS, flags, started.satchel, [])).toEqual({ stage: 'recovery', resume: 'dawn' });
    const recovery = readSomaVigil({ stage: 'noon', dawn: Infinity }, dawn, DAY_MS, started.flags, satchel, []);
    expect(recovery).toEqual({ stage: 'recovery', resume: 'noon' });
    expect(somaVigilResume(recovery)).toEqual(SOMA_ATELIER);
    expect(beginSomaVigil(undefined, notes, started.flags, satchel, [], dawn, dawn, DAY_MS)).toBeUndefined();
  });

  it('reconciles clocks ahead of or behind a pressing without changing committed time', () => {
    const started = begin();
    const noon = { stage: 'noon', dawn } as const;
    for (const clock of [dawn, dawn + DAY_MS + 0.5]) {
      const pending = readSomaVigil(noon, clock, DAY_MS, started.flags, started.satchel, []);
      expect(pending).toEqual({ stage: 'recovery', resume: 'noon' });
      expect(advanceSomaVigil(pending, 'dusk', clock, DAY_MS, [])).toBeUndefined();
      const resumed = recoverSomaVigil(pending, clock);
      const restored = readSomaVigil(resumed, clock, DAY_MS, started.flags, started.satchel, []);
      expect(restored).toEqual({ stage: 'noon', dawn: clock, recovered: true });
      expect(recoverSomaVigil(restored, clock)).toBeUndefined();
      const done = advanceSomaVigil(restored, 'dusk', clock, DAY_MS, [])!;
      expect(done.travelled).toBe(clock);
      expect(done.diary).toHaveLength(1);
      expect(readSomaVigil(undefined, clock, DAY_MS, started.flags, started.satchel, done.diary)).toBeUndefined();
      expect(readSomaVigil(done.vigil, clock, DAY_MS, started.flags, started.satchel, done.diary)).toEqual(done.vigil);
      expect(readSomaVigil(done.vigil, clock, DAY_MS, started.flags, started.satchel, [])).toEqual(pending);
    }
  });
});
