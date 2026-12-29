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
import { settleSomaRail, somaRailTicket } from '../src/content/somaRail';

const service = railwayService(MERU_RAIL_SERVICE)!;
const [head, plateau, foothills] = service.stations;
const party = changeExpeditionParty(undefined, { type: 'form' })!;
const cargo = { item_prepared_food: 2, item_water_skin: 1 };

function ride(back = false, intermediate = false) {
  const [from, to] = back ? [foothills!, head!] : [head!, foothills!];
  const seed = 'soma-rail-' + back + intermediate;
  localStorage.clear();
  const state: Journey = { ...loadJourney(seed), fieldMapId: from.map, expeditionParty: party,
    activeExpedition: { ...prepareSoma()!, cargo }, flags: [SOMA_ACCEPTED] };
  if (back) {
    state.activeExpedition = { ...prepareSoma()!, cargo, phase: 'arrived', foot: { controller: 'varuna',
      at: { x: 1, y: 1 }, companions: [{ id: 'mithra', at: { x: 2, y: 1 }, order: 'follow' }] } };
    state.flags!.push(SOMA_COLLECTED, SOMA_PERMISSION);
    state.satchel = { [SOMA_SPECIMEN]: 1 };
    state.progress.rungs = { discovery_meru_western_stalks: 0, discovery_meru_eastern_stalks: 0 };
    expect(somaRailTicket(state, from.map, to.map, false)).toBeUndefined();
  }
  const id = somaRailTicket(state, from.map, to.map, true)!;
  expect(id).toBeTruthy();
  expect(somaRailTicket(state, from.map, plateau!.map, true)).toBeUndefined();
  const booking = beginRailJourney(state, service, { boarding: from, intendedStop: to.id, passengers: [],
    expedition: { id, party }, passengerSeed: seed, runId: seed, direction: back ? 'returning' : 'outbound', localMinute: 360 }, DAY_MS)!;
  const offer = offers(from.map).find(o => o.mode === 'rail' && o.to === to.map)!;
  const passage = acknowledge(depart(offer, booking.travelled, seed));
  const stop = travelRailCheckpoints(booking, seed, 0, seed, () => true, DAY_MS, !intermediate)!;
  saveJourney(seed, { ...state, ...stop, passage, railJourney: { ...stop.railJourney!, onPlatform: true } });
  return loadJourney(seed);
}

describe('Soma rail settlement', () => {
  it('resumes a qualified outbound ticket, preserving supplies, time and fieldwork', () => {
    const saved = ride();
    const result = settleSomaRail(saved, foothills!, DAY_MS)!;
    expect(result.activeExpedition).toMatchObject({ phase: 'arrived', cargo });
    expect(Object.keys(result)).toEqual(['activeExpedition']);
    expect(settleSomaRail({ ...saved, ...result }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, travelled: saved.travelled + 1 }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, flags: [] }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, activeExpedition: prepareSoma() }, foothills!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, railJourney: { ...saved.railJourney!, expeditionId: 'meru-soma' } }, foothills!, DAY_MS)).toBeUndefined();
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

  it('refunds once, preserves the specimen for Ila and keeps one passenger diary entry', () => {
    const saved = ride(true);
    expect(settleSomaRail({ ...saved, satchel: {} }, head!, DAY_MS)).toBeUndefined();
    expect(settleSomaRail({ ...saved, expeditionParty: undefined }, head!, DAY_MS)).toBeUndefined();
    const result = settleSomaRail(saved, head!, DAY_MS)!;
    expect(result.activeExpedition).toMatchObject({ phase: 'returned', cargo: {} });
    expect(result.satchel).toEqual({ ...cargo, [SOMA_SPECIMEN]: 1 });
    expect(result.flags).toContain(SOMA_FIELDWORK_RETURNED);
    expect(settleSomaRail({ ...saved, ...result }, head!, DAY_MS)).toBeUndefined();
    const land = (entries = saved.diaryEvents) => passengerLanding(saved.passage, head!.map, saved.passage!.landing,
      entries, saved.travelled, DAY_MS)!.diaryEvents;
    expect(land(land())).toHaveLength(1);
  });
});
