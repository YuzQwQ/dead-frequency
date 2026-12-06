import { inventorySizes, items } from './data.ts';
import type { ItemId } from './data.ts';
import { inventoryCount, isLoaded } from './inventory.ts';
import type { Stack } from './inventory.ts';

export const facilityIds=['stash','generator','rest','workbench','living','medical','training'] as const;
export type FacilityId=typeof facilityIds[number];
export type FacilityLevel=0|1|2|3;
type UpgradeLevel=Exclude<FacilityLevel,0>;
export type ItemAmount=readonly [ItemId,number];
type Prerequisite=readonly [FacilityId,UpgradeLevel];
type Upgrade={credits:number; materials:readonly ItemAmount[]; prerequisites:readonly Prerequisite[]; tools:readonly ItemAmount[]};
type Facility={name:string; levels:Partial<Record<UpgradeLevel,Upgrade>>};
const upgrade=(credits:number,materials:ItemAmount[],prerequisites:Prerequisite[]=[],tools:ItemAmount[]=[]):Upgrade=>
  ({credits,materials,prerequisites,tools});
const repairKit=[['tool_repair_kit',1]] satisfies ItemAmount[];

export const facilities:Record<FacilityId,Facility>={
  stash:{name:'仓库',levels:{
    2:upgrade(150_000,[['mat_angle_steel',2],['mat_fasteners',2],['loot_adhesive_roll',2],['ind02',1]]),
    3:upgrade(450_000,[['mat_angle_steel',3],['mat_fasteners',3],['loot_adhesive_roll',2],['ind02',1]]),
  }},
  generator:{name:'发电机',levels:{
    1:upgrade(24_000,[['copper',1],['relay',1],['loot_ceramic_fuse',1]],[['stash',1]]),
    2:upgrade(95_000,[['mat_motor',1],['board',1],['copper',2]],[['stash',2]]),
    3:upgrade(270_000,[['mat_motor',1],['board',2],['relay',1],['ind03',1]],[['stash',3]]),
  }},
  rest:{name:'休息室',levels:{
    1:upgrade(16_000,[['mat_canvas',1],['loot_adhesive_roll',1]],[['stash',1]]),
    2:upgrade(60_000,[['mat_canvas',2],['life03',1],['life04',1]]),
    3:upgrade(170_000,[['mat_canvas',2],['life03',1],['life11',1],['life04',1]]),
  }},
  workbench:{name:'工作台',levels:{
    1:upgrade(32_000,[['mat_angle_steel',1],['mat_fasteners',1],['loot_contact_cleaner',1]],[['generator',1]]),
    2:upgrade(120_000,[['ind02',1],['loot_contact_cleaner',1],['mat_fasteners',2]],[['generator',2]],repairKit),
    3:upgrade(345_000,[['sewHead',1],['board',1],['ind02',1],['loot_contact_cleaner',2]],[['generator',3]],repairKit),
  }},
  living:{name:'生活区',levels:{
    1:upgrade(22_000,[['ind01',1],['life01',1],['life06',1]],[['generator',1]]),
    2:upgrade(78_000,[['ind01',1],['life08',1],['mat_fasteners',1]],[['generator',2]]),
    3:upgrade(235_000,[['ind01',2],['ind03',1],['life08',1],['mil02',1]],[['generator',3]]),
  }},
  medical:{name:'医疗站',levels:{
    1:upgrade(20_000,[['mat_medical_supplies',1],['med02',1]],[['rest',1]]),
    2:upgrade(88_000,[['mat_medical_supplies',2],['med02',1],['ecg',1]],[['generator',1]]),
    3:upgrade(245_000,[['mat_medical_supplies',3],['med03',1],['med06',1],['board',1]],[['generator',2]]),
  }},
  training:{name:'训练室',levels:{
    1:upgrade(50_000,[['mat_angle_steel',1],['mat_fasteners',2],['mat_canvas',1]],[['medical',1],['living',1]]),
    2:upgrade(185_000,[['mat_angle_steel',2],['ind02',1],['mat_canvas',2],['mat_fasteners',2]],[['medical',2],['living',2]]),
    3:upgrade(540_000,[['mat_angle_steel',2],['ind02',2],['mat_canvas',2],['valveBlock',1]],[['medical',3],['living',3]],repairKit),
  }},
};

export const constructionSeconds={1:300,2:900,3:2700};
export const productionFacilities=['workbench','living','medical'] as const;
type ProductionFacility=typeof productionFacilities[number];
export type Recipe={id:string; name:string; facility:ProductionFacility; level:UpgradeLevel;
  materials:readonly ItemAmount[]; outputs:readonly ItemAmount[]; credits:number; seconds:number; tools?:readonly ItemAmount[]};

export const recipes:readonly Recipe[]=[
  {id:'bench_ammo',name:'安保弹药补给',facility:'workbench',level:1,materials:[['copper',1],['mat_fasteners',1]],outputs:[['ammo_919_pst',16]],credits:120,seconds:180},
  {id:'bench_canvas',name:'帆布背包加工',facility:'workbench',level:2,materials:[['mat_canvas',2],['loot_adhesive_roll',1]],outputs:[['packSmall',1]],credits:1800,seconds:360,tools:repairKit},
  {id:'bench_expedition',name:'远征背包改造',facility:'workbench',level:3,materials:[['packSmall',1],['mat_canvas',3],['mat_fasteners',2],['loot_adhesive_roll',2]],outputs:[['packExpedition',1]],credits:10000,seconds:600,tools:repairKit},
  {id:'living_water',name:'饮水分装',facility:'living',level:1,materials:[['mil02',1]],outputs:[['loot_bottled_water',2]],credits:250,seconds:120},
  {id:'living_ration',name:'压缩口粮',facility:'living',level:2,materials:[['loot_ration_stock',1],['loot_bottled_water',1]],outputs:[['hideout_ration',1]],credits:260,seconds:210},
  {id:'living_provisions',name:'出发补给分装',facility:'living',level:3,materials:[['loot_ration_stock',2],['mil02',1]],outputs:[['hideout_ration',2],['loot_bottled_water',1]],credits:900,seconds:300},
  {id:'medical_dressing',name:'基础敷料',facility:'medical',level:1,materials:[['mat_medical_supplies',1]],outputs:[['bandage',1]],credits:200,seconds:120},
  {id:'medical_kit',name:'野战医疗包',facility:'medical',level:2,materials:[['mat_medical_supplies',2],['mat_canvas',1]],outputs:[['medkit',1]],credits:500,seconds:300},
  {id:'medical_stock',name:'诊疗用品整备',facility:'medical',level:3,materials:[['mat_medical_supplies',3],['mat_canvas',1],['loot_adhesive_roll',1]],outputs:[['medkit',1],['bandage',2]],credits:900,seconds:480},
];
export const recipeById=new Map(recipes.map(recipe=>[recipe.id,recipe]));
export const isFacility=(id:string):id is FacilityId=>Object.hasOwn(facilities,id);

export type Construction={target:UpgradeLevel; doneAt:number};
export type Production={recipeId:string; doneAt:number; outputs:readonly ItemAmount[]};
export type FacilityState={level:FacilityLevel; construction?:Construction; production?:Production};
export type FacilityStates=Record<FacilityId,FacilityState>;

const record=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'?value as Record<string,unknown>:{};
const readDeadline=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:undefined;

export function readFacilities(value:unknown,legacyStashLevel=0):FacilityStates {
  const raw=record(value);
  const result={} as FacilityStates;
  for (const id of facilityIds) {
    const state=record(raw[id]);
    const baseline=id==='stash'?Math.min(3,legacyStashLevel+1):0;
    const level=Math.max(baseline,typeof state.level==='number'&&Number.isInteger(state.level)&&state.level<=3?state.level:0) as FacilityLevel;
    const entry:FacilityState={level};
    const build=record(state.construction),due=readDeadline(build.doneAt);
    const target=(level+1) as UpgradeLevel;
    if (build.target===target&&facilities[id].levels[target]&&due!==undefined) entry.construction={target,doneAt:due};
    const job=record(state.production),doneAt=readDeadline(job.doneAt);
    if (productionFacilities.some(facility=>facility===id) && typeof job.recipeId==='string' && doneAt!==undefined && Array.isArray(job.outputs)) {
      const outputs:ItemAmount[]=job.outputs.filter((row):row is ItemAmount=>Array.isArray(row)&&typeof row[0]==='string'&&
        Object.hasOwn(items,row[0])&&Number.isInteger(row[1])&&row[1]>0&&row[1]<=1000);
      if (outputs.length&&outputs.length===job.outputs.length) entry.production={recipeId:job.recipeId,doneAt,outputs};
    }
    result[id]=entry;
  }
  return result;
}

export function finishConstruction(states:FacilityStates,playTime:number) {
  const completed=facilityIds.filter(id=>states[id].construction && states[id].construction!.doneAt<=playTime);
  if (!completed.length) return {states,completed};
  const next={...states};
  for (const id of completed) {
    const {construction,...state}=states[id];
    next[id]={...state,level:construction!.target};
  }
  return {states:next,completed};
}

const stashRowScale=[1,1,1.5,2];
export function facilityStashRows(level:FacilityLevel,legacyRows=0) {
  return Math.max(legacyRows,Math.ceil(inventorySizes.stash[1]*stashRowScale[level]));
}

export function trainingBenefits(level:FacilityLevel) {
  return {stamina:[0,5,10,20][level],carry:[0,3,6,10][level]};
}

export const recoveryBenefits=(id:'rest'|'medical',level:FacilityLevel)=>
  (id==='rest'?[0,20,45,80]:[0,25,50,100])[level];

export const nextUpgrade=(state:FacilityState,id:FacilityId)=>facilities[id].levels[(state.level+1) as UpgradeLevel];
export const materialCount=(stash:Stack[],id:ItemId)=>stash.reduce((sum,entry)=>
  entry.id===id&&!isLoaded(entry)?sum+entry.qty:sum,0);

export function costIssue(stash:Stack[],credits:number,cost:number,materials:readonly ItemAmount[],tools:readonly ItemAmount[]=[]) {
  if (credits<cost) return '信用点不足';
  const missingTool=tools.find(([id,qty])=>inventoryCount(stash,id)<qty);
  if (missingTool) return '需要工具 · '+items[missingTool[0]].name;
  const missing=materials.find(([id,qty])=>materialCount(stash,id)<qty);
  if (missing) return '缺少材料 · '+items[missing[0]].name;
}

export function constructionIssue(states:FacilityStates,id:FacilityId) {
  if (states[id].construction) return '施工中';
  const upgrade=nextUpgrade(states[id],id);
  if (!upgrade) return '已满级';
  const missing=upgrade.prerequisites.find(([facility,level])=>states[facility].level<level);
  if (missing) return `需要 ${facilities[missing[0]].name} Lv.${missing[1]}`;
}
