import {it,expect} from 'vitest';
import {fieldFoot,groundY} from '../src/game/groundContact';
import {rowAtFoot} from '../src/game/frames';
it('projects field steps and continuous caravan positions to the same contact',()=>{
  for(const size of [32,64,128]) for(const row of [0,1,14,47]) {
    const foot=fieldFoot(row,size);
    expect(foot).toBe(groundY((row+.5)*size));
    expect(rowAtFoot(foot,size)).toBe(row);
    expect(groundY(foot,12)).toBe(foot-12);
  }
});
import {approachFoot,seatedAt} from '../src/game/groundContact';
it('clears roof lines without stepping into the next row or seating at gateways',()=>{
  for(const size of [32,64,128])for(const id of ['poi_caravan_camp','poi_gate_court','poi_lothal_camp']){
    const y=approachFoot(3,size,id);
    expect(y).toBeGreaterThan(3.72*size);
    expect(rowAtFoot(y,size)).toBe(3);
    expect(seatedAt(id)).toBe(false);
  }
  expect(approachFoot(3,64,'poi_watch_stair')).toBe(fieldFoot(3,64));
  expect(seatedAt('poi_watch_stair')).toBe(true);
  expect(seatedAt()).toBe(false);
});

import {traceContact} from '../src/game/groundContact';
import {walkingSize,frameOf} from '../src/game/player';
it('registers the painted footprint centre through each quarter turn',()=>{
  expect((['up','right','down','left'] as const).map(dir=>traceContact('snow',dir).angle)).toEqual([0,90,180,-90]);
  expect(traceContact('snow','up')).toEqual({x:70/128,y:110/128,angle:0});
  expect(traceContact('desert','down')).toEqual({x:66/128,y:114/128,angle:180});
  expect(traceContact('river','right')).toEqual({x:66/128,y:106/128,angle:0});
});
it.each([['varuna',40,80,40],['mithra',40,80,40],['yamantaka',29,88,39],['mirlepa',36,72,39]] as const)(
  'grounds %s by visible standing pixels', (key,body,height,bottom)=>{
    const frame=frameOf(key), size=walkingSize(key,frame,2);
    expect(Math.round(size.height*body/frame.height)).toBe(height);
    expect(size.foot*frame.height).toBe(bottom);
  });
