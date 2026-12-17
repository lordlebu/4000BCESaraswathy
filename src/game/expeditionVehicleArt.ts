import elephantbird from '../../assets/elephantbird-cart.png?no-inline';
import gorurGari from '../../assets/expedition-vehicle.png?no-inline';
import type { TravelFacing } from '../world/expeditionLayout';

interface VehicleArtPart {
  anchor: string;
  row: number;
  movingRows?: readonly [number, number];
  depth: number;
  betweenAnchors?: boolean;
  cargo?: boolean;
  wheelRows?: readonly [number, number, number, number];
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

function cart(texture: string, url: string, animal: 'ox' | 'bird'): ExpeditionVehicleArt {
  return {
    texture, url, frameWidth: 80, frameHeight: 64,
    origin: { x: .5, y: 40 / 64 },
    directions: { down: 0, up: 1, right: 2, left: 3 },
    strideMs: 145,
    anchors: {
      cart: { depth: .34, shadow: [.96, .34] },
      [animal]: { depth: .25, shadow: [.76, .29] }
    },
    parts: [
      { anchor: 'cart', row: 0, depth: 0 },
      { anchor: animal, row: 1, movingRows: [2, 3], depth: 0 },
      { anchor: 'yoke', row: 4, depth: -.04, betweenAnchors: true },
      { anchor: 'cart', row: 5, depth: .01, cargo: true },
      { anchor: 'cart', row: 7, wheelRows: [7, 8, 9, 10], depth: .02 },
      { anchor: 'yoke', row: 6, depth: -.05, betweenAnchors: true }
    ]
  };
}

const artwork: Readonly<Partial<Record<string, ExpeditionVehicleArt>>> = {
  vehicle_ox_cart: cart('expedition-vehicle', gorurGari, 'ox'),
  vehicle_elephantbird_cart: cart('elephantbird-cart', elephantbird, 'bird')
};

export function expeditionVehicleArt(vehicle: string) {
  const art = artwork[vehicle];
  if (!art) throw new Error(`Missing expedition artwork for ${vehicle}.`);
  return art;
}

export const hasRoadArt = (vehicle: string) => Object.hasOwn(artwork, vehicle);

// Four phases per quarter turn at a 30px wheel radius. Measure at the cart pivot in
// world pixels, independent of camera movement, gait and frame cadence.
export class CartWheels {
  private distance = 0;

  advance(dx: number, dy: number) {
    this.distance += Math.hypot(dx, dy);
  }

  get phase() {
    return Math.floor(this.distance / 12) % 4;
  }
}
