import { createRandom } from '../world/rng';
import type { RailAnchor, RailPassenger } from './railJourneyState';

export const RAIL_VENDOR = 'rail-vendor/narmada-meru';
const prefix = 'rail-rider/';
const sheets = ['traveller-pilgrim', 'traveller-carrier', 'traveller-adult-f', 'traveller-adult-m', 'traveller-elder-f'] as const;

export function isRailRider(id: string) {
  return id.startsWith(prefix);
}

export function passengerArt(id: string) {
  if (id === RAIL_VENDOR) return 'traveller-carrier';
  if (!isRailRider(id)) return;
  return sheets[Math.floor(createRandom(id)() * sheets.length)];
}

export function stationPassengers(seed: string, runId: string, stops: readonly RailAnchor[], station: RailAnchor): RailPassenger[] {
  const onward = stops.slice(stops.findIndex(stop => stop.id === station.id) + 1);
  const terminal = onward.at(-1);
  if (!terminal) return [];
  const identity = prefix + JSON.stringify([seed, runId, station.id]);
  const random = createRandom(identity);
  const count = 4 + Math.floor(random() * 3);
  return Array.from({ length: count }, (_, index) => ({
    role: 'passenger', id: identity + '/' + index, boardAt: station.id,
    destination: index < 2 ? onward[0]!.id : terminal.id
  }));
}
