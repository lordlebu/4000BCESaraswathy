import { ascentSites, onSlope, protectedBed } from '../world/ascentGround';
import type { Point } from '../world/types';
import { occurrenceId, type DiaryEventEntry } from './diaryEvents';
import { ASCENT_MAP, MERU_BASE_CAMP, MERU_MAP } from './meru';

export const register = 'meru-second-commission';
export interface Commission { at: Point; log: string[]; foothills?: 'accepted' | 'descended' }
export function prepareAscent() { return {
    trip: { at: { ...ascentSites.woodland }, log: [] } as Commission };
}

type Site = keyof typeof ascentSites;
function task(site: Site, title: string, prose: string, choices: Record<string,string>, lesson?: string) {
  return { site, title, prose, choices, lesson, at: ascentSites[site], poi: 'poi_meru_' + site };
}

// Every answer is recorded once. Both the walking limits and the final account
// follow from the same evidence, including mistakes made on the descent.
export function assessment(log: readonly string[]) {
  const has = (id: string) => log.includes(id);
  const exposure = ['wet', 'rush', 'crest'].filter(has).length;
  const failed = exposure >= 2 || has('trespass') || has('abandon');
  const accord = has('seal') || has('leave') || has('root');
  const returning = failed || accord || has('notes') || has('refused');
  const fit = exposure === 0 && ['compare','clear','hearth','office','shade'].every(has);
  return { exposure, failed, accord, returning, fit, gift: has('seal') && !failed,
    north: failed ? has('abandon') ? 33 : has('trespass') ? 15 : has('crest') ? 33 : 45 :
      has('pledge') ? 2 : has('compare') || has('omen') ? 15 : has('lee') || has('crest') ? 19 :
      has('rest') || has('rush') ? 27 : has('dry') || has('wet') ? 39 : 52,
    south: returning && !failed ? !has('count') ? 37 : !has('recover') ? 51 : 67 : 67 };
}

export function nextTask(log: readonly string[]) {
  const a = assessment(log);
  if (a.returning) {
    if (a.south === 37) return task('ridge','The last rope','The last walker falters. The register and any entrusted parcel must come down with the whole party.', {
      count:'Redistribute the loads and bring everyone across together', abandon:'Send the record ahead alone · risk losing custody' });
    if (a.south === 51) return task('alpine','Below the wind','Wind has iced the lashings. Count the company again before leaving shelter.', {
      recover:'Thaw the knots, check the seals and rest together' });
    return task('woodland','Beyond the last snow',a.failed ?
      'The escort has recalled any charge. Bring the company back by the lower path and account for the failed attempt.' :
      'The company is together. Carry the record down to Base Camp.', {});
  }
  switch (log.length) {
    case 0: return task('halt','The stream fork','Hoofprints disappear in the torrent. Across the bend the same tracks continue on a gravel shelf.', {
      wet:'Ford here · wet boots', dry:'Trace the bank upstream to the gravel' });
    case 1: return task('alpine','Shelter from the wind','Mithra tests the lashings. The shelter is dry. Above, snow streams from the crest.', {
      rest:'Dry the wraps under cover', rush:'Press on through the wind · lose warmth' });
    case 2: return task('ridge','A white plume','Wind strips the crest. A line of bare stones winds below it on the sheltered side.', {
      lee:'Follow the stones in the lee', crest:'Cross the exposed crest · lose warmth' });
    case 3: return task('high_cave','The abandoned offering','Carvings and empty vessels lie under a dry overhang. A damp breath crosses the light. Mithra asks whether this is Prāṇa Vāyu.', {
      omen:'Record the movement as proof', compare:'Watch the light change and record the draught separately' });
    case 4: return task('threshold','At the mist passage','The Gandharvas, kin to the Yakshas, sing the terms so the next watch can repeat them. The sentinel offers passage to the hearth. The beds remain closed. “If you like archery, meet our watch in the clearing southeast of the lake for a friendly match.”', {
      pledge:'Repeat the limits of passage', trespass:'Claim access to the beds · lose permission' },'passage');
    case 5: return task('lake','The gardener’s reach','Red cones rise above green joints. The keeper of this reach can refuse even a guest of the terrace. Fallen stones choke the outlet.', {
      clear:'Lift loose stones from the dry bank with leave', observe:'Leave the work to the gardeners and sketch from the path' },'reeds');
    case 6: return task('terrace','Before Mariçi','“You have come a long way. Tell me what that journey has bought you.”', {
      claim:'A specimen for the University', hearth:'A place before your hearth, if you will grant it.' },'charge');
    case 7: return task('terrace','The watch changes hands','“Indra defeated the first who bore my name. I hold it today. What outlives a guardian and need not pass to a child?”', {
      office:'The charge to keep the beds', blood:'The blood of the first guardian' });
    case 8: return task('terrace','Two pages from below','“Which bed would you revisit to study shelter from direct light?”', {
      sun:'The exposed western shelf', shade:'The shaded eastern growth' });
    case 9: return a.fit ? task('terrace','An answer in song','Mariçi calls the watch to witness an agreement. No stem may be cut, pressed, bought or sold. The University must keep the site private. Only the gardener may consent to a gift.', {
      leave:'Agree and leave the gift in the valley', ask:'Witness the terms and petition the gardener', notes:'Accept only permission to report observations' }) :
      task('terrace','The limit of hospitality','The watch finds the record insufficient for custody. Mariçi offers to hear a narrower request.', {
        notes:'Request leave to report observations alone', refused:'Insist on a specimen · leave without a charge' });
    case 10: return task('lake','The last verse','The gardener finishes the song. “I feed a thousand roots. Close your hand over me and I am lost. What will you leave free?”', {
      root:'The bed itself · the gardener withholds the vessel', water:'The water running through the reeds' },'reeds');
    case 11: return task('lake','A gift before witnesses','The gardener seals a joint of Soma and offers it for safekeeping. The next watch repeats your undertaking. It binds the University, too.', {
      seal:'Carry the sealed gift in custody', leave:'Return the vessel unopened and keep the agreement' },'reeds');
  }
}

export function answer(trip: Commission, id: string, rungs: Record<string, number>) {
  const step = nextTask(trip.log);
  if (trip.foothills || !step || step.at.x !== trip.at.x || step.at.y !== trip.at.y ||
      !Object.hasOwn(step.choices, id) || (step.lesson && (rungs['discovery_meru_' + step.lesson] ?? -1) < 0)) return;
  return { at: trip.at, log: [...trip.log, id] };
}

export function readCommission(value: unknown, rungs: Record<string, number>): Commission | undefined {
  const raw = value as Partial<Commission> | null;
  // Before the closed beds acquired footprints, a journey could stop on one.
  // Move to its adjacent open bank without changing any choice or custody.
  const prior = raw?.at;
  const at = prior && protectedBed(prior) ? { x: prior.x, y: prior.y - 1 } : prior;
  if (!raw || !at || !Number.isInteger(at.x) || !Number.isInteger(at.y) || !onSlope(at) ||
      !Array.isArray(raw.log) || raw.log.length > 14) return;
  let trip: Commission = { at, log: [] };
  for (const id of raw.log) {
    const step = nextTask(trip.log);
    if (!step || typeof id !== 'string') return;
    const next = answer({ ...trip, at: step.at }, id, rungs);
    if (!next) return;
    trip = next;
  }
  const { north, south } = assessment(trip.log);
  if (raw.foothills !== undefined) {
    if (at.x !== ascentSites.woodland.x || at.y !== ascentSites.woodland.y || south < at.y) return;
    if (raw.foothills !== 'descended' && !(raw.foothills === 'accepted' && !trip.log.length)) return;
    return { ...trip, foothills: raw.foothills };
  }
  if (at.y >= north && at.y <= south) return { at: { x: at.x, y: at.y }, log: trip.log };
}

export function account(trip: Commission, entries: readonly DiaryEventEntry[], day: number, place?: string | null): DiaryEventEntry | undefined {
  if (place !== MERU_BASE_CAMP || trip.foothills !== 'descended') return;
  if (trip.at.x !== ascentSites.woodland.x || trip.at.y !== ascentSites.woodland.y ||
      entries.some(entry => entry.eventId === register)) return;
  const a = assessment(trip.log);
  if (a.south < ascentSites.woodland.y) return;
  const choiceId = a.failed ? 'failure' : a.accord ? 'accord' : a.returning ? 'knowledge' : 'withdrawal';
  const outcome = a.failed ? 'The watch entrusted us with nothing. We recorded the cost of our decisions.' :
    a.gift ? 'The University received one sealed gift in custody. No pressing, sale or further collection is permitted.' :
    trip.log.includes('root') ? 'We honoured the gardener’s refusal. Our agreement to protect the living beds stands.' :
    a.accord ? 'We accepted the charge of silence and left every stem in the gardeners’ keeping.' :
    a.returning ? 'We brought home knowledge alone. The gardeners retain sole authority over the living beds.' :
    'We withdrew freely and marked the limit of our survey.';
  return { id: occurrenceId(register, entries), eventId: register, origin: 'woven', day,
    fieldMapId: MERU_MAP, poiId: MERU_BASE_CAMP, art: { collection: 'events', key: 'meru-report', take: 0 }, choiceId, choiceLabel: 'Report to Narmada University',
    title: 'The second commission · ' + choiceId,
    prose: 'At Base Camp we rested, checked the roll and dispatched the field book without bearings. ' +
      (trip.log.includes('compare') ? 'The moving light and damp air admit several readings. ' : '') +
      (trip.log.includes('clear') || trip.log.includes('observe') ? 'True Soma survives above. The continuity of its descent remains unknown.' : ''), outcome };
}

export const watchSite = { x: 20, y: 11 };
export const watchId = 'meru-friendly-watch';
export function greeting(entries: readonly DiaryEventEntry[], day: number): DiaryEventEntry | undefined {
  if (entries.some(e => e.eventId === watchId)) return;
  return { id: occurrenceId(watchId, entries), eventId: watchId, day, fieldMapId: ASCENT_MAP,
    origin: 'woven', title: 'A greeting between archers', art: { collection: 'events', key: 'meru-greeting', take: 0 },
    prose: 'We practised three exchanges with the Gandharva watch in the clearing.',
    choiceId: 'greeting', choiceLabel: 'Lower bows',
    outcome: 'At the captain’s call we lowered our bows and clasped hands. The watch returned to its rounds.' };
}
