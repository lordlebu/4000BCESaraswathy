import type Phaser from 'phaser';
import anchors from '../../assets/archery/anchors.json';
import arrow from '../../assets/archery/arrow.png?url';
import poses from '../../assets/archery/archers.png?url';
import target from '../../assets/archery/target.png?url';
import { arrowFrame, poseColumn, poseRow, weaponAnchors, weaponGeometry } from './archeryPresentation';
import { BowEncounter } from '../world/bowEncounter';
import { TICK } from '../world/archery';
import { box } from '../world/archeryLayout';
import { groundY } from './groundContact';

export interface BowSite {
  scene:Phaser.Scene;
  actor:Phaser.GameObjects.Sprite;
  friends:Phaser.GameObjects.Sprite[];
  scale:number;
  lane:(x:number,d:number)=>boolean;
  road?:{ ammo:()=>number; spend:()=>boolean };
  close:()=>void;
}
export function mountChallenge(site:BowSite, injured:boolean, report:(phase:string)=>void) {
  const {scene,actor,scale} = site;
  const row = poseRow(actor.texture.key);
  // Pick an open ray in the current clearing. Keep the cart and party fixed.
  const ray = [0,4,6,2,7,5,1,3].map(i => {
    const angle = i*Math.PI/4;
    return {angle,x:Math.cos(angle),d:Math.sin(angle)};
  }).find(({x,d}) => site.lane(x,d) && !site.friends.some(f => {
    const dx=(f.x-actor.x)/scale, dd=(f.y-actor.y)/scale;
    const along=dx*x+dd*d;
    return along>0 && along<60 && Math.abs(dx*d-dd*x)<11;
  }));
  if (!ray) { report('blocked'); return; }
  const covers = site.friends.map(f => box({x:(f.x-actor.x)/scale,d:(f.y-actor.y)/scale},7,7,0,40));
  const run = new BowEncounter(48,covers,injured,ray.angle);
  const facing = Math.abs(ray.x)>.6 ? ray.x>0?'right':'left' : ray.d>0?'down':'up';
  const pose = {facing,crouching:false} as const;
  const {load,textures}=scene;
  if(!textures.exists('local-target')) load.image('local-target',target);
  if(!textures.exists('local-poses')) load.spritesheet('local-poses',poses,{frameWidth:anchors.cell[0]!,frameHeight:anchors.cell[1]!});
  if(!textures.exists('local-arrow')) load.spritesheet('local-arrow',arrow,{frameWidth:anchors.arrow.cell,frameHeight:anchors.arrow.cell});
  let dispose=()=>{};
  const ready=()=>{
    if(!['local-target','local-poses','local-arrow'].every(k=>textures.exists(k))) {report('blocked');return;}
    const {x,y}=actor;
    const depth=actor.depth+1;
    const dummy=scene.add.image(x,y,'local-target').setOrigin(.5,1).setScale(scale).setDepth(depth);
    const archer=scene.add.image(x,y,'local-poses').setScale(scale).setDepth(depth)
      .setOrigin(anchors.foot[0]!/anchors.cell[0]!,anchors.foot[1]!/anchors.cell[1]!);
    const shaft=scene.add.image(x,y,'local-arrow',arrowFrame(ray.x,ray.d)).setDepth(depth+1).setScale(scale);
    const bow=scene.add.graphics().setDepth(depth+.5);
    const visible=actor.visible;
    let accumulator=0, last='';
    const tick=(_time:number,ms:number)=>{
      if(document.hidden) return;
      accumulator+=Math.min(ms,100)/1000;
      while(accumulator>=TICK){run.step();accumulator-=TICK;}
      if(last!==run.phase){last=run.phase;report(last);}
      dummy.setPosition(x+run.target.x*scale,y+run.target.d*scale).setVisible(run.phase!=='clear');
      if(run.age>=(injured?6:10)) dummy.setTint(0xff936c);
      const raised=run.phase==='aiming'||run.phase==='flight';
      actor.setVisible(visible && (!raised || row===undefined));
      archer.setVisible(raised && row!==undefined).setFrame((row??0)*16+poseColumn(pose)*2+1);
      bow.clear();
      if(raised){
        const g=weaponGeometry(weaponAnchors(actor.texture.key,pose,true),[ray.x,ray.d],run.arrow?0:1);
        const pt=([a,b]:readonly number[])=>[x+a!*scale,y+b!*scale] as const;
        bow.lineStyle(2*scale,0x432b1f).beginPath().moveTo(...pt(g.endA)).lineTo(...pt(g.grip)).lineTo(...pt(g.endB)).strokePath()
          .lineStyle(scale,0xf2dc9a).beginPath().moveTo(...pt(g.endA)).lineTo(...pt(g.string)).lineTo(...pt(g.endB)).strokePath();
      }
      shaft.setVisible(!!run.arrow);
      if(run.arrow) shaft.setPosition(x+run.arrow.x*scale,groundY(y,(run.arrow.z-run.arrow.d)*scale));
    };
    scene.events.on('update',tick);
    dispose=()=>{scene.events.off('update',tick);actor.setVisible(visible);for(const obj of [bow,archer,shaft,dummy]) obj.destroy();};
  };
  if(['local-target','local-poses','local-arrow'].every(k=>textures.exists(k))) ready();
  else {load.once('complete',ready);load.start();}
  return {run, dispose:()=>{load.off('complete',ready);dispose();}};
}
