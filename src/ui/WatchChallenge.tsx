import { useEffect, useReducer, useRef, useState } from 'react';
import type { BowSite } from '../game/bowChallenge';
import { WatchDuel } from '../world/watchDuel';
import { mountWatch } from '../game/watchView';
import { MeruPainting } from './MeruPainting';
import { MenuSheet } from './MenuSheet';

const pad = [['ArrowLeft','←',-1,0],['ArrowUp','↑',0,-1],['ArrowDown','↓',0,1],['ArrowRight','→',1,0]] as const;

export default function WatchChallenge({site,close,complete}:{
  site:BowSite; close:()=>void; complete:()=>void;
}) {
  const [run]=useState(()=>new WatchDuel());
  const [,refresh]=useReducer(n=>n+1,0);
  const dock=useRef<HTMLElement>(null);
  const exit=useRef(close);
  exit.current=close;
  const finish=useRef(complete);
  finish.current=complete;
  const end=run.phase==='greeting';
  const [greet,setGreet]=useState(false);
  useEffect(()=>{
    const previous=document.activeElement;
    dock.current?.focus();
    const dispose=mountWatch(site,run,refresh);
    function key(e:KeyboardEvent){
      const direction=pad.find(([code])=>code===e.code);
      if(!direction && e.key!=='Escape')return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if(direction)run.move(direction[2],direction[3]);
      else {run.stop();exit.current();}
    }
    window.addEventListener('keydown',key,true);
    return ()=>{
      window.removeEventListener('keydown',key,true);
      dispose?.();
      if(previous instanceof HTMLElement)previous.focus();
    };
  },[site,run]);
  useEffect(()=>{
    if(!end)return;
    finish.current();
    // Give the handshake a full beat after the 700 ms approach.
    const timer=window.setTimeout(()=>setGreet(true),1400);
    return ()=>window.clearTimeout(timer);
  },[end]);
  const names=[site.actor.texture.key,site.friends[0]!.texture.key];
  return <section className="bow-challenge" tabIndex={-1} ref={dock} aria-label="Gandharva archery">
    <p role="status">Round {run.round} of 3 · Party {run.score[0]} – Watch {run.score[1]} · {end?'Ceasefire':run.phase}</p>
    {greet ? <MenuSheet compact title="A greeting between archers" onClose={close}>
      <MeruPainting scene="greeting" />
      <p>The captain calls a halt. {run.score[0]===run.score[1]?'Honours are even.':run.score[0]>run.score[1]?'The party wins.':'The watch wins.'} We lower our bows and clasp hands before the watch resumes its rounds.</p>
      <button className="folio-stone" onClick={close}>Continue walking</button>
    </MenuSheet> : !end && <div className="bow-actions">
      {pad.map(([code,label,x,d])=><button className="folio-stone" key={code} aria-label={code} onClick={()=>run.move(x,d)}>{label}</button>)}
      <button className="folio-stone" onClick={()=>{run.selected=1-run.selected; refresh();}}>Control · {names[run.selected]}</button>
      <button className="folio-stone" disabled={run.phase!=='ready'} onClick={()=>{
        run.targets[run.selected]=5-run.targets[run.selected]!;refresh();
      }}>Target · {run.targets[run.selected]===2?'East':'West'}</button>
      <button className="folio-stone" disabled={run.phase!=='ready'&&run.phase!=='aim'}
        onClick={()=>{if(run.phase==='ready')run.prepare();else run.release();refresh();}}>
        {run.phase==='aim'?'Release':'Prepare shot'}</button>
      <button className="folio-stone" onClick={()=>{run.stop();close();}}>Ceasefire</button>
    </div>}
  </section>;
}
