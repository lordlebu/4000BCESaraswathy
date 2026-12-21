import { aimAt, traceFlight, segmentEntry, TICK, PHASE_SECONDS } from './archery';
import { box, type Box, type Position } from './archeryLayout';

type Ground = Pick<Position,'x'|'d'>;
// Local coordinates are measured from the opening tile, in native range pixels.
// A released shaft keeps its trajectory even as the shooter steps aside.
export class BowEncounter {
  phase: 'warning'|'aiming'|'flight'|'clear'|'hurt'|'left' = 'warning';
  age = 0;
  arrow?: Position;
  private flight?: ReturnType<typeof aimAt>;
  private elapsed = 0;
  private contact=0;
  private engaged=false;
  get striking(){return this.contact>0;}
  readonly actor={x:0,d:0,z:0};
  readonly target: Position;
  constructor(distance:number, readonly cover:Box[], readonly injured:boolean, angle=0,
    private readonly clear:(p:Ground)=>boolean=()=>true,readonly territorial=false) {
    this.target={x:distance*Math.cos(angle),d:distance*Math.sin(angle),z:20};
  }
  get active(){return this.phase==='warning'||this.phase==='aiming'||this.phase==='flight';}
  move(x:number,d:number){
    if(!this.active)return;
    if(x!==this.actor.x||d!==this.actor.d){this.engaged=true;this.cancel();}
    Object.assign(this.actor,{x,d});
  }
  cancel(){if(this.phase==='aiming')this.phase='warning';}
  aim(){if(this.phase==='warning'){this.engaged=true;this.phase='aiming';}}
  private open(a:Ground,b:Ground){
    const n=Math.ceil(Math.hypot(b.x-a.x,b.d-a.d)/2);
    for(let i=1;i<=n;i++)if(!this.clear({x:a.x+(b.x-a.x)*i/n,d:a.d+(b.d-a.d)*i/n}))return false;
    return true;
  }
  release(spend:()=>boolean) {
    if (this.phase!=='aiming'||!this.open(this.actor,this.target)||!spend())return false;
    this.phase='flight';
    this.flight=aimAt({...this.actor,crouching:false},this.target);
    this.elapsed=0;
    this.arrow=this.flight.start;
    return true;
  }
  step() {
    if (!this.active || (this.territorial && !this.engaged)) return;
    this.age += TICK;
    if(this.age>(this.territorial?3:this.injured?6:10)){
      const dx=this.actor.x-this.target.x,dd=this.actor.d-this.target.d;
      const ratio=11*TICK/Math.max(1,Math.hypot(dx,dd));
      const next={...this.target,x:this.target.x+dx*ratio,d:this.target.d+dd*ratio};
      if(!this.striking && this.open(this.target,next)&&!this.cover.some(b=>segmentEntry(this.target,next,b)!==null))
        Object.assign(this.target,next);
    }
    if (this.flight && this.arrow) {
      this.elapsed += TICK;
      const t = this.elapsed - PHASE_SECONDS.release;
      if (t <= 0) return;
      const next = traceFlight(this.flight,Math.min(t,this.flight.duration));
      const hit = segmentEntry(this.arrow,next,box(this.target,6,5,0,38));
      const blocked = !this.open(this.arrow,next) ||
        this.cover.some(b => (segmentEntry(this.arrow!,next,b) ?? Infinity) <= (hit ?? 1));
      this.arrow = next;
      if (blocked || hit !== null || t >= this.flight.duration) {
        this.phase = !blocked && hit !== null ? 'clear' : 'warning';
        this.flight = this.arrow = undefined;
      }
    }
    if (this.phase!=='clear' && Math.hypot(this.target.x-this.actor.x,this.target.d-this.actor.d)<10 &&
      this.open(this.target,this.actor)){
      this.contact+=TICK;
      if(!this.territorial||this.contact>=.65)this.phase='hurt';
    }else this.contact=0;
  }
}
