// Can a player actually see each ground painting?
//
// **A painting can be wired and still never be seen, and nothing else here notices.** The cliff
// scene shipped as `stoop-mountains.png`, every check passed, and it could appear on 5 tiles across
// the four maps -- because mountain ground almost always offers stone, and stone is `work`, not
// `stoop`. It looked broken to the person who painted it, and by any measure that matters it was.
//
// So this walks every tile of every field map, asks what a take there would show, and counts. A
// ground painting (`<gesture>-<biome>` or `<gesture>-<group>`) that no tile reaches fails by name.
// Shelter and process variants are reached by resting and by the bench, not by ground, so they are
// not measured here.
//
// The same shape as `check_playability.py` in canon: not "is this wired" but "can a walker get to
// it". The counts are printed, because a painting reaching 3 tiles passes and is still worth
// knowing about.

import { describe, expect, it } from 'vitest';
import biomes from '../data/biomes.json';
import { buildFieldMap } from '../src/world/fieldMap';
import { fieldMaps } from '../src/content/places';
import { yieldsAt } from '../src/content/gathering';
import { gestureFor } from '../src/content/gestures';
import { isAnimal, isWaterSpecies } from '../src/content/species';
import { artNames } from '../src/ui/art';
import { gatheringSceneSubject, GROUND_GROUP, sceneCandidates } from '../src/ui/scenes';

const BIOMES = new Set((biomes as { id: string }[]).map((b) => b.id));
const GROUPS = new Set(Object.values(GROUND_GROUP));

/** Ground paintings on disk, by bare name: `stoop-high`, `stoop-plains`. Takes collapse. */
const ground = [
  ...new Set(
    artNames('scenes')
      .filter((name) => {
        // `rest` is never a take: `rest-settlement` is a kind of night that shares a word with a
        // biome, and is reached by resting in a town, not by standing on the ground.
        const [gesture, ...rest] = name.split('-');
        const variant = rest.join('-');
        return gesture !== 'rest' && (BIOMES.has(variant) || GROUPS.has(variant));
      })
  )
].sort();

/** How many tiles would show each scene, keyed by bare name. */
function reach(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const map of fieldMaps) {
    const { world } = buildFieldMap(map);
    const requests = new Set<string>();
    world.tiles.forEach((row, y) =>
      row.forEach((tile, x) => {
        // Any offered resource can be first after the earlier nodes have been drawn down.
        for (const material of yieldsAt(world.seed, { x, y }, tile.biome)) {
          const request = `${tile.biome}:${material.id}`;
          if (requests.has(request)) continue;
          requests.add(request);
          const gesture = gestureFor(material, isAnimal, isWaterSpecies);
          const art = sceneCandidates(gesture, tile.biome, 0, null, null, null, gatheringSceneSubject(material))[0];
          if (gesture === 'stalk') expect(art?.key).toBe('stalk-follow');
          if (gesture === 'fish') expect(art?.key).toBe('fish');
          if (art) counts.set(art.key, (counts.get(art.key) ?? 0) + 1);
        }
      })
    );
    expect(requests.size, map.id).toBeGreaterThan(0);
  }
  return counts;
}

describe('every ground painting can be seen somewhere', () => {
  const counts = reach();

  it('has ground paintings to measure, so the check below means something', () => {
    expect(ground.length).toBeGreaterThan(0);
  });

  it.each(ground)('%s is shown on at least one tile', (name) => {
    const requests = counts.get(name) ?? 0;
    expect(
      requests,
      `${name}.png has no matching gathering request on any field map`
    ).toBeGreaterThan(0);
  });
});
