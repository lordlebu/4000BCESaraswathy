import { aimAt, PHASE_SECONDS, segmentEntry, TICK, traceFlight } from './archery';
import { box, type Position } from './archeryLayout';

type Shot = { from: number; to: number; flight: ReturnType<typeof aimAt>; at: Position; age: number };
const drawTime = PHASE_SECONDS.nock + PHASE_SECONDS.aim + PHASE_SECONDS.draw;

// One volley per round. Only the four temporary positions participate in range collisions.
export class WatchDuel {
  phase: 'ready' | 'drawing' | 'aim' | 'flight' | 'halt' | 'greeting' = 'ready';
  round = 1;
  score: [number, number] = [0, 0];
  selected = 0;
  targets = [2, 3, 0, 1];
  shots: Shot[] = [];
  age = 0;
  readonly positions = [-1,1,-1,1].map((side,i) => ({ x: i < 2 ? -48 : 48, d: side * 19, z: 0 }));
  private marks: Position[] = [];
  move(x:number,d:number) {
    if (this.phase === 'halt' || this.phase === 'greeting' || Math.abs(x)+Math.abs(d)!==1) return;
    const p = this.positions[this.selected]!;
    const next = {x:p.x+12*x,d:p.d+12*d};
    if (next.x < -72 || next.x > -22 || Math.abs(next.d)>36 ||
        Math.hypot(next.x-this.positions[1-this.selected]!.x,next.d-this.positions[1-this.selected]!.d)<22) return;
    Object.assign(p,next);
  }
  prepare() {
    if (this.phase !== 'ready') return;
    this.age=0;
    this.phase='drawing';
    this.marks=this.targets.map(i=>({...this.positions[i]!,z:20}));
  }
  release() {
    if (this.phase !== 'aim') return;
    this.phase='flight';
    this.shots=this.positions.map((p,from)=>{
      const to=this.targets[from]!;
      const flight=aimAt({...p,crouching:false},this.marks[from]!);
      return {from,to,flight,age:-PHASE_SECONDS.release,at:flight.start};
    });
  }
  stop() {
    this.shots=[];
    this.targets=[];
    this.marks=[];
    this.age=0;
    if (this.phase !== 'greeting') this.phase='halt';
  }
  step() {
    if (this.phase==='drawing' && (this.age+=TICK)>=drawTime) this.phase='aim';
    if (this.phase!=='flight') return;
    this.shots=this.shots.filter(shot=>{
      shot.age+=TICK;
      if(shot.age<=0) return true;
      const p=traceFlight(shot.flight,Math.min(shot.age,shot.flight.duration));
      const hit=segmentEntry(shot.at,p,box(this.positions[shot.to]!,6,5,0,38));
      shot.at=p;
      if(hit!==null) this.score[shot.from<2?0:1]++;
      return hit===null && shot.age<shot.flight.duration;
    });
    if(this.shots.length) return;
    if(this.round===3) {
      this.stop();
      this.phase='greeting';
    } else {
      this.round++;
      this.targets=this.round===2?[3,2,1,0]:[2,3,0,1];
      this.phase='ready';
    }
  }
}
