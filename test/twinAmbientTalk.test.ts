import { eventArtCandidates } from '../src/ui/eventArt';
import { describe, expect, it } from 'vitest';
import { campPeople, doingLine } from '../src/content/campLife';
import { campable, encampmentOn, wayIn } from '../src/content/encampments';
import type { Circumstance, EventStranger } from '../src/content/events';
import type { DiaryEventEntry } from '../src/content/diaryEvents';
import { happeningNow, surroundingsAt } from '../src/content/happenings';
import { strangersMet } from '../src/content/people';
import { fieldMap } from '../src/content/places';
import type { Rumour } from '../src/content/rumours';
import { ambientTopics } from '../src/content/npcDialogue';
import { npcProfile, npcWardrobe } from '../src/content/npcFactory';
import { APPEARANCE_KITS, PAINTED_APPEARANCE } from '../src/content/npcAppearance';
import { twinCampDressingSpots, twinCampRouteTiles } from '../src/content/twinCampDressing';
import { travellersOn, walkedRoad } from '../src/content/travellers';
import { paintedFaceFor } from '../src/ui/StrangerFace';
import { buildFieldMap } from '../src/world/fieldMap';
import { TWIN_MAP } from '../src/world/twinGeneration';

const speaker = `${TWIN_MAP}:company_carrier`;
const stranger: EventStranger = {
  id: speaker, culture: 'harappan', givenName: 'Saalik', role: 'carrier, with a loaded back',
  look: { body: 'traveller-carrier', skin: 'as-painted', cloth: 'undyed', second: 'indigo', portraitId: 'harappan-f-04' }
};
const roll = () => 0;
const now: Circumstance = {
  fieldMapId: TWIN_MAP, occasion: 'road', day: 9, shelter: null, holds: [], seen: [], met: [speaker]
};
const road = { road: true, culture: 'harappan', biome: 'hills', standing: 'heard-of', warm: true } as const;
const built = buildFieldMap(fieldMap(TWIN_MAP)!, { seed: 'camps' });
const smallTalk = { kind: 'small-talk', asked: true };
const campTalk = { kind: 'camp-talk', asked: true };

describe('Twin Cities ambient conversations', () => {
  it('makes every existing watercolor available in a compatible generated wardrobe', () => {
    const wardrobes = [
      ['harappan', 'traveller-carrier', false], ['maru', 'traveller-nomad', false],
      ['kia', 'traveller-carrier', false], ['kia', 'traveller-carrier', true],
      ['asura_hybrid', 'traveller-asura', false]
    ] as const;
    const used = new Set(wardrobes.flatMap(([culture, body, elder]) => {
      const bodies = npcWardrobe(culture, body, elder);
      return APPEARANCE_KITS.filter((kit) => kit.culture === culture && bodies.includes(kit.look.body))
        .map(({ look }) => look.portraitId);
    }));
    expect([...used].sort()).toEqual(Object.keys(PAINTED_APPEARANCE).sort());
  });

  it('uses observation to choose the Lothal topic and craft to open a same-card follow-up', () => {
    const map = 'field_map_lothal';
    const context = { ...road, map, biome: 'coast' as const, occupation: 'carrier' };
    const id = `${map}:company_carrier`;
    const skills = { observation: 4, endurance: 2, craft: 2 };
    const local = (attributes: typeof skills) =>
      ambientTopics(id, { ...context, attributes }, 9).find(({ id }) => id === 'notice');
    expect(local({ ...skills, observation: 2 })).toBeUndefined();
    expect(local(skills)?.line).toContain('slack line');
    expect(local(skills)?.followUps).toBeUndefined();
    expect(local({ ...skills, craft: 4 })?.followUps?.[0]?.line).toContain('soft mud');
  });

  it('keeps caravan packing advice specific to the stage, occupation and skill', () => {
    const context = { road: false as const, map: TWIN_MAP, kind: 'adventurers' as const, slot: 'leader' as const,
      elamite: true, occupation: 'caravan master', attributes: { observation: 2, craft: 5, endurance: 2 } };
    const task = (facts: typeof context & { stage: 'packing' | 'established' }) =>
      ambientTopics(`${TWIN_MAP}:elamite-1-master`, facts, 9).find(({ id }) => id === 'campTask');
    expect(task({ ...context, stage: 'established' })).toBeUndefined();
    expect(task({ ...context, stage: 'packing' })?.followUps?.[0]?.line).toContain('wheel rope');
    expect(task({ ...context, attributes: { ...context.attributes, craft: 2 }, stage: 'packing' })?.followUps)
      .toBeUndefined();
  });

  it('keeps displayed lines stable on the same day and cools down heard lines for three days', () => {
    const first = ambientTopics(speaker, road, 9);
    const greeting = first[0]!;
    expect(greeting.id).toBe('greeting');
    expect(first).toHaveLength(3);
    const history = Object.fromEntries(first.map(({ historyKey }) => [historyKey, 9]));
    expect(ambientTopics(speaker, road, 9, history)).toEqual(first);
    for (const day of [10, 11]) {
      const next = ambientTopics(speaker, road, day, history);
      expect(next[0]?.id).toBe('greeting');
      expect(next.some((topic) => topic.historyKey in history)).toBe(false);
    }
    const other = ambientTopics(`${TWIN_MAP}:company_pilgrim`, road, 10, history);
    expect(other.every((topic) => !(topic.historyKey in history))).toBe(true);
  });

  it('moves from hearsay to observed reeds and unlocks a speaker-specific follow-up', () => {
    const context = { ...road, map: TWIN_MAP };
    const first = ambientTopics(speaker, context, 9);
    const heard = first.find(({ id }) => id === 'reedBank')!;
    expect(heard.line).toContain('They say Irekha');
    expect(first).toHaveLength(5);
    expect(first.some(({ id }) => id === 'reedWork')).toBe(false);

    const after = { ...context, holds: ['discovery_twin_banks'] };
    const second = ambientTopics(speaker, after, 9, { [heard.historyKey]: 9 });
    const observed = second.find(({ id }) => id === 'reedBank')!;
    expect(observed.line).toContain('for yourself');
    expect(observed.followUps?.[0]).toMatchObject({ id: 'reedWork' });
    expect(observed.followUps?.[0]?.followUps?.[0]).toMatchObject({ id: 'riverDetail' });
    expect(second.some(({ id }) => id === 'reedWork')).toBe(false);
    const on = { [observed.historyKey]: 9 };
    expect(ambientTopics(speaker, after, 10, on).some(({ id }) => id === 'reedWork')).toBe(true);
    expect(ambientTopics(speaker, after, 10, on).some(({ id }) => id === 'reedBank')).toBe(false);
    expect(ambientTopics(`${TWIN_MAP}:company_pilgrim`, after, 10, on).some(({ id }) => id === 'reedWork')).toBe(false);
  });

  it.each([
    ['field_map_lothal', 'discovery_ghost_mangrove_channel'],
    ['field_map_narmada', 'discovery_terrace_water'],
    ['field_map_dwarka', 'discovery_seawall_courses'],
    ['field_map_aravali', 'discovery_three_crossings']
  ])('responds to finished field work at %s', (map, observation) => {
    const person = `${map}:company_carrier`;
    const context = { ...road, map, occupation: 'carrier', holds: [observation] };
    const fieldNotes = ({ id }: { id: string }) => id === 'fieldNotes';
    expect(ambientTopics(person, context, 9).some(fieldNotes)).toBe(false);
    const after = { ...context, completed: [observation] };
    const share = ambientTopics(person, after, 9).find(fieldNotes)!;
    expect(share.discloses).toBe(observation);
    expect(share.followUps).toHaveLength(1);
    const memory = { [share.historyKey]: 9, [`ambient:${person}:disclosed:${observation}`]: 9 };
    expect(ambientTopics(person, after, 10, memory).find(fieldNotes)).toMatchObject({ label: 'Ask what they remember' });
  });

  it('gives quest news only to a local role during the relevant beat', () => {
    const map = 'field_map_aravali';
    const id = `${map}:company_carrier`;
    const rumour = 'story:storyline_guyuk:rumour';
    const absent = 'story:storyline_guyuk:absent';
    const context = { ...road, map, occupation: 'carrier' };
    const news = (facts: typeof context & { flags?: string[] }) =>
      ambientTopics(id, facts, 9).find(({ id }) => id === 'questNews');
    expect(news(context)).toBeUndefined();
    expect(news({ ...context, flags: [rumour] })?.line).toContain('herbalist’s name');
    expect(news({ ...context, occupation: 'pilgrim', flags: [rumour] })).toBeUndefined();
    expect(news({ ...context, map: 'field_map_lothal', flags: [rumour] })).toBeUndefined();
    expect(news({ ...context, flags: [rumour, absent] })?.line).toContain('trays watered');
    expect(news({ ...context, flags: [rumour, absent, 'story:storyline_guyuk:ruins'] })).toBeUndefined();
  });

  it('reconstructs personal history from a meal with this caravan master alone', () => {
    const { world, placed } = built;
    const positions = placed.map(({ poi, at }) => ({ poiId: poi.id, at }));
    const camp = Array.from({ length: 60 }, (_, day) => encampmentOn(world, TWIN_MAP, positions, day))
      .find((camp) => camp?.caravan)!;
    const [master, handler] = campPeople(camp, TWIN_MAP, world.seed);
    const around = surroundingsAt(world, camp.at, TWIN_MAP, null, roll)!;
    const eventAt = (person: typeof master, diaryEvents: readonly DiaryEventEntry[] = []) =>
      happeningNow({ ...now, day: camp.from + 1, diaryEvents }, roll, {
        ...around, campPerson: { person, doing: 'by the fire', activity: 'meal', meal: true }
      }, [], campTalk)!;
    const first = eventAt(master);
    const meal: DiaryEventEntry = {
      id: '1', eventId: first.id, origin: 'woven', choiceId: 'eat', choiceLabel: 'Eat with them',
      title: first.title, prose: first.prose, outcome: '', fieldMapId: TWIN_MAP, day: camp.from + 1, art: null
    };
    expect(first.topics?.some(({ id }) => id === 'mealMemory')).toBe(false);
    expect(eventAt(master, [{ ...meal, choiceId: 'go' }]).topics?.some(({ id }) => id === 'mealMemory')).toBe(false);
    expect(eventAt(handler, [meal]).topics?.some(({ id }) => id === 'mealMemory')).toBe(false);
    const remembered = eventAt(master, [meal]);
    expect(remembered.topics?.find(({ id }) => id === 'mealMemory')?.line).toContain('the bowl we shared');
    expect(remembered.choices).toEqual(first.choices);
    const stay = { ...meal, choiceId: 'stay', subjectId: camp.id, campResidents: [`${TWIN_MAP}:${master.id}`] };
    expect(eventAt(master, [stay]).topics?.some(({ id }) => id === 'fireAgain')).toBe(true);
    expect(eventAt(handler, [stay]).topics?.some(({ id }) => id === 'fireAgain')).toBe(false);
    expect(eventAt(master, [{ ...stay, subjectId: 'different-visit' }]).topics?.some(({ id }) => id === 'fireAgain')).toBe(false);
  });

  it('derives identity details consistently and rolls attributes independently of appearance', () => {
    const person = { ...stranger, id: 'company_carrier', culture: 'harappan' } as const;
    const first = npcProfile(TWIN_MAP, 'camps', person);
    expect(npcProfile(TWIN_MAP, 'twins:camps', person)).toEqual(first);
    expect(new Set(first.traits).size).toBe(2);
    expect(Object.values(first.attributes).every((value) => value >= 1 && value <= 5)).toBe(true);
    expect(npcProfile(TWIN_MAP, 'camps', {
      ...person, culture: 'kia', look: { ...person.look, portraitId: 'kia-m-03' }
    }).attributes).toEqual(first.attributes);
    expect(first.background).toMatch(/clay jars|market gate/);
    const cook = npcProfile(TWIN_MAP, 'camps', { ...person, role: 'camp cook' });
    expect(cook.background).toMatch(/cook for a house|tending a pot/);
  });

  it('lets a patient carrier explain the work in their own voice', () => {
    const context = { ...road, occupation: 'carrier' };
    const reply = (traits: string[]) => ambientTopics(speaker, { ...context, traits }, 9)
      .find(({ id }) => id === 'work')?.line;
    expect(reply(['patient'])).toContain('show you the knot');
    expect(reply(['reserved']) ?? '').not.toContain('show you the knot');
  });

  it('shows live news while retaining the existing choice effects, and works on other maps', () => {
    const { world, placed } = built;
    const rumour: Rumour = { id: 'rumour:place:bank', kind: 'place', place: 'Reedwright’s Bank', poiId: 'bank', person: null };
    const around = { ...surroundingsAt(world, placed[0]!.at, TWIN_MAP, null, roll)!, stranger, talk: { warm: true, standing: 'known', rumour } } as const;
    const repeat = happeningNow(now, roll, around, [], smallTalk)!;
    expect(repeat.topics?.[0]).toMatchObject({ id: 'news', line: expect.stringContaining(rumour.place) });
    expect(repeat.choices[0]?.sets).toContain(`told:${rumour.id}@${rumour.poiId}@${speaker}`);
    expect(happeningNow({ ...now, met: [] }, roll, around, [], smallTalk)).toBeNull();
    const legacy = happeningNow({ ...now, fieldMapId: 'field_map_lothal' }, roll, around, [], smallTalk);
    expect(legacy?.topics?.[0]).toMatchObject({ id: 'news', line: expect.stringContaining(rumour.place) });
  });

  it('reconstructs a Twin Cities road traveller from the journey seed', () => {
    const traveller = travellersOn(TWIN_MAP, built.world.seed).find((person) => person.npcId === null)!;
    expect(strangersMet([`${TWIN_MAP}:${traveller.id}`], 'camps')[0]?.traveller).toEqual(traveller);
  });

  it('keeps introductions and meal effects, and dresses camps away from their residents and approaches', () => {
    const { world, placed } = built;
    const places = placed.map(({ poi, at }) => ({ poiId: poi.id, at }));
    const placedTiles = places.map(({ at }) => at);
    const kinds = new Set<string>();
    for (let day = 1; day < 70 && kinds.size < 3; day++) {
      const camp = encampmentOn(world, TWIN_MAP, places, day);
      if (!camp || day !== camp.from + 1 || kinds.has(camp.kind)) continue;
      kinds.add(camp.kind);
      const person = campPeople(camp, TWIN_MAP, world.seed)[0]!;
      const memory = strangersMet([`${TWIN_MAP}:${person.id}`], 'camps');
      expect(memory[0]?.traveller).toEqual(person);
      const campPerson = { person, activity: 'meal', doing: doingLine(camp.kind, person.slot, 'meal'), meal: true } as const;
      const around = { ...surroundingsAt(world, camp.at, TWIN_MAP, null, roll)!, campPerson };
      const first = happeningNow(now, roll, around, [], campTalk)!;
      const known = happeningNow({ ...now, met: [`${TWIN_MAP}:${person.id}`] }, roll, around, [], campTalk)!;
      expect(first.topics?.[0]?.line).toContain('your bowl');
      expect(known.choices).toEqual(first.choices);
      expect(eventArtCandidates(known)[0]?.key).toBe(`woven-camp-meal-${camp.caravan ? 'elamite' : camp.kind}`);
      expect(known.topics?.[0]?.line).toContain('your bowl');

      const way = wayIn(world, camp, walkedRoad(world, TWIN_MAP, places), placedTiles);
      const reserved = twinCampRouteTiles(world, camp, way, places);
      const spots = twinCampDressingSpots(world, camp, placedTiles, reserved);
      expect(spots.length).toBeGreaterThan(0);
      expect(spots.length).toBeLessThanOrEqual(3);
      for (const p of spots) {
        expect(campable(world, p)).toBe(true);
        expect(Math.max(Math.abs(p.x - camp.at.x), Math.abs(p.y - camp.at.y))).toBe(3);
        expect(reserved.has(`${p.x},${p.y}`)).toBe(false);
      }
      const occupied = new Set(world.tiles.flat().map(({ x, y }) => `${x},${y}`));
      expect(twinCampDressingSpots(world, camp, placedTiles, occupied)).toEqual([]);
    }
    expect([...kinds].sort()).toEqual(['adventurers', 'drovers', 'pilgrims']);
  });

  it('uses the pinned portrait ID across contexts and omits an absent painting', () => {
    expect(paintedFaceFor(stranger)).toContain('harappan-f-04');
    expect(paintedFaceFor({ ...stranger, id: 'field_map_lothal:company_carrier' })).toBe(paintedFaceFor(stranger));
    const missing = { ...stranger, look: { ...stranger.look, portraitId: 'missing' } };
    expect(paintedFaceFor(missing)).toBeNull();
  });
});
