import { describe, expect, it } from 'vitest';
import { changeSomaCamp, settleSomaCamp, somaClearings } from '../src/content/somaCamp';
import { prepareSoma } from '../src/content/somaTransactions';
import type { RegionalExpedition } from '../src/content/somaExpedition';
import { fieldMap } from '../src/content/places';
import { MERU_MAP } from '../src/content/meru';
import { worldFor } from '../src/world/bake';
import { meruEdgeAllowed } from '../src/world/meruTraversal';
import { pointKey, routeDistances } from '../src/world/pathfind';
import { orthogonalNeighbours } from '../src/world/rivers';
import { campPropTile, somaCampSite } from '../src/world/somaCampLayout';
import { clearSomaFoot } from '../src/world/somaFoot';

const arrived: RegionalExpedition = { ...prepareSoma()!, phase: 'arrived', cargo: { item_prepared_food: 4 } };

describe('foot camp', () => {
  it.each(['foothill-a', 'foothill-b'])('fits work, watch and four sleeping positions in both clearings with seed %s', seed => {
    const built = worldFor(fieldMap(MERU_MAP)!, seed);
    for (const id of somaClearings) {
      const site = somaCampSite(built, new Set(), id)!;
      expect(site.seats).toHaveLength(4);
      expect(site.props.map(prop => prop.kind)).toEqual(['shelter', 'cargo', 'hearth']);
      for (const prop of site.props) {
        const tile = campPropTile(prop);
        expect(built.world.tiles[tile.y]?.[tile.x]?.road).toBeFalsy();
        expect([...Object.values(site.work), site.watch, ...site.seats].some(slot =>
          Math.floor(slot.x) === tile.x && Math.floor(slot.d) === tile.y)).toBe(false);
      }
      const tileAt = (p: { x: number; d: number }) => ({ x: Math.floor(p.x), y: Math.floor(p.d) });
      const work = Object.values(site.work).map(tileAt);
      const waiting = [site.watch, ...site.seats].map(tileAt);
      const stations = [...work, ...waiting];
      expect(new Set(stations.map(pointKey)).size).toBe(8);
      const occupied = new Set([...site.props.map(campPropTile), tileAt(site.area), ...waiting].map(pointKey));
      const { tiles, width, height } = built.world;
      const connected = routeDistances(tiles, width, height, work[0]!, tile => clearSomaFoot(tile, occupied), undefined, meruEdgeAllowed);
      expect(work.every(station => connected.has(pointKey(station)))).toBe(true);
      for (const seat of waiting) {
        expect(orthogonalNeighbours(seat, width, height).some(next => connected.has(pointKey(next)) &&
          meruEdgeAllowed(tiles[seat.y]![seat.x]!, tiles[next.y]![next.x]!))).toBe(true);
      }
    }
  });

  it('settles completed activities once, carries rest history and cancels an unfinished meal', () => {
    const site = somaClearings[0];
    expect(changeSomaCamp(arrived, 'poi_meru_base_camp', 'pitch', 3)).toBeUndefined();
    const start = changeSomaCamp(arrived, site, 'pitch', 3)!;
    const camp = settleSomaCamp(start, start.revision, 3)!;
    expect(camp).toMatchObject({ time: 30, trip: { camp: { stage: 'established' } } });
    const meal = changeSomaCamp(camp.trip, site, 'meal', 3)!;
    expect(changeSomaCamp(meal, site, 'cancel', 3)?.cargo).toEqual(arrived.cargo);
    expect(settleSomaCamp(meal, meal.revision - 1, 3)).toBeUndefined();
    const fed = settleSomaCamp(meal, meal.revision, 3)!;
    expect(fed).toMatchObject({ time: 30, trip: { cargo: { item_prepared_food: 1 }, campHistory: { ate: true } } });
    expect(settleSomaCamp(fed.trip, meal.revision, 3)).toBeUndefined();
    const rest = changeSomaCamp(fed.trip, site, 'overnight', 3)!;
    const rested = settleSomaCamp(rest, rest.revision, 3)!;
    expect(rested).toMatchObject({ time: 'overnight', trip: { campHistory: { rested: true } } });
    const packing = changeSomaCamp(rested.trip, site, 'pack', 3)!;
    expect(settleSomaCamp(packing, packing.revision, 3)?.trip.camp).toBeUndefined();
  });
});
