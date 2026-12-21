import { expect,it } from 'vitest';
import { fieldMap } from '../src/content/places';
import { regionalRims,rimRegions } from '../src/game/scenePlan';
import { buildFieldMap } from '../src/world/fieldMap';
import { band } from '../src/world/classify';
import { rebake } from '../src/world/bake';
import { EDGE_ORDER,EDGE_STEP } from '../src/game/frames';

it.each(rimRegions)('places one regional treatment on real breaks and restores %s',id=>{
  const built=buildFieldMap(fieldMap(id)!,{seed:'jambhudweepa-evening'});
  const items=regionalRims(built);
  expect(items.length).toBeGreaterThan(0);
  expect(regionalRims(rebake(built)!)).toEqual(items);
  for(const {frame,x,y} of items){
    const here=built.world.tiles[y]![x]!;
    expect(Math.floor(frame/56)).toBe(rimRegions.indexOf(id));
    expect(here.track||here.bridge||here.ford||here.plank).toBeFalsy();
    const i=frame%28;
    const edge=EDGE_ORDER[i<16?i>>2:i===27?1:i===24||i===25?0:2]!;
    const {dx,dy}=EDGE_STEP[edge];
    const there=built.world.tiles[y+dy]![x+dx]!;
    const diff=band(here.elevation)-band(there.elevation);
    if(i>=26){
      expect(here.road&&there.road).toBeTruthy();
      expect(diff).not.toBe(0);
    }else{
      expect(here.road||there.road).toBeFalsy();
      expect(diff).toBe(frame%56>=28?2:1);
    }
  }
});

it.each(rimRegions)('registers connected corners on the same signed breaks after reload on %s',id=>{
  const built=buildFieldMap(fieldMap(id)!,{seed:'jambhudweepa-evening'});
  const old=regionalRims(built), next=regionalRims(built,undefined,true);
  expect(next).toEqual(regionalRims(rebake(built)!,undefined,true));
  expect(next.map(({frame,...placement})=>placement)).toEqual(old.map(({frame,...placement})=>placement));
  next.forEach(({frame},i)=>{
    expect(Math.floor(frame/64)).toBe(rimRegions.indexOf(id));
    const before=old[i]!.frame;
    expect(frame%64>=32).toBe(before%56>=28);
    if(frame%32>=28) expect([16,17,18,19,23]).toContain(before%28);
    else expect(frame%32).toBe(before%28);
  });
});
