import { describe, expect, it } from 'vitest';
import { campPeople } from '../src/content/campLife';
import { caravanWitnessEvent, hospitalityOffer } from '../src/content/campHospitality';
import { CAMP_KINDS, encampmentOn } from '../src/content/encampments';
import { enkiduEncounter } from '../src/content/enkiduEncounter';
import { events } from '../src/content/events';
import { firstEvent } from '../src/content/firsts';
import { gestureForProcess } from '../src/content/making-gestures';
import { items, materials, recipes } from '../src/content/making';
import { allNpcs, fieldMaps } from '../src/content/places';
import { creatures, flora } from '../src/content/species';
import { beatEvent, storylines } from '../src/content/storylines';
import { isGeneratedTraveller, travellersOn } from '../src/content/travellers';
import { CAVE_POI } from '../src/content/twinStories';
import { SHELTER_ORDER } from '../src/game/night';
import { artCandidates, artNames, type ArtSelection } from '../src/ui/art';
import { eventArtCandidates } from '../src/ui/eventArt';
import { plateFor } from '../src/ui/plates';
import { placeCandidates } from '../src/ui/places';
import { portraitFor, portraitName } from '../src/ui/portraits';
import { NIGHT_MOMENTS, sceneCandidates } from '../src/ui/scenes';
import { paintedFaceFor } from '../src/ui/StrangerFace';
import { thingCandidates } from '../src/ui/things';
import { buildFieldMap } from '../src/world/fieldMap';
import { TWIN_MAP } from '../src/world/twinGeneration';
import { diaryContentCoverage } from '../tools/diary-art-inventory';

// The two rope recipes share this process. Spinning and weaving depict different acts.
const REQUIRED_GAPS = ['craft:process_twisting'];

describe('artwork coverage through production resolvers', () => {
  it('keeps the required artwork gap baseline precise', () => {
    const missing: string[] = [];
    function requireArt(id: string, art: ArtSelection | null | undefined) {
      if (!art) missing.push(id);
    }

    for (const process of new Set(recipes.map(recipe => recipe.process))) {
      const gesture = gestureForProcess(process);
      requireArt(`craft:${process}`, sceneCandidates(gesture, process.replace(/^process_/, ''))[0]);
    }

    for (const shelter of SHELTER_ORDER) {
      for (const moment of NIGHT_MOMENTS) {
        requireArt(`rest:${shelter}:${moment}`, sceneCandidates('rest', shelter, 0, moment)[0]);
      }
    }
    for (const ground of ['hills', 'mountains', 'snow', 'sky_island', 'sky_underside']) {
      for (const moment of NIGHT_MOMENTS) {
        requireArt(`rest:bedroll:${ground}:${moment}`, sceneCandidates('rest', 'bedroll', 0, moment, ground)[0]);
      }
    }
    for (const moment of NIGHT_MOMENTS) {
      requireArt(`rest:${CAVE_POI}:${moment}`, sceneCandidates('rest', 'camp', 0, moment, 'hills', CAVE_POI)[0]);
    }

    for (const map of fieldMaps) {
      for (const road of map.roads) requireArt(`${map.id}:travel:${road.to}`, artCandidates('events', [road.art])[0]);
      for (const plate of map.prologue?.plates ?? []) requireArt(`prologue:${plate.art}`, artCandidates('prologue', [plate.art])[0]);
      for (const first of map.firsts) requireArt(`${map.id}:first:${first.id}`, eventArtCandidates(firstEvent(first, '', ''))[0]);
      if (map.id === TWIN_MAP) {
        for (const id of map.pointsOfInterest) requireArt(`${map.id}:place:${id}`, placeCandidates(id)[0]);
      }
    }

    for (const event of events.filter(event => event.conditions.fieldMaps.includes(TWIN_MAP))) {
      requireArt(`event:${event.id}`, eventArtCandidates(event)[0]);
    }
    for (const storyline of storylines) {
      for (const beat of storyline.beats.filter(beat => beat.art)) {
        requireArt(`quest:${storyline.id}:${beat.id}`, eventArtCandidates(beatEvent(storyline, beat))[0]);
      }
    }
    const enkidu = enkiduEncounter([]);
    requireArt(`event:${enkidu.id}`, eventArtCandidates(enkidu)[0]);
    for (const choice of enkidu.choices.filter(choice => choice.outcomeArt)) {
      requireArt(`outcome:${enkidu.id}:${choice.id}`, artCandidates('events', [choice.outcomeArt])[0]);
    }

    const contextual = diaryContentCoverage();
    expect(contextual.some(row => row.kind === 'discovery' && row.reachable)).toBe(true);
    expect(contextual.some(row => row.kind === 'sub-location' && row.reachable)).toBe(true);
    for (const row of contextual.filter(row => row.reachable)) {
      requireArt(`${row.kind}:${row.place}:${row.id}`, row.art);
    }
    expect([...new Set(missing)].sort()).toEqual(REQUIRED_GAPS);
  });

  it('resolves pinned people and the artwork of actual camp visits', () => {
    for (const map of fieldMaps) {
      const { world, placed } = buildFieldMap(map, { seed: 'camps' });
      const travellers = travellersOn(map.id, world.seed).filter(isGeneratedTraveller);
      expect(travellers.length, map.id).toBeGreaterThan(0);
      for (const traveller of travellers) expect(paintedFaceFor(traveller), traveller.id).toBeTruthy();

      const places = placed.map(({ poi, at }) => ({ poiId: poi.id, at }));
      const kinds = new Set<string>();
      for (let cycle = 0; cycle < 32; cycle++) {
        const camp = encampmentOn(world, map.id, places, cycle * 6 + 1);
        if (!camp) continue;
        const kind = camp.caravan ? 'elamite' : camp.kind;
        if (kinds.has(kind)) continue;
        kinds.add(kind);

        const hospitality = hospitalityOffer(camp, map.id);
        expect(eventArtCandidates(hospitality)[0]?.key).toBe(hospitality.art);
        for (const person of campPeople(camp, map.id, world.seed)) {
          expect(paintedFaceFor(person), person.id).toBeTruthy();
        }
        if (camp.caravan) {
          for (const moment of ['arrival', 'departure'] as const) {
            const witness = caravanWitnessEvent(camp, moment, map.id);
            expect(eventArtCandidates(witness)[0]?.key).toBe(witness.art);
          }
        }
      }
      expect(kinds.size, map.id).toBeGreaterThan(0);
      if (map.id === TWIN_MAP) expect(kinds).toContain('elamite');
      else expect([...kinds].sort(), map.id).toEqual([...CAMP_KINDS].sort());
    }
  });

  it('ties optional illustrations to the subjects that can request them', () => {
    const species = new Map([...creatures, ...flora].map(species => [species.id, species]));
    for (const key of artNames('plates')) {
      expect(species.has(key), key).toBe(true);
      expect(plateFor(key), key).toContain(key);
    }
    for (const npc of allNpcs()) {
      const portrait = portraitFor(npc.id);
      if (portrait) expect(portrait).toContain(portraitName(npc.id));
    }
    for (const thing of [...items, ...materials]) {
      const category = 'kind' in thing ? `kind-${thing.kind}` : `class-${thing.classes[0]}`;
      for (const candidate of thingCandidates(thing.id)) {
        expect([thing.id, category], thing.id).toContain(candidate.key);
      }
    }
  });
});
