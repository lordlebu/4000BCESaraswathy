import { resolveExpedition, type ExpeditionTransport } from '../content/expeditionDefinitions';
import type { ActiveExpedition } from '../content/expedition';
import type { Tile } from './types';

interface VehiclePart {
  along: number;
  halfLength: number;
  halfWidth: number;
}

export interface RoadTransport extends ExpeditionTransport {
  mode: 'road';
  speed: number;
  parts: Readonly<Record<string, VehiclePart>>;
}

const roadRigs: Readonly<Partial<Record<string, Pick<RoadTransport, 'speed' | 'parts'>>>> = {
  vehicle_elephantbird_cart: {
    speed: 1.55,
    parts: {
      cart: { along: 0, halfLength: .54, halfWidth: .51 },
      yoke: { along: .61, halfLength: .23, halfWidth: .24 },
      bird: { along: 1.12, halfLength: .42, halfWidth: .31 }
    }
  },
  vehicle_ox_cart: {
    speed: 1.55,
    parts: {
      cart: { along: 0, halfLength: .54, halfWidth: .51 },
      yoke: { along: .61, halfLength: .23, halfWidth: .24 },
      ox: { along: 1.12, halfLength: .48, halfWidth: .34 }
    }
  }
};

export function roadExpedition(trip: ActiveExpedition) {
  const resolved = resolveExpedition(trip);
  const rig = roadRigs[trip.vehicle];
  if (!resolved || resolved.transport.mode !== 'road' || !rig) return;
  const transport: RoadTransport = { ...resolved.transport, ...rig, mode: 'road' };
  if (resolved.definition.corridor) transport.parts = {
    ...rig.parts, cargo: { along: -.12, halfLength: .39, halfWidth: .47 }
  };
  return { definition: resolved.definition, transport };
}

export function roadGround(transport: RoadTransport, tile: Tile | undefined) {
  return Boolean(tile && !tile.track && transport.vehicle.crosses.includes(tile.biome));
}

export function roadWaypoint(transport: RoadTransport, tile: Tile | undefined, endpoint: boolean) {
  return roadGround(transport, tile) && (endpoint || tile!.road === true);
}
