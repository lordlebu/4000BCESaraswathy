import { canStepOnto } from '../src/game/afloat';
import { describe, expect, it } from 'vitest';
import { answer, assessment, nextTask, prepareAscent, account, readCommission, type Commission } from '../src/content/meruCommission';
import { changeExpeditionParty } from '../src/content/expeditionParty';
import { ASCENT_MAP, MERU_MAP } from '../src/content/meru';
import { SOMA_FIELDWORK_RETURNED } from '../src/content/somaVigilState';
import { emptyProgress, hear } from '../src/journey';
import { decodeJourney, SAVE_VERSION } from '../src/save';
import { ascentSites, onSlope } from '../src/world/ascentGround';
import { routeDistances, pointKey } from '../src/world/pathfind';
import { buildFieldMap } from '../src/world/fieldMap';
import { fieldMap } from '../src/content/places';

const party = changeExpeditionParty(undefined, { type: 'form' });
const { world } = buildFieldMap(fieldMap(ASCENT_MAP)!, { seed: 'watch' });
const full = 'dry rest lee compare pledge clear hearth office shade ask water seal count recover';
const save = (commission: Commission, progress = emptyProgress()) => decodeJourney(JSON.stringify({
  version: SAVE_VERSION, discovered: [], progress, collection: {}, satchel: { item_water_skin: 1 },
  nodesByMap: {}, travelled: 42, expeditionParty: party, flags: [SOMA_FIELDWORK_RETURNED],
  fieldMapId: ASCENT_MAP, commission, somaFog: { field_map_meru_foothills: ['24,28'] }
}))!;
describe('the second commission', () => {
  it('starts without supplies', () => {
    expect(prepareAscent().trip.log).toEqual([]);
  });

  it.each([
    [full, 'accord'], [full.replace('ask water seal','leave'), 'accord'],
    [full.replace('shade ask water seal','sun notes'), 'knowledge'],
    [full.replace('clear','observe').replace('ask water seal','refused'), 'knowledge'],
    [full.replace('water seal','root'), 'accord'], ['dry rest', 'withdrawal'], ['wet rush', 'failure'], ['dry rest lee compare trespass', 'failure'],
    [full.replace('count recover','abandon'), 'failure']
  ])('walks and reloads %s', (path, outcome) => {
    let trip = prepareAscent().trip;
    let progress = emptyProgress();
    function walk(at: typeof trip.at) {
      const { north, south } = assessment(trip.log);
      const reach = routeDistances(world.tiles, world.width, world.height, trip.at,
        tile => canStepOnto(tile, false, false) && onSlope(tile) && tile.y >= north && tile.y <= south);
      expect(reach.has(pointKey(at)), JSON.stringify(at)).toBe(true);
      trip.at = at;
    }
    for (const id of path.split(' ')) {
      const step = nextTask(trip.log)!;
      walk(step.at);
      if (step.lesson && (progress.rungs['discovery_meru_' + step.lesson] ?? -1) < 0) {
        expect(answer(trip, id, progress.rungs)).toBeUndefined();
        const role = { passage: 'sentinel', reeds: 'gardener', charge: 'keeper' }[step.lesson];
        progress = hear(progress, 'npc_meru_' + role, 0).progress;
      }
      const next = answer(trip, id, progress.rungs)!;
      expect(next).toBeDefined();
      expect(account(next, [], 1, 'poi_meru_base_camp')).toBeUndefined();
      const restored = save(next, progress);
      expect(restored.commission).toEqual(next);
      expect(restored.satchel).toEqual({});
      trip = restored.commission!;
    }
    walk(ascentSites.woodland);
    trip = { ...trip, foothills: 'descended' };
    const report = account(trip, [], 3, 'poi_meru_base_camp')!;
    expect(account(trip, [], 3, 'poi_meru_north_scar')).toBeUndefined();
    expect(report.choiceId).toBe(outcome);
    expect(report.outcome.includes('one sealed gift')).toBe(path === full);
    expect(account(trip, [report], 3, 'poi_meru_base_camp')).toBeUndefined();
  });

  it.each([[16, 7], [17, 7], [14, 10]])('moves legacy walkers off protected beds at %i,%i', (x, y) => {
    const log = full.split(' ').slice(0, 5);
    const rungs = { discovery_meru_passage: 0 };
    expect(readCommission({ at: { x, y }, log }, rungs)).toEqual({ at: { x, y: y - 1 }, log });
    expect(readCommission({ at: { x, y }, log }, {})).toBeUndefined();
  });

  it('rejects out-of-order gifts, remote answers and crossing locked passages', () => {
    const trip = prepareAscent().trip;
    expect(answer(trip, 'dry', {})).toBeUndefined();
    expect(readCommission({ ...trip, log: ['seal'] }, {})).toBeUndefined();
    const recovered = save({ ...trip, at: ascentSites.lake });
    expect(recovered.commission).toBeUndefined();
    expect(recovered.fieldMapId).toBe(MERU_MAP);
    expect(recovered.discovered).toEqual(['24,28']);
    expect(recovered.diaryEvents).toEqual([]);
  });
});
