// @vitest-environment jsdom
//
// Saved journeys.
//
// There was no test here until the shape changed, which is the wrong order: the save is the one
// thing in the game that outlives the session, and a mistake in it is a mistake in somebody's
// walk rather than in a render. The version bump is what protects that, so the version bump is
// what these check.

import { afterEach, describe, expect, it } from 'vitest';

import { SAVE_VERSION, hasBegun, loadJourney, saveJourney } from '../src/save';
import { readShowing, writeShowing } from '../src/ui/preferences';
import { emptyProgress } from '../src/journey';
import { fieldMaps } from '../src/content/places';
import { bindNpcAppearances, rememberNpcAppearance } from '../src/content/npcAppearance';
import { isGeneratedTraveller, travellersOn } from '../src/content/travellers';
import { hasLeftArrival } from '../src/content/encounterState';
import { isPagesPreview, resetOnce, eraseRetiredStorage, journeyStorageKey, LAST_SEED_KEY, worldStorageKey } from '../src/storageKeys';
import { caravanRoad } from '../src/world/caravan';
import { prepareExpedition } from '../src/content/expedition';
import { expeditionAt, HARAPPA_WORKSHOP } from '../src/content/expeditionDefinitions';
import { changeExpeditionParty, partyMembers, partySize, memberDuty, EXPEDITION_TRAINEES } from '../src/content/expeditionParty';
import { rangePeople } from '../src/content/archeryPeople';
import { ENKIDU_FOLLOWS, ENKIDU_JOINED } from '../src/content/enkidu';

const SEED = 'save-test';

afterEach(() => {
  localStorage.clear();
});

/** Write a payload straight to storage, bypassing `saveJourney`, to imitate an older build. */
function writeRaw(payload: unknown): void {
  localStorage.setItem(journeyStorageKey(SEED), JSON.stringify(payload));
}

describe('current journeys', () => {
  it('round trips an optional expedition without changing the walker, Enkidu or recruited profiles', () => {
    const journal = {};
    const before = loadJourney(SEED);
    writeRaw({ ...before, characterId: 'mithra', flags: [ENKIDU_JOINED, ENKIDU_FOLLOWS] });
    expect(loadJourney(SEED).expeditionParty).toBeUndefined();
    expect(changeExpeditionParty(undefined, { type: 'invite', id: EXPEDITION_TRAINEES[0].id })).toBeUndefined();
    let party = changeExpeditionParty(undefined, { type: 'form' })!;

    bindNpcAppearances(SEED, journal);
    const trainees = EXPEDITION_TRAINEES.map(({ id, actorId }) => {
      const person = rangePeople(SEED).find(({ profile }) => profile.key === id)!;
      expect(person.actor.id).toBe(actorId);
      return person;
    });
    for (const { profile, look } of trainees) rememberNpcAppearance(journal, profile.key, look);
    for (const { id } of EXPEDITION_TRAINEES) party = changeExpeditionParty(party, { type: 'invite', id })!;
    const { id } = EXPEDITION_TRAINEES[0];
    expect(changeExpeditionParty(party, { type: 'invite', id })).toBe(party);
    expect(changeExpeditionParty(party, { type: 'form' })).toBe(party);
    const assigned = changeExpeditionParty(party, { type: 'assign', id, duty: 'supplies' })!;
    expect(assigned.recruits).toEqual([{ id, duty: 'supplies' }, { id: EXPEDITION_TRAINEES[1].id, duty: 'archery' }]);
    const reassigned = changeExpeditionParty(assigned, { type: 'assign', id: 'mithra', duty: 'leadership' })!;
    expect(reassigned.duties.mithra).toBe('leadership');
    saveJourney(SEED, { ...loadJourney(SEED), expeditionParty: reassigned, npcAppearances: journal });

    const restored = loadJourney(SEED);
    expect(restored).toMatchObject({ characterId: 'mithra', flags: [ENKIDU_JOINED, ENKIDU_FOLLOWS], expeditionParty: reassigned });
    bindNpcAppearances(SEED, restored.npcAppearances ?? {});
    expect(rangePeople(SEED).filter(({ profile }) => trainees.some(person => person.profile.key === profile.key))).toEqual(trainees);
    const members = partyMembers(restored.expeditionParty!);
    expect(partySize(restored.expeditionParty!)).toBe(4);
    expect(members.map(m => m.id)).toEqual(['varuna', 'mithra', ...EXPEDITION_TRAINEES.map(t => t.id)]);
    for (const member of members) expect(memberDuty(restored.expeditionParty, member.id)).toBe(member.duty);
    expect(memberDuty(restored.expeditionParty, 'unknown')).toBeUndefined();
    const dismissed = changeExpeditionParty(restored.expeditionParty, { type: 'dismiss', id })!;
    expect(dismissed.recruits).toEqual([reassigned.recruits[1]]);
    expect(changeExpeditionParty(dismissed, { type: 'assign', id, duty: 'scouting' })).toBe(dismissed);
  });

  it('round trips a travel checkpoint and drops retired cargo if its route is invalid', () => {
    const before = { ...loadJourney(SEED), characterId: 'mithra', travelled: 15, discovered: ['19,17'],
      satchel: { material_reed_fibre: 3 }, flags: [ENKIDU_JOINED, ENKIDU_FOLLOWS] };
    expect(before.activeExpedition).toBeUndefined();
    const activeExpedition = {
      ...prepareExpedition(HARAPPA_WORKSHOP, HARAPPA_WORKSHOP.vehicles[0], [{ x: 19, y: 17 }, { x: 19, y: 18 }]),
      phase: 'returning' as const, checkpoint: 1, issued: true, cargo: { item_reed_mat: 1, item_date_block: 2, item_old_keepsake: 1 }
    };
    saveJourney(SEED, { ...before, activeExpedition });
    expect(loadJourney(SEED)).toMatchObject({ ...before, satchel: {}, activeExpedition: { ...activeExpedition, issued: false, cargo: {} } });
    writeRaw({ ...before, activeExpedition: { ...activeExpedition, checkpoint: 11 } });
    expect(loadJourney(SEED).activeExpedition).toMatchObject({
      phase: 'returning', route: [], checkpoint: 0, issued: true, cargo: {}
    });
  });

  it('keeps valid expedition entries when older or malformed data includes duplicate or ineligible recruits', () => {
    const before = loadJourney(SEED);
    const [first, second] = EXPEDITION_TRAINEES;
    writeRaw({ ...before, discovered: ['9,3'], expeditionParty: {
      duties: { varuna: 'retired-duty', mithra: 'archery' },
      recruits: [null, { id: 'npc_enkidu', duty: 'scouting' }, { id: first.id, duty: 'scouting' },
        { id: first.id, duty: 'leadership' }, { id: second.id, duty: 'invalid' }, { id: second.id, duty: 'supplies' }]
    } });
    expect(loadJourney(SEED)).toMatchObject({
      discovered: ['9,3'],
      expeditionParty: {
        duties: { varuna: 'leadership', mithra: 'archery' },
        recruits: [{ id: first.id, duty: 'scouting' }, { id: second.id, duty: 'supplies' }]
      }
    });
  });

  it.each(fieldMaps.map(({ id }) => id))('restores NPC identity and compact history on %s', (map) => {
    const before = loadJourney(SEED);
    const journal = {};
    bindNpcAppearances(SEED, journal);
    const traveller = travellersOn(map, SEED).find(isGeneratedTraveller)!;
    const person = `${map}:${traveller.id}`;
    rememberNpcAppearance(journal, person, traveller.look);
    const eventDays = { [`ambient:${person}:greeting`]: 2, [`ambient:${person}:disclosed:sample`]: 2 };
    saveJourney(SEED, { ...before, met: [person], npcAppearances: journal, eventDays });
    const restored = loadJourney(SEED);
    bindNpcAppearances(SEED, restored.npcAppearances ?? {});
    expect(travellersOn(map, SEED).find(({ id }) => id === traveller.id)).toEqual(traveller);
    expect(restored.met).toEqual([person]);
    expect(restored.eventDays).toEqual(eventDays);
  });

  it('round trips every part of a snapshot, including a pending wagon after arrival', () => {
    const journey = {
      ...loadJourney(SEED),
      characterId: 'enkidu',
      fieldMapId: 'field_map_dwarka',
      discovered: ['1,2'],
      reached: true,
      collection: { saltreed: { id: 'saltreed', kind: 'flora' as const } },
      progress: { ...emptyProgress(), words: ['word_kia_thal'] },
      satchel: { material_reed: 3 },
      nodesByMap: { field_map_dwarka: { '12,30,material_reed': { left: 1, day: 1 } } },
      travelled: 90_000,
      seenEvents: ['woven:dream:wetland'],
      met: ['field_map_dwarka:company_carrier'],
      eventDays: { 'woven:dream:wetland': 0 },
      flags: ['sheltered:somebody'],
      pinned: 'recipe_reed_rope',
      diaryEvents: [{
        id: 'sighting-1', eventId: 'woven:dream:wetland', origin: 'happening' as const,
        title: 'By the water', prose: 'Reeds.', choiceId: 'watch', choiceLabel: 'Watch',
        outcome: 'It passes.', day: 0, fieldMapId: 'field_map_dwarka',
        art: { collection: 'places' as const, key: 'kind-wilderness', take: 0 }
      }],
      encounters: {
        map: 'field_map_dwarka', arrival: { x: 2, y: 2 }, leftArrival: true, roadDay: 1,
        pending: [{ kind: 'wagon' as const, id: 'sinauli', vehicle: 'sinauli-wagon', at: { x: 5, y: 2 } }]
      }
    };
    saveJourney(SEED, journey);
    expect(loadJourney(SEED)).toEqual({ ...journey, nodesByMap: {}, satchel: {}, pinned: undefined });
    expect(hasBegun(loadJourney(SEED))).toBe(true);
  });

  it('discards old versions wholesale even when stored at the new key', () => {
    writeRaw({ ...loadJourney(SEED), version: SAVE_VERSION - 1, discovered: ['3,4'],
      fieldMapId: 'field_map_dwarka', flags: ['known'], travelled: 9 });
    expect(hasBegun(loadJourney(SEED))).toBe(false);
    expect(loadJourney(SEED)).toMatchObject({ discovered: [], flags: [], travelled: 0 });
    expect(localStorage.getItem(journeyStorageKey(SEED))).toBeNull();
  });

  it('discards incomplete and corrupt snapshots', () => {
    writeRaw({ version: SAVE_VERSION, discovered: ['3,4'], travelled: 9 });
    expect(hasBegun(loadJourney(SEED))).toBe(false);
    localStorage.setItem(journeyStorageKey(SEED), 'not-json');
    expect(hasBegun(loadJourney(SEED))).toBe(false);
    expect(localStorage.getItem(journeyStorageKey(SEED))).toBeNull();
  });

  it('retains current data and preferences while removing the retired namespace', () => {
    const kept = [journeyStorageKey(SEED), worldStorageKey(SEED, 'field_map_dwarka'), LAST_SEED_KEY,
      'varuna:showing', 'other-app:journey'];
    const retired = [`south-of-tethys:${SEED}`, `south-of-tethys:world:${SEED}:field_map_dwarka`, 'south-of-tethys:last-seed'];
    for (const key of [...kept, ...retired]) localStorage.setItem(key, 'present');
    expect(eraseRetiredStorage(localStorage)).toBe(true);
    expect(eraseRetiredStorage(localStorage)).toBe(false);
    for (const key of kept) expect(localStorage.getItem(key)).toBe('present');
    for (const key of retired) expect(localStorage.getItem(key)).toBeNull();
  });

  it('starts with a fresh journey and the same reading preferences after simulated retirement', () => {
    const prefs = { satchelRibbon: false, readingSize: 'large', hints: false } as const;
    writeShowing(prefs);
    const fresh = loadJourney(SEED);
    saveJourney(SEED, { ...fresh, travelled: 42 });
    expect(loadJourney(SEED).travelled).toBe(42);
    expect(eraseRetiredStorage(localStorage, SAVE_VERSION + 1)).toBe(true);
    expect(loadJourney(SEED)).toEqual(fresh);
    expect(hasBegun(loadJourney(SEED))).toBe(false);
    expect(readShowing()).toEqual(prefs);
  });

  it('retires the v20 journey once when both maps ship, preserving display and later storage', () => {
    const old = ['world:old:field_map_lothal', 'last-seed', 'journey:old', 'rail-review:journey:old']
      .map(k => 'south-of-tethys-v20:' + k);
    const kept = ['south-of-tethys-v22:journey:new', 'south-of-tethys-v23:last-seed',
      'south-of-tethys-v20:display', 'varuna:showing', 'unrelated:world'];
    for (const k of [...old, ...kept]) localStorage.setItem(k, 'x');
    expect(eraseRetiredStorage(localStorage, 20)).toBe(false);
    expect(eraseRetiredStorage(localStorage)).toBe(true);
    expect(eraseRetiredStorage(localStorage)).toBe(false);
    for (const k of old) expect(localStorage.getItem(k)).toBeNull();
    for (const k of kept) expect(localStorage.getItem(k)).toBe('x');
  });

  it('unlocks sightings three tiles from arrival, including diagonals', () => {
    const arrival = { x: 6, y: 8 };
    expect(hasLeftArrival(arrival, arrival)).toBe(false);
    expect(hasLeftArrival(arrival, { x: 8, y: 10 })).toBe(false);
    expect(hasLeftArrival(arrival, { x: 3, y: 8 })).toBe(true);
    expect(hasLeftArrival(arrival, { x: 9, y: 11 })).toBe(true);
  });
});

it('retains the active v22 road, diary and protected stock through repeated boots',()=>{
  const map='field_map_lothal';
  const trip=prepareExpedition(expeditionAt(map,'poi_lothal_camp')!,'vehicle_ox_cart',[]);
  const parts=caravanRoad(trip,SEED);
  const prefs={satchelRibbon:false,readingSize:'large',hints:false} as const;
  writeShowing(prefs);
  const saved={...loadJourney(SEED),version:SAVE_VERSION,fieldMapId:map,discovered:['21,10'],
    satchel:{material_delta_rice:3,item_old_relic:1},flags:['story:storyline_guyuk:ruins','bow-injury'],
    expeditionParty:changeExpeditionParty(undefined,{type:'form'}),
    diaryEvents:[{id:'camp',eventId:'camp',origin:'happening',title:'Camp',prose:'Reeds.',choiceId:'watch',
      choiceLabel:'Watch',outcome:'It passes.',day:0,fieldMapId:map}],
    activeExpedition:{...trip,phase:'outbound',issued:true,checkpoint:2,route:parts[0]!.route,
      cargo:{item_date_block:2,item_water_skin:1,item_reed_mat:1,quest_letter:1,item_old_relic:1,material_soma_stalk:1},
      caravan:{version:1,seed:SEED,segment:0,signatures:parts.map(r=>r.signature),visited:['0/observe']}}};
  writeRaw(saved);
  for(let i=0;i<3;i++){
    const loaded=loadJourney(SEED);
    expect(loaded).toMatchObject({ ...saved, satchel: {item_old_relic:1,quest_letter:1}, activeExpedition: { ...saved.activeExpedition, issued: i === 0, cargo: {} } });
    expect(readShowing()).toEqual(prefs);
    saveJourney(SEED,loaded);
  }
});

it('retires v21 before loading and leaves a new journey intact across launches', () => {
  const retired = ['last-seed', 'journey:save-test', 'world:save-test:map', 'rail-review:journey:save-test:animation']
    .map(key => 'south-of-tethys-v21:' + key);
  for (const key of retired) localStorage.setItem(key, 'old');
  expect(resetOnce(localStorage)).toBe(true);
  for (const key of retired) expect(localStorage.getItem(key)).toBeNull();
  const fresh = loadJourney(SEED);
  expect(hasBegun(fresh)).toBe(false);
  saveJourney(SEED, { ...fresh, travelled: 42 });
  localStorage.setItem(retired[0]!, 'late write from an old tab');
  expect(resetOnce(localStorage)).toBe(false);
  expect(localStorage.getItem(retired[0]!)).toBe('late write from an old tab');
  expect(loadJourney(SEED).travelled).toBe(42);
});

it('isolates shared-origin previews even when built in production mode', () => {
  const live = new URL('https://lordlebu.github.io/4000BCESaraswathy/?seed=x');
  expect(isPagesPreview(live, true)).toBe(false);
  expect(isPagesPreview(live, false)).toBe(true);
  expect(isPagesPreview(new URL('pr/123/', live), true)).toBe(true);
});

it('keeps western discoveries separate from the current map across a v22 reload', () => {
  const remembered = ['24,30', '24,28', '16,24', '13,24', '9,14'];
  saveJourney(SEED, { ...loadJourney(SEED), fieldMapId: 'field_map_aravali',
    discovered: ['1,1'], somaFog: { field_map_meru_foothills: remembered } });
  expect(loadJourney(SEED)).toMatchObject({
    discovered: ['1,1'], somaFog: { field_map_meru_foothills: remembered }
  });
});

it('keeps regional survey marks across reloads without changing railway or story flags', () => {
  const before = loadJourney(SEED);
  const mark = 'survey:visited:poi_narmada_university';
  const flags = [ENKIDU_JOINED, 'meru:visited:poi_meru_base_camp'];
  writeRaw({ ...before, flags });
  expect(loadJourney(SEED).flags).toEqual(flags);
  writeRaw({ ...before, flags: [...flags, mark], surveyVisits: [mark, 'unrelated'] });
  const landed = loadJourney(SEED);
  expect(landed.flags).toEqual(flags);
  expect(landed.surveyVisits).toEqual([mark]);
  expect(saveJourney(SEED, landed)).toBe(true);
  expect(loadJourney(SEED)).toMatchObject({ flags, surveyVisits: [mark] });
});
