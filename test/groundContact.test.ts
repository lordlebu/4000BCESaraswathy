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
