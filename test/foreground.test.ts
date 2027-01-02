import {expect,it} from 'vitest';
import {revealForeground} from '../src/game/foreground';
import {GRID,depthFor,ROW_SLOT} from '../src/game/frames';
function tree(alpha:number) {
  return {alpha,x:GRID*2.5,y:GRID*4,displayHeight:GRID*2,displayWidth:GRID*2,
    depth:depthFor(3,ROW_SLOT.undergrowth),visible:false,setAlpha(value:number){this.alpha=value;}};
}
it('fades covering foreground independently and restores native opacity without changing fog',()=>{
  const a=tree(.8),b=tree(1);
  b.x+=GRID*.4;
  const items=[a,b];
  const behind={x:2,y:2},front={x:2,y:4};
  revealForeground(items,[front,behind],true);
  revealForeground(items,[behind],true);
  expect(a.alpha).toBeCloseTo(.44);
  expect(b.alpha).toBe(.55);
  revealForeground(items,[{x:3,y:2}],true);
  expect(a.alpha).toBe(.8);
  expect(b.alpha).toBe(.55);
  revealForeground(items,[front],true);
  expect(b.alpha).toBe(1);
  expect(a.visible).toBe(false);
  revealForeground(items,[{x:2,y:0}],true);
  expect(a.alpha).toBe(.8);
});
