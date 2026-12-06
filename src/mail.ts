import { items } from './data.ts';
import { gridOf, registerInventory } from './grid-inventory.ts';
import { insert } from './inventory.ts';
import type { Stack } from './inventory.ts';

export type MailDraft={
  id:string;
  sender:string;
  title:string;
  body:string;
  credits:number;
  attachments:Stack[];
};
export type MailMessage=MailDraft&{claimed:boolean};

export function queueMail(mailbox:MailMessage[],draft:MailDraft) {
  if (mailbox.some(message=>message.id===draft.id)||(!draft.attachments.length&&!draft.credits)) return false;
  mailbox.unshift({...draft,claimed:false});
  return true;
}

export function planMailClaim(stash:Stack[],attachments:readonly Stack[]) {
  const source=gridOf(stash)!;
  const forecast=stash.map(entry=>items[entry.id].maxStack>1?{...entry}:entry);
  const grid=registerInventory(forecast,'stash',source.inventoryId,source.accepts);
  grid.columns=source.columns;
  grid.rows=source.rows;
  const area=(entry:Stack)=>items[entry.id].width*items[entry.id].height;
  for (const entry of [...attachments].sort((a,b)=>area(b)-area(a))) {
    if (insert(forecast,entry)!==entry.qty) return undefined;
  }
  return forecast;
}
