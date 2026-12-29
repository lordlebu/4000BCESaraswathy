import { useEffect, useRef, useState } from 'react';
import { mountChallenge, type BowSite } from '../game/bowChallenge';

const pad = [
  ['west','←','KeyA',-1,0,'ArrowLeft'],['north','↑','KeyW',0,-1,'ArrowUp'],
  ['south','↓','KeyS',0,1,'ArrowDown'],['east','→','KeyD',1,0,'ArrowRight']
] as const;
export default function BowChallenge({site,stock,injured,spend,hurt,close,record,recorded}:{
  record:()=>void; recorded:boolean; site:BowSite; stock:number; injured:boolean; spend:()=>boolean; hurt:()=>void; close:()=>void;
}) {
  const exit=useRef(close);
  exit.current=close;
  const dock=useRef<HTMLElement>(null);
  const mounted=useRef<ReturnType<typeof mountChallenge>>(undefined);
  const [phase,setPhase]=useState('loading');
  const [feedback,say]=useState('');
  const [ammo,setAmmo]=useState(site.road?.ammo() ?? stock);
  const remaining=useRef(ammo);
  remaining.current=ammo;
  const [wounded]=useState(injured);
  const [known]=useState(recorded);
  const repeat=useRef<number | undefined>(undefined);
  function stop(){window.clearInterval(repeat.current);repeat.current=undefined;}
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
    const previous = document.activeElement;
    dock.current?.focus();
    const current=mounted.current=mountChallenge(site,wounded,setPhase,()=>remaining.current>0);
    const cancel=()=>{
      stop();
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
      stop();current?.dispose();
      if (previous instanceof HTMLElement && previous.isConnected && document.activeElement === document.body)
        previous.focus({ preventScroll: true });
    };
  },[site,wounded]);
  useEffect(()=>{
    if(phase==='hurt') hurt();
    if(phase==='clear' && site.territorial && !recorded)record();
  },[phase,hurt,recorded,site,record]);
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
    <p role="status">{done ? phase==='clear'?site.territorial?'Frill lowered. Driven off.'+(known?'':' Added to the collection.'):'Target driven off.':phase==='hurt'?'Driven back. Recover with food or medicine.':
      'No clear shot. Regroup or move.':feedback || (phase==='loading'?'Opening the clearing…':
      phase==='flight'?'Arrow away':phase==='aiming'?'Bow drawn':phase==='approach'?'Closing in · Move or shoot':phase==='strike'?'Horns lowered · Move now':site.territorial?'Frilled Shringasaurus · Keep your distance':'Charging target · Move or shoot')} · Arrows {ammo}</p>
    {!done && phase !== 'flight' && <p>One arrow per release · {site.road ? 'Cart quiver' : 'Satchel'} · Retreat to avoid injury.</p>}
    {!done && !ammo && phase!=='flight' && <p>No arrows remaining. {site.road?'Retreat and fill the quiver from the cart.':'Retreat and prepare arrows in Workshop.'}</p>}
    <div className="bow-actions">
      {!done && phase!=='loading' && <>
        {pad.map(([dir,arrow,,x,d])=><button key={dir} className="folio-stone" aria-label={'Move '+dir}
          onPointerDown={e=>{
            if(!e.isPrimary)return;
            e.currentTarget.setPointerCapture(e.pointerId);
            stop();move(x,d);repeat.current=window.setInterval(()=>{if(!site.moving())move(x,d);},180);
          }} onPointerUp={stop} onLostPointerCapture={stop} onPointerCancel={stop}
          onClick={e=>{if(e.detail===0)move(x,d);}}>{arrow}</button>)}
        <button className="folio-stone" disabled={!ammo || (phase!=='warning' && phase!=='strike' && phase!=='approach')} onClick={()=>shoot(false)}>Prepare Shot</button>
        <button className="folio-stone" disabled={!ammo || phase==='flight'} onClick={()=>shoot(true)}>{phase==='aiming'?'Release':'Aim and shoot'}</button>
      </>}
      <button className="folio-stone" onClick={close}>{done?'Back to journey':'Retreat'}</button>
    </div>
  </section>;
}
