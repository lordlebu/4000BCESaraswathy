import { ARCHERY_POI } from './archeryGround';
import { MERU_BASE_CAMP, MERU_MAP } from './meru';
import { arrivalPoint, roadBetween } from './places';
import { vehicles } from './making';

export interface ExpeditionPlace {
  map: string;
  poi: string;
  name: string;
}

export interface ExpeditionDefinition {
  id: string;
  name: string;
  origin: ExpeditionPlace;
  destination: ExpeditionPlace;
  vehicles: readonly string[];
  mode: 'road' | 'rail';
  corridor?: {
    id: string;
    westbound: boolean;
    segments: readonly { name: string; profile: import('./roadside').RoadProfileId }[];
  };
  objective: { instruction: string; action: string; completed: string } &
    ({ cargo: string; quantity: number } | { arrival: true });
  supplies: readonly { id: string; label: string; quantity: number | 'party' }[];
  camping: boolean;
  arrivalLabel?: string;
  destinationScenery?: 'workshop';
}

export const HARAPPA_WORKSHOP = {
  id: 'harappa-workshop',
  name: 'The Earthen Workshop expedition',
  origin: { map: 'field_map_twins', poi: ARCHERY_POI, name: 'Harappa' },
  destination: { map: 'field_map_twins', poi: 'poi_earthen_workshop', name: 'The Earthen Workshop' },
  vehicles: ['vehicle_ox_cart'],
  mode: 'road',
  objective: {
    cargo: 'material_river_clay', quantity: 1, instruction: 'Deliver a unit of clay to the workshop.',
    action: 'Deliver clay', completed: 'Clay delivered'
  },
  supplies: [
    { id: 'item_prepared_food', label: 'Prepared food', quantity: 'party' },
    { id: 'item_water_skin', label: 'Water skin', quantity: 1 },
    { id: 'item_reed_mat', label: 'Reed mat', quantity: 1 },
    { id: 'material_river_clay', label: 'Delivery clay', quantity: 1 }
  ],
  camping: true,
  arrivalLabel: 'At the workshop',
  destinationScenery: 'workshop'
} as const satisfies ExpeditionDefinition;

export const SOMA_EXPEDITION = {
  id: 'meru-soma',
  name: 'The Soma Expedition',
  origin: { map: 'field_map_aravali', poi: 'poi_rail_head', name: 'The Rail-Head' },
  destination: { map: MERU_MAP, poi: MERU_BASE_CAMP, name: 'Mount Meru Base Camp' },
  mode: 'regional-transfer'
} as const;

const oldRiver = [
  { name: 'Dry country', profile: 'dry' },
  { name: 'The old river', profile: 'channel' },
  { name: 'Reed banks', profile: 'delta' }
] as const;
const kilns = { map: 'field_map_lothal', poi: 'poi_lothal_camp', name: 'The Camp in the Kilns' };
const ground = { map: 'field_map_dwarka', poi: 'poi_caravan_camp', name: 'The Caravan Ground' };

function privateRoad(origin: ExpeditionPlace, destination: ExpeditionPlace): ExpeditionDefinition[] {
  const permits = (from: ExpeditionPlace, to: ExpeditionPlace) =>
    roadBetween(from.map, to.map)?.private_expedition_vehicles?.includes('vehicle_ox_cart') &&
    arrivalPoint(to.map, from.map) === to.poi;
  if (!permits(origin, destination) || !permits(destination, origin)) return [];
  return [{
    id: 'old-river-' + origin.map, corridor: { id: 'old-river', westbound: origin === kilns, segments: oldRiver }, name: 'Along the old river',
    origin, destination, vehicles: ['vehicle_ox_cart'], mode: 'road', camping: true,
    objective: { arrival: true, instruction: 'Follow the old river road. Halt at a clearing to explore or make camp.',
      action: 'Arrive', completed: 'Arrived' },
    supplies: [...HARAPPA_WORKSHOP.supplies.slice(0, 3), { id: 'item_practice_arrow', label: 'Spare arrows', quantity: 0 }]
  }];
}

export const expeditionDefinitions: readonly (ExpeditionDefinition | typeof SOMA_EXPEDITION)[] =
  [HARAPPA_WORKSHOP, SOMA_EXPEDITION, ...privateRoad(kilns, ground), ...privateRoad(ground, kilns)];

export interface ExpeditionTransport {
  vehicle: (typeof vehicles)[number];
  name: string;
  mode: 'road' | 'rail';
  boarding: 'walk-alongside' | 'station';
}

const transportPresentation = [
  { id: 'vehicle_ox_cart', name: 'Gorur Gari', mode: 'road', boarding: 'walk-alongside' }
] as const;

export function expeditionTransport(id: string): ExpeditionTransport | undefined {
  const profile = transportPresentation.find(candidate => candidate.id === id);
  const vehicle = vehicles.find(candidate => candidate.id === id);
  if (profile && vehicle) return { ...profile, vehicle };
}

export function expeditionAt(map: string, poi: string | null | undefined) {
  return expeditionDefinitions.find((definition): definition is ExpeditionDefinition =>
    definition.mode !== 'regional-transfer' && definition.origin.map === map && definition.origin.poi === poi);
}

export function resolveExpedition(trip: { id: string; origin: string; destination: string; vehicle: string }) {
  const definition = expeditionDefinitions.find(candidate => candidate.id === trip.id);
  const transport = expeditionTransport(trip.vehicle);
  if (definition && definition.mode !== 'regional-transfer' && transport && definition.mode === transport.mode &&
      definition.origin.poi === trip.origin && definition.destination.poi === trip.destination &&
      definition.vehicles.includes(trip.vehicle)) return { definition, transport };
}
