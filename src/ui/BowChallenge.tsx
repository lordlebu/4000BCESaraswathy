import { useEffect, useRef, useState } from 'react';
import { mountChallenge, type BowSite } from '../game/bowChallenge';
import type { BowEncounter } from '../world/bowEncounter';

export default function BowChallenge({site,stock,injured,spend,hurt,close}:{
  site:BowSite; stock:number; injured:boolean; spend:()=>boolean; hurt:()=>void; close:()=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const run=useRef<BowEncounter|undefined>(undefined);
  const [phase,setPhase]=useState('loading');
  const [ammo,setAmmo]=useState(site.road?.ammo() ?? stock);
  const [wounded]=useState(injured);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    const mounted=mountChallenge(site,wounded,setPhase);
    run.current=mounted?.run;
    return ()=>{mounted?.dispose();el.close();};
  },[site,wounded]);
  useEffect(()=>{if(phase==='hurt') hurt();},[phase,hurt]);
  const done=phase==='clear'||phase==='hurt'||phase==='blocked';
  const fire=()=>{
    const shot=run.current;
    if(!shot || !ammo) return;
    shot.aim();
    shot.release(site.road?.spend ?? spend);
    setPhase(shot.phase);
    if(shot.phase==='flight') setAmmo(ammo-1);
  };
  return <dialog className="bow-challenge" ref={dialog} aria-label="Bow encounter" aria-modal="true"
    onCancel={e=>{e.preventDefault();close();}}>
    <p role="status">{phase==='loading'?'Opening the clearing…':phase==='blocked'?'No clear shot. Regroup or move.':
      phase==='clear'?'Target driven off.':phase==='hurt'?'Driven back. Recover with food or medicine.':
      phase==='flight'?'Arrow away':phase==='aiming'?'Bow drawn': 'Charging target drill · Shoot or retreat.'} · Arrows {ammo}</p>
    <div className="archery-actions">
      {!done && phase!=='loading' && <>
        <button className="folio-stone" disabled={!ammo || phase!=='warning'} onClick={()=>{run.current?.aim();setPhase('aiming');}}>Prepare Shot</button>
        <button className="folio-stone" disabled={!ammo || phase==='flight'} onClick={fire}>{phase==='aiming'?'Release':'Aim and shoot'}</button>
      </>}
      <button className="folio-stone" onClick={close}>{done?'Back to journey':'Retreat'}</button>
    </div>
  </dialog>;
}
