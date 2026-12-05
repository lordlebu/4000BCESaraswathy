import gorurGari from '../../assets/expedition-vehicle.png?no-inline';
import type { TravelFacing } from '../world/expeditionLayout';

interface VehicleArtPart {
  anchor: string;
  row: number;
  movingRows?: readonly [number, number];
  depth: number;
  betweenAnchors?: boolean;
  cargo?: boolean;
}

export interface ExpeditionVehicleArt {
  texture: string;
  url: string;
  frameWidth: number;
  frameHeight: number;
  origin: { x: number; y: number };
  directions: Record<TravelFacing, number>;
  strideMs: number;
  anchors: Readonly<Record<string, { depth: number; shadow?: readonly [number, number] }>>;
  parts: readonly VehicleArtPart[];
}

const artwork: Readonly<Partial<Record<string, ExpeditionVehicleArt>>> = {
  vehicle_ox_cart: {
    texture: 'expedition-vehicle', url: gorurGari, frameWidth: 80, frameHeight: 64,
    origin: { x: .5, y: 40 / 64 },
    directions: { down: 0, up: 1, right: 2, left: 3 },
    strideMs: 145,
    anchors: {
      cart: { depth: .34, shadow: [.96, .34] },
      ox: { depth: .25, shadow: [.76, .29] }
    },
    parts: [
      { anchor: 'cart', row: 0, movingRows: [0, 7], depth: 0 },
      { anchor: 'ox', row: 1, movingRows: [2, 3], depth: 0 },
      { anchor: 'yoke', row: 4, depth: -.04, betweenAnchors: true },
      { anchor: 'cart', row: 5, depth: .02, cargo: true },
      { anchor: 'yoke', row: 6, depth: -.05, betweenAnchors: true }
    ]
  }
};

export function expeditionVehicleArt(vehicle: string) {
  const art = artwork[vehicle];
  if (!art) throw new Error(`Missing expedition artwork for ${vehicle}.`);
  return art;
}
