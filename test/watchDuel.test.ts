import { writeSync } from 'node:fs';
import {describe,expect,it} from 'vitest';
import { watchPose } from '../src/game/watchView';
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

it('replays watch targeting, evasion and ceasefire using the live fixed-step duel', () => {
  function simulate(withdraw: boolean) {
    const duel = new WatchDuel();
    const log = [];
    for (let round = 1; round <= 3; round++) {
      expect(duel.round).toBe(round);
      const targets = [...duel.targets];
      expect(targets).toEqual(round === 2 ? [3, 2, 1, 0] : [2, 3, 0, 1]);
      duel.prepare();
      const poses = new Set<number | null>();
      for (let i = 0; i < 70; i++) {
        poses.add(watchPose(duel));
        duel.step();
      }
      expect([...poses]).toEqual([16, 17, 18]);
      if (round === 1) duel.move(0, 1);
      duel.release();
      expect(watchPose(duel)).toBe(19);
      expect(duel.shots.map(s => s.to)).toEqual(targets);
      // Watch aims at the marked position, even if the leader sidesteps.
      if (round === 1) expect(duel.shots[2]!.flight.end.d).toBe(-19);
      step(duel, 10);
      if (withdraw && round === 2) duel.stop();
      step(duel, 60);
      log.push({ round, targets, score: [...duel.score], phase: duel.phase, pending: duel.shots.length });
      expect(duel.shots).toHaveLength(0);
      if (duel.phase === 'halt') break;
    }
    expect(duel.targets).toHaveLength(0);
    expect(watchPose(duel)).toBe(withdraw ? null : 20);
    return log;
  }
  const complete = simulate(false), withdrawal = simulate(true);
  expect(complete.map(e => e.score)).toEqual([[2, 1], [4, 3], [6, 5]]);
  expect(complete.at(-1)?.phase).toBe('greeting');
  expect(withdrawal.at(-1)).toMatchObject({ round: 2, phase: 'halt', score: [2, 1] });
  if (process.env.BATTLE_LOG === '1') writeSync(1, JSON.stringify({ battle: 'meru-watch', complete, withdrawal }) + '\n');
});
