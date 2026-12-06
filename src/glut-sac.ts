import { charmSacMinValue, charmSacSlots, items } from './data.ts';
import { sellPrice } from './inventory.ts';
import type { Stack } from './inventory.ts';

/* 002 无餍之囊：一个只进不出的饰品容器。
   四个槽按放入顺序排，首件需 >= 1200 CR，此后每件必须严格高于上一件；
   武器、装备、容器与饰品本身不收。它的判定与文案都集中在这里，
   拖放（main）、浮窗（ui）与结算（save）共用同一套规则。 */

export const SAC_ID='charm_glut_sac';

export const sacRejections={
  bored:'它对此毫无兴趣。',
  tasted:'它已经尝过更好的东西。',
  insult:'你竟想用这种东西满足它？',
  full:'它已经吃不下了。',
  outside:'它只肯在行动中进食。',
} as const;
export type SacRejection=keyof typeof sacRejections;

/* 这些类别不入口：武器、装备、收纳容器、其他饰品与涂装都不算「食物」。 */
const inedible=new Set<string>(['weapon','ammo','armor','helmet','headset','rig','backpack','container','charm','skin','attachment']);

export const isGlutSac=(id:string|undefined) => id===SAC_ID;
export const sacContents=(sac:Stack) => sac.sac ?? [];
export const sacValue=(entry:Stack) => sellPrice(entry);
export const sacLastValue=(sac:Stack) => {
  const list=sacContents(sac);
  return list.length ? sacValue(list[list.length-1]) : 0;
};

/* 下一件的最低门槛：首件是底价，之后是「上一件 + 1」。
   显示用整数 CR，判定用同一个数，避免浮点误差让「刚好等于」漏进来。 */
export const sacThreshold=(sac:Stack) => {
  const last=sacLastValue(sac);
  return last ? Math.max(charmSacMinValue,last+1) : charmSacMinValue;
};

export type SacVerdict={ok:true}|{ok:false;reason:SacRejection;message:string};
const reject=(reason:SacRejection):SacVerdict=>({ok:false,reason,message:sacRejections[reason]});

export function sacVerdict(sac:Stack,entry:Stack):SacVerdict {
  const def=items[entry.id];
  /* 整叠物品不拆着喂，也避免用一堆廉价弹药凑数 */
  if (!def||inedible.has(def.kind)||entry.qty!==1) return reject('insult');
  const value=sacValue(entry);
  if (value<charmSacMinValue) return reject('bored');
  if (sacContents(sac).length>=charmSacSlots) return reject('full');
  if (value<=sacLastValue(sac)) return reject('tasted');
  return {ok:true};
}

/* 真吞：把物品从来源格移进囊里，并清掉它原来的格子坐标。 */
export function swallow(sac:Stack,entry:Stack):boolean {
  if (!sacVerdict(sac,entry).ok) return false;
  delete entry.x;delete entry.y;delete entry.rotation;delete entry.inventoryId;
  (sac.sac??=[]).push(entry);
  return true;
}

/* 结算用：拿走全部内容并清空槽位。 */
export function sacLoot(sac:Stack):Stack[] {
  const loot=sac.sac??[];
  sac.sac=[];
  return loot;
}

export const wearSac=(sac:Stack,amount:number) => {
  if (sac.integrity===undefined) return;
  sac.integrity=Math.max(0,sac.integrity-amount);
};
