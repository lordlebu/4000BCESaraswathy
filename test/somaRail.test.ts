// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { loadJourney, saveJourney, type Journey } from '../src/save';
import { DAY_MS } from '../src/game/dayNight';
import { changeExpeditionParty } from '../src/content/expeditionParty';
import { acknowledge, depart, offers, passengerLanding } from '../src/content/interregional';
import { beginRailJourney, MERU_RAIL_SERVICE, railwayService, travelRailCheckpoints } from '../src/content/railway';
import { prepareSoma } from '../src/content/somaTransactions';
import { SOMA_ACCEPTED } from '../src/content/somaExpedition';
import { SOMA_COLLECTED, SOMA_PERMISSION, SOMA_SPECIMEN } from '../src/content/somaFieldwork';
import { SOMA_FIELDWORK_RETURNED } from '../src/content/somaVigilState';
import { settleSomaRail } from '../src/content/somaRail';

const service = railwayService(MERU_RAIL_SERVICE)!;
const [head, plateau, foothills] = service.stations;
const party = changeExpeditionParty(undefined, { type: 'form' })!;
const cargo = { item_prepared_food: 2, item_water_skin: 1 };

function ride(back = false, intermediate = false, previous?: Journey) {
  const [from, to] = back ? [foothills!, head!] : [head!, foothills!];
  const seed = 'soma-rail-' + back + intermediate;
  localStorage.clear();
  const state: Journey = previous ?? { ...loadJourney(seed), fieldMapId: from.map, expeditionParty: party,
    activeExpedition: { ...prepareSoma()!, cargo }, flags: [SOMA_ACCEPTED] };
  if (back && !previous) {
    state.activeExpedition = { ...prepareSoma()!, cargo, phase: 'arrived', foot: { controller: 'varuna',
      at: { x: 1, y: 1 }, companions: [{ id: 'mithra', at: { x: 2, y: 1 }, order: 'follow' }] } };
    state.flags!.push(SOMA_COLLECTED, SOMA_PERMISSION);
    state.satchel = { [SOMA_SPECIMEN]: 1 };
    state.progress.rungs = { discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 };
  }
  const id = 'passenger-party';
  const booking = beginRailJourney(state, service, { boarding: from, intendedStop: to.id, passengers: [],
    expedition: { id, party }, passengerSeed: seed, runId: seed, direction: back ? 'returning' : 'outbound', localMinute: 360 }, DAY_MS)!;
  const offer = offers(from.map).find(o => o.mode === 'rail' && o.to === to.map)!;
  const passage = acknowledge(depart(offer, booking.travelled, seed));
  const stop = travelRailCheckpoints(booking, seed, 0, seed, () => true, DAY_MS, !intermediate)!;
  saveJourney(seed, { ...state, ...stop, passage, railJourney: { ...stop.railJourney!, onPlatform: true } });
  return loadJourney(seed);
}

describe('Soma rail settlement', () => {
  it('resumes an ordinary passenger journey, preserving location, time and fieldwork', () => {
    const saved = ride();
    const result = settleSomaRail(saved, foothills!, DAY_MS)!;
    expect(result.activeExpedition).toMatchObject({ phase: 'arrived', cargo: {} });
    expect(Object.keys(result)).toEqual(['activeExpedition']);
    expect(settleSomaRail({ ...saved, ...result }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, travelled: saved.travelled + 1 }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, flags: [] }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, activeExpedition: prepareSoma() }, foothills!, DAY_MS)).toBeDefined();
    expect(settleSomaRail({ ...saved, railJourney: { ...saved.railJourney!, expeditionId: 'meru-soma' } }, foothills!, DAY_MS)).toBeDefined();
    expect(settleSomaRail({ ...saved, somaVigil: { dawn: 0, stage: 'noon' } }, foothills!, DAY_MS)).toBeUndefined();
  });

  it('rejects the intermediate station, wrong anchor, unverified recovery and unconfirmed passages', () => {
    const saved = ride(false, true);
    expect(settleSomaRail(saved, plateau!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail(saved, foothills!, DAY_MS)).toBeUndefined();
    const full = ride();
    expect(settleSomaRail(full, { ...foothills!, poi: 'other' }, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...full, railJourney: { ...full.railJourney!, needsRecovery: true } }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...full, passage: undefined }, foothills!, DAY_MS)).toBeUndefined();
    // Express travel commits the verified landing directly, without a platform visit.
    expect(settleSomaRail({ ...full, railJourney: { ...full.railJourney!, onPlatform: undefined } },
      foothills!, DAY_MS)?.activeExpedition.phase).toBe('arrived');
  });

  it('settles once, preserves the specimen for Ila and keeps one passenger diary entry', () => {
    const saved = ride(true);
    expect(settleSomaRail({ ...saved, satchel: {} }, head!, DAY_MS)?.flags).not.toContain(SOMA_FIELDWORK_RETURNED);
    expect(settleSomaRail({ ...saved, expeditionParty: undefined }, head!, DAY_MS)).toBeDefined();
    const result = settleSomaRail(saved, head!, DAY_MS)!;
    expect(result.activeExpedition).toMatchObject({ phase: 'returned', cargo: {} });
    expect(saved.satchel).toEqual({ [SOMA_SPECIMEN]: 1 });
    expect(result.flags).toContain(SOMA_FIELDWORK_RETURNED);
    expect(settleSomaRail({ ...saved, ...result }, head!, DAY_MS)).toBeUndefined();
    const land = (entries = saved.diaryEvents) => passengerLanding(saved.passage, head!.map, saved.passage!.landing,
      entries, saved.travelled, DAY_MS)!.diaryEvents;
    expect(land(land())).toHaveLength(1);
  });
});

import { hear, receiveAll } from '../src/journey';
import { collectSomaSample, somaHabitatNotes } from '../src/content/somaFieldwork';
import { prepareAscent, nextTask, answer, account } from '../src/content/meruCommission';
import { ascentSites } from '../src/world/ascentGround';

it('keeps one passenger journey through prior notes, permission, return and University custody', () => {
  const seed = 'ila-to-mariçi';
  const departFrom = (state: Journey, back: boolean) => {
    const checkpoint = ride(back, false, state);
    const station = back ? head! : foothills!;
    const landed = passengerLanding(checkpoint.passage, station.map, checkpoint.passage!.landing,
      checkpoint.diaryEvents, checkpoint.travelled, DAY_MS)!;
    const settlement = settleSomaRail(checkpoint, station, DAY_MS);
    saveJourney(seed, { ...checkpoint, ...landed, ...settlement, fieldMapId: station.map,
      railArrival: station.id, railJourney: undefined, passage: undefined });
    return loadJourney(seed);
  };
  const outward = departFrom({ ...loadJourney(seed), fieldMapId: head!.map,
    expeditionParty: party, flags: [SOMA_ACCEPTED] }, false);
  expect(outward.activeExpedition).toBeUndefined();
  const map = outward.fieldMapId!;
  const notes = receiveAll(outward.progress, Object.values(somaHabitatNotes));
  const fieldwork = { ...prepareSoma()!, phase: 'arrived' as const };
  const habitat = 'poi_meru_west_habitat';
  expect(collectSomaSample(map, habitat, notes, outward.flags!, {})).toBeUndefined();
  const sample = collectSomaSample(map, habitat, notes, [...outward.flags!, SOMA_PERMISSION], {})!;
  const returned = departFrom({ ...outward, progress: notes, ...sample, activeExpedition: fieldwork }, true);
  expect(returned.flags).toContain(SOMA_FIELDWORK_RETURNED);
  const again = departFrom(returned, false);
  expect(again.progress.rungs).toMatchObject(notes.rungs);
  expect(again.satchel).toEqual({ [SOMA_SPECIMEN]: 1 });
  let trip = prepareAscent().trip;
  let progress = again.progress;
  for (const id of 'dry rest lee compare pledge clear hearth office shade ask water seal count recover'.split(' ')) {
    const task = nextTask(trip.log)!;
    if (task.lesson) {
      const role = { passage: 'sentinel', reeds: 'gardener', charge: 'keeper' }[task.lesson];
      progress = hear(progress, 'npc_meru_' + role, 0).progress;
    }
    trip = answer({ ...trip, at: task.at }, id, progress.rungs)!;
    expect(trip).toBeDefined();
  }
  trip.at = ascentSites.woodland;
  trip = { ...trip, foothills: 'descended' };
  const report = account(trip, again.diaryEvents ?? [], 7, 'poi_meru_base_camp')!;
  expect(report.outcome).toContain('one sealed gift');
  expect(account(trip, [report], 7, 'poi_meru_base_camp')).toBeUndefined();
});
