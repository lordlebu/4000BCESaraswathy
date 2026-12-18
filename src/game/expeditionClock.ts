import { ENCOUNTER_TICK } from '../world/encounterMovement';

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
