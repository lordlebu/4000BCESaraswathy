import { ARCHERY_POI } from '../src/content/archeryGround';
import { ASCENT_MAP, MERU_MAP } from '../src/content/meru';
import { discoveryEvent, subLocationEvent } from '../src/content/contextEvents';
import { discoveries, offeredAt } from '../src/content/knowledge';
import { emptyProgress } from '../src/journey';
import { authoredCampArt, eventArtBinding, eventArtCandidates, homesteadStageBinding, outcomeArtBinding } from '../src/ui/eventArt';
import biomes from '../data/biomes.json';
import { campPeople, campPlacements, caveCookCamp, doingLine } from '../src/content/campLife';
import { caravanWitnessEvent, hospitalityOffer } from '../src/content/campHospitality';
import { caravanStage } from '../src/content/elamiteCaravan';
import { ELAMITE_APPEARANCES } from '../src/content/elamitePeople';
import { CAMP_KINDS, effectiveCampKind, encampmentOn, setCaravanClock } from '../src/content/encampments';
import { ENKIDU_FOLLOWS, ENKIDU_JOINED, ENKIDU_MET } from '../src/content/enkidu';
import { enkiduEncounter } from '../src/content/enkiduEncounter';
import { events, type GameEvent } from '../src/content/events';
import { firstEvent } from '../src/content/firsts';
import { kindOf, surroundingsAt, wovenFor } from '../src/content/happenings';
import { homesteads } from '../src/content/homestead';
import { gestureForProcess, PROCESS_GESTURE } from '../src/content/making-gestures';
import { items, materials } from '../src/content/making';
import { PAINTED_APPEARANCE } from '../src/content/npcAppearance';
import { allNpcs, fieldMap, fieldMaps, poi, pointsOfInterest } from '../src/content/places';
import { creatures, flora } from '../src/content/species';
import { beatEvent, storylines } from '../src/content/storylines';
import { atHour, isGeneratedTraveller, travellersOn } from '../src/content/travellers';
import { CAVE_POI } from '../src/content/twinStories';
import { SHELTER_ORDER } from '../src/game/night';
import { endingBinding, journeyEdgeBinding, negotiationBinding, openingBinding, roadBinding } from '../src/ui/journeyArt';
import { markBinding } from '../src/ui/marks';
import { placeBinding } from '../src/ui/places';
import { plateBinding } from '../src/ui/plates';
import { portraitBinding, portraitName } from '../src/ui/portraits';
import { gatheringSceneSubject, NIGHT_MOMENTS, sceneBinding } from '../src/ui/scenes';
import { strangerFaceBinding } from '../src/ui/StrangerFace';
import { thingBinding } from '../src/ui/things';
import type { VisualBinding } from '../src/ui/visualBinding';
import { buildFieldMap } from '../src/world/fieldMap';
import { TWIN_MAP } from '../src/world/twinGeneration';
import type { VisualRequest } from './artwork-integrity';
import { gatheringArtRequests } from './gathering-art-requests';
import { now, sampleWovenHappenings } from './woven-samples';

function diaryContentRequests() {
  const ready = {
    ...emptyProgress(),
    rungs: Object.fromEntries(discoveries.map(discovery => [discovery.id, discovery.rungs.length - 1]))
  };
  return pointsOfInterest.flatMap(place => {
    const rooms = place.subLocations.map(room => ({
      kind: 'sub-location',
      id: `${place.id}-${room.id}`,
      place: place.id,
      prose: room.arrival ? 'authored' : 'transition',
      event: subLocationEvent({ ...ready, words: room.requires }, place.id, room)
    }));
    const ids = new Set([
      ...offeredAt(place.id, place.discoveries),
      ...place.subLocations.flatMap(room => room.discoveries)
    ]);
    const examinations = discoveries.filter(discovery => ids.has(discovery.id)).flatMap(discovery =>
      discovery.rungs.map((entry, index) => ({
        kind: 'discovery',
        id: discovery.id,
        place: place.id,
        rung: index,
        prose: entry.prompt ? 'authored' : 'transition',
        event: discoveryEvent({
          ...ready, rungs: { ...ready.rungs, [discovery.id]: index - 1 }, words: entry.requires
        }, discovery.id, place.id)
      }))
    );
    return [...rooms, ...examinations];
  });
}

export function diaryContentCoverage() {
  return diaryContentRequests().map(({ event, ...row }) => ({
    ...row,
    reachable: event !== null,
    art: event ? eventArtCandidates(event)[0] ?? null : null
  }));
}

/** A request inventory built from content and gameplay adapters, independently of binding tables. */
export function artworkCoverage(): VisualRequest[] {
  const requests: VisualRequest[] = [];
  const add = (subject: string, assignment: VisualBinding | undefined, options: {
    map?: string; required?: boolean; compatible?: VisualRequest['compatible'];
  } = {}) => requests.push({ subject, assignment, ...options });

  function addEvent(event: GameEvent, subject: string, map?: string, required = false) {
    const assignment = eventArtBinding(event);
    const camp = event.occasion === 'night' && event.conditions.camps.length === 1 ? event.conditions.camps[0] : null;
    const campMeal = camp && assignment?.state === 'shared' ? authoredCampArt(camp) : undefined;
    add(subject, assignment, { map, required, ...(campMeal && { compatible: art => art.folder === campMeal.folder && art.key === campMeal.key }) });
    for (const choice of event.choices) {
      add(`${subject}:outcome:${choice.id}`, outcomeArtBinding(event, choice), { map });
    }
    if (event.stranger) {
      const id = event.stranger.look.portraitId;
      add(`portrait:appearance:${id}`, strangerFaceBinding(id), { map, required: true, compatible: art => art.key === id });
    }
  }

  // Every authored happening is checked once. An empty map list means globally applicable.
  for (const event of events) {
    addEvent(event, `event:${event.id}`, event.conditions.fieldMaps.join(',') || undefined, true);
  }
  for (const arc of storylines) {
    for (const beat of arc.beats) addEvent(beatEvent(arc, beat), `quest:${arc.id}:${beat.id}`, arc.fieldMapId, Boolean(beat.art));
  }
  for (const flags of [[], [ENKIDU_MET], [ENKIDU_JOINED, ENKIDU_FOLLOWS]]) {
    addEvent(enkiduEncounter(flags), `event:enkidu:${flags.at(-1) ?? 'meeting'}`, TWIN_MAP, true);
  }

  const procedures = new Set<string>();
  for (const { map, event } of sampleWovenHappenings()) {
    const context = event.visualContext;
    // kindOf is the production template ID, even if its visual adapter forgot to emit context.
    const subject = ['woven', kindOf(event.id), context?.camp, context?.activity, context?.stage].filter(Boolean).join(':');
    const request = `${map}:${subject}`;
    if (!procedures.has(request)) {
      addEvent(event, subject, map);
      procedures.add(request);
    }
  }
  for (const map of fieldMaps) {
    for (const road of map.roads) {
      add(`travel:${road.to}`, roadBinding(road), { map: map.id, required: true });
      add(`travel:departure:${road.to}`, journeyEdgeBinding('depart', map.id), { map: map.id });
      add(`travel:arrival:${road.to}`, journeyEdgeBinding('arrive', road.to), { map: map.id });
    }
    for (const place of map.pointsOfInterest) {
      // The optional training entrance ships as prose until the owner approves its visual direction.
      add(`place:${place}`, placeBinding(place), { map: map.id, required: map.id === TWIN_MAP && place !== ARCHERY_POI,
        compatible: art => art.folder === 'places' &&
          (art.key === place || art.key === `${place}-painted` || art.key === `kind-${poi(place)?.kind}`) });
    }
    for (const plate of map.prologue?.plates ?? []) {
      add(`prologue:${plate.art}`, openingBinding(plate), { map: map.id, required: true });
    }
    for (const first of map.firsts) addEvent(firstEvent(first, '', ''), `first:${first.id}`, map.id, true);

    const { world, placed } = buildFieldMap(map, { seed: 'camps' });
    const places = placed.map(({ poi: place, at }) => ({ poiId: place.id, at }));
    const visited = new Set<string>();
    for (const traveler of travellersOn(map.id, world.seed).filter(isGeneratedTraveller)) {
      const id = traveler.look.portraitId;
      add(`portrait:appearance:${id}`, strangerFaceBinding(id), { map: map.id, required: true, compatible: art => art.key === id });
    }
    for (let cycle = 0; cycle < 32; cycle++) {
      const camp = encampmentOn(world, map.id, places, cycle * 6 + 1);
      if (!camp) continue;
      const kind = effectiveCampKind(camp);
      if (visited.has(kind)) continue;
      visited.add(kind);
      addEvent(hospitalityOffer(camp, map.id), `camp:${kind}:hospitality`, map.id, true);
      for (const person of campPeople(camp, map.id, world.seed)) {
        const id = person.look.portraitId;
        add(`portrait:appearance:${id}`, strangerFaceBinding(id), { map: map.id, required: true, compatible: art => art.key === id });
      }
      if (camp.caravan) {
        for (const stage of ['arrival', 'departure'] as const) {
          addEvent(caravanWitnessEvent(camp, stage, map.id), `caravan:${stage}`, map.id, true);
        }
        const welcomeAt = surroundingsAt(world, camp.at, map.id, null, () => 0, { camp });
        const welcome = welcomeAt && wovenFor(now('arriving', { fieldMapId: map.id }), welcomeAt, () => 0, 'camp', true)[0];
        if (welcome) addEvent(welcome, 'caravan:welcome', map.id, true);
        else add('caravan:welcome', undefined, { map: map.id });

        const roster = campPeople(camp, map.id, world.seed);
        let phase = atHour(6);
        setCaravanClock(world, () => phase);
        const sampled = new Set<string>();
        for (let day = Math.max(1, camp.from); day < camp.to; day++) {
          for (let hour = 6; hour < 24; hour++) {
            phase = atHour(hour);
            const stage = caravanStage(Math.max(1, camp.from), camp.to, day, hour)?.stage;
            const pose = campPlacements(world, camp, day, phase).find(p => p.slot === 'leader' && p.at);
            const person = roster[0];
            if (!stage || !pose || !person) continue;
            const meal = pose.activity === 'meal';
            const kind = meal ? 'meal' : 'conversation';
            const subject = `caravan:${stage}:${kind}`;
            if (sampled.has(subject)) continue;
            sampled.add(subject);
            const around = surroundingsAt(world, pose.at!, map.id, null, () => 0, {
              campPerson: { person, activity: pose.activity, stage, meal,
                doing: doingLine(person.kind, person.slot, pose.activity, person.elamiteRole) }
            });
            const talk = around && wovenFor(now('road', { fieldMapId: map.id, day }), around, () => 0, 'camp-talk', true)[0];
            if (talk) addEvent(talk, subject, map.id);
            else add(subject, undefined, { map: map.id });
          }
        }
        const around = surroundingsAt(world, camp.at, map.id, null, () => 0, { camp });
        const night = around && wovenFor(now('night', { fieldMapId: map.id }), around, () => 0, 'fireside', true)[0];
        if (night) addEvent(night, 'caravan:fireside', map.id, true);
        else add('caravan:fireside', undefined, { map: map.id });
      }
    }
    for (const kind of map.id === TWIN_MAP ? ['elamite'] : CAMP_KINDS) {
      if (!visited.has(kind)) add(`camp:${kind}:sample`, undefined, { map: map.id });
    }
    if (map.id === TWIN_MAP) {
      const cook = caveCookCamp(map.id, places, 1);
      const person = cook && campPeople(cook, map.id, world.seed)[0];
      for (const activity of ['meal', 'watch'] as const) {
        const subject = `cave-cook:${activity}`;
        const around = cook && person && surroundingsAt(world, cook.at, map.id, null, () => 0, {
          campPerson: { person, activity, doing: doingLine(person.kind, person.slot, activity, undefined, true),
            meal: activity === 'meal' }
        });
        const talk = around && wovenFor(now('road', { fieldMapId: map.id }), around, () => 0, 'camp-talk', true)[0];
        if (talk) addEvent(talk, subject, map.id, true);
        else add(subject, undefined, { map: map.id });
      }
    }
  }

  const placeMaps = new Map(fieldMaps.flatMap(map => map.pointsOfInterest.map(id => [id, map.id] as const)));
  // The development review has written place descriptions and field notes while its plates await review.
  for (const map of [MERU_MAP, ASCENT_MAP]) for (const place of fieldMap(map)?.pointsOfInterest ?? []) {
    placeMaps.set(place, map);
    add(`place:${place}`, placeBinding(place), { map });
  }
  for (const row of diaryContentRequests()) {
    if (!row.event) continue;
    const subject = `${row.kind}:${row.place}:${row.id}${'rung' in row ? `:${row.rung}` : ''}`;
    const map = placeMaps.get(row.place);
    // The upper commission uses the same written field-note treatment.
    // Other ascent events still require their own plates.
    const testimony = map === ASCENT_MAP && row.kind === 'discovery' &&
      ['discovery_meru_reeds', 'discovery_meru_passage', 'discovery_meru_charge'].includes(row.id);
    addEvent(row.event, subject, map, map !== MERU_MAP && !testimony);
  }
  for (const { id } of allNpcs()) {
    const name = portraitName(id);
    add(`portrait:${id}`, portraitBinding(id), { compatible: art =>
      art.folder === 'portraits' && [name, `${name}-painted`].includes(art.key) });
  }
  for (const id of [...Object.keys(PAINTED_APPEARANCE), ...Object.values(ELAMITE_APPEARANCES).map(kit => kit.portraitId)]) {
    add(`portrait:appearance:${id}`, strangerFaceBinding(id), { required: true, compatible: art => art.key === id });
  }
  for (const { id } of [...creatures, ...flora]) {
    add(`plate:${id}`, plateBinding(id), { compatible: art => art.folder === 'plates' && art.key === id });
  }
  for (const thing of [...items, ...materials]) add(`item:${thing.id}`, thingBinding(thing.id));
  for (const process of Object.keys(PROCESS_GESTURE).filter(id => id !== 'process_gathering')) {
    const word = process.replace(/^process_/, '');
    add(`craft:${process}`, sceneBinding(gestureForProcess(process), word), { required: true });
    add(`mark:${process}`, markBinding('process', word), { compatible: art => art.key === `process-${word}` });
  }
  for (const { map, ground, material, gesture } of gatheringArtRequests()) {
    add(`gather:${gesture}:${ground}:${material.id}`, sceneBinding(gesture, ground, null, null, null, gatheringSceneSubject(material)), { map });
  }
  for (const shelter of SHELTER_ORDER) {
    for (const moment of NIGHT_MOMENTS) add(`rest:${shelter}:${moment}`, sceneBinding('rest', shelter, moment), { required: true });
  }
  for (const ground of biomes) {
    for (const moment of NIGHT_MOMENTS) add(`rest:bedroll:${ground.id}:${moment}`, sceneBinding('rest', 'bedroll', moment, ground.id), { required: true });
  }
  for (const moment of NIGHT_MOMENTS) {
    add(`rest:${CAVE_POI}:${moment}`, sceneBinding('rest', 'camp', moment, 'hills', CAVE_POI), { map: TWIN_MAP, required: true });
  }
  for (const home of homesteads) {
    add('ending:settled', endingBinding(home.fieldMapId), { map: home.fieldMapId, required: true });
    for (const stage of home.stages) {
      add(`settlement:stage:${stage.id}`, homesteadStageBinding, { map: home.fieldMapId, required: true });
    }
  }
  add('settlement:negotiation', negotiationBinding, { required: true });
  add('opening:title-and-saying', openingBinding());
  add('ending:unsettled', endingBinding(null));

  // Same template, appearance, or road edge can be reached in many ways within a map.
  return [...new Map(requests.map(request => [`${request.map ?? ''}:${request.subject}`, request])).values()];
}
