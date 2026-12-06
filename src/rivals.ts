import { isAnomaly, RAID_SECONDS } from './data.ts';
import type { EnemyKind, LootKind } from './data.ts';
import { reservedExits, starts } from './sector.ts';
import type { Start } from './sector.ts';

/* 受雇回收员：和玩家同属「回收员」行当的 AI 对手。
   他们按玩家对待同类的方式行动——从别的入口进场、全图抢高资点、听枪声靠拢，
   最后几分钟回自己的出口确认撤离。这里只放可单测的规则，行为在 enemies.ts。 */

export type Faction = 'player' | EnemyKind;

/* 回收员只关心出口的编号、名字和位置，预留出口没有玩家用的 radius。 */
export type RivalExit = { id:string; name:string; x:number; z:number };
export type RivalSpawn = { x:number; z:number; heading:number; exit:RivalExit; squadId:string; member:number };

/** 对局最后 5 分钟开始回撤。 */
export const RIVAL_EXTRACT_LEAD = 300;
/** 站在出口确认撤离的时长，和玩家一致。 */
export const RIVAL_CONFIRM_SECONDS = 8;
/** 到出口判定半径：出口自身半径再留一点余量。 */
export const RIVAL_EXIT_RADIUS = 2.6;
/** 在高资点停留翻找的秒数区间。 */
export const RIVAL_SEARCH_SECONDS: readonly [number, number] = [3.2, 5.6];
/** 值得专程去跑一趟的容器。 */
export const RIVAL_POIS: readonly LootKind[] = ['weapon', 'gear', 'vault', 'sealed'];

/** Anomalies tolerate one another and engage every human faction. */
export function hostile(a:Faction, b:Faction, aSquad?:string, bSquad?:string) {
  if (a==='salvager'&&b==='salvager') return aSquad!==undefined&&bSquad!==undefined&&aSquad!==bSquad;
  if (a === b) return false;
  if (isAnomaly(a) || isAnomaly(b)) return isAnomaly(a)!==isAnomaly(b);
  if (a === 'salvager' || b === 'salvager') return true;
  return a === 'player' || b === 'player';
}

/** 回收员是否该回撤了。到点之后仍可能被交火打断，回撤只是行为优先级。 */
export function rivalPhase(elapsed:number, raidSeconds = RAID_SECONDS) {
  return elapsed >= raidSeconds - RIVAL_EXTRACT_LEAD ? 'extract' : 'raid';
}

/* 入口表在模块加载时留一份快照：调试或测试可能临时改 starts 来固定出生点，
   回收员仍然从完整列表中选择玩家未占用的入口。 */
const START_POOL:readonly Start[]=Object.freeze([...starts]);

const formation=[[0,0],[-1.8,1.1],[1.8,1.1],[-2.8,2.2],[2.8,2.2],[0,2.4]] as const;

/** 玩家未占用的每个入口生成一队，整队共用一个预留出口。 */
export function rivalSpawns(playerStart:Start, pool:readonly Start[] = START_POOL,
  exits:readonly RivalExit[] = reservedExits, random=Math.random,
  canStand:(point:{x:number;z:number})=>boolean=()=>true):RivalSpawn[] {
  if (!exits.length) return [];
  return pool.filter(site=>site.id!==playerStart.id).flatMap((site,index)=>{
    const size=1+Math.floor(random()*3),exit=exits[index%exits.length];
    const cos=Math.cos(site.heading),sin=Math.sin(site.heading);
    return formation.map(([side,back])=>({x:site.x+side*cos+back*sin,z:site.z-side*sin+back*cos}))
      .filter(canStand).slice(0,size)
      .map((point,member)=>({...point,heading:site.heading,exit,squadId:site.id,member}));
  });
}

/** 高资点：武器柜、装备箱、保险箱、密封箱。 */
export function rivalPois<T extends { kind:LootKind;y?:number }>(sites:readonly T[]) {
  return sites.filter(site => (site.y??0)<1 && RIVAL_POIS.includes(site.kind));
}
