// Read-only projections. Only the player's choice of thread belongs in a save.
import { canAdvance, isComplete, isFirstMeeting, type Progress } from '../journey';
import { beatFlag, nextBeat, storylines } from './storylines';
import { nameOf } from './making';
import { discovery, offeredAt } from './knowledge';
import { fieldMap, poi, pointsOfInterest } from './places';
import { ASCENT_MAP, MERU_BASE_CAMP, MERU_MAP, meruField, meruVisit } from './meru';
import { assessment, nextTask, prepareAscent, register, type Commission } from './meruCommission';
import { resolveExpedition, SOMA_EXPEDITION } from './expeditionDefinitions';
import { partySize, type ExpeditionParty } from './expeditionParty';
import { regionalExpedition, SOMA_ACCEPTED, SOMA_INCOMPLETE, type ExpeditionRecord } from './somaExpedition';
import { canReturnWithSoma, somaFieldwork, somaHabitatNotes } from './somaFieldwork';
import { somaReady } from './somaTransactions';
import { SOMA_FIELDWORK_RETURNED, SOMA_VIGIL_ENTRY, type SomaVigil } from './somaVigilState';
import type { Satchel } from './satchel';
import type { DiaryEventEntry } from './diaryEvents';

export interface Tracking { id: string; paused?: boolean }
export interface Thread {
  id: string; title: string; phase: string; line: string;
  clues: readonly string[]; events?: readonly string[];
  target?: string; action?: string;
}
export interface AdventureFacts {
  map: string; here?: string | null; flags: readonly string[]; progress: Progress;
  pack: Satchel; party?: ExpeditionParty; trip?: ExpeditionRecord; commission?: Commission;
  vigil?: SomaVigil; invited: boolean; regrouped?: boolean; lock?: string;
}
const habitats = Object.values(somaHabitatNotes);
const sites = pointsOfInterest.map(p => ({ place: p, ids: offeredAt(p.id, p.discoveries) }));
const byClue = new Map<string, typeof sites>();
for (const site of sites) {
  if (meruField(site.place.fieldMap)) continue;
  for (const id of site.ids) {
    const group = byClue.get(id) ?? [];
    group.push(site);
    byClue.set(id, group);
  }
}
const ascentNotes = sites.filter(s => s.place.fieldMap === ASCENT_MAP).flatMap(s => s.ids);
const base = MERU_BASE_CAMP, rail = SOMA_EXPEDITION.origin.poi;
const west = 'poi_meru_west_habitat', east = 'poi_meru_east_habitat';

export function related(t: Thread, e: DiaryEventEntry) {
  return !!(t.events?.includes(e.eventId) || e.subjectId && t.clues.includes(e.subjectId));
}

function fieldwork(f: AdventureFacts): Thread | undefined {
  const { flags, map, here, party } = f;
  const trip = regionalExpedition(f.trip) ? f.trip : undefined;
  const accepted = flags.includes(SOMA_ACCEPTED);
  const step = (phase: string, line: string, target?: string, action?: string): Thread => ({
    id: SOMA_EXPEDITION.id, title: 'In Search of Soma · Foothill fieldwork', phase, line,
    target, action, clues: habitats, events: [SOMA_VIGIL_ENTRY]
  });
  if (flags.includes(SOMA_FIELDWORK_RETURNED) && (!trip || trip.phase === 'returned')) return;
  if (f.trip && !trip && f.trip.phase !== 'returned' && accepted) return step('Expedition unresolved',
    'Settle the current expedition before preparing for Meru.');
  if (trip?.phase === 'recovery') return step('Recovery', 'Resume the expedition at The Rail-Head.', rail);
  if (trip?.phase === 'outbound' || trip?.phase === 'returning')
    return step('In transit', trip.phase === 'outbound' ? 'Complete the journey to Meru Foothills.' : 'Complete the return to The Rail-Head.');
  if (trip?.phase !== 'arrived') {
    if (map === MERU_MAP) return step('Passenger arrival',
      'Return to The Rail-Head. Passenger travel alone cannot start fieldwork. ' +
      (accepted ? 'Prepare there and choose Board for Soma.' : 'Ask Ila about the expedition.'), 'poi_station_meru_foothills');
    if (!accepted) return isFirstMeeting(f.progress, 'npc_ila') ? undefined :
      step('Invitation', 'Speak to Ila at The Quiet Atelier or The Rail-Head about Soma.', 'poi_quiet_atelier');
    if (trip && somaReady(trip, party ? partySize(party) : 0))
      return step('Ready to depart', 'At The Rail-Head choose Board for Soma to Meru or depart on foot.', rail, 'soma-preparation');
    return step(flags.includes(SOMA_INCOMPLETE) ? 'Incomplete return' : 'Preparation',
      'At The Rail-Head prepare the party, food and water for Meru.', rail, 'soma-preparation');
  }
  if (map !== MERU_MAP) return step('Return to the party', 'Travel back to Meru Foothills to resume fieldwork.');
  if (trip.camp) return step('Camp', 'Finish camp activities and pack camp before moving on.', undefined, 'soma-camp');
  const w = somaFieldwork(f.progress, flags);
  if (!w.west || !w.east) {
    if (!w.west && !w.east && !flags.includes(meruVisit(base)) && here !== base && here !== west && here !== east)
      return step('Arrival', 'Walk north to Base Camp and ask about the trails in Soma fieldwork.', base);
    const target = !w.east && (w.west || here === east) ? east : west;
    const name = target === west ? 'Western shelf' : 'Eastern shade';
    if (here === target) return step('Observation', name + ' · Open the place and choose Study to record the habitat.', target, 'place');
    return step('Observation', !w.east && !w.west ? 'Observe either habitat. Ask about the trails at Base Camp.' :
      'Record the remaining habitat · ' + name + '.', target, here === base ? 'soma-fieldwork' : undefined);
  }
  if (!w.permitted) return step('Permission', 'Both habitats recorded. Acknowledge permission in Soma fieldwork at Base Camp.', base, 'soma-fieldwork');
  if (!w.collected) return step('Collection', 'Open Soma fieldwork at either habitat and collect one stalk.', here === east ? east : west, 'soma-fieldwork');
  if (!canReturnWithSoma(f.progress, flags, f.pack)) return step('Specimen missing', 'Check the satchel. Return incomplete from Base Camp if necessary.', base, 'soma-expedition');
  if (!f.regrouped) return step('Regroup', 'Bring the party together before returning with the specimen.', undefined, 'soma-quick-orders');
  return step('Return', 'Board for Soma at Meru Foothills Station or return on foot from Base Camp.', here === base ? base : 'poi_station_meru_foothills', here === base ? 'soma-expedition' : undefined);
}

function ascent(f: AdventureFacts): Thread | undefined {
  if (!f.invited && !f.commission) return;
  const t: Thread = { id: register, title: 'Second commission · Mountain ascent', phase: 'University invitation',
    clues: [...habitats, ...ascentNotes], events: [register], target: base, action: 'commission',
    line: f.map === MERU_MAP ? 'Open the University commission at Base Camp, north of the station.' :
      'Take the Meru train and walk north to Base Camp for the University commission.' };
  if (f.vigil) return { ...t, phase: 'Vigil', line: 'Finish the Three Pressings with Ila before departure.', target: 'poi_quiet_atelier', action: undefined };
  if (!f.commission) {
    if (f.trip && f.trip.phase !== 'returned') return { ...t, phase: 'Expedition unresolved',
      line: 'Settle the current expedition before starting the commission.', target: undefined, action: undefined };
    if (f.here === base && !prepareAscent(f.party, f.pack)) return { ...t, phase: 'Preparation',
      line: 'Open the commission. Form a party and bring a water skin and one prepared meal per traveller.' };
    return t;
  }
  const { log, at } = f.commission;
  const a = assessment(log), task = nextTask(log);
  if (!task) return { ...t, target: undefined, line: 'Review the commission log before proceeding.' };
  const here = task.at.x === at.x && task.at.y === at.y;
  const direction = [task.at.y < at.y ? 'north' : task.at.y > at.y ? 'south' : '',
    task.at.x < at.x ? 'west' : task.at.x > at.x ? 'east' : ''].join('');
  const phase = a.failed ? 'Retreat under escort' : a.gift ? 'Descent · Sealed gift in custody' : a.returning ? 'Descent' : 'Ascent';
  const line = !here ? 'Follow the trail ' + direction + '. Check the University commission for directions.' :
    task.lesson && (f.progress.rungs['discovery_meru_' + task.lesson] ?? -1) < 0 ? 'Speak to the custodian here first.' :
    !Object.keys(task.choices).length ? 'Open the commission to return to Base Camp and file the report.' :
    task.title + ' · Review the decision in the University commission.';
  return { ...t, phase, line, target: task.poi };
}

export function adventures(f: AdventureFacts, tracking?: Tracking) {
  const threads: Thread[] = [];
  const first = fieldwork(f), second = ascent(f);
  const trip = f.trip;
  const vehicle = trip && !regionalExpedition(trip) && trip.phase !== 'returned' ? resolveExpedition(trip)?.definition : undefined;
  if (vehicle && trip && !regionalExpedition(trip)) {
    threads.push({ id: vehicle.id, title: vehicle.name, clues: [], phase: 'Expedition',
      line: trip.phase === 'preparing' ? 'Resume preparation at ' + vehicle.origin.name + '.' :
        trip.phase === 'recovery' ? 'Resume expedition recovery.' : trip.phase === 'arrived' && !trip.delivered && 'cargo' in vehicle.objective ?
          vehicle.objective.instruction : trip.phase === 'outbound' ? 'Continue to ' + vehicle.destination.name + '.' :
          'Return to ' + vehicle.origin.name + '.' });
  }
  if (first) threads.push(first);
  if (second) threads.push(second);
  for (const arc of storylines) {
    const beat = nextBeat(arc, f.flags);
    if (!beat || beat === arc.beats[0]) continue;
    const events = arc.beats.map(b => beatFlag(arc, b));
    const clues = arc.beats.flatMap(b => b.requires).filter(id => (f.progress.rungs[id] ?? -1) >= 0);
    const missing = beat.requires.find(id => !(id.startsWith('discovery_') ? isComplete(f.progress, id)
      : f.progress.words.includes(id) || f.progress.recipes.includes(id) || f.flags.includes(id)));
    const stock = beat.asks.find(a => (f.pack[a.id] ?? 0) < a.count);
    const region = fieldMap(arc.fieldMapId)?.name ?? 'the region';
    const place = beat.at && poi(beat.at);
    const line = missing ? clues.includes(missing) ? 'Complete your study of ' + discovery(missing)?.name + '.' :
      'Look for the missing knowledge in ' + region + '.' :
      stock ? 'Bring ' + stock.count + ' × ' + nameOf(stock.id) + '.' :
      f.map !== arc.fieldMapId ? 'Return to ' + region + '.' :
      beat.when === 'night' ? 'Spend a night in this region.' :
      beat.when === 'road' ? 'Continue along the road.' :
      place ? 'Visit ' + place.name + '.' : 'Continue exploring the region.';
    threads.push({ id: arc.id, title: arc.name, phase: region, events, clues, line,
      target: !missing && !stock ? beat.at ?? undefined : undefined });
  }
  for (const id of Object.keys(f.progress.rungs).sort()) {
    const d = discovery(id);
    if (!d || (f.progress.rungs[id] ?? -1) < 0 || isComplete(f.progress, id)) continue;
    const places = byClue.get(id) ?? [];
    if (!places.length) continue;
    const p = (places.find(s => s.place.id === f.here) ?? places.find(s => s.place.fieldMap === f.map) ?? places[0])!.place;
    const ready = canAdvance(f.progress, id);
    threads.push({ id, title: d.name, clues: [id], phase: fieldMap(p.fieldMap)?.name ?? 'Field notes',
      line: !ready ? 'Review the last observation for missing evidence before continuing.' :
        f.here === p.id ? 'Open the place and examine ' + d.name + '.' : 'Revisit a place where you studied ' + d.name + '.',
      target: ready ? p.id : undefined, action: ready && f.here === p.id ? 'place' : undefined });
  }
  const forced = f.commission || f.vigil ? second : trip && !['returned','preparing'].includes(trip.phase) ? threads.find(t => t.id === trip.id) : undefined;
  const choice = threads.find(t => t.id === tracking?.id);
  const automatic = vehicle ? threads[0] : first ?? second ?? (threads.length === 1 && threads[0]?.events ? threads[0] : undefined);
  const current = forced ?? (choice ? tracking?.paused ? undefined : choice : automatic);
  const lock = f.lock ?? (forced ? 'Finish or safely exit the current activity before switching.' : undefined);
  return { threads, current, lock, paused: choice && tracking?.paused ? choice : undefined };
}
