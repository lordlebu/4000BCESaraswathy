import type { Road } from '../content/places';
import { dedicated, ref, shared, textOnly, type VisualBinding } from './visualBinding';

export const TWIN_ARRIVAL_ART = ref('events', 'happening_twin_arrival-painted');

const spokenOpening = textOnly('The title and opening saying are set as type.');
const narratedJourney = textOnly('The keeper and arrival readings carry the scene.');
const unsettledEnding = textOnly('The ending lists the people and the discoveries made so far.');
const endings: Readonly<Record<string, VisualBinding>> = {
  field_map_lothal: dedicated(ref('events', 'settle-home')),
  field_map_dwarka: dedicated(ref('events', 'settle-home-dwarka')),
  field_map_narmada: dedicated(ref('events', 'settle-home-narmada'))
};

const roadEditions: Readonly<Record<string, string>> = {
  'journey-aravali-twins': 'journey-aravali-twins-painted',
  'journey-lothal-twins': 'journey-lothal-twins-painted'
};

export function roadBinding(road: Road): VisualBinding | undefined {
  if (!road.art) return undefined;
  const original = ref('events', road.art);
  const edition = roadEditions[road.art];
  return edition ? dedicated(ref('events', edition), original) : dedicated(original);
}

export function journeyEdgeBinding(phase: 'depart' | 'arrive', map: string): VisualBinding {
  return phase === 'arrive' && map === 'field_map_twins' ? shared(TWIN_ARRIVAL_ART) : narratedJourney;
}

export function openingBinding(plate?: { art: string }): VisualBinding | undefined {
  return plate ? plate.art ? dedicated(ref('prologue', plate.art)) : undefined : spokenOpening;
}

export function endingBinding(settlementMap: string | null): VisualBinding | undefined {
  return settlementMap ? endings[settlementMap] : unsettledEnding;
}

export const negotiationBinding = dedicated(ref('events', 'settle-negotiation'));
