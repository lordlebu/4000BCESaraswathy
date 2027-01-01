import {describe,expect,it} from 'vitest';
import {WatchDuel} from '../src/world/watchDuel';
import {greeting,watchSite} from '../src/content/meruCommission';
import {onSlope,protectedBed,lake,ascentSites} from '../src/world/ascentGround';
import {account,readCommission} from '../src/content/meruCommission';
import {MERU_BASE_CAMP} from '../src/content/meru';

function step(duel:WatchDuel,count=90) {
  for(let i=0;i<count;i++)duel.step();
}

describe('the friendly watch',()=>{
  it('scores only one shot per archer, three rounds, one entry',()=>{
    const duel=new WatchDuel();
    for(let i=1;i<=3;i++){
      expect(duel.round).toBe(i);
      duel.prepare();
      duel.release();
      expect(duel.shots).toHaveLength(0);
      step(duel);
      duel.release();
      duel.release();
      expect(duel.shots).toHaveLength(4);
      step(duel);
      expect(duel.score).toEqual([2*i,2*i]);
    }
    expect(duel.phase).toBe('greeting');
    const entry=greeting([],2)!;
    expect(greeting([entry],3)).toBeUndefined();
    expect(duel.targets).toEqual([]);
  });
  it('lets the player sidestep a marked shot',()=>{
    const duel=new WatchDuel();
    duel.prepare();
    step(duel);
    duel.move(0,-1);
    duel.release();
    step(duel);
    expect(duel.score).toEqual([2,1]);
  });
  it.each([0,5,70,82])('cancels both sides at tick %i, including shots already released',tick=>{
    const duel=new WatchDuel();
    duel.prepare();
    step(duel,Math.min(70,tick));
    if(tick>=70)duel.release();
    step(duel,Math.max(0,tick-70));
    duel.stop();
    const frozen=JSON.stringify(duel);
    duel.move(-1,0);duel.prepare();duel.release();step(duel);
    expect(JSON.stringify(duel)).toBe(frozen);
    expect(duel.shots).toHaveLength(0);
    expect(duel.targets).toHaveLength(0);
  });
  it('keeps the clearing on dry open ground and closes the protected beds',()=>{
    expect(onSlope(watchSite)).toBe(true);
    expect(lake(watchSite)).toBe(false);
    expect(onSlope({x:12,y:7})).toBe(true);
    for(const at of [{x:16,y:7},{x:17,y:7},{x:14,y:10}]){
      expect(protectedBed(at)).toBe(true);
      expect(onSlope(at)).toBe(false);
    }
  });
});

it('requires physical return and Base Camp filing even for voluntary withdrawal',()=>{
  const old={at:ascentSites.woodland,log:[]};
  expect(account(old,[],2,MERU_BASE_CAMP)).toBeUndefined();
  expect(account({...old,foothills:'accepted'},[],2,MERU_BASE_CAMP)).toBeUndefined();
  const down=readCommission({...old,foothills:'descended'}, {})!;
  expect(account(down,[],2,'poi_meru_woodland')).toBeUndefined();
  expect(account(down,[],2,MERU_BASE_CAMP)?.choiceId).toBe('withdrawal');
  expect(readCommission({...old,foothills:'accepted',log:['dry']},{})).toBeUndefined();
});
