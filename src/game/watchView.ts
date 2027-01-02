import { trailContact } from './groundContact';
import { weaponAnchors, weaponGeometry } from './archeryPresentation';
import { ExpeditionClock } from './expeditionClock';
import { animFor } from './player';
import { PHASE_SECONDS } from '../world/archery';
import type { WatchDuel } from '../world/watchDuel';
import type { BowSite } from './bowChallenge';

// The watch always stands to the right. Their left-facing poses follow the
// simulation clock, including the interval between release and arrow travel.
export function watchPose(run: WatchDuel): number | null {
  switch (run.phase) {
    case 'drawing':
      if (run.age < PHASE_SECONDS.nock) return 16;
      return run.age < PHASE_SECONDS.nock + PHASE_SECONDS.aim ? 17 : 18;
    case 'aim': return 18;
    case 'flight': return 19;
    case 'greeting': return 20;
    default: return null;
  }
}

export function mountWatch(site: BowSite, run: WatchDuel, refresh: ()=>void) {
  const { actor, scene, watch } = site;
  if (!watch) return;
  const scale = actor.scaleY;
  const originals = [actor, ...site.friends, ...watch, ...(site.watchShadows ?? [])];
  const hidden = originals.map(s => s.visible);
  originals.forEach(s=>s.setVisible(false));
  const depth = actor.depth + 2;
  const cast = [actor, site.friends[0]!, ...watch].map((person,i)=>{
    const key=person.texture.key;
    const figure=scene.add.sprite(person.x,person.y,key).setOrigin(.5,1).setScale(scale).setDepth(depth);
    const anim=animFor(key,i<2?'right':'left','idle');
    figure.play(anim.key).setFlipX(anim.flipX);
    return figure;
  });
  const contacts = cast.map(figure => trailContact(scene).setDepth(depth - 1)
    .setPosition(figure.x, figure.y));
  const drawing=scene.add.graphics().setDepth(depth+1);
  const clock = new ExpeditionClock();
  let prior='', greeting=0, elapsed=0;
  // Phaser smooths large frame deltas. Feed actual visible time to the
  // bounded fixed-step clock so slow draws cannot stall a volley.
  let previous = performance.now();
  const suspend = () => { clock.advance(0, true); };
  document.addEventListener('visibilitychange', suspend);
  const tick=()=>{
    const now = performance.now();
    const ms = now - previous;
    previous = now;
    const steps=clock.advance(ms,document.hidden);
    for(let i=0;i<steps;i++)run.step();
    const status=run.phase+run.round+run.score.join('-');
    if(prior!==status){prior=status;refresh();}
    drawing.clear();
    const end=run.phase==='greeting';
    if(run.phase==='halt')return;
    elapsed=Math.min(1,elapsed+ms/500);
    if(end)greeting=Math.min(1,greeting+ms/700);
    const pose = watchPose(run);
    cast.forEach((figure,i)=>{
      const p=run.positions[i]!, facing=i<2?'right':'left';
      const side=i<2?-1:1;
      const x=actor.x+scale*(p.x*(1-greeting)+side*12*greeting);
      const y=actor.y+scale*(p.d*(1-greeting)+(i%2?20:-20)*greeting);
      const walk=elapsed<1 || (end && greeting<1);
      if (i >= 2 && !walk && pose !== null) {
        figure.stop().setFrame(pose);
      } else {
        const anim=animFor(figure.texture.key,facing,walk?'walk':'idle');
        figure.play(anim.key,true).setFlipX(anim.flipX);
      }
      figure.setPosition(figure.x+(x-figure.x)*elapsed,figure.y+(y-figure.y)*elapsed);
      contacts[i]!.setPosition(figure.x, figure.y);
      // The watch sheets carry their own bows. Only the party uses the range overlay.
      if (i >= 2 || elapsed < 1) return;
      if (end) {
        if (greeting === 1) {
          drawing.lineStyle(4 * scale, 0xb78156).lineBetween(x+5*scale,y-14*scale,x+12*scale,y-14*scale);
          drawing.fillStyle(0xf3ae72).fillCircle(x+12*scale,y-14*scale,2*scale);
        }
        return;
      }
      if(run.selected===i)drawing.lineStyle(2,0xffda74).strokeEllipse(x,y,46,12);
      const target=run.positions[run.targets[i]!]!;
      const dx=target.x-p.x,dy=target.d-p.d,len=Math.hypot(dx,dy);
      const bow=weaponGeometry(weaponAnchors(figure.texture.key,{facing,crouching:false},true),
        [dx/len,dy/len],run.phase==='aim'?1:0);
      const pt=([a,b]:readonly number[])=>[x+a!*scale,y+b!*scale] as const;
      drawing.lineStyle(scale*2,0x442619).beginPath().moveTo(...pt(bow.endA)).lineTo(...pt(bow.grip)).lineTo(...pt(bow.endB)).strokePath()
        .lineStyle(scale,0xffeec4).beginPath().moveTo(...pt(bow.endA)).lineTo(...pt(bow.string)).lineTo(...pt(bow.endB)).strokePath();
    });
    for(const {at,from} of run.shots){
      const x=actor.x+at.x*scale,y=actor.y+(at.d-at.z)*scale;
      drawing.lineStyle(3,0x56331e).lineBetween(x,y,x+(from<2?-27:27),y).fillStyle(0xffedbf).fillCircle(x,y,5);
    }
  };
  scene.events.on('update',tick);
  return ()=>{
    document.removeEventListener('visibilitychange', suspend);
    scene.events.off('update',tick);
    drawing.destroy();
    contacts.forEach(contact => contact.destroy());
    cast.forEach(s=>s.destroy());
    originals.forEach((s,i)=>{if(s.active)s.setVisible(hidden[i]!);});
  };
}
