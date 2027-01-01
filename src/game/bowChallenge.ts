import type Phaser from 'phaser';
import anchors from '../../assets/archery/anchors.json';
import arrow from '../../assets/archery/arrow.png?url';
import poses from '../../assets/archery/archers.png?url';
import frill from '../../assets/frilled.png?no-inline';
import target from '../../assets/archery/target.png?url';
import { arrowFrame, poseColumn, poseRow, weaponAnchors, weaponGeometry } from './archeryPresentation';
import { BowEncounter } from '../world/bowEncounter';
import { ExpeditionClock } from './expeditionClock';
import { box } from '../world/archeryLayout';
import { groundY } from './groundContact';

export interface BowSite {
  watchShadows?: (Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse)[];
  watch?: Phaser.GameObjects.Sprite[];
  territorial?:boolean;
  scene:Phaser.Scene;
  actor:Phaser.GameObjects.Sprite;
  friends:Phaser.GameObjects.Sprite[];
  scale:number;
  clear:(worldX:number,worldY:number)=>boolean;
  move:(dx:number,dy:number)=>void;
  moving:()=>boolean;
  road?:boolean;
  close:()=>void;
}
export function mountChallenge(site:BowSite, injured:boolean, report:(phase:string)=>void) {
  const {scene,actor,scale} = site;
  const origin={x:actor.x,y:actor.y};
  const clear=(p:{x:number;d:number})=>site.clear(origin.x+p.x*scale,origin.y+p.d*scale);
  const poseScale=actor.scaleY;
  const row = poseRow(actor.texture.key);
  // Pick an open ray in the current clearing. Keep the cart and party fixed.
  const view = scene.cameras.main.worldView;
  const rays = [0,4,6,2,7,5,1,3].map(i => {
    const angle = i*Math.PI/4;
    return {angle,x:Math.cos(angle),d:Math.sin(angle)};
  }).filter(({x,d}) => Array.from({length:24},(_,i)=>(i+1)*2).every(n=>clear({x:x*n,d:d*n})) && !site.friends.some(f => {
    const dx=(f.x-actor.x)/scale, dd=(f.y-actor.y)/scale;
    const along=dx*x+dd*d;
    return along>0 && along<60 && Math.abs(dx*d-dd*x)<11;
  }));
  // Prefer a clear lane whose whole target fits the current parent camera.
  // At a narrow edge retain the original legal lane and the player's retreat.
  const ray = rays.find(({ x, d }) => {
    const cx = origin.x + 48 * x * scale;
    const foot = origin.y + 48 * d * scale;
    return cx - 20 * scale >= view.left && cx + 20 * scale <= view.right &&
      foot - 32 * scale >= view.top && foot <= view.bottom;
  }) ?? rays[0];
  if (!ray) { report('blocked'); return; }
  const covers = site.friends.map(f => box({x:(f.x-actor.x)/scale,d:(f.y-actor.y)/scale},7,7,0,40));
  const run = new BowEncounter(48,covers,injured,ray.angle,clear,site.territorial);
  const sync=()=>run.move((actor.x-origin.x)/scale,(actor.y-origin.y)/scale);
  const {load,textures}=scene;
  const subject=site.territorial?'local-frill':'local-target';
  if(!textures.exists(subject)){
    if(site.territorial)load.spritesheet(subject,frill,{frameWidth:40,frameHeight:32});
    else load.image(subject,target);
  }
  const readyKeys=[subject,'local-poses','local-arrow'];
  if(!textures.exists('local-poses')) load.spritesheet('local-poses',poses,{frameWidth:anchors.cell[0]!,frameHeight:anchors.cell[1]!});
  if(!textures.exists('local-arrow')) load.spritesheet('local-arrow',arrow,{frameWidth:anchors.arrow.cell,frameHeight:anchors.arrow.cell});
  let dispose=()=>{};
  const ready=()=>{
    if(!readyKeys.every(k=>textures.exists(k))) {report('blocked');return;}
    const {x,y}=actor;
    const depth=actor.depth+1;
    const dummy=scene.add.image(x,y,subject,0).setOrigin(.5,1).setScale(scale).setDepth(depth);
    dummy.setInteractive().on('pointerup',(pointer:Phaser.Input.Pointer)=>{
      if(pointer.getDistance()>12)return;
      if(!site.moving()){sync();run.aim();report(run.phase);}
    });
    const archer=scene.add.image(x,y,'local-poses').setScale(poseScale).setDepth(depth)
      .setOrigin(anchors.foot[0]!/anchors.cell[0]!,anchors.foot[1]!/anchors.cell[1]!);
    const shaft=scene.add.image(x,y,'local-arrow',arrowFrame(ray.x,ray.d)).setDepth(depth+1).setScale(scale);
    const bow=scene.add.graphics().setDepth(depth+.5);
    const visible=actor.visible;
    const clock=new ExpeditionClock();
    const suspend=()=>{if(document.hidden)clock.advance(0,true);};
    document.addEventListener('visibilitychange',suspend);
    let last='';
    const tick=(_time:number,ms:number)=>{
      // The practice target shares the walking tween's frame time. Charging
      // through a stalled draw can finish the drill before a step renders.
      const elapsed=run.territorial ? scene.game.loop.rawDelta || ms : Math.min(ms,100);
      const steps=clock.advance(elapsed,document.hidden);
      if(document.hidden)return;
      sync();
      for(let i=0;i<steps;i++)run.step();
      const status=run.territorial&&run.phase==='warning'&&run.age>=3 ? run.striking?'strike':'approach' : run.phase;
      if(last!==status){last=status;report(last);}
      dummy.setPosition(x+run.target.x*scale,y+run.target.d*scale).setVisible(run.phase!=='clear');
      if(site.territorial){
        dummy.setFrame(run.age<3||run.striking?2:Math.floor(run.age*7)%4).setFlipX(run.actor.x>run.target.x);
        if(run.striking)dummy.setTint(0xff936c);else dummy.clearTint();
      }else if(run.age>=(injured?6:10)) dummy.setTint(0xff936c);
      const dx=run.target.x-run.actor.x,dd=run.target.d-run.actor.d;
      const length=Math.hypot(dx,dd)||1;
      const facing=Math.abs(dx)>Math.abs(dd)?dx>0?'right':'left':dd>0?'down':'up';
      const pose={facing,crouching:false} as const;
      archer.setPosition(actor.x,actor.y);
      if(archer.depth!==actor.depth+1){
        archer.setDepth(actor.depth+1);
        bow.setDepth(actor.depth+1.5);
        shaft.setDepth(actor.depth+2);
      }
      const targetDepth=actor.depth+(dd>=0?2:-.1);
      if(dummy.depth!==targetDepth)dummy.setDepth(targetDepth);
      const raised=!site.moving()&&(run.phase==='aiming'||run.phase==='flight');
      actor.setVisible(visible && (!raised || row===undefined));
      archer.setVisible(raised && row!==undefined).setFrame((row??0)*16+poseColumn(pose)*2+1);
      bow.clear();
      if(raised){
        const g=weaponGeometry(weaponAnchors(actor.texture.key,pose,true),[dx/length,dd/length],run.arrow?0:1);
        const pt=([a,b]:readonly number[])=>[actor.x+a!*poseScale,actor.y+b!*poseScale] as const;
        bow.lineStyle(2*poseScale,0x432b1f).beginPath().moveTo(...pt(g.endA)).lineTo(...pt(g.grip)).lineTo(...pt(g.endB)).strokePath()
          .lineStyle(poseScale,0xf2dc9a).beginPath().moveTo(...pt(g.endA)).lineTo(...pt(g.string)).lineTo(...pt(g.endB)).strokePath();
      }
      if(!run.arrow)shaft.setFrame(arrowFrame(dx/length,dd/length));
      shaft.setVisible(!!run.arrow);
      if(run.arrow) shaft.setPosition(x+run.arrow.x*scale,groundY(y,(run.arrow.z-run.arrow.d)*scale));
    };
    scene.events.on('update',tick);
    dispose=()=>{document.removeEventListener('visibilitychange',suspend);scene.events.off('update',tick);actor.setVisible(visible);for(const obj of [bow,archer,shaft,dummy]) obj.destroy();};
  };
  if(readyKeys.every(k=>textures.exists(k))) ready();
  else {load.once('complete',ready);load.start();}
  return {run, sync, dispose:()=>{run.phase='left';load.off('complete',ready);dispose();}};
}
