import { RAID_SECONDS } from './data.ts';
import type { Point } from './sector.ts';

export type EnemyStrength={health:number;damage:number;speed:number;attackRate:number};
export const baseStrength:EnemyStrength={health:1,damage:1,speed:1,attackRate:1};
const phases=[
  {start:300,interval:30,strength:{health:1.5,damage:1.2,speed:1.1,attackRate:1.15}},
  {start:900,interval:20,strength:{health:2,damage:1.35,speed:1.2,attackRate:1.25}},
  {start:1200,interval:15,strength:{health:3,damage:1.5,speed:1.3,attackRate:1.4}},
] as const;

export const stationScavTarget=15;
export const stationAnomalyCap=12;
export const stationArrivalDistance=60;
export const stationEntries:readonly {entry:Point; rally:Point}[]=[
  {entry:{x:-172,z:-63},rally:{x:-141,z:-81}},
  {entry:{x:-172,z:57},rally:{x:-144,z:56}},
  {entry:{x:172,z:-71},rally:{x:147,z:-85}},
  {entry:{x:172,z:54},rally:{x:149,z:55}},
  {entry:{x:-69,z:-172},rally:{x:-69,z:-142}},
  {entry:{x:92,z:-172},rally:{x:104,z:-133}},
  {entry:{x:-81,z:172},rally:{x:-89,z:145}},
  {entry:{x:69,z:173},rally:{x:67,z:120}},
];

export class StationReinforcements {
  private nextScavCheck=900;
  private scavRemaining:number|undefined;
  private nextAnomaly=300;

  advance(time:number, countScavs:()=>number, countAnomalies:()=>number,
    spawnScavs:(limit:number)=>number, spawnAnomaly:(strength:EnemyStrength)=>void) {
    if (time>=RAID_SECONDS) return;
    if (time>=this.nextScavCheck) {
      const living=countScavs();
      this.scavRemaining??=Math.max(0,stationScavTarget-living);
      const batch=Math.min(3,this.scavRemaining,stationScavTarget-living);
      if (batch>0) this.scavRemaining-=spawnScavs(batch);
      this.nextScavCheck=this.scavRemaining>0 ? time+8 : Infinity;
    }
    if (time<this.nextAnomaly) return;
    const phase=time>=1200?phases[2]:time>=900?phases[1]:phases[0];
    this.nextAnomaly=phase.start+(Math.floor((time-phase.start)/phase.interval)+1)*phase.interval;
    if (countAnomalies()<stationAnomalyCap) spawnAnomaly(phase.strength);
  }
}
