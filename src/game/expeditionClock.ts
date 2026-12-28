import { ENCOUNTER_TICK } from '../world/encounterMovement';
import { stepCostOn } from '../content/species';
import type { Point, World } from '../world/types';
import { travelTimeMs } from './dayNight';

export function expeditionStepMs(world: World, at: Point) {
  return travelTimeMs(stepCostOn(world.tiles[at.y]![at.x]!));
}

// Each leg includes its starting tile. Only entry into a subsequent tile advances time.
export function expeditionLegMs(world: World, route: readonly Point[]) {
  return route.slice(1).reduce((ms, at) => ms + expeditionStepMs(world, at), 0);
}

// Keep the 60 Hz collision and checkpoint order even when several ticks share one draw.
// Carry fractional ticks and brief stalls forward. A suspended tab cannot bank travel.
export class ExpeditionClock {
  private credit = 0;
  private suspended = false;

  advance(ms: number, hidden = false) {
    if (hidden || this.suspended) {
      this.suspended = hidden;
      this.credit = 0;
      return 0;
    }
    const hz = 1 / ENCOUNTER_TICK;
    this.credit = Math.min(2 * hz, this.credit + ms * hz / 1000);
    const steps = Math.min(hz, Math.floor(this.credit));
    this.credit -= steps;
    return steps;
  }
}
