import { ammunition, armorDefinition, armorMaterials, caliberMatches, combatRules, normalizeAmmoId, regions } from './ballistics-data.ts';
import type { AmmoId, HitRegion } from './ballistics-data.ts';
import type { Kit, Stack } from './inventory.ts';

export type AmmoRun={id:AmmoId;count:number;provenance?:'found'|'extracted'};
type Loaded={rounds?:number;loadedAmmo?:AmmoRun[]};

function appendAmmoRun(runs:AmmoRun[],run:AmmoRun) {
  const last=runs.at(-1);
  if (last?.id===run.id&&last.provenance===run.provenance) last.count+=run.count;
  else runs.push({...run});
}

export function setAmmo(target:Loaded,runs:readonly AmmoRun[]) {
  target.loadedAmmo=[];
  for (const run of runs) appendAmmoRun(target.loadedAmmo,run);
  target.rounds=runs.reduce((total,run)=>total+run.count,0);
}

export function readAmmo(value:unknown,base:AmmoId):AmmoRun[] {
  if (!Array.isArray(value)) return [];
  const runs:AmmoRun[]=[];
  for (const row of value) {
    if (!row||typeof row.id!=='string'||!Number.isSafeInteger(row.count)||row.count<=0) continue;
    const id=normalizeAmmoId(row.id);
    if (!caliberMatches(base,id)) continue;
    const count=Math.min(10000,row.count);
    const provenance=row.provenance==='found'||row.provenance==='extracted' ? row.provenance : undefined;
    appendAmmoRun(runs,provenance?{id,count,provenance}:{id,count});
  }
  return runs;
}

export function trimAmmo(runs:readonly AmmoRun[],capacity:number) {
  const kept:AmmoRun[]=[],excess:AmmoRun[]=[];
  let remaining=capacity;
  for (const run of runs) {
    const fit=Math.min(remaining,run.count);
    if (fit) kept.push({...run,count:fit});
    if (fit<run.count) excess.push({...run,count:run.count-fit});
    remaining-=fit;
  }
  return {kept,excess};
}

export function loadedAmmo(target:Loaded,base:AmmoId) {
  const count=target.rounds??0;
  // Older entry points expose a round counter. Reconcile explicit count changes before use.
  if (target.loadedAmmo?.reduce((total,run)=>total+run.count,0)!==count) {
    const {kept}=trimAmmo(target.loadedAmmo??[],count);
    const missing=count-kept.reduce((total,run)=>total+run.count,0);
    if (missing) kept.push({id:base,count:missing});
    setAmmo(target,kept);
  }
  return target.loadedAmmo!;
}

export function addAmmo(target:Loaded,base:AmmoId,id:AmmoId,count:number,provenance?:AmmoRun['provenance']) {
  if (!count||!caliberMatches(base,id)) return;
  appendAmmoRun(loadedAmmo(target,base),provenance?{id,count,provenance}:{id,count});
  target.rounds=(target.rounds??0)+count;
}

export function fireAmmo(target:Loaded,base:AmmoId) {
  const runs=loadedAmmo(target,base),last=runs.at(-1);
  if (!last) return;
  target.rounds=(target.rounds??0)-1;
  if (--last.count===0) runs.pop();
  return last.id;
}

export const maxArmorDurability=(entry:Stack)=>entry.maxDurability??armorDefinition(entry.id)?.max??0;

export function effectiveProtection(entry:Stack|undefined,level?:number) {
  const def=armorDefinition(entry?.id);
  if (!entry||!def) return 0;
  const current=entry.integrity??0,max=maxArmorDurability(entry);
  if (!(current>0)||!(max>0)||!Number.isFinite(current)||!Number.isFinite(max)) return 0;
  return Math.max(0,(level??def.level)*combatRules.tierScale-combatRules.wearSpan*(1-Math.min(1,current/max)));
}

export type BallisticResult={
  region:HitRegion; rawDamage:number; healthDamage:number; protection:number; armorPresent:boolean;
  penetrated:boolean; durabilityLoss:number; armorBroken:boolean; killed:boolean; armor?:Stack;
  injuryChance:number;
};

export function injuryChanceAfterArmor(chance:number,rawDamage:number,healthDamage:number,stopped:boolean) {
  return stopped||rawDamage<=0 ? 0 : chance*Math.min(1,Math.max(0,healthDamage/rawDamage));
}

export function armorImpact(result:BallisticResult|undefined) {
  if (!result?.protection) return;
  const equipment=result.region==='head'?'头盔':'护甲';
  if (result.armorBroken) return {label:`${equipment}损坏`,sound:'armorBreak' as const};
  if (!result.penetrated) return {label:`${equipment}挡弹`,sound:'armorBlock' as const};
  return {label:`${equipment}被穿透`,sound:undefined};
}

export function resolveBallistic(shot:AmmoId,region:HitRegion,hp:number,armor?:Stack,scale=1,
  override?:{level?:number;material?:keyof typeof armorMaterials}):BallisticResult {
  const {damage,penetration,injuryChance}=ammunition[shot];
  const def=armorDefinition(armor?.id);
  const covered=def?.coverage.includes(region)?armor:undefined;
  const protection=effectiveProtection(covered,override?.level);
  const penetrated=protection>0&&penetration>=protection;
  const stopped=protection>0&&!penetrated;
  const material=def&&armorMaterials[override?.material??def.material];
  const rawDamage=damage*regions[region]*scale;
  const healthDamage=stopped&&material?rawDamage*combatRules.bluntRatio*material.blunt:rawDamage;
  const current=covered?.integrity??0;
  const durabilityLoss=protection>0&&material&&(stopped||combatRules.wearOnPenetration)?
    Math.min(current,damage*(combatRules.wearBase+combatRules.wearPerPenetration*penetration)*material.wear):0;
  return {region,rawDamage,healthDamage,protection,armorPresent:Boolean(covered),penetrated,durabilityLoss,
    injuryChance:injuryChanceAfterArmor(injuryChance,rawDamage,healthDamage,stopped),
    armorBroken:current>0&&durabilityLoss>=current,killed:healthDamage>=hp,armor:covered};
}

export function applyBallistic(shot:AmmoId,region:HitRegion,hp:number,kit?:Kit,scale=1) {
  const result=resolveBallistic(shot,region,hp,kit?.gear[region==='head'?'helmet':'armor'],scale);
  if (result.armor&&result.durabilityLoss)
    result.armor.integrity=Math.max(0,result.armor.integrity!-result.durabilityLoss);
  return result;
}

export const damageFalloff=(distance:number,range:number,shot:AmmoId)=>
  Math.max(0,1-Math.max(0,distance/range-.46)*(ammunition[shot].caliber==='12x70'?1.25:.62));
