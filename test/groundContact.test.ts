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
