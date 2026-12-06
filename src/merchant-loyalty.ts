import type { MerchantId } from './data.ts';
import { recyclerLevel } from './recycler-experience.ts';

export type LoyaltyLevel=1|2|3|4|5;
type LoyaltyRequirement={level:LoyaltyLevel;playerLevel:number;rep:number;turnover:number};
type MerchantStanding={level:LoyaltyLevel;rep:number;turnover:number};
export type MerchantLoyalty=Record<MerchantId,MerchantStanding>;
export type MerchantTrade={vendorId:MerchantId;price:number};
export type MerchantRepReward={vendorId:MerchantId;rep:number};

// REP is stored in hundredths. Each row gives the cumulative requirements for LL2–LL5.
type Stages=readonly [number,number,number,number];
const requirements=(playerLevels:Stages,turnovers:Stages,reputation:Stages=[20,45,75,110])=>
  ([2,3,4,5] as const).map((level,index):LoyaltyRequirement=>({
    level,playerLevel:playerLevels[index],rep:reputation[index],turnover:turnovers[index],
  }));

export const merchantLoyaltyRequirements={
  mara:requirements([8,18,30,42],[80_000,260_000,750_000,1_800_000]),
  edgar:requirements([10,20,32,45],[120_000,450_000,1_300_000,3_000_000]),
  lin:requirements([8,16,28,40],[45_000,140_000,400_000,950_000]),
  viktor:requirements([8,18,30,42],[100_000,380_000,1_200_000,3_000_000]),
  elena:requirements([10,20,33,45],[100_000,350_000,1_000_000,2_500_000]),
} satisfies Record<MerchantId,readonly LoyaltyRequirement[]>;

const merchantIds=Object.keys(merchantLoyaltyRequirements) as MerchantId[];
const nonnegativeInteger=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:0;

function qualifiedLevel(id:MerchantId,standing:MerchantStanding,playerLevel:number):LoyaltyLevel {
  let level:LoyaltyLevel=1;
  for (const requirement of merchantLoyaltyRequirements[id]) {
    if (playerLevel<requirement.playerLevel||standing.rep<requirement.rep||standing.turnover<requirement.turnover) break;
    level=requirement.level;
  }
  return level;
}

export function readMerchantLoyalty(raw:unknown,totalExp:number):MerchantLoyalty {
  const saved=raw&&typeof raw==='object'?raw as Partial<Record<MerchantId,Partial<MerchantStanding>>>:{};
  const playerLevel=recyclerLevel(totalExp).level;
  return Object.fromEntries(merchantIds.map(id=>{
    const previous=saved[id];
    const standing:MerchantStanding={level:1,rep:nonnegativeInteger(previous?.rep),turnover:nonnegativeInteger(previous?.turnover)};
    standing.level=qualifiedLevel(id,standing,playerLevel);
    return [id,standing];
  })) as MerchantLoyalty;
}

export function refreshMerchantLoyalty(loyalty:MerchantLoyalty,totalExp:number) {
  const playerLevel=recyclerLevel(totalExp).level;
  let updated=loyalty;
  for (const id of merchantIds) {
    const standing=loyalty[id],level=qualifiedLevel(id,standing,playerLevel);
    if (level===standing.level) continue;
    if (updated===loyalty) updated={...loyalty};
    updated[id]={...standing,level};
  }
  return updated;
}

export function addMerchantProgress(loyalty:MerchantLoyalty,id:MerchantId,field:'rep'|'turnover',amount:number) {
  if (!nonnegativeInteger(amount)) return loyalty;
  const standing=loyalty[id];
  return {...loyalty,[id]:{...standing,[field]:Math.min(Number.MAX_SAFE_INTEGER,standing[field]+amount)}};
}

export const formatMerchantRep=(rep:number)=>(rep/100).toFixed(2);
