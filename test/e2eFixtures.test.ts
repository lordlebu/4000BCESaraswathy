import { describe, expect, it } from 'vitest';
import { buildFieldMap, poiAt } from '../src/world/fieldMap';
import { isWalkable } from '../src/world/generate';
import { fieldMap } from '../src/content/places';
const WALKS = [
  {
    spec: 'e2e/questions.spec.ts and e2e/talking.spec.ts',
    why: 'both boot two tiles north of the dockyard and press ArrowDown twice to reach Thrali',
    seed: 'dock-8',
    map: 'field_map_lothal',
    from: { x: 34, y: 34 },
    steps: { dx: 0, dy: 2 },
    arrivesAt: 'poi_drowned_dockyard'
  }
] as const;

describe('what the browser specs stand on', () => {
  for (const walk of WALKS) {
    const to = { x: walk.from.x + walk.steps.dx, y: walk.from.y + walk.steps.dy };
    it(`${walk.spec} — ${walk.steps.dy} south of ${walk.from.x},${walk.from.y} is still ${walk.arrivesAt}`, () => {
      const map = fieldMap(walk.map);
      expect(map, `${walk.map} is not a field map any more`).toBeTruthy();

      const built = buildFieldMap(map!, { seed: walk.seed });
      const landed = poiAt(built, to);
      expect(
        landed?.poi.id,
        `${walk.spec} walks from ${walk.from.x},${walk.from.y} to ${to.x},${to.y} expecting ` +
          `${walk.arrivesAt}, and finds ${landed?.poi.id ?? 'nothing'} — ${walk.why}. ` +
          `Re-search the seed, as the note in questions.spec.ts describes.`
      ).toBe(walk.arrivesAt);

      // The ground between must be walkable, or the arrow presses stop short of it.
      for (let i = 0; i <= Math.abs(walk.steps.dy); i += 1) {
        const at = { x: walk.from.x, y: walk.from.y + i * Math.sign(walk.steps.dy || 1) };
        const tile = built.world.tiles[at.y]?.[at.x];
        expect(tile && isWalkable(tile), `${walk.spec}: ${at.x},${at.y} cannot be walked`).toBe(true);
      }

      // And nothing else stands on the way, which would fire an arrival beat early.
      for (let i = 1; i < Math.abs(walk.steps.dy); i += 1) {
        const at = { x: walk.from.x, y: walk.from.y + i * Math.sign(walk.steps.dy || 1) };
        expect(poiAt(built, at)?.poi.id, `${walk.spec}: something stands at ${at.x},${at.y}`).toBeUndefined();
      }
    });
  }
});
