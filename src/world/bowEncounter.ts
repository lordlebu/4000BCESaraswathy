import { aimAt, traceFlight, segmentEntry, TICK, PHASE_SECONDS } from './archery';
import { box, type Box, type Position } from './archeryLayout';

// A charging practice target, separate from the wildlife and traveller rosters.
// Coordinates use the range's 32-pixel ground units relative to the shooter's feet.
export class BowEncounter {
  phase: 'warning'|'aiming'|'flight'|'clear'|'hurt'|'left' = 'warning';
  age = 0;
  arrow?: Position;
  private flight?: ReturnType<typeof aimAt>;
  private elapsed = 0;
  constructor(readonly distance:number, readonly cover:Box[], readonly injured:boolean, readonly angle=0) {}
  get target() {
    const rush = Math.max(0,this.age - (this.injured ? 6 : 10));
    const radius=Math.sign(this.distance)*Math.max(0,Math.abs(this.distance)-rush*11);
    return {x:radius*Math.cos(this.angle),d:radius*Math.sin(this.angle),z:20};
  }
  aim() {
    if (this.phase === 'warning') this.phase = 'aiming';
  }
  release(spend:()=>boolean) {
    if (this.phase !== 'aiming' || !spend()) return;
    this.phase = 'flight';
    this.flight = aimAt({x:0,d:0,z:0,crouching:false},this.target);
    this.elapsed = 0;
    this.arrow = this.flight.start;
  }
  step() {
    if (this.phase === 'left' || this.phase === 'clear' || this.phase === 'hurt') return;
    this.age += TICK;
    if (this.flight && this.arrow) {
      this.elapsed += TICK;
      const t = this.elapsed - PHASE_SECONDS.release;
      if (t <= 0) return;
      const next = traceFlight(this.flight,Math.min(t,this.flight.duration));
      const hit = segmentEntry(this.arrow,next,box(this.target,6,5,0,38));
      const blocked = this.cover.some(b => (segmentEntry(this.arrow!,next,b) ?? Infinity) <= (hit ?? 1));
      this.arrow = next;
      if (blocked || hit !== null || t >= this.flight.duration) {
        this.phase = !blocked && hit !== null ? 'clear' : 'warning';
        this.flight = this.arrow = undefined;
      }
    }
    if (this.phase !== 'clear' && Math.hypot(this.target.x,this.target.d) < 10) this.phase = 'hurt';
  }
}
