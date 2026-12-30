// Ordinary regions must retain the crafting coverage checked by canon.
// Expedition sites have a separate, explicit visitor equipment contract.

import { describe, expect, it } from 'vitest';
import {
  STATIONS,
  benchAt,
  type StationId,
  processesAt,
  station,
  stationForProcess,
  stationsAt,
  stationsMissing,
  worksProcess
} from '../src/content/stations';
import { fieldMaps, npcsAt, pointsOfInterest } from '../src/content/places';
import { process, processes, recipes } from '../src/content/making';
import { ASCENT_MAP, MERU_BASE_CAMP, MERU_MAP } from '../src/content/meru';
import { canMake, mapAllows, offeredHere, placeAllows, withinReach } from '../src/content/crafting';

describe('ordinary regional crafting stays additive', () => {
  const maps = fieldMaps.map(map => map.id);
  /**
   * Compare against the recipe data directly so a broken permission rule cannot hide its own refusal.
   *
   * For every recipe at every place: if canon's `performed_at` allows it, the station layer must
   * also allow it. The reverse is fine and is the whole point -- Ila's bench at the Quiet Atelier
   * opens a process `performed_at: [settlement]` would refuse.
   *
   */
  it('never refuses a process canon already allows there', () => {
    let checked = 0;
    for (const poi of pointsOfInterest.filter(p => maps.includes(p.fieldMap))) {
      for (const r of recipes) {
        const sites = process(r.process)!.performedAt;
        if (sites.length && !sites.includes(poi.kind)) continue;
        const p = r.process;
        // A process with no bench is not a narrowing: `process_gathering` has none on purpose and
        // no recipe uses it. What would be a narrowing is a bench existing and excluding this place.
        if (!stationForProcess(p)) continue;
        checked += 1;
        expect(
          worksProcess(poi, p),
          `${poi.id} allows ${r.id} by canon's performed_at but has no bench for ${p}`
        ).toBe(true);
      }
    }
    // Guards the guard: if the loop ever stops finding pairs, every assertion above passes
    // vacuously and the failure reads as "all clear".
    expect(checked, 'no place/recipe pair was checked at all').toBeGreaterThan(100);
  });

  /**
   * Reachability, which is the other half -- and it is asserted of **processes, not benches**.
   *
   * The first version asked whether every bench existed on every map and failed on Dwarka, which
   * has no apothecary anywhere. That is not a fault: purifying and drying name no site, so they are
   * performable on Dwarka regardless, and a map simply having no apothecary to *show* is true and
   * fine. What would be a fault is a process nobody on that map can perform.
   *
   * The distinction is the whole reason this test exists rather than the tidier one.
   */
  it('leaves every process performable somewhere on every ordinary region', () => {
    expect(maps.length, 'no field maps to check').toBeGreaterThan(2);

    for (const map of maps) {
      const here = pointsOfInterest.filter((p) => p.fieldMap === map);
      for (const p of processes) {
        if (p.id === 'process_gathering') continue;
        expect(
          here.some((poi) => worksProcess(poi, p.id)),
          `${p.id} can be performed nowhere on ${map}, so every recipe needing it is dead there`
        ).toBe(true);
      }
    }
  });
});

describe('Meru visitor permissions', () => {
  it('keeps the entire ascent closed, including hand work and the settlement at the terrace', () => {
    const sites = pointsOfInterest.filter(p => p.fieldMap === ASCENT_MAP);
    const terrace = sites.find(p => p.id === 'poi_meru_terrace')!;
    expect(terrace.kind).toBe('settlement');
    const supplies = { item_storage_jar: 1, item_grinding_quern: 1 };
    const ordinary = benchAt(pointsOfInterest.find(p => fieldMaps.some(map => map.id === p.fieldMap) && p.kind === terrace.kind)!);
    expect(canMake(supplies, 'recipe_potters_grog', ordinary)).toBe(true);
    expect(canMake(supplies, 'recipe_potters_grog', benchAt(terrace))).toBe(false);
    expect(placeAllows('recipe_potters_grog', { kind: terrace.kind, fieldMapId: ASCENT_MAP })).toBe(false);
    expect(worksProcess(terrace, 'process_grinding')).toBe(false);
    for (const site of sites) {
      const bench = benchAt(site);
      expect(bench.stations).toEqual([]);
      expect(offeredHere(bench)).toEqual([]);
      expect(withinReach({ item_storage_jar: 1 }, bench)).toEqual([]);
      for (const p of processes) expect(worksProcess(site, p.id), site.id + p.id).toBe(false);
      for (const r of recipes) {
        expect(placeAllows(r.id, bench)).toBe(false);
        expect(mapAllows(r.id, bench)).toBe(false);
      }
    }
  });

  it('limits foothill work to the explicit camp bench and hearth', () => {
    const camps = [MERU_BASE_CAMP, 'poi_meru_west_clearing', 'poi_meru_east_clearing'];
    const sites = pointsOfInterest.filter(p => p.fieldMap === MERU_MAP);
    for (const id of camps) expect(sites.some(p => p.id === id)).toBe(true);
    for (const site of sites) {
      const allowed = camps.includes(site.id) ? ['bench', 'hearth'] : [];
      expect(benchAt(site).stations.sort()).toEqual(allowed);
      for (const p of processes) {
        const station = stationForProcess(p.id);
        expect(worksProcess(site, p.id), site.id + p.id).toBe(!!station && allowed.includes(station.id));
      }
      expect(worksProcess(site, 'process_tanning')).toBe(false);
    }
  });
});

describe('the eight benches', () => {
  it('covers every process canon holds, once, except the one that is not a bench job', () => {
    const mapped = STATIONS.flatMap((s) => s.processes);
    expect(new Set(mapped).size, 'a process is on two benches').toBe(mapped.length);

    for (const p of processes) {
      // `process_gathering` is the deliberate exception: canon names it so a recipe chain has a
      // bottom, no recipe uses it, and picking a thing up is not a bench job.
      if (p.id === 'process_gathering') {
        expect(stationForProcess(p.id), 'gathering was given a bench').toBeNull();
        continue;
      }
      expect(stationForProcess(p.id), `${p.id} belongs to no bench`).not.toBeNull();
    }
  });

  /**
   * The table names processes by id; the bundle is what actually exists. Asserting they agree is
   * what turns a canon rename into a failing test rather than a row that quietly offers nothing.
   */
  it('names only processes the bundle actually carries', () => {
    const known = new Set(processes.map((p) => p.id));
    for (const s of STATIONS) {
      for (const p of s.processes) {
        expect(known.has(p), `${s.id} names ${p}, which canon does not hold`).toBe(true);
      }
      expect(processesAt(s.id).length, `${s.id} works nothing`).toBeGreaterThan(0);
    }
  });

  it('gives every bench a name and a line to say about itself', () => {
    for (const s of STATIONS) {
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.description.length, `${s.id} says nothing about itself`).toBeGreaterThan(20);
      expect(station(s.id)).toEqual(s);
    }
    expect(station('not-a-bench' as StationId)).toBeNull();
  });
});

describe('what a place has', () => {
  const at = (id: string) => pointsOfInterest.find((p) => p.id === id)!;

  /**
   * **The row that proves the derivation is a reading and not an invention.**
   *
   * Canon put Ila the apothecary in `poi_quiet_atelier`, which is an `archaeological_site` --
   * somewhere `performed_at: [settlement]` says cannot work anything. Canon broke its own flat
   * model before this module existed; this is the game catching up to its data.
   */
  it('gives the Quiet Atelier an apothecary, because Ila is standing in it', () => {
    const atelier = at('poi_quiet_atelier');
    expect(atelier.kind).toBe('archaeological_site');
    expect(stationsAt(atelier).map((s) => s.id)).toContain('apothecary');
    // And the place next door, with nobody, does not get one for free.
    expect(stationsAt(at('poi_bone_midden')).map((s) => s.id)).not.toContain('apothecary');
  });

  it('gives a settlement everything it could already do', () => {
    // The additive floor. A settlement keeps its kiln whether or not anybody is standing in it,
    // which is what stops this narrowing anything canon allows.
    const kilns = at('poi_lothal_camp');
    const ids = stationsAt(kilns).map((s) => s.id);
    for (const expected of ['kiln', 'loom', 'quern', 'tannery', 'hearth', 'bench']) {
      expect(ids, `a settlement lost its ${expected}`).toContain(expected);
    }
  });

  /**
   * Open country gets a seat and a fire from its kind -- and whatever the people standing in it
   * bring. The Vedda Ford has Terke the drover and Marn the herder on it, so it has a tannery, and
   * that is the derivation working rather than leaking: a herder at a ford does imply hides.
   *
   * This test asserted `['bench','hearth']` flat at first and was wrong about the game rather than
   * about the code.
   */
  it('gives open country a seat and a fire, plus whatever its people bring', () => {
    const empty = at('poi_watch_stair');
    expect(empty.kind).toBe('wilderness');
    expect(npcsAt(empty.id)).toHaveLength(0);
    expect(stationsAt(empty).map(s => s.id).sort()).toEqual(['bench', 'hearth']);
    for (const id of ['poi_meru_ridge', 'poi_meru_north_lookout', 'poi_meru_terrace']) {
      expect(stationsAt(at(id)), id).toEqual([]);
    }
    const ford = pointsOfInterest.find((p) => p.id === 'poi_vedda_ford');
    if (ford) {
      expect(stationsAt(ford).map((s) => s.id)).toContain('tannery');
    }
  });

  it('lists benches in a stable order, whatever order they were found in', () => {
    const order = STATIONS.map((s) => s.id);
    for (const p of pointsOfInterest) {
      const got = stationsAt(p).map((s) => s.id);
      expect(got, `${p.id} listed its benches out of order`).toEqual(
        order.filter((id) => got.includes(id))
      );
    }
  });

  it('accounts for every bench as either here or missing', () => {
    for (const p of pointsOfInterest) {
      expect(stationsAt(p).length + stationsMissing(p).length).toBe(STATIONS.length);
    }
  });

  /**
   * The point of the whole feature, asserted: places must actually differ. If this fails somebody
   * has flattened the derivation and the board is back to saying the same thing everywhere.
   */
  it('makes places differ from one another', () => {
    const shapes = new Set(
      pointsOfInterest.map((p) => stationsAt(p).map((s) => s.id).join(','))
    );
    expect(shapes.size, 'every place has the same benches').toBeGreaterThan(3);
  });
});
