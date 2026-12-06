import type { EnemyKind, LootKind } from './data.ts';
import type { LegendRole } from './director.ts';
import type { MapId } from './raid-maps.ts';
import type { QuestId } from './quests.ts';

export const maximumRecyclerLevel=60;
export const recyclerRanks=[
  ['I','注册回收员'],['II','正式回收员'],['III','资深回收员'],
  ['IV','精英回收员'],['V','特级回收员'],['VI','首席回收员'],
] as const;

// Index 0 is the lifetime threshold for Lv.1. Subsequent entries are cumulative.
export const recyclerLevelThresholds=Object.freeze(Array.from({length:maximumRecyclerLevel-1},(_,index)=>
  Math.round((275+55*index+4.5*index*index)/25)*25).reduce<number[]>((thresholds,cost)=>{
    thresholds.push(thresholds[thresholds.length-1]+cost);
    return thresholds;
  },[0]));

export function recyclerLevel(total:number) {
  let level=1;
  while (level<maximumRecyclerLevel&&total>=recyclerLevelThresholds[level]) level++;
  const start=recyclerLevelThresholds[level-1],end=recyclerLevelThresholds[level];
  return {level,rank:recyclerRanks[Math.floor((level-1)/10)],earned:total-start,
    required:end===undefined?undefined:end-start};
}

export function checkRecyclerLevel(total:number,minimum=1) {
  const current=recyclerLevel(total).level;
  return {ok:current>=minimum,current,required:minimum,
    reason:current>=minimum?undefined:`需要 Lv.${minimum}，当前 Lv.${current}`};
}

const enemyExperience={
  scav:55,salvager:125,echo:65,drifter:115,
} satisfies Record<EnemyKind,number>;
const directorExperience={leader:520,rifle:155,shotgun:155,smg:155} satisfies Record<LegendRole,number>;
const searchExperience={
  drop:0,trash:8,drawer:10,workwear:10,corpse:8,file:14,tool:16,
  wallFirstAid:16,duffel:16,supply:18,storageBox:18,medical:18,ammoBox:20,electronicsCabinet:20,
  weapon:24,gear:24,anomaly:28,echo_core:32,
  smallSafe:30,sealed:36,safeElectronic:42,sealedCrate:46,vault:52,vaultPrivate:60,
} satisfies Record<LootKind,number>;
const mapExperience={
  supermarket:{risk:85,visit:100,escape:150},
  sector07:{risk:100,visit:150,escape:230},
  coastal_highway:{risk:110,visit:180,escape:270},
} satisfies Record<MapId,{risk:number;visit:number;escape:number}>;
export const questExperience={tutorial:425,survey:550,relays:650,records:950} satisfies Record<QuestId,number>;

type RaidOutcome='escaped'|'dead'|'timeout'|'abandoned';
export const raidExperienceRates={escaped:120,dead:50,timeout:50,abandoned:0} satisfies Record<RaidOutcome,number>;
const extractionExperience=260;
export const experienceLabels={
  combat:'战斗',search:'搜刮',exploration:'探索',survival:'生存',other:'其他',
} as const;
type ExperienceCategory=keyof typeof experienceLabels;
type ExperienceBreakdown=Record<ExperienceCategory,number>;

type DiscoveryKind='visit'|'escape';
type Discovery=`${DiscoveryKind}:${MapId}`;
export type RecyclerProgress={totalExp:number; discoveries:Discovery[]};
const discoveryKeys=new Set(Object.keys(mapExperience).flatMap(id=>[`visit:${id}`,`escape:${id}`]));

export function readRecyclerProgress(value:unknown):RecyclerProgress {
  const data=value&&typeof value==='object'?value as Partial<RecyclerProgress>:{};
  const totalExp=typeof data.totalExp==='number'&&Number.isSafeInteger(data.totalExp)&&data.totalExp>=0?data.totalExp:0;
  const discoveries=Array.isArray(data.discoveries)?data.discoveries.filter(
    (key):key is Discovery=>typeof key==='string'&&discoveryKeys.has(key)): [];
  return {totalExp,discoveries:[...new Set(discoveries)]};
}

export function grantExperience(progress:RecyclerProgress,amount:number) {
  if (!Number.isSafeInteger(amount)||amount<=0) return 0;
  const granted=Math.min(amount,Number.MAX_SAFE_INTEGER-progress.totalExp);
  progress.totalExp+=granted;
  return granted;
}

export function discoverRaidMap(progress:RecyclerProgress,map:MapId,kind:DiscoveryKind) {
  const key:Discovery=`${kind}:${map}`;
  if (progress.discoveries.includes(key)) return 0;
  progress.discoveries.push(key);
  return grantExperience(progress,mapExperience[map][kind]);
}

export type RaidExperienceReport={id:string;map:MapId;breakdown:ExperienceBreakdown;entryDiscovery:number};
export type ExperienceSettlement={
  before:number;after:number;breakdown:ExperienceBreakdown;rate:number;
  regular:number;permanent:number;gained:number;
};

const mapWeighted=(amount:number,map:MapId)=>Math.round(amount*mapExperience[map].risk/100);

// Keep this ledger for the expedition when replacing a map's Raid instance.
export class RaidExperience {
  readonly id=crypto.getRandomValues(new Uint32Array(4)).join('-');
  private readonly awarded=new WeakSet<object>();
  private readonly breakdown:ExperienceBreakdown={combat:0,search:0,exploration:0,survival:0,other:0};
  private entryDiscovery=0;

  record(category:ExperienceCategory,subject:object,map:MapId,amount:number) {
    if (!Number.isSafeInteger(amount)||amount<=0||this.awarded.has(subject)) return;
    this.awarded.add(subject);
    this.breakdown[category]+=mapWeighted(amount,map);
  }

  kill(subject:object,map:MapId,kind:EnemyKind,role?:LegendRole) {
    this.record('combat',subject,map,role?directorExperience[role]:enemyExperience[kind]);
  }

  search(subject:object,map:MapId,kind:LootKind) {
    this.record('search',subject,map,searchExperience[kind]);
  }

  addEntryDiscovery(amount:number) { this.entryDiscovery+=amount; }

  report(map:MapId,outcome:RaidOutcome):RaidExperienceReport {
    const survival=outcome==='escaped'?mapWeighted(extractionExperience,map):0;
    return {id:this.id,map,entryDiscovery:this.entryDiscovery,
      breakdown:{...this.breakdown,survival:this.breakdown.survival+survival}};
  }
}

export function settleRaidExperience(progress:RecyclerProgress,report:RaidExperienceReport,outcome:RaidOutcome):ExperienceSettlement {
  const before=progress.totalExp-report.entryDiscovery;
  const completion=outcome==='escaped'?discoverRaidMap(progress,report.map,'escape'):0;
  const rate=raidExperienceRates[outcome],raw=Object.values(report.breakdown).reduce((sum,value)=>sum+value,0);
  const regular=grantExperience(progress,Math.floor(raw*rate/100));
  const permanent=completion+report.entryDiscovery;
  return {before,after:progress.totalExp,breakdown:{...report.breakdown},rate,regular,permanent,gained:regular+permanent};
}
