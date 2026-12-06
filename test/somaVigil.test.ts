import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../src/journey';
import { SOMA_COLLECTED, SOMA_PERMISSION, SOMA_SPECIMEN, collectSomaSample } from '../src/content/somaFieldwork';
import { advanceSomaVigil, beginSomaVigil, SOMA_FIELDWORK_RETURNED, SOMA_VIGIL_ENTRY } from '../src/content/somaVigil';
import { readSomaVigil, somaVigilResume, SOMA_ATELIER } from '../src/content/somaVigilState';
import { DAY_MS } from '../src/game/dayNight';

const notes = { ...emptyProgress(), rungs: { discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 } };
const satchel = { [SOMA_SPECIMEN]: 1, item_water_skin: 1 };
const flags = [SOMA_COLLECTED, SOMA_PERMISSION, SOMA_FIELDWORK_RETURNED];
const dawn = 3 * DAY_MS;
const begin = () => beginSomaVigil(undefined, notes, flags, satchel, [], dawn - 1, dawn)!;

describe('the Three Pressings', () => {
  it('requires the returned field notes, permission and the specimen before committing at dawn', () => {
    expect(beginSomaVigil(undefined, notes, flags.slice(0, 2), satchel, [], dawn, dawn)).toBeUndefined();
    expect(beginSomaVigil(undefined, emptyProgress(), flags, satchel, [], dawn, dawn)).toBeUndefined();
    expect(beginSomaVigil(undefined, notes, flags, {}, [], dawn, dawn)).toBeUndefined();
    expect(beginSomaVigil(undefined, notes, flags, satchel, [], dawn, dawn - 1)).toBeUndefined();
    const started = begin();
    expect(started).toEqual({ vigil: { stage: 'dawn', dawn }, satchel: { item_water_skin: 1 }, travelled: dawn });
    expect(satchel[SOMA_SPECIMEN]).toBe(1);
    expect(beginSomaVigil(started.vigil, notes, flags, satchel, [], dawn, dawn)).toBeUndefined();
    expect(collectSomaSample('field_map_meru_foothills', 'poi_meru_west_habitat', notes, flags, started.satchel)).toBeUndefined();
  });

  it('resumes each stage and ends on the same vigil day with one diary entry', () => {
    const started = begin();
    expect(somaVigilResume(readSomaVigil(started.vigil))).toEqual(SOMA_ATELIER);
    expect(advanceSomaVigil(started.vigil, 'dusk', dawn, DAY_MS, [])).toBeUndefined();
    const noon = advanceSomaVigil(readSomaVigil(started.vigil), 'noon', dawn, DAY_MS, [])!;
    expect(noon.travelled).toBe(dawn + DAY_MS / 4);
    expect(noon.diary).toHaveLength(0);
    expect(advanceSomaVigil(noon.vigil, 'noon', noon.travelled, DAY_MS, [])).toBeUndefined();
    const dusk = advanceSomaVigil(readSomaVigil(noon.vigil), 'dusk', noon.travelled, DAY_MS, [])!;
    expect(dusk.travelled).toBe(dawn + DAY_MS / 2);
    expect(dusk.diary).toEqual([expect.objectContaining({ eventId: SOMA_VIGIL_ENTRY, poiId: SOMA_ATELIER.poi, day: 3 })]);
    expect(advanceSomaVigil(noon.vigil, 'dusk', dusk.travelled, DAY_MS, dusk.diary)?.diary).toEqual(dusk.diary);
    expect(advanceSomaVigil(dusk.vigil, 'dusk', dusk.travelled, DAY_MS, dusk.diary)).toBeUndefined();
    expect(somaVigilResume(dusk.vigil)).toBeUndefined();
  });

  it('does not interpret an old or malformed checkpoint as a completed vigil', () => {
    expect(readSomaVigil(undefined)).toBeUndefined();
    expect(readSomaVigil({ stage: 'done', dawn })).toBeUndefined();
    expect(readSomaVigil({ stage: 'noon', dawn: Infinity })).toBeUndefined();
    expect(somaVigilResume(readSomaVigil({ stage: 'dawn', dawn: -1 }))).toBeUndefined();
  });
});
