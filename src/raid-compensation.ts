import { weapons } from './data.ts';
import { stack } from './inventory.ts';
import type { MailDraft } from './mail.ts';

export const compensationRules={consecutiveDeaths:2,cooldownSeconds:20*60} as const;

export type RaidCompensationState={consecutiveDeaths:number;availableAt:number};

const starterLoadouts=[
  {weapon:'k9',helmet:'helmet_highcut',armor:'armor_light_tactical'},
  {weapon:'sks',helmet:'helmetLight',armor:'armor_light_aramid'},
] as const;

export function raidCompensationMail(raid:number,random=Math.random):MailDraft {
  const {weapon,helmet,armor}=starterLoadouts[random()<.5?0:1];
  return {
    id:`raid-compensation-${raid}`,
    sender:'回收调度',
    title:'行动补偿 · 基础整备',
    body:'回收员，调度处拨了一套基础装备。先补齐物资，准备好再出发。',
    credits:0,
    attachments:[stack(weapon),stack(helmet),stack(armor),stack('headsetScout'),
      stack('rigLight'),stack('packSmall'),stack(weapons[weapon].ammo,30),stack('bandage',2)],
  };
}
