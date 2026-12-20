import {expect,it} from 'vitest';
import { BowEncounter } from '../src/world/bowEncounter';
import { box } from '../src/world/archeryLayout';
import { TICK } from '../src/world/archery';
import { prepare, recover } from '../src/content/provisions';

it.each([-1,1])('commits one arrow at release and resolves on the same ground (%i)',side=>{
  const run=new BowEncounter(48*side,[],false);
  let ammo=2;
  const spend=()=>{ammo--;return true;};
  run.release(spend);
  run.aim();
  run.release(()=>false);
  expect(ammo).toBe(2);
  run.release(spend);
  run.release(spend);
  for(let i=0;i<15/TICK;i++) run.step();
  expect(run.phase).toBe('clear');
  expect(ammo).toBe(1);
});
it('respects friendly obstruction, injury and a single recovery cost',()=>{
  const run=new BowEncounter(48,[box({x:24,d:0},4,4,0,45)],false);
  run.aim();run.release(()=>true);
  for(let i=0;i<1/TICK;i++) run.step();
  expect(run.phase).toBe('warning');
  for(let i=0;i<14/TICK;i++) run.step();
  expect(run.phase).toBe('hurt');
  expect(recover(prepare({material_neem_bark:1},'Prepare medicine'))).toEqual({});
  expect(recover({})).toBeUndefined();
});
