import Phaser from 'phaser';
import { ascentCustodians } from './ascentArt';
import { trailView } from './fieldView';
import { GRID, depthFor, ROW_SLOT } from './frames';
import { animFor, frameOf } from './player';
import { fieldFoot } from './groundContact';
import { trailContact } from './tileTextures';
import { onSlope } from '../world/ascentGround';
import type { Point } from '../world/types';

const patrols = [
  ...ascentCustodians,
  ['captain', 20, 10], ['east', 21, 11], ['west', 19, 11]
] as const;
const uniforms: Record<string,string> = {
  captain: 'traveller-drover', east: 'traveller-adult-f', west: 'traveller-pilgrim'
};

// Short loops stay beside each speaker's authored meeting site. The dialogue
// anchor remains available even when the actor is on the other end of a loop.
export function valleyPeople(scene: Phaser.Scene, seen: Set<string>, leader: () => Point) {
  const people = patrols.map(([id,x,y],i) => {
    const art = uniforms[id];
    const key = art ?? 'meru:' + id;
    const sprite = scene.add.sprite(0,0,key,0).setOrigin(.5,1).setName('meru:'+id);
    const height = art ? frameOf(art).height : sprite.height;
    sprite.setScale(40 * trailView.figureScale / height);
    sprite.texture.setFilter(art ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR);
    const shadow = trailContact(scene);
    const dx = [-1,1,1,1,1,-1][i]!;
    const home = {x,y};
    const next = {x:x+dx,y};
    if(!onSlope(home)||!onSlope(next)) throw Error('Invalid patrol: '+id);
    return {id,art,sprite,shadow,home,dx,time:i*700};
  });
  let talking = false;
  function update(ms:number) {
    const at = leader();
    for (const p of people) {
      const {sprite,shadow,home,art,dx} = p;
      const near = Math.hypot(home.x-at.x,home.y-at.y)<2;
      if (!talking && !near) p.time=(p.time+Math.min(ms,80))%7200;
      const t=p.time;
      const u = Math.max(0, Math.min(1,(t-1800)/950,(5500-t)/950));
      const x=home.x+dx*u, y=home.y;
      const moving=!near && !talking && u>0 && u<1;
      const left = near ? at.x<x : (t<3600 ? dx<0 : dx>0);
      const visible=seen.has(home.x+','+y) && seen.has(Math.round(x)+','+y);
      const foot=fieldFoot(y,GRID);
      sprite.setVisible(visible).setPosition((x+.5)*GRID,foot).setDepth(depthFor(y,ROW_SLOT.walker));
      shadow.setVisible(visible).setPosition(sprite.x,foot).setDepth(depthFor(y,ROW_SLOT.underfoot));
      if (art) {
        const anim=animFor(art, near && at.y>y ? 'down' : left?'left':'right', moving?'walk':'idle');
        sprite.setFlipX(anim.flipX).play(anim.key,true);
      } else {
        sprite.setFlipX(left).setAngle(moving ? 2*Math.sin(t/65) : 0);
        sprite.y -= moving ? Math.abs(Math.sin(t/130))*4 : 0;
      }
    }
  }
  update(0);
  return { update, talking(value:boolean){talking=value;}, people };
}
