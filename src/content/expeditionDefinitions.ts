import { ARCHERY_POI } from './archeryGround';
import { MERU_BASE_CAMP, MERU_MAP } from './meru';
import { fieldMaps, poi, arrivalPoint, roadBetween } from './places';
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

// Arrows are optional cargo. Only the party meals, water skin and mat are required.
const roadSupplies = [...HARAPPA_WORKSHOP.supplies.slice(0, 3), { id: 'item_practice_arrow', label: 'Spare arrows', quantity: 0 }] as const;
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
    supplies: roadSupplies
  }];
}

type Segments = NonNullable<ExpeditionDefinition['corridor']>['segments'];
const corridors: Record<string, Segments> = {
  'journey-dwarka-lothal': oldRiver,
  'journey-lothal-narmada': [{name:'Reed banks',profile:'delta'}, {name:'The scarp',profile:'plateau'}],
  'journey-aravali-narmada': [{name:'The shore',profile:'shore'}, {name:'The plateau',profile:'plateau'}],
  'journey-aravali-twins': [{name:'The shore',profile:'shore'}, {name:'Saraswati banks',profile:'banks'}]
};

export const passengerRoads: ExpeditionDefinition[] = fieldMaps.flatMap(map => map.roads.flatMap(road => {
  const segments = corridors[road.art];
  if (!segments || road.by !== 'vehicle_elephantbird_cart' || map.id === road.to ||
      roadBetween(road.to, map.id)?.by !== road.by) return [];
  return road.departures.map(site => ({
    id: road.art + '/' + site.poi,
    name: poi(site.poi)!.name + ' to ' + poi(road.arrival_poi)!.name,
    origin: {map:map.id, poi:site.poi, name:poi(site.poi)!.name},
    destination: {map:road.to, poi:road.arrival_poi, name:poi(road.arrival_poi)!.name},
    corridor: {id:road.art, westbound:map.id > road.to, segments},
    mode: 'road' as const, vehicles:[road.by], camping:true, supplies:roadSupplies,
    objective: { arrival:true as const, instruction:'Follow the road to the next stop.', action:'Arrive', completed:'Arrived' }
  }));
}));

export const expeditionDefinitions: readonly (ExpeditionDefinition | typeof SOMA_EXPEDITION)[] =
  [HARAPPA_WORKSHOP, SOMA_EXPEDITION, ...privateRoad(kilns, ground), ...privateRoad(ground, kilns), ...passengerRoads];

export interface ExpeditionTransport {
  vehicle: (typeof vehicles)[number];
  name: string;
  mode: 'road' | 'rail';
  boarding: 'walk-alongside' | 'station';
}

const transportPresentation = [
  { id: 'vehicle_elephantbird_cart', name: 'Elephantbird cart', mode: 'road', boarding: 'walk-alongside' },
  { id: 'vehicle_ox_cart', name: 'Gorur Gari', mode: 'road', boarding: 'walk-alongside' }
] as const;

export function expeditionTransport(id: string): ExpeditionTransport | undefined {
  const profile = transportPresentation.find(candidate => candidate.id === id);
  const vehicle = vehicles.find(candidate => candidate.id === id);
  if (profile && vehicle) return { ...profile, vehicle };
}

export function expeditionAt(map: string, poi: string | null | undefined, selectedId?: string) {
  return expeditionDefinitions.find((definition): definition is ExpeditionDefinition =>
    definition.mode !== 'regional-transfer' && (selectedId ? definition.id === selectedId : !passengerRoads.includes(definition)) && definition.origin.map === map && definition.origin.poi === poi);
}

export function journeyRoad(offer: { from: string; origin: string; to: string; landing: string; vehicle: string }) {
  return expeditionDefinitions.find((d): d is ExpeditionDefinition => d.mode === 'road' && !!d.corridor &&
    d.origin.map === offer.from && d.origin.poi === offer.origin && d.destination.map === offer.to &&
    d.destination.poi === offer.landing && d.vehicles.includes(offer.vehicle));
}

export function resolveExpedition(trip: { id: string; origin: string; destination: string; vehicle: string }) {
  const definition = expeditionDefinitions.find(candidate => candidate.id === trip.id);
  const transport = expeditionTransport(trip.vehicle);
  if (definition && definition.mode !== 'regional-transfer' && transport && definition.mode === transport.mode &&
      definition.origin.poi === trip.origin && definition.destination.poi === trip.destination &&
      definition.vehicles.includes(trip.vehicle)) return { definition, transport };
}
