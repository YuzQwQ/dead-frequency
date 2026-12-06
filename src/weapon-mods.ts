import { items, merchantOfferUnitPrice, vendors } from './data.ts';
import type { ItemId, MerchantId, WeaponId } from './data.ts';
import { gridOf, registerInventory } from './grid-inventory.ts';
import type { Inventory } from './grid-inventory.ts';
import { ammoRunStack, insert, stack } from './inventory.ts';
import type { Stack } from './inventory.ts';
import { acceptsMod, effectiveWeapon, modSlots, supportsMods, weaponSlots } from './weapon-stats.ts';
import type { ActiveModSlot, Attachments } from './weapon-stats.ts';
import { loadedAmmo, setAmmo, trimAmmo } from './ballistics.ts';
import { hasWeaponSkins } from './skins.ts';

export type ModSelection=Partial<Record<ActiveModSlot,string|{id:ItemId}>>;
type Purchase={id:ItemId;price:number;vendorId:MerchantId};
type ModResult={ok:true; gun:Stack;purchases:Purchase[];total:number} | {ok:false; reason:string;gun?:Stack};

export const canCustomizeWeapon=(id:ItemId)=>supportsMods(id)||hasWeaponSkins(id);

export function attachmentOffer(id:ItemId) {
  for (const vendor of vendors) {
    const offer=vendor.offers.find(([item,qty])=>item===id&&qty===1);
    if (offer) return {vendor:vendor.name,vendorId:vendor.id,price:merchantOfferUnitPrice(offer)};
  }
}

export function installInventoryAttachment(source:Inventory,part:Stack,gun:Stack,slot?:ActiveModSlot,commit=false) {
  if (source.slotTarget || !source.items.includes(part) || source.locked?.(part) || part.qty!==1)
    return {ok:false,reason:'配件已不在可用库存'} as const;
  const targetSlot=slot??weaponSlots(gun.id,gun.attachments).find(candidate=>acceptsMod(gun.id,candidate,part.id,gun.attachments));
  if (!targetSlot || !acceptsMod(gun.id,targetSlot,part.id,gun.attachments))
    return {ok:false,reason:'配件与这个枪械槽位不兼容'} as const;
  return changeInventoryAttachment(gun,targetSlot,[source],commit,part);
}

export function removeInventoryAttachment(gun:Stack,slot:ActiveModSlot,destinations:readonly Inventory[]) {
  if (!gun.attachments?.[slot]) return {ok:false,reason:'这个槽位没有可拆卸配件'} as const;
  return changeInventoryAttachment(gun,slot,destinations,true);
}

function changeInventoryAttachment(gun:Stack,slot:ActiveModSlot,destinations:readonly Inventory[],commit:boolean,part?:Stack) {
  const desired:Attachments={...gun.attachments};
  const previous=desired[slot];
  const returned=previous ? [previous] : [];
  if (part) {
    const {x,y,rotation,inventoryId,...installed}=part;
    desired[slot]=installed;
  } else delete desired[slot];
  if (desired.foregrip && !weaponSlots(gun.id,desired).includes('foregrip')) {
    returned.push(desired.foregrip);
    delete desired.foregrip;
  }
  const {ammo,capacity}=effectiveWeapon(gun.id as WeaponId,desired);
  const {kept,excess}=trimAmmo(loadedAmmo({...gun},ammo),capacity);

  // Reserve room for all removed parts and excess rounds before changing the live gun.
  const copies=destinations.map(destination=>{
    const originals=new Map(destination.items.filter(item=>item!==part).map(item=>[item.key,item]));
    const forecast=[...originals.values()].map(item=>({...item}));
    const grid=registerInventory(forecast,destination.type,destination.inventoryId,destination.accepts);
    grid.columns=destination.columns;grid.rows=destination.rows;
    if (destination.locked) {
      const locked=new Set(destination.items.filter(destination.locked).map(item=>item.key));
      grid.locked=item=>locked.has(item.key);
    }
    return {destination,originals,forecast};
  });
  const store=(entry:Stack)=>{
    let remaining=entry.qty;
    for (const {forecast} of copies) {
      remaining-=insert(forecast,{...entry,qty:remaining});
      if (!remaining) return true;
    }
    return false;
  };
  for (const item of returned) if (!store(item)) return {ok:false,reason:'空间不足，无法存放拆下的配件'} as const;
  for (const run of excess) if (!store(ammoRunStack(run))) return {ok:false,reason:'空间不足，无法存放退回的弹药'} as const;
  if (commit) {
    for (const {destination,originals,forecast} of copies) {
      destination.items.splice(0,destination.items.length,...forecast.map(item=>{
        const original=originals.get(item.key);
        if (!original) return item;
        original.qty=item.qty;
        return original;
      }));
    }
    gun.attachments=Object.keys(desired).length ? desired : undefined;
    setAmmo(gun,kept);
  }
  return {ok:true} as const;
}

export function modifyWeapon(stash:Stack[],key:string,selection:ModSelection,commit=false,
  checkout?:{credits:number;purchases:readonly Purchase[]}):ModResult {
  const base=stash.find(item=>item.key===key),grid=gridOf(stash);
  if (!base || !grid || !canCustomizeWeapon(base.id)) return {ok:false,reason:'枪械已不在仓库或无法改装'};
  if (!supportsMods(base.id) && Object.keys(selection).length) return {ok:false,reason:'这把枪械没有配件槽位'};
  const desired:Attachments={};
  const incoming=new Set<string>();
  const returned:Stack[]=[];
  const purchases:Purchase[]=[];
  const unavailable:ItemId[]=[];
  for (const slot of modSlots) {
    const previous=base.attachments?.[slot];
    const selected=selection[slot];
    if (slot==='foregrip' && !weaponSlots(base.id,desired).includes(slot)) {
      if (selected) return {ok:false,reason:'先安装带下导轨的模块化护木'};
      if (previous) returned.push(previous);
      continue;
    }
    if (selected===undefined || selected===previous?.key || (typeof selected==='object' && selected.id===previous?.id)) {
      if (previous) desired[slot]=previous;
      continue;
    }
    if (selected) {
      const part=typeof selected==='object' ? stash.find(item=>item.id===selected.id) : stash.find(item=>item.key===selected);
      const id=typeof selected==='object' ? selected.id : part?.id;
      if (!id || !acceptsMod(base.id,slot,id,desired) || (part && (part.qty!==1 || incoming.has(part.key))))
        return {ok:false,reason:'配件已不在仓库或与这个槽位不兼容'};
      if (part) {
        const {x,y,inventoryId,rotation,...installed}=part;
        desired[slot]=installed;
        incoming.add(part.key);
      } else {
        const offer=attachmentOffer(id);
        if (offer) purchases.push({id,price:offer.price,vendorId:offer.vendorId});
        else unavailable.push(id);
        desired[slot]=commit ? stack(id) : {id,key:'catalog:'+id,qty:1};
      }
    }
    if (previous) returned.push(previous);
  }
  const stats=effectiveWeapon(base.id as WeaponId,desired);
  const {kept,excess}=trimAmmo(loadedAmmo({...base},stats.ammo),stats.capacity);
  const forecast=stash.filter(item=>!incoming.has(item.key)).map(item=>({...item}));
  registerInventory(forecast,grid.type,grid.inventoryId,grid.accepts);
  const target=gridOf(forecast)!;
  target.columns=grid.columns;target.rows=grid.rows;
  const gun=forecast.find(item=>item.key===key)!;
  gun.attachments=Object.keys(desired).length ? desired : undefined;
  setAmmo(gun,kept);
  if (unavailable.length) return {ok:false,reason:unavailable.map(id=>items[id].name).join('、')+'暂无出售渠道，仅可预览',gun};
  const total=purchases.reduce((sum,part)=>sum+part.price,0);
  if (commit && (checkout || purchases.length)) {
    if (!checkout || checkout.purchases.length!==purchases.length || purchases.some(({id,price,vendorId},index)=>{
      const approved=checkout.purchases[index];
      return approved.id!==id || approved.price!==price || approved.vendorId!==vendorId;
    })) return {ok:false,reason:'购买清单已变化，请重新确认',gun};
    if (checkout.credits<total) return {ok:false,reason:'信用点不足',gun};
  }
  for (const item of returned) if (insert(forecast,item)!==item.qty) return {ok:false,reason:'仓库没有空间存放拆下的配件',gun};
  for (const run of excess) if (insert(forecast,ammoRunStack(run))!==run.count)
    return {ok:false,reason:'仓库没有空间存放退回的弹药',gun};
  if (commit) {
    const originals=new Map(stash.map(item=>[item.key,item]));
    const updated=forecast.map(item=>{
      const original=originals.get(item.key);
      return item!==gun && original?.qty===item.qty ? original : item;
    });
    stash.splice(0,stash.length,...updated);
  }
  return {ok:true,gun,purchases,total};
}
