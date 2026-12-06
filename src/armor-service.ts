import { armorDefinition, armorMaterials } from './ballistics-data.ts';
import type { Stack } from './inventory.ts';

export function armorCondition(entry:Stack) {
  const definition=armorDefinition(entry.id);
  if (!definition) return;
  const factory=definition.max;
  const maximum=Math.max(0,Math.min(factory,entry.maxDurability??factory));
  const current=Math.max(0,Math.min(maximum,entry.integrity??maximum));
  return {definition,factory,maximum,current};
}

export function armorResale(entry:Stack) {
  const state=armorCondition(entry);
  if (!state) return;
  const {definition,factory,maximum,current}=state;
  const maxRatio=maximum/factory, currentRatio=current/factory;
  const multiplier=.14+.08*maxRatio+(.54+.24*maxRatio)*currentRatio;
  return Math.round(definition.baseSellPrice*multiplier);
}

export function armorRepairQuote(entry:Stack) {
  const state=armorCondition(entry);
  if (!state||state.maximum-state.current<.01) return;
  const {definition,factory,maximum,current}=state;
  const missing=maximum-current;
  const rate=armorMaterials[definition.material].repair;
  const repaired=Math.floor((maximum-missing*rate)*100+1e-8)/100;
  if (repaired<=current) return;
  const valueAfter=armorResale({...entry,integrity:repaired,maxDurability:repaired})!;
  const fee=Math.max(1,valueAfter-armorResale(entry)!+1,Math.ceil(definition.baseSellPrice*missing/factory*(.85+4*rate)));
  return {...state,repaired,fee};
}
