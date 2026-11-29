// Which painting an activity shows.
//
// **The variant exists because resting is not one thing.** The rules layer already models four
// shelter kinds — a roof, a camp, a bedroll, and sitting the night out — and painting all four as
// the same mat on open ground would flatten a distinction the game makes everywhere else. So a
// camp gets the camp painting and everything else falls back.
//
// Runs under Node. `scenes.ts` reads an `import.meta.glob`, which Vitest resolves the same way
// Vite does, so this is asserting against the real folder rather than a mock — if a file is
// renamed or dropped, this notices.

import { describe, expect, it } from 'vitest';
import { material } from '../src/content/making';
import { gatheringSceneSubject, sceneCandidates, sceneFor } from '../src/ui/scenes';

describe('the painting an activity shows', () => {
  it('has one for every gesture', () => {
    // The four the modal can open with. A missing one is legal at runtime and would show a blank
    // panel; this says they are all actually here now, so a deletion is caught.
    for (const gesture of ['stoop', 'stalk', 'work', 'rest']) {
      expect(sceneFor(gesture), `${gesture} has no painting`).toBeTruthy();
    }
  });

  it('gives a camp its own night, and everything else the plain one', () => {
    const camp = sceneFor('rest', 'camp');
    const plain = sceneFor('rest');
    expect(camp, 'a camp has no painting of its own').toBeTruthy();
    expect(camp, 'a camp is being painted as open ground').not.toBe(plain);
  });

  /**
   * **A knapping bench and a quarry both show the striking hands.**
   *
   * `work.png` was a grain harvest for three weeks while the hammerstone take sat unused beside it,
   * so every flint bench in the game showed winnowing and nothing failed. The harvest is now the
   * plains take it is a picture of. This pins the pair apart, and pins that the bench -- which
   * asks for `work-knapping` -- reaches the knapping plate by falling back rather than by a file.
   */
  it('shows knapping for work, and keeps the harvest for a take on the plains', () => {
    const work = sceneFor('work');
    expect(work).toContain('/work.png');
    expect(sceneFor('work', 'knapping')).toBe(work);
    expect(sceneFor('stoop', 'plains', 0, null, null, null, gatheringSceneSubject(material('material_mustard_seed')!))).toContain('stoop-plains');
    expect(sceneFor('stoop', 'mountains', 0, null, null, null, gatheringSceneSubject(material('material_mountain_tea')!))).toContain('stoop-high');
  });

  it.each(['desert', 'plains', 'hills'])('uses the extraction scene for sandstone on %s', ground => {
    const subject = gatheringSceneSubject(material('material_sandstone')!);
    expect(sceneCandidates('work', ground, 0, null, null, null, subject).map(({ folder, key }) => [folder, key]))
      .toEqual([['events', 'woven-underneath']]);
  });

  it('uses the clay painting at the shore only where the clay is collected from a bank', () => {
    const clay = gatheringSceneSubject(material('material_river_clay')!);
    const salt = gatheringSceneSubject(material('material_sea_salt')!);
    expect(sceneFor('work', 'river', 0, null, null, null, clay)).toContain('work-river');
    expect(sceneFor('work', 'wetland', 0, null, null, null, clay)).toContain('work-river');
    expect(sceneFor('work', 'coast', 0, null, null, null, clay)).toBeNull();
    expect(sceneFor('work', 'coast', 0, null, null, null, salt)).toBeNull();
  });

  /** The cliff painting is for climbing ground, and a floating island's underside is climbed. */
  it('shows the cliff on the underside of a floating island, and not on its top', () => {
    const moss = gatheringSceneSubject(material('material_sky_moss')!);
    expect(sceneFor('stoop', 'sky_underside', 0, null, null, null, moss)).toContain('stoop-high');
    expect(sceneFor('stoop', 'sky_island', 0, null, null, null, moss)).toContain('stoop-sky_island');
  });

  /**
   * A night is two pictures: the dark while you choose it, the light once it is over. A shelter
   * with neither painted falls back to its own night, then to the plain one.
   */
  it('assigns different paintings to exposed night and dawn', () => {
    expect(sceneFor('rest', 'none', 0, 'midnight')).toContain('rest-none-midnight');
    expect(sceneFor('rest', 'none', 0, 'dawn')).toContain('rest-none-dawn');
    expect(sceneFor('rest', 'camp', 0, 'dawn')).toBe(sceneFor('rest', 'camp'));
    expect(sceneFor('rest', 'not-a-shelter-kind', 0, 'dawn')).toBeNull();
  });

  it('answers null for a gesture nobody has painted', () => {
    expect(sceneFor('dance')).toBeNull();
    expect(sceneFor('dance', 'quickly')).toBeNull();
  });
});

describe('a night painted for its ground', () => {
  it('draws the owner\'s paintings: the ridge, the lady at dawn, snow, and a night afloat', () => {
    const night = (variant: string, moment: 'midnight' | 'dawn', ground: string) =>
      sceneFor('rest', variant, 0, moment, ground);
    expect(night('bedroll', 'midnight', 'mountains')).toMatch(/rest-bedroll-high-midnight/);
    expect(night('bedroll', 'dawn', 'hills')).toMatch(/rest-bedroll-high-dawn/);
    expect(night('bedroll', 'midnight', 'snow')).toMatch(/rest-bedroll-snow-midnight/);
    // Snow has no dawn of its own, so it wakes to the ridge's.
    expect(night('bedroll', 'dawn', 'snow')).toMatch(/rest-bedroll-high-dawn/);
    expect(night('dugout', 'midnight', 'river')).toMatch(/rest-dugout/);
    // Off high ground a bedroll night is what it always was.
    expect(night('bedroll', 'dawn', 'plains')).toBe(sceneFor('rest', 'bedroll', 0, 'dawn'));
  });

  it('sleeps a sky island as high ground, and leaves the island\'s stooping painting alone', async () => {
    const { sceneKey } = await import('../src/ui/scenes');
    expect(sceneKey('rest', 'bedroll', 'dawn', 'sky_island')).toEqual(expect.stringContaining('rest-bedroll-high-dawn'));
    expect(sceneFor('rest', 'bedroll', 0, 'dawn', 'sky_island')).toMatch(/rest-bedroll-high-dawn/);
    // Stooping on an island still asks for its own painting first and never for `high`.
    expect(sceneKey('stoop', 'sky_island', null, null, null, gatheringSceneSubject(material('material_sky_moss')!))).toBe('stoop-sky_island');
  });
});
