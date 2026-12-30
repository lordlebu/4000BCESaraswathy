import type { Choice, GameEvent } from '../content/events';
import { TWIN_ARRIVAL_ART } from './journeyArt';
import { placeBinding } from './places';
import {
  bindingCandidates, bindingRefs, contextualBinding, dedicated, ref, shared, textOnly,
  type VisualBinding, type VisualRule
} from './visualBinding';

const eventRef = (key: string) => ref('events', key);
const eventPlate = (key: string) => dedicated(eventRef(key));

const authored: Readonly<Record<string, VisualBinding>> = {
  happening_alms_on_the_step: eventPlate('happening_alms_on_the_step'),
  happening_the_ferry_song: shared(eventRef('journey-aravali-lothal')),
  happening_the_sleeping_stranger: eventPlate('happening_the_sleeping_stranger'),
  happening_the_strait_from_the_rim: eventPlate('happening_the_strait_from_the_rim'),
  happening_tower_standing: eventPlate('happening_tower_standing'),
  happening_twin_arrival: dedicated(TWIN_ARRIVAL_ART),
  happening_twin_bank: eventPlate('happening_twin_bank-painted'),
  happening_twin_beedu_flight: eventPlate('happening_twin_beedu_flight-painted'),
  happening_twin_brick: eventPlate('happening_twin_brick-painted'),
  happening_twin_camp: eventPlate('happening_twin_camp-painted'),
  happening_twin_carrier: eventPlate('happening_twin_carrier-painted'),
  happening_twin_cave_arrival: eventPlate('happening_twin_cave_arrival-painted'),
  happening_twin_closing: eventPlate('happening_twin_closing-painted'),
  happening_twin_courtyard: eventPlate('happening_twin_courtyard-painted'),
  happening_twin_cove: eventPlate('happening_twin_cove-painted'),
  happening_twin_drain: eventPlate('happening_twin_drain-painted'),
  happening_twin_lane: eventPlate('happening_twin_lane-painted'),
  happening_twin_ostrich: eventPlate('happening_twin_ostrich-painted'),
  happening_twin_workshop: eventPlate('happening_twin_workshop-painted'),
  happening_valley_bird_return: eventPlate('happening_valley_bird_return-painted'),
  happening_valley_courtyard_return: eventPlate('happening_valley_courtyard_return-painted'),
  happening_valley_reed_return: eventPlate('happening_valley_reed_return-painted'),
  happening_valley_seam: eventPlate('happening_valley_seam-painted'),
  happening_valley_tide_room: eventPlate('happening_valley_tide_room-painted'),
  happening_valley_windbreak: eventPlate('happening_valley_windbreak-painted'),
  happening_where_the_sea_was: shared(eventRef('journey-dwarka-lothal')),
  happening_where_you_stop: eventPlate('happening_where_you_stop'),
  happening_year_names: eventPlate('happening_year_names')
};


// These stories share a painting of the group and its fireside setting.
const campStories: Readonly<Record<string, string>> = {
  happening_a_song_about_a_ford: 'dacoits',
  happening_counting_the_goats: 'drovers',
  happening_further_than_anyone_has_been: 'pilgrims',
  happening_nobody_s_bow: 'adventurers',
  happening_the_goat_that_walked_home: 'drovers',
  happening_the_lamp_kept_lit: 'pilgrims',
  happening_the_map_with_a_hole: 'adventurers',
  happening_the_toll_explained: 'dacoits'
};

const campPictures = {
  adventurers: ['woven-camp-adventurers', 'woven-camp-meal-adventurers', 'woven-camp-sleep-adventurers'],
  dacoits: ['woven-camp-dacoits', 'woven-camp-meal-dacoits', 'woven-camp-sleep-dacoits'],
  drovers: ['woven-camp-drovers', 'woven-camp-meal-drovers', 'woven-camp-sleep-drovers'],
  pilgrims: ['woven-camp-pilgrims', 'woven-camp-meal-pilgrims', 'woven-camp-sleep-pilgrims'],
  elamite: ['woven-camp-elamite', 'woven-camp-meal-elamite', 'woven-camp-sleep-elamite']
} as const;

const arrivingCaravan = eventRef('woven-camp-elamite-arrival');
const departingCaravan = eventRef('woven-camp-elamite-departure');
const caravanWork = textOnly('During setup or packing, the conversation describes the work in progress.');

export const campRules: readonly VisualRule[] = [
  ...Object.entries(campPictures).flatMap(([camp, [welcome, meal, sleep]]): VisualRule[] => [
    { when: { template: 'camp', camp }, binding: eventPlate(welcome) },
    { when: { template: 'camp-talk', camp, activity: 'visit' }, binding: shared(eventRef(welcome)) },
    { when: { template: 'camp-talk', camp, activity: 'meal' }, binding: eventPlate(meal) },
    { when: { template: 'camp-sleep', camp }, binding: eventPlate(sleep) },
    { when: { template: 'fireside', camp }, binding: camp === 'elamite' ? shared(eventRef(meal)) : shared(eventRef('camp-night-fireside')) }
  ]),
  { when: { template: 'camp-talk', camp: 'windward-cave' }, binding: shared(eventRef('discovery_twin_cave')) },
  { when: { template: 'caravan-witness', camp: 'elamite', activity: 'arrival' }, binding: dedicated(arrivingCaravan) },
  { when: { template: 'caravan-witness', camp: 'elamite', activity: 'departure' }, binding: dedicated(departingCaravan) },
  { when: { template: 'camp-talk', camp: 'elamite', activity: 'visit', stage: 'pitching' }, binding: caravanWork },
  { when: { template: 'camp-talk', camp: 'elamite', activity: 'visit', stage: 'packing' }, binding: caravanWork }
];

export const homesteadStageBinding = shared(eventRef('settle-ground'));

const woven: Readonly<Record<string, VisualBinding>> = {
  'homestead-stage': homesteadStageBinding,
  tracks: eventPlate('woven-tracks'),
  dropped: eventPlate('woven-dropped'),
  company: eventPlate('woven-company'),
  'company-again': eventPlate('woven-company-again'),
  'kindness-returned': eventPlate('woven-kindness-returned'),
  'small-talk': eventPlate('woven-small-talk'),
  passing: eventPlate('woven-passing'),
  weather: eventPlate('woven-weather'),
  'fireside-visitor': eventPlate('camp-night-visitor'),
  'night-sounds': eventPlate('woven-night-sounds'),
  dream: eventPlate('woven-dream'),
  knock: eventPlate('woven-knock'),
  'rumour-kept': eventPlate('woven-rumour-kept'),
  cairn: eventPlate('woven-cairn'),
  cookfire: eventPlate('woven-cookfire'),
  watched: eventPlate('woven-watched'),
  underneath: eventPlate('woven-underneath')
};

const story: Readonly<Record<string, VisualBinding>> = {
  'story:storyline_guyuk:absent': textOnly('The absence is conveyed through the narration.'),
  'story:storyline_twin_kang_bust:commission': textOnly('The dialogue introduces the commission.'),
  'story:storyline_twin_kang_bust:site': textOnly('The dialogue identifies the site.'),
  'story:storyline_twin_kang_bust:prepare': textOnly('The dialogue explains the preparation.'),
  'story:storyline_twin_kang_bust:carving': eventPlate('story-storyline_twin_kang_bust-carving-painted'),
  'story:storyline_twin_kang_bust:unveiling': eventPlate('story-storyline_twin_kang_bust-unveiling-painted')
};

// Reviewed identity bindings. A matching filename alone cannot add a plate to these slots.
const discoveryPlates = new Set([
  'archive_baseline', 'bitter_millet', 'bones_in_one_stone', 'chamber_below', 'cloud_stair',
  'dockyard_reef', 'double_classified', 'escarpment_wind', 'fever_root_spread', 'frill_in_hand',
  'gate_rhythm', 'ghost_mangrove_channel', 'glass_scar', 'granary_fall', 'kiln_draught',
  'market_ledger', 'marsh_lurker_habits', 'mask_niche', 'midden_layers', 'moving_spring',
  'poisoned_ground', 'quarry_sequence', 'red_rice_survival', 'road_follows_water', 'salt_glass',
  'saltreed_thatch', 'seawall_courses', 'silver_water', 'terrace_script', 'terrace_water',
  'the_forest_took_it', 'the_kept_bench', 'the_kept_wall', 'the_line_that_floats', 'the_ore_that_lifts',
  'the_other_doors', 'the_strait_narrows', 'the_water_that_climbs', 'three_crossings', 'tower_collapse',
  'twin_banks', 'twin_bricks', 'twin_cave', 'twin_delta', 'twin_desert',
  'twin_drains', 'twin_nests', 'twin_salt', 'twin_shade', 'whale_in_the_hills',
  'what_a_hunter_leaves', 'what_grows_on_nothing', 'what_will_still_grow', 'winter_line', 'wrong_anatomy'
]);

const meruNotes = new Set(['discovery_meru_eastern_stalks', 'discovery_meru_western_stalks',
  'discovery_meru_passage', 'discovery_meru_reeds', 'discovery_meru_charge']);
const observationProse = textOnly('The Meru journey presents the written field notes.');

const roomPlates: Readonly<Record<string, readonly string[]>> = {
  poi_cloud_stair: ['lower_flights', 'the_turn'],
  poi_gate_court: ['outer_court', 'the_threshold'],
  poi_kavik_tower: ['flooded_undercroft', 'lower_courses', 'stair_shaft'],
  poi_long_archive: ['reading_floor', 'sequence_stacks', 'unread_shelf'],
  poi_northwest_cave_camp: ['cave_alcove', 'cave_fold', 'cave_threshold']
};

function contextualEventBinding(event: GameEvent): VisualBinding | undefined {
  const place = event.visualPlaceId;
  const subject = event.subjectId;
  if (!place || !subject) return undefined;
  const placeView = bindingRefs(placeBinding(place));
  const discovery = event.origin === 'discovery' && subject.startsWith('discovery_');
  if (discovery && meruNotes.has(subject)) return observationProse;
  if (discovery && discoveryPlates.has(subject.slice('discovery_'.length))) {
    return dedicated(eventRef(subject), ...placeView);
  }
  if (event.origin === 'sub-location' && roomPlates[place]?.includes(subject)) {
    return dedicated(eventRef(`${place}-${subject}`), ...placeView);
  }
  const [primary, ...retry] = placeView;
  return primary ? shared(primary, ...retry) : undefined;
}

export function authoredCampArt(camp: string) {
  return Object.hasOwn(campPictures, camp) ? eventRef(campPictures[camp as keyof typeof campPictures][1]) : undefined;
}

export function eventArtBinding(event: GameEvent): VisualBinding | undefined {
  const camp = campStories[event.id];
  if (camp) {
    if (event.occasion !== 'night' || event.conditions.camps.length !== 1 || event.conditions.camps[0] !== camp) {
      return undefined;
    }
    const meal = authoredCampArt(camp);
    return meal ? shared(meal) : undefined;
  }
  const written = authored[event.id] ?? story[event.id];
  if (written) return written;
  const context = event.visualContext;
  if (context) {
    const { template, camp = '', activity = '', stage = '' } = context;
    return contextualBinding({ template, camp, activity, stage }, campRules) ?? woven[template];
  }
  // Firsts, some storyline beats, and a few standalone cards carry explicit artwork keys.
  if (event.art) return eventPlate(event.art);
  if (event.origin === 'discovery' || event.origin === 'sub-location') return contextualEventBinding(event);
  return undefined;
}

export function eventArtCandidates(event: GameEvent, pick = 0) {
  return bindingCandidates(eventArtBinding(event), pick);
}

export function outcomeArtBinding(event: GameEvent, choice: Choice): VisualBinding | undefined {
  const opening = eventArtBinding(event);
  if (choice.outcomeArt) return eventPlate(choice.outcomeArt);
  const [primary, ...retry] = bindingRefs(opening);
  // Choices on a single scene ordinarily continue the same moment.
  return primary ? shared(primary, ...retry) : opening;
}
