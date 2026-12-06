import { items, merchantRestock } from './data.ts';
import type { ItemId, MerchantId } from './data.ts';
import { questStatus, recoveryQuests, tutorial } from './quests.ts';
import type { QuestId, QuestProgress } from './quests.ts';
import type { LoyaltyLevel, MerchantLoyalty } from './merchant-loyalty.ts';
import { checkRecyclerLevel } from './recycler-experience.ts';
import type { Profile } from './save.ts';

type Limits=Partial<Record<ItemId,number>>;
type Cycle = { nextRestockAt: number; remaining: Limits; maximum?: Limits };
export type MerchantStock = Partial<Record<MerchantId, Cycle>>;
type StockPurchase = { vendorId: MerchantId; id: ItemId; qty: number };
type MerchantUnlock={loyalty?:LoyaltyLevel;playerLevel?:number;quest?:QuestId};
type OfferPolicy=MerchantUnlock&{limits?:Partial<Record<LoyaltyLevel,number>>};

const configuredMerchants=Object.keys(merchantRestock) as MerchantId[];
const merchantOfferPolicies:Partial<Record<MerchantId,Partial<Record<ItemId,OfferPolicy>>>>={
  lin:{medkit_blue:{limits:{2:2,4:3}}},
  edgar:{
    fal:{quest:'survey'},ammo_76251_t2:{quest:'survey'},ammo_76251_t3:{quest:'survey'},
    scarh:{quest:'relays'},ammo_76251_t4:{quest:'relays'},ak308:{quest:'records'},ammo_76251_t5:{quest:'records'},
    mosin:{quest:'survey'},optic_mosin_3x:{quest:'survey'},ammo_76254_t2:{quest:'survey'},ammo_76254_t3:{quest:'survey'},
    sv98:{quest:'relays'},svd:{quest:'relays'},optic_svd_35x:{quest:'relays'},ammo_76254_t4:{quest:'relays'},
    ammo_76254_t5:{quest:'records'},
  },
};

function missingQuest(quest:QuestId|undefined,quests:QuestProgress) {
  if (quest&&questStatus(quests,quest,0)!=='done') return quest==='tutorial'?tutorial.name:recoveryQuests[quest].name;
}

export function requiredMerchantQuest(vendorId:MerchantId,item:ItemId,quests:QuestProgress) {
  return missingQuest(merchantOfferPolicies[vendorId]?.[item]?.quest,quests);
}

export function merchantUnlockReasons(profile:Profile,vendorId:MerchantId,policy?:MerchantUnlock) {
  const reasons:string[]=[];
  if (!policy) return reasons;
  if (policy.loyalty!==undefined&&profile.merchantLoyalty[vendorId].level<policy.loyalty)
    reasons.push(`商人忠诚等级 LL${policy.loyalty}`);
  if (policy.playerLevel!==undefined&&!checkRecyclerLevel(profile.recycler.totalExp,policy.playerLevel).ok)
    reasons.push(`回收员 Lv.${policy.playerLevel}`);
  const quest=missingQuest(policy.quest,profile.quests);
  if (quest) reasons.push(`完成主线「${quest}」`);
  return reasons;
}

export function merchantOfferBlock(profile:Profile,vendorId:MerchantId,item:ItemId) {
  const reasons=merchantUnlockReasons(profile,vendorId,merchantOfferPolicies[vendorId]?.[item]);
  return reasons.length?`解锁要求 · ${reasons.join('、')}`:undefined;
}

export function readMerchantStock(raw: unknown, playTime: number): MerchantStock {
  const saved=raw && typeof raw==='object' ? raw as MerchantStock : {};
  const stock:MerchantStock={};
  for (const vendorId of configuredMerchants) {
    const {interval,limits}=merchantRestock[vendorId]!;
    const previous=saved[vendorId];
    const next=previous?.nextRestockAt;
    const remaining:Limits={},maximum:Limits={};
    for (const id of Object.keys(limits) as ItemId[]) {
      const savedMaximum=previous?.maximum?.[id];
      const choices=merchantOfferPolicies[vendorId]?.[id]?.limits;
      if (savedMaximum!==undefined&&choices&&Object.values(choices).includes(savedMaximum)) maximum[id]=savedMaximum;
      const max=maximum[id]??limits[id]!;
      const count=previous?.remaining?.[id];
      remaining[id]=Number.isSafeInteger(count) ? Math.max(0,Math.min(max,count!)) : max;
    }
    stock[vendorId]={nextRestockAt:typeof next==='number'&&Number.isFinite(next)&&next>=0 ? next : playTime+interval,remaining,
      ...(Object.keys(maximum).length?{maximum}:{})};
  }
  return stock;
}

export function refreshMerchantStock(stock:MerchantStock,playTime:number,loyalty?:MerchantLoyalty) {
  let changed=false;
  for (const vendorId of configuredMerchants) {
    const cycle=stock[vendorId]!;
    if (playTime<cycle.nextRestockAt) continue;
    const {interval,limits}=merchantRestock[vendorId]!;
    const passed=Math.floor((playTime-cycle.nextRestockAt)/interval)+1;
    cycle.nextRestockAt+=interval*passed;
    const maximum:Limits={};
    const level=loyalty?.[vendorId].level??1;
    for (const id of Object.keys(limits) as ItemId[]) {
      const choices=merchantOfferPolicies[vendorId]?.[id]?.limits;
      if (!choices) continue;
      for (const [required,count] of Object.entries(choices)) {
        if (Number(required)<=level) maximum[id]=count;
      }
    }
    if (Object.keys(maximum).length) cycle.maximum=maximum;
    else delete cycle.maximum;
    cycle.remaining={...limits,...maximum};
    changed=true;
  }
  return changed;
}

export function stockLimit(stock:MerchantStock,vendorId:MerchantId,id:ItemId) {
  const maximum=stock[vendorId]?.maximum?.[id]??merchantRestock[vendorId]?.limits[id];
  return maximum===undefined ? undefined : {maximum,remaining:stock[vendorId]?.remaining[id]??0};
}

export function reserveMerchantStock(stock:MerchantStock,purchases:readonly StockPurchase[]) {
  const deductions=new Map<Cycle,Map<ItemId,number>>();
  for (const {vendorId,id,qty} of purchases) {
    if (merchantRestock[vendorId]?.limits[id]===undefined) continue;
    /* 老存档或外部构造的档案可能还没有这个商人的周期，先补一个空周期再扣 */
    const cycle=stock[vendorId]??=(stock[vendorId]={nextRestockAt:0,remaining:{}});
    const itemsDue=deductions.get(cycle)??new Map<ItemId,number>();
    const count=(itemsDue.get(id)??0)+qty;
    if (count>(cycle.remaining[id]??0)) return {ok:false,reason:`${items[id].name}本轮可购数量不足`} as const;
    itemsDue.set(id,count);
    deductions.set(cycle,itemsDue);
  }
  for (const [cycle,itemsDue] of deductions)
    for (const [id,qty] of itemsDue) cycle.remaining[id]=cycle.remaining[id]!-qty;
  return {ok:true,undo:()=>{
    for (const [cycle,itemsDue] of deductions)
      for (const [id,qty] of itemsDue) cycle.remaining[id]=cycle.remaining[id]!+qty;
  }} as const;
}
