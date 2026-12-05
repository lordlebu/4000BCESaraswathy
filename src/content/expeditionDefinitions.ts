import { ARCHERY_POI } from './archeryGround';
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
  objective: { cargo: string; quantity: number; instruction: string; action: string; completed: string };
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

export const expeditionDefinitions: readonly ExpeditionDefinition[] = [HARAPPA_WORKSHOP];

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
  return expeditionDefinitions.find(definition => definition.origin.map === map && definition.origin.poi === poi);
}

export function resolveExpedition(trip: { id: string; origin: string; destination: string; vehicle: string }) {
  const definition = expeditionDefinitions.find(candidate => candidate.id === trip.id);
  const transport = expeditionTransport(trip.vehicle);
  if (definition && transport && definition.mode === transport.mode &&
      definition.origin.poi === trip.origin && definition.destination.poi === trip.destination &&
      definition.vehicles.includes(trip.vehicle)) return { definition, transport };
}
