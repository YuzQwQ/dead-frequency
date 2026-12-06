import {
  charmBurdenLoad, charmBurdenSpeed, charmDrainPerMinute,
  charmEyeKeep, charmEyeSight, charmEyeWearBase,
  charmHeartRegen, charmHeartSprintDrain, charmHeartSprintSpeed,
  charmLeechHeal, charmLeechWear,
  charmLungCooldown, charmLungCost, charmLungSeconds,
  charmMoltCooldown, charmMoltCost,
  charmReloadScale, charmSacMinValue, charmSacSlots, charmSacWear, charmScapegoatCooldown, charmScapegoatCost, charmSearchScale,
  charmTailCooldown, charmTailCost, charmTailLock, charmTailRegen, charmTailThreshold,
  charmTongueCooldown, charmTongueCost, charmTongueSeconds,
} from './data.ts';
import { injuryEffects } from './injury-data.ts';
import type { Kit } from './inventory.ts';

/* 异常饰品的局内规则。持续型按局内时间磨损，触发型与主动型按次扣并带冷却。
   效果只挂在装备槽上：背包与仓库里的饰品不生效，也不磨损。 */

export type CharmRule = {
  /* drain：局内时间持续磨损；charge：有效触发或释放才扣一次；
     mark：按当前标记的目标数动态磨损（不眠之眼） */
  meter:'drain'|'charge'|'mark';
  drainPerMinute?:number;
  cost?:number;
  cooldown?:number;
  /* 主动型需要一个快捷键，触发型靠事件 */
  active?:boolean;
};

export const charmRules:Record<string,CharmRule>={
  charm_thief_hand:{meter:'drain',drainPerMinute:charmDrainPerMinute},
  charm_restless_heart:{meter:'drain',drainPerMinute:charmDrainPerMinute},
  charm_craven_tail:{meter:'charge',cost:charmTailCost,cooldown:charmTailCooldown},
  charm_borrowed_lung:{meter:'charge',cost:charmLungCost,cooldown:charmLungCooldown,active:true},
  charm_burden_stone:{meter:'drain',drainPerMinute:charmDrainPerMinute},
  charm_blood_leech:{meter:'charge',cost:12},
  charm_sleepless_eye:{meter:'mark'},
  charm_scapegoat:{meter:'charge',cost:charmScapegoatCost,cooldown:charmScapegoatCooldown},
  charm_molt:{meter:'charge',cost:charmMoltCost,cooldown:charmMoltCooldown,active:true},
  charm_silent_tongue:{meter:'charge',cost:charmTongueCost,cooldown:charmTongueCooldown},
  charm_glut_sac:{meter:'charge',cost:charmSacWear},
};

export const charmRule=(id:string|undefined) => id ? charmRules[id] : undefined;
export const hasCharm=(kit:Kit,id:string) => kit.gear.charm?.id===id;

/* 满耐久还能撑多久 / 几次。持续型按分钟算寿命，按次型按可用次数算。
   UI 用它把「耐久」翻译成玩家能直接感知的消耗力度。 */
export const charmLifeText=(integrity:number,id:string|undefined) => {
  const rule=charmRule(id);
  if (!rule) return '';
  /* 无餍之囊按行动结算扣，寿命用「局」而不是「次」 */
  if (id==='charm_glut_sac') return `约 ${Math.floor(integrity/charmSacWear)} 局`;
  if (rule.meter==='drain' && rule.drainPerMinute) return `约 ${Math.round(integrity/rule.drainPerMinute)} 分钟`;
  if (rule.meter==='mark') return '按标记数消耗';
  if (rule.cost) return `约 ${Math.floor(integrity/rule.cost)} 次`;
  return '';
};

/* 各件的效果说明：物品浮窗、详情与商店都读这里，措辞与局内实现一一对应。
   数字全部由 data.ts 的常量拼出来，调平衡时文案自动跟着走，不会说一套做一套。 */
export const charmEffectText:Record<string,string>={
  charm_thief_hand:`翻找容器与尸体耗时 ×${charmSearchScale.toFixed(2)}，换弹耗时 ×${charmReloadScale.toFixed(2)}。`,
  charm_restless_heart:`冲刺速度 ×${charmHeartSprintSpeed.toFixed(2)}，冲刺体力消耗 ×${charmHeartSprintDrain.toFixed(2)}，自然恢复 ×${charmHeartRegen.toFixed(2)}；走路与横移不受影响。`,
  charm_craven_tail:`血量跌破 ${Math.round(charmTailThreshold*100)}% 时立刻回复 ${charmTailRegen} 点体力，随后 ${charmTailLock} 秒内无法自然恢复。冷却 ${charmTailCooldown} 秒，致死伤不触发。`,
  charm_borrowed_lung:`按 V 后 ${charmLungSeconds} 秒内冲刺不消耗体力，结束瞬间体力清零。冷却 ${charmLungCooldown} 秒。`,
  charm_burden_stone:`负重上限 ×${charmBurdenLoad.toFixed(2)}，移动速度 ×${charmBurdenSpeed.toFixed(2)}。`,
  charm_blood_leech:`治疗品回复量 ×${charmLeechHeal.toFixed(2)}；每次有效治疗额外磨损 ${charmLeechWear} 点耐久，满血或未实际回血不触发。`,
  charm_sleepless_eye:`自动标记 ${charmEyeSight} 米内视野中的敌人，离开视野后标记再保留 ${charmEyeKeep} 秒；标记期间每秒按 ${charmEyeWearBase} × 2^(目标数−1) 磨损耐久。`,
  charm_scapegoat:`自动挡下一次即将施加的骨折，伤害照常结算，已有骨折不受影响。冷却 ${charmScapegoatCooldown} 秒；没拦到骨折不扣耐久。`,
  charm_molt:`按 V 清除当前所有流血，不回血、不解除骨折。身上没有流血时不释放、不扣耐久。冷却 ${charmMoltCooldown} 秒。`,
  charm_silent_tongue:`受到重伤时压住痛觉 ${charmTongueSeconds} 秒：开镜与换弹速度、体力恢复回到常值，生命上限 −${Math.round((1-injuryEffects.severeHealth)*100)}% 仍然生效。冷却 ${charmTongueCooldown} 秒。`,
  charm_glut_sac:`${charmSacSlots} 个槽依次吞下收集品，首件需 ${charmSacMinValue} CR 以上，之后每件必须比上一件更贵；只进不出，重量照算。每个行动终局扣 ${charmSacWear} 点耐久，成功撤离时内容归仓，死亡则全部丢失。`,
};

/* 003 窃财之手 */
export const searchTimeScale=(kit:Kit) => hasCharm(kit,'charm_thief_hand') ? charmSearchScale : 1;
export const reloadTimeScale=(kit:Kit) => hasCharm(kit,'charm_thief_hand') ? charmReloadScale : 1;

/* 001 躁动之心：只改冲刺，不碰走路与横移，也不动体力上限 */
export const sprintSpeedScale=(kit:Kit) => hasCharm(kit,'charm_restless_heart') ? charmHeartSprintSpeed : 1;
export const sprintDrainScale=(kit:Kit) => hasCharm(kit,'charm_restless_heart') ? charmHeartSprintDrain : 1;
export const staminaRegenScale=(kit:Kit) => hasCharm(kit,'charm_restless_heart') ? charmHeartRegen : 1;

/* 004 驮罪石：负重上限放大，所以同样负重算出来的 burden 更小；移速小幅下调 */
export const burdenLoadScale=(kit:Kit) => hasCharm(kit,'charm_burden_stone') ? charmBurdenLoad : 1;
export const moveSpeedScale=(kit:Kit) => hasCharm(kit,'charm_burden_stone') ? charmBurdenSpeed : 1;

/* 005 饥血蛭：有效治疗量放大 */
export const healScale=(kit:Kit) => hasCharm(kit,'charm_blood_leech') ? charmLeechHeal : 1;

/* 006 不眠之眼：同时标记 N 个目标时每秒的耐久消耗，0 个不耗 */
export const eyeWearPerSecond=(marked:number) => marked>0 ? charmEyeWearBase*2**(marked-1) : 0;
