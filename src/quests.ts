import { firearmSlots, items } from './data.ts';
import type { ItemId } from './data.ts';
import { kitEntries, quickGrids, stack } from './inventory.ts';
import type { Kit, Stack } from './inventory.ts';
import type { MailDraft } from './mail.ts';
import type { MerchantRepReward } from './merchant-loyalty.ts';
import type { Result } from './save.ts';

type QuestReward=MailDraft&{merchantRep?:MerchantRepReward};

const phases=['offer','prepare','search','extract','sell','complete'] as const;
export type TutorialPhase=typeof phases[number];
export type TutorialAction='accept'|'prepare';
export const recoveryOrder=['survey','relays','records'] as const;
export type RecoveryQuest=typeof recoveryOrder[number];
export type RecoveryPhase=RecoveryQuest|'complete';
export type QuestId='tutorial'|RecoveryQuest;
export type QuestProgress={tutorial:TutorialPhase;recovery:RecoveryPhase;ready?:Exclude<QuestId,'relays'>};
export const questCategories=['main','merchant','side'] as const;
export type QuestCategory=typeof questCategories[number];
export const mainQuestIds=['tutorial',...recoveryOrder] as const;

export const recoveryRelays=2;
export const dutyRecordId='station_duty_record';
export const recoveryQuests={
  survey:{name:'后勤区盘点',description:'在 07 号转播站的货运仓库或维修车间搜索一个容器，并在同一局成功撤离。',
    credits:12000,supplies:[['bandage',2]]},
  relays:{name:'恢复通信',description:'将 2 个带 √ 的氧化继电器存入仓库。可以分多次行动带回，点击「完成任务」时上交。',
    credits:16000,supplies:[['optic_test_01',1]]},
  records:{name:'失联记录',description:'在 07 号转播站安保中心一楼的值班档案柜找到安保值班记录，并带着它撤离。',
    credits:25000,supplies:[]},
} as const satisfies Record<RecoveryQuest,{name:string;description:string;credits:number;supplies:readonly (readonly [ItemId,number])[]}>;

export const recoveryMailId=(quest:RecoveryQuest)=>`recovery-${quest}`;
export function recoveryRewardMail(quest:RecoveryQuest):QuestReward {
  const {name,credits,supplies}=recoveryQuests[quest];
  return {
    id:recoveryMailId(quest),sender:'回收调度',title:name+' · 任务奖励',
    body:quest==='records'?'值班记录已归档。玛拉的货架已开放 Brick 安全箱购买。':'回收调度已登记本次任务，请查收奖励。',
    credits,attachments:supplies.map(([id,count])=>stack(id,count)),
  };
}

export function readRecovery(value:unknown):RecoveryPhase {
  return value==='complete'?value:recoveryOrder.find(phase=>phase===value)??'survey';
}

export const activeQuest=(quests:QuestProgress):QuestId=>
  quests.tutorial==='complete'?(quests.recovery==='complete'?'records':quests.recovery):'tutorial';

export function questStatus(quests:QuestProgress,quest:QuestId,relays:number) {
  if (quest==='tutorial') {
    if (quests.tutorial==='complete') return 'done';
    if (quests.tutorial==='offer') return 'offer';
    return quests.ready===quest?'ready':'active';
  }
  if (quests.tutorial!=='complete') return 'locked';
  if (quests.recovery===quest) {
    return quests.ready===quest||(quest==='relays'&&relays>=recoveryRelays)?'ready':'active';
  }
  return quests.recovery==='complete'||recoveryOrder.indexOf(quest)<recoveryOrder.indexOf(quests.recovery)?'done':'locked';
}

export const isRecoveryRelay=(entry:Stack)=>entry.id==='relay'&&entry.extracted===true;
export const countRecoveryRelays=(stash:readonly Stack[])=>
  stash.reduce((total,entry)=>total+(isRecoveryRelay(entry)?entry.qty:0),0);

export function recoveryRaid(quests:QuestProgress,result:Result,kit:Kit):'survey'|'records'|undefined {
  if (quests.tutorial!=='complete'||quests.ready||result.outcome!=='escaped') return;
  if (quests.recovery==='survey'&&result.stationSearches?.some(id=>id==='warehouse'||id==='workshop')) return 'survey';
  if (quests.recovery==='records'&&containsFound(kitEntries(kit),entry=>entry.id===dutyRecordId)) return 'records';
}

export const tutorial={
  name:'第一次回收',
  mailId:'tutorial-first-recovery',
  credits:8000,
  supplies:[['ammo_919_rip',30],['bandage',2],['medkit',1]] as readonly (readonly [ItemId,number])[],
} as const;

export const tutorialRewardMail=():QuestReward=>({
  id:tutorial.mailId,
  sender:'回收调度',
  title:tutorial.name+' · 任务补给',
  body:'你的第一笔回收交易已登记。请查收下次行动的补给。',
  credits:tutorial.credits,
  attachments:tutorial.supplies.map(([id,count])=>stack(id,count)),
});

export function readTutorial(value:unknown):TutorialPhase {
  return phases.find(phase=>phase===value)??'offer';
}

export function tutorialLoadout(kit:Kit) {
  return {
    firearm:firearmSlots.some(slot=>(kit.gear[slot]?.rounds??0)>0),
    medical:quickGrids(kit).some(grid=>grid.some(entry=>items[entry.id].kind==='medical')),
  };
}

const isSalvage=(entry:Stack)=>items[entry.id].kind==='salvage';

function containsFound(entries:readonly Stack[],matches:(entry:Stack)=>boolean):boolean {
  return entries.some(entry=>(entry.found&&matches(entry))||
    entry.contents?.some(group=>containsFound(group,matches)));
}

export function tutorialRaid(phase:TutorialPhase,result:Pick<Result,'searched'|'outcome'>,kit:Kit):TutorialPhase {
  if (phase==='search'&&result.searched>0) phase='extract';
  if (phase==='extract'&&result.outcome==='escaped'&&containsFound(kitEntries(kit),isSalvage)) return 'sell';
  return phase;
}

export function tutorialSale(quests:QuestProgress,item:Stack) {
  if (quests.tutorial==='sell'&&item.extracted&&isSalvage(item)) quests.ready='tutorial';
}
