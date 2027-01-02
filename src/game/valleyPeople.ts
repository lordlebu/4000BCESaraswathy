import Phaser from 'phaser';
import { ascentCustodians } from './ascentArt';
import { trailView } from './fieldView';
import { GRID, depthFor, ROW_SLOT } from './frames';
import { animFor, createCharacterAnimations, loadCharacterSheet, PLAYER_FRAME } from './player';
import { fieldFoot, trailContact } from './groundContact';
import { onSlope } from '../world/ascentGround';
import type { Point } from '../world/types';

import sentinel from '../../assets/meru/sentinel-walk.png?no-inline';
import gardener from '../../assets/meru/gardener-walk.png?no-inline';
import keeper from '../../assets/meru/keeper-walk.png?no-inline';
import captain from '../../assets/meru/captain-walk.png?no-inline';
import east from '../../assets/meru/east-walk.png?no-inline';
import west from '../../assets/meru/west-walk.png?no-inline';

const sheets = { sentinel, gardener, keeper, captain, east, west };
const patrols = [
  ...ascentCustodians,
  ['captain', 20, 10], ['east', 21, 11], ['west', 19, 11]
] as const;

export function loadValleyPeople(scene: Phaser.Scene) {
  for (const [id] of patrols) {
    // Twelve extra pixels on either side keep the bow clear of the body cell.
    const frame = id === 'east' || id === 'west' ? { width: 50, height: PLAYER_FRAME.height } : PLAYER_FRAME;
    loadCharacterSheet(scene, 'meru:' + id, sheets[id], frame);
  }
}

// Short loops stay beside each speaker's authored meeting site. The dialogue
// anchor remains available even when the actor is on the other end of a loop.
export function valleyPeople(scene: Phaser.Scene, seen: Set<string>, leader: () => Point) {
  const people = patrols.map(([id,x,y],i) => {
    const key = 'meru:' + id;
    // All sixteen gardener cells have two empty rows at the top. Keep the
    // bottom fixed and measure the body without touching the archived sheet.
    const texture = scene.textures.get(key);
    if (id === 'gardener' && texture.has('15')) {
      for (let i = 0; i < 16; i++) {
        const frame = texture.get(i);
        frame.setSize(PLAYER_FRAME.width, 38, frame.cutX, 2);
      }
    }
    createCharacterAnimations(scene, key, false);
    const sprite = scene.add.sprite(0, 0, key, 0).setOrigin(.5, 1).setName(key);
    sprite.setScale(PLAYER_FRAME.height * trailView.figureScale / sprite.frame.height);
    sprite.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const shadow = trailContact(scene);
    const dx = [-1,1,1,1,1,-1][i]!;
    const home = {x,y};
    const next = {x:x+dx,y};
    if(!onSlope(home)||!onSlope(next)) throw Error('Invalid patrol: '+id);
    return {id,sprite,shadow,home,dx,time:i*700};
  });
  let talking = false;
  function update(ms:number) {
    const at = leader();
    for (const p of people) {
      const {sprite,shadow,home,dx} = p;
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
      const facing = near && at.y !== y ? (at.y > y ? 'down' : 'up') : left ? 'left' : 'right';
      const anim = animFor(sprite.texture.key, facing, moving ? 'walk' : 'idle');
      sprite.setFlipX(anim.flipX).play(anim.key, true);
    }
  }
  update(0);
  return { update, talking(value:boolean){talking=value;}, people };
}
