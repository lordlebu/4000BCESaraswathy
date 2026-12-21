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
  run.cover.length=0; // The companion steps out of the charge lane.
  for(let i=0;i<14/TICK;i++) run.step();
  expect(run.phase).toBe('hurt');
  expect(recover(prepare({material_neem_bark:1},'Prepare medicine'))).toEqual({});
  expect(recover({})).toBeUndefined();
});

it('cancels a draw on movement and releases exactly once from the new footing',()=>{
  const drill=new BowEncounter(48,[],false);
  let ammo=1;
  const spend=()=>{ammo--;return true;};
  drill.aim();
  drill.move(0,32);
  expect(drill.release(spend)).toBe(false);
  drill.aim();
  expect(drill.release(spend)).toBe(true);
  expect(drill.arrow!.d).toBeGreaterThan(20);
  drill.move(-32,32);
  for(let i=0;i<60;i++)drill.step();
  expect(drill.phase).toBe('clear');
  expect(ammo).toBe(0);
});
it('refuses a shot across solid terrain without spending ammunition',()=>{
  const drill=new BowEncounter(48,[],false,0,p=>p.x<16||p.x>24||p.d>8);
  let ammo=2;
  drill.aim();
  expect(drill.release(()=>!!ammo--)).toBe(false);
  expect(ammo).toBe(2);
  drill.move(0,32);
  drill.aim();
  expect(drill.release(()=>!!ammo--)).toBe(true);
  for(let i=0;i<60;i++)drill.step();
  expect(drill.phase).toBe('clear');
});

import { ExpeditionClock } from '../src/game/expeditionClock';
it('advances the released arrow through a short foreground stall without banking hidden time',()=>{
  const run=new BowEncounter(48,[],false);
  const ticks=new ExpeditionClock();
  run.aim();
  run.release(()=>true);
  const advance=(ms:number,hidden=false)=>{
    for(let n=ticks.advance(ms,hidden);n>0;n--) run.step();
  };
  advance(10000,true);
  advance(12000);
  expect(run.age).toBe(0);
  advance(650);
  advance(350);
  expect(run.phase).toBe('clear');
  expect(run.age).toBeLessThanOrEqual(1.01);
});

import {frilled,territory,frillSign} from '../src/content/territory';
import {met} from '../src/content/collection';
import {creatures} from '../src/content/species';
import type {Tile} from '../src/world/types';

it('restricts the territorial encounter to canon ground and records a single meeting',()=>{
  const animal=creatures.find(c=>c.id===frilled.id)!;
  expect(animal.name).toBe(frilled.name);
  for(const biome of animal.biomes)expect(territory('field_map_narmada',biome)).toBe(true);
  expect(territory('field_map_aravali','coast')).toBe(false);
  expect(territory('field_map_dwarka','hills')).toBe(false);
  const tile={x:6,y:4,biome:'plains'} as Tile;
  expect(frillSign('field_map_narmada','second-trip',tile)).toBe(true);
  expect(frillSign('field_map_narmada','second-trip',{...tile,road:true})).toBe(false);
  const album=met({},frilled,'creature');
  expect(met(album,frilled,'creature')).toBe(album);
});
it('allows evading a threatened strike before recoverable contact',()=>{
  const run=new BowEncounter(48,[],false,0,()=>true,true);
  for(let n=0;n<600;n++)run.step();
  expect(run.age).toBe(0);
  run.aim();run.cancel();
  for(let n=0;n<420&&!run.striking;n++)run.step();
  expect(run.striking).toBe(true);
  expect(run.phase).toBe('warning');
  run.move(0,32);
  run.step();
  expect(run.striking).toBe(false);
  for(let i=0;i<360;i++)run.step();
  expect(run.phase).toBe('hurt');
});
