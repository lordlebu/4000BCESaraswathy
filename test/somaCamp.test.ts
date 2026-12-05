import { describe, expect, it } from 'vitest';
import { changeSomaCamp, settleSomaCamp, somaClearings } from '../src/content/somaCamp';
import { prepareSoma } from '../src/content/somaTransactions';
import type { RegionalExpedition } from '../src/content/somaExpedition';
import { fieldMap } from '../src/content/places';
import { MERU_MAP } from '../src/content/meru';
import { worldFor } from '../src/world/bake';
import { somaCampSite } from '../src/world/somaCampLayout';

const arrived: RegionalExpedition = { ...prepareSoma()!, phase: 'arrived', cargo: { item_prepared_food: 4 } };

describe('foot camp', () => {
  it.each(['foothill-a', 'foothill-b'])('fits work, watch and four sleeping positions in both clearings with seed %s', seed => {
    const built = worldFor(fieldMap(MERU_MAP)!, seed);
    for (const id of somaClearings) {
      const site = somaCampSite(built, new Set(), id)!;
      expect(site.seats).toHaveLength(4);
      expect(new Set([...Object.values(site.work), site.watch, ...site.seats].map(p => `${p.x},${p.d}`)).size).toBe(8);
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
