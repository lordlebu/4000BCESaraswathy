import { useEffect, useRef, useState } from 'react';
import { mountChallenge, type BowSite } from '../game/bowChallenge';

const pad = [
  ['west','←','KeyA',-1,0,'ArrowLeft'],['north','↑','KeyW',0,-1,'ArrowUp'],
  ['south','↓','KeyS',0,1,'ArrowDown'],['east','→','KeyD',1,0,'ArrowRight']
] as const;
export default function BowChallenge({site,stock,injured,spend,hurt,close}:{
  site:BowSite; stock:number; injured:boolean; spend:()=>boolean; hurt:()=>void; close:()=>void;
}) {
  const exit=useRef(close);
  exit.current=close;
  const dock=useRef<HTMLElement>(null);
  const mounted=useRef<ReturnType<typeof mountChallenge>>(undefined);
  const [phase,setPhase]=useState('loading');
  const [feedback,say]=useState('');
  const [ammo,setAmmo]=useState(site.road?.ammo() ?? stock);
  const [wounded]=useState(injured);
  const done=phase==='clear'||phase==='hurt'||phase==='blocked';
  function move(x:number,d:number){
    const run=mounted.current?.run;
    if(!run?.active)return;
    run.cancel();
    setPhase(run.phase);
    say('');
    site.move(x,d);
  }
  useEffect(()=>{
    dock.current?.focus();
    const current=mounted.current=mountChallenge(site,wounded,setPhase);
    const cancel=()=>{
      if(current){current.run.cancel();setPhase(current.run.phase);}
    };
    const key=(e:KeyboardEvent)=>{
      if(e.metaKey||e.altKey||e.ctrlKey)return;
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit.current();return;}
      const dir=pad.find(([,,code,,,arrow])=>e.code===code||e.code===arrow);
      if(!dir && e.code!=='Tab' && e.code!=='Enter' && e.code!=='Space')e.stopImmediatePropagation();
      if(dir){e.preventDefault();e.stopImmediatePropagation();move(dir[3],dir[4]);}
    };
    window.addEventListener('keydown',key,true);
    window.addEventListener('blur',cancel);
    window.addEventListener('pointercancel',cancel);
    return ()=>{
      window.removeEventListener('keydown',key,true);
      window.removeEventListener('blur',cancel);
      window.removeEventListener('pointercancel',cancel);
      current?.dispose();
    };
  },[site,wounded]);
  useEffect(()=>{if(phase==='hurt') hurt();},[phase,hurt]);
  const shoot=(release:boolean)=>{
    const current=mounted.current;
    if(!current||!ammo||!current.run.active)return;
    if(site.moving()){say('Finish your step.');return;}
    current.sync();
    const shot=current.run;
    shot.aim();
    say('');
    if(release){
      if(shot.release(site.road?.spend ?? spend))setAmmo(n=>n-1);
      else say('No clear shot. Change position.');
    }
    setPhase(shot.phase);
  };
  return <section className="bow-challenge" ref={dock} tabIndex={-1} aria-label="Bow encounter">
    <p role="status">{done ? phase==='clear'?'Target driven off.':phase==='hurt'?'Driven back. Recover with food or medicine.':
      'No clear shot. Regroup or move.':feedback || (phase==='loading'?'Opening the clearing…':
      phase==='flight'?'Arrow away':phase==='aiming'?'Bow drawn':'Charging target · Move or shoot')} · Arrows {ammo}</p>
    {!done && !ammo && phase!=='flight' && <p>No arrows remaining. {site.road?'Retreat and fill the quiver from the cart.':'Retreat and prepare arrows in Workshop.'}</p>}
    <div className="bow-actions">
      {!done && phase!=='loading' && <>
        {pad.map(([dir,arrow,,x,d])=><button key={dir} className="folio-stone" aria-label={'Move '+dir}
          onClick={()=>move(x,d)}>{arrow}</button>)}
        <button className="folio-stone" disabled={!ammo || phase!=='warning'} onClick={()=>shoot(false)}>Prepare Shot</button>
        <button className="folio-stone" disabled={!ammo || phase==='flight'} onClick={()=>shoot(true)}>{phase==='aiming'?'Release':'Aim and shoot'}</button>
      </>}
      <button className="folio-stone" onClick={close}>{done?'Back to journey':'Retreat'}</button>
    </div>
  </section>;
}
