import {expect,it,vi} from 'vitest';
import {revealForeground} from '../src/game/foreground';
import {GRID,depthFor,ROW_SLOT} from '../src/game/frames';
function tree(alpha:number) {
  return {alpha,originX:.5,originY:1,x:GRID*2.5,y:GRID*4,displayHeight:GRID*2,displayWidth:GRID*2,
    depth:depthFor(3,ROW_SLOT.undergrowth),visible:false,setAlpha(value:number){this.alpha=value;}};
}
it('fades covering foreground independently and restores native opacity without changing fog',()=>{
  const a=tree(.8),b=tree(1);
  b.x+=GRID*.4;
  const items=[a,b];
  const behind=walker(2,2),front=walker(2,4);
  revealForeground(items,[front,behind]);
  revealForeground(items,[behind]);
  expect(a.alpha).toBeCloseTo(.44);
  expect(b.alpha).toBe(.55);
  revealForeground(items,[walker(3.25,2)]);
  expect(a.alpha).toBe(.8);
  expect(b.alpha).toBe(.55);
  revealForeground(items,[front]);
  expect(b.alpha).toBe(1);
  expect(a.visible).toBe(false);
  revealForeground(items,[walker(2,0)]);
  expect(a.alpha).toBe(.8);
});

function walker(x:number,y:number) {
  return {x:(x+.5)*GRID,y:(y+.5)*GRID,originX:.5,originY:1,
    displayWidth:52,displayHeight:80,depth:depthFor(y,ROW_SLOT.walker)};
}

it('uses the moving silhouette at corners and releases only after the last overlap',()=>{
  const roof=tree(.9);
  const actor=walker(3,2);
  actor.x=roof.x+roof.displayWidth/2+actor.displayWidth/2;
  revealForeground([roof],[actor]);
  expect(roof.alpha).toBe(.9);
  actor.x--;
  revealForeground([roof],[actor,walker(2,2)]);
  expect(roof.alpha).toBeCloseTo(.495);
  revealForeground([roof],[actor]);
  expect(roof.alpha).toBeCloseTo(.495);
  revealForeground([roof],[]);
  expect(roof.alpha).toBe(.9);
});

it('keeps a transparent corner clear and follows the animated silhouette',()=>{
  // Two painted pixels in opposite corners of separate frames.
  const frame=(pixel:number)=>({cutWidth:2,cutHeight:2,realWidth:2,realHeight:2,
    x:0,y:0,cutX:0,cutY:0,source:{image:pixel}} as unknown as import('phaser').Textures.Frame);
  let painted=0;
  const context={
    drawImage(pixel:number){painted=pixel;},
    getImageData(){
      const data=new Uint8Array(16);
      data[painted*4+3]=255;
      return {data};
    }
  };
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>context})});
  try {
    const roof={...tree(.8),frame:frame(0)};
    const actor={...roof,frame:frame(1),depth:roof.depth-1,flipX:false};
    revealForeground([roof],[actor]);
    expect(roof.alpha).toBe(.8);
    actor.flipX=true;
    revealForeground([roof],[actor]);
    expect(roof.alpha).toBeCloseTo(.44);
    actor.frame=frame(3);
    revealForeground([roof],[actor]);
    expect(roof.alpha).toBe(.8);
  } finally { vi.unstubAllGlobals(); }
});
