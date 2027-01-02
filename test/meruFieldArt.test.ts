import { expect, it } from 'vitest';
import { groundStep } from '../src/game/meruTerrain';
import { fieldFrame } from '../src/game/meruScenery';
import atlas from '../assets/meru/field.json';

it('steps through intermediate materials and clamps both ends', () => {
  expect([-.1,.21,.51,.8,1.2].map(groundStep)).toEqual([0,.25,.5,.75,1]);
});
it('registers the approved field frames and joins every roof without gaps', () => {
  for (const sheet of ['meruKitchen','meruTent','meruPlatform','meruLotus','meruBrahma'] as const) {
    expect(fieldFrame({sheet,x:0,y:0,frame:0,depth:0})! in atlas.frames).toBe(true);
  }
  for (const key of ['station','lodge','kitchen','canvas','pine','fir','storehouse','counter'] as const) {
    const full=atlas.frames[key].frame;
    const top=atlas.frames[`${key}-top` as const].frame;
    const base=atlas.frames[`${key}-base` as const].frame;
    expect(top.y+top.h).toBe(base.y);
    expect(top.h+base.h).toBe(full.h);
    expect([top.x,base.x,top.w,base.w]).toEqual([full.x,full.x,full.w,full.w]);
  }
});
