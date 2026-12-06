import { ammoIds, armor, charmMaxDurability, firearmSlots, headsets, helmets, isFirearmSlot, items, lootTables, merchantResalePrices, slots, storageTypes, weapons } from './data.ts';
import type { ArmorId, ItemId, LootKind, Slot, WeaponId } from './data.ts';
import type { SecureCaseCapacity } from './secure-case.ts';
import { isSecureCase } from './secure-case.ts';
import { acceptsInventoryItem, canPlaceItem, canStack, containerType, findAvailablePosition, gridOf, place, registerInventory } from './grid-inventory.ts';
import type { Inventory, Placement, Rotation } from './grid-inventory.ts';
import { activeStorageLayout } from './storage-layout.ts';
import { acceptsMod, attachmentIds, effectiveWeapon, modSlots } from './weapon-stats.ts';
import type { ActiveModSlot, Attachments } from './weapon-stats.ts';
import type { Appearance } from './appearance.ts';
import { ammunition, armorDefinition, caliberMatches, isAmmo } from './ballistics-data.ts';
import type { AmmoId } from './ballistics-data.ts';
import { addAmmo, setAmmo } from './ballistics.ts';
import type { AmmoRun } from './ballistics.ts';
import { armorResale } from './armor-service.ts';
import { isKeyItem, keyMaxUses, keyRatio } from './key-durability.ts';
import { isInjuryMedicine, medicineStats } from './injury-data.ts';
import { capacityMedicine } from './health-medicine.ts';

export type Stack = { key:string; id:ItemId; qty:number; rounds?:number; loadedAmmo?:AmmoRun[]; preferredAmmo?:AmmoId;
  integrity?:number; maxDurability?:number; found?:boolean; extracted?:boolean;
  inventoryId?:string; x?:number; y?:number; rotation?:Rotation; contents?:Stack[][];attachments?:Attachments;finish?:string;
  /* 无餍之囊吞下的物品，按放入顺序，最多 charmSacSlots 件；不能被取出。 */
  sac?:Stack[] };
export type Kit = { gear:Partial<Record<Slot,Stack>>; bag:Stack[]; characterId?:string; appearance?:Appearance;
  pockets?:Stack[][]; readonly secure?:Stack[]; quick?:Record<string,string> };
let sequence = 0;

export function stack(id:ItemId, qty=1, found=false):Stack {
  const entry:Stack = {key:crypto.randomUUID?.() ?? Date.now().toString(36) + '-' + (sequence++).toString(36), id, qty};
  if (items[id].kind==='weapon') {
    const {ammo,capacity}=weapons[id as WeaponId];
    setAmmo(entry,[found?{id:ammo,count:capacity,provenance:'found'}:{id:ammo,count:capacity}]);
  }
  const protection=armorDefinition(id);
  if (protection) entry.integrity=entry.maxDurability=protection.max;
  if (isKeyItem(id)) entry.integrity=entry.maxDurability=keyMaxUses[id]!;
  /* 异常饰品出厂满耐久，耐久即剩余使用时长，见 data.ts 的标定注释。 */
  if (items[id].kind==='charm') entry.integrity=entry.maxDurability=charmMaxDurability;
  if (isInjuryMedicine(id)) entry.integrity=entry.maxDurability=medicineStats(id).uses;
  const medical=capacityMedicine(id);
  if (medical) entry.integrity=entry.maxDurability=medical.capacity;
  if (found) entry.found = true;
  bindContents(entry);
  return entry;
}

export function ammoRunStack(run:AmmoRun) {
  const entry=stack(run.id,run.count,run.provenance==='found');
  if (run.provenance==='extracted') entry.extracted=true;
  return entry;
}

function wearRecoveredArmor(entry:Stack,roll:number,enemy=false) {
  const definition=armorDefinition(entry.id);
  if (!definition) return entry;
  const maximum=Math.round(definition.max*(enemy ? .86+roll*.14 : .79+roll*.21));
  entry.maxDurability=maximum;
  entry.integrity=Math.round(maximum*(enemy ? .99-roll*.27 : .97-roll*.43));
  return entry;
}

export const isStorage=(entry:Stack)=>Object.hasOwn(storageTypes,entry.id);
export const isPortableContainer=(entry:Stack)=>items[entry.id].kind==='container'&&!items[entry.id].stashOnly&&!isSecureCase(entry.id);
const paperItems:ReadonlySet<ItemId>=new Set(['intel','station_duty_record','life02','intel06','surveyReport','preLockLog','codex']);
export const isLoaded=(entry:Stack)=>Boolean(entry.contents?.some(grid=>grid.length));
export const warehouseAmmoGrids=(stash:Stack[])=>stash.flatMap(entry=>entry.id==='ammoCase'?entry.contents??[]:[]);
function hasUnsearchedContents(entry:Stack) {
  return entry.contents?.some(entries=>entries.some(item=>gridOf(entries)?.locked?.(item)));
}
export function bindContents(entry:Stack) {
  if (!isStorage(entry)) return;
  const storage=entry.id as keyof typeof storageTypes;
  const types=storageTypes[storage];
  const layout=activeStorageLayout(storage);
  const accepts=storage==='ammoCase' ? (item:Stack)=>isAmmo(item.id)
    : storage==='junkCase' ? (item:Stack)=>items[item.id].kind==='salvage'&&!isKeyItem(item.id)
    : storage==='documentBag' ? (item:Stack)=>paperItems.has(item.id)||isKeyItem(item.id)
    : isSecureCase(storage) ? (item:Stack)=>!isStorage(item)||item.id==='documentBag'
    : (item:Stack)=>!isStorage(item)||isPortableContainer(item);
  entry.contents??=types.map(()=>[]);
  types.forEach((type,index)=>{
    const grid=registerInventory(entry.contents![index],type,`${entry.key}:${index}`,accepts);
    const {columns,rows}=layout[index];
    grid.columns=columns;grid.rows=rows;
    grid.items.forEach(bindContents);
  });
}

export function characterKit(characterId:string,secureCapacity:SecureCaseCapacity=2):Kit {
  const pockets=Array.from({length:4},()=>[] as Stack[]);
  pockets.forEach((entries,index)=>registerInventory(entries,'pocket',`${characterId}:pocket:${index}`,item=>!isStorage(item)));
  const kit={characterId,pockets,quick:{},gear:{}} as Kit;
  if (characterId==='player') {
    kit.gear.secure=stack(secureCapacity===4?'secureBrick':'secureAtom');
    Object.defineProperty(kit,'secure',{get:()=>kit.gear.secure?.contents?.[0]});
  }
  const unavailable:Stack[]=[];
  registerInventory(unavailable,'pocket',`${characterId}:empty`,()=>false);
  Object.defineProperty(kit,'bag',{get:()=>kit.gear.backpack?.contents?.[0] ?? unavailable});
  return kit;
}

export function quickGrids(kit:Kit) {
  return [...(kit.gear.rig?.contents ?? []),...(kit.pockets ?? [])];
}

export function quickAmmo(kit:Kit,base:AmmoId,preferred?:AmmoId):[AmmoId,number][] {
  const counts=new Map<AmmoId,number>();
  for (const grid of quickGrids(kit)) for (const entry of grid) {
    if (!caliberMatches(base,entry.id)) continue;
    counts.set(entry.id,(counts.get(entry.id)??0)+entry.qty);
  }
  const first=preferred??base;
  return Array.from(counts).sort(([a],[b])=>Number(b===first)-Number(a===first));
}

export function reloadLoose(kit:Kit,gun:Stack,base:AmmoId,needed:number) {
  const choice=quickAmmo(kit,base,gun.preferredAmmo)[0];
  if (!choice||needed<=0) return 0;
  const [id]=choice;
  let used=0;
  for (const grid of quickGrids(kit)) {
    for (const run of takeAmmo(grid,id,needed-used)) {
      addAmmo(gun,base,run.id,run.count,run.provenance);
      used+=run.count;
    }
    if (used>=needed) break;
  }
  return used;
}
export function pruneQuick(kit:Kit) {
  if (!kit.quick) return;
  for (const key of Object.keys(kit.quick)) {
    if (!quickGrids(kit).some(grid=>grid.some(item=>item.key===kit.quick![key] && items[item.id].kind==='medical')))
      delete kit.quick[key];
  }
}

export const defaultHearing={range:1,steps:1,ambient:1,loud:1};
export function hearingFor(kit:Kit) {
  const headset=kit.gear.headset?.id as keyof typeof headsets;
  const helmet=armorDefinition(kit.gear.helmet?.id);
  const hearing=helmet?.headsetCompatible===false?defaultHearing:headsets[headset]??defaultHearing;
  return {...hearing,range:hearing.range*(1-(helmet?.hearing??0))};
}
export function wornProtectionModifiers(kit:Kit) {
  const body=armorDefinition(kit.gear.armor?.id),helmet=armorDefinition(kit.gear.helmet?.id);
  return {moveSpeed:1-(body?.movement??0),aimSpeed:(1-(body?.ergonomics??0))*(1-(helmet?.ergonomics??0))};
}
export function carriedGrids(kit:Kit) {
  return [...(kit.pockets ?? []),...(kit.gear.rig?.contents ?? []),
    ...(kit.characterId ? kit.gear.backpack?.contents ?? [] : [kit.bag]),...(kit.secure ? [kit.secure] : [])];
}
export function carriedContainerGrids(kit:Kit) {
  return carriedGrids(kit).flatMap(grid=>grid.flatMap(entry=>isPortableContainer(entry)?entry.contents??[]:[]));
}
export function packItem(kit:Kit,item:Stack) {
  const storage=kit.characterId ? kit.gear.backpack?.contents ?? [] : [kit.bag];
  const preferred=items[item.id].kind==='ammo' || items[item.id].kind==='medical';
  return preferred ? [...quickGrids(kit),...storage] : [...storage,...quickGrids(kit)];
}
export const compatible=(slot:Slot,entry:Stack)=>isFirearmSlot(slot)
  ? items[entry.id].kind==='weapon' && (slot!=='secondary'||entry.id==='k9')
  : slot==='secure' ? isSecureCase(entry.id) : items[entry.id].kind===slot;

export function firstFirearm(kit?:Kit) {
  if (!kit) return undefined;
  const slot=firearmSlots.find(slot=>kit.gear[slot]);
  return slot ? kit.gear[slot] : undefined;
}
export function headsetConflict(slot:Slot,entry:Stack,kit:Kit) {
  if (slot==='helmet') return Boolean(kit.gear.headset)&&armorDefinition(entry.id)?.headsetCompatible===false;
  return slot==='headset'&&armorDefinition(kit.gear.helmet?.id)?.headsetCompatible===false;
}
export const usedSpace = (entries:Stack[]) => entries.reduce((total, entry) => {
  const {width,height}=items[entry.id]; return total+width*height;
},0);
export const inventoryCount = (entries:Stack[], id:ItemId) => entries.reduce((sum, entry) => sum + (entry.id === id ? entry.qty : 0), 0);
export const takeValue = (entry:Stack) => entry.qty * sellPrice(entry);

export function protectedDamage(kit:Kit,amount:number,region:'head'|'body') {
  const equipped=kit.gear[region==='head'?'helmet':'armor'];
  if (!equipped?.integrity) return amount;
  const protection=region==='head' ? helmets[equipped.id as keyof typeof helmets]?.protection : armor[equipped.id as ArmorId]?.protection;
  const definition=armorDefinition(equipped.id);
  const absorbed=Math.min(equipped.integrity,amount*(protection??(definition ? definition.level*.14 : 0)));
  equipped.integrity=Math.max(0,equipped.integrity-absorbed*1.7);
  return amount-absorbed;
}

export const enemyLoadouts=[
  {weight:70,helmetChance:.28,helmet:'helmetLight',armorChance:.45,armor:'vest',rig:'rigLight',pack:'packSmall',headset:undefined},
  {weight:25,helmetChance:.70,helmet:'helmetLight',armorChance:.85,armor:'vest',rig:'rigStandard',pack:'packTactical',headset:'headsetScout'},
  {weight:5,helmetChance:1,helmet:'helmetHeavy',armorChance:1,armor:'plate',rig:'rigUtility',pack:'packTactical',headset:undefined},
] as const;

export function scavKit(id:string,random:()=>number,weapon?:WeaponId):Kit {
  const kit=characterKit(id);
  const condition=random();
  let roll=condition*100;
  const loadout=enemyLoadouts.find(config=>(roll-=config.weight)<0) ?? enemyLoadouts[0];
  /* 主武器仍然只掷一次骰子（随机序列不能移位，否则整局复现就变了）。
     拾荒者以 SKS 为主，其次是便宜好捡的 UZI，M4A1 只落在少数人手里。 */
  const primaryRoll=random();
  const primary=weapon??(primaryRoll<.45 ? 'sks' : primaryRoll<.80 ? 'uzi' : 'ar56');
  kit.gear.primary=stack(primary,1,true);
  if (random()<loadout.helmetChance) kit.gear.helmet=wearRecoveredArmor(stack(loadout.helmet,1,true),condition,true);
  if (random()<loadout.armorChance) kit.gear.armor=wearRecoveredArmor(stack(loadout.armor,1,true),1-condition,true);
  if (loadout.headset) kit.gear.headset=stack(loadout.headset,1,true);
  if (random()<.94) kit.gear.rig=stack(loadout.rig,1,true);
  if (random()<.82) kit.gear.backpack=stack(loadout.pack,1,true);
  const put=(grids:Stack[][],item:Stack)=>grids.some(grid=>insert(grid,item)>0);
  const rig=kit.gear.rig?.contents ?? [];
  const bag=kit.gear.backpack?.contents ?? [];
  const ammo=weapons[primary].ammo;
  for (let i=0,n=1+Math.floor(random()*2);i<n;i++) put(rig,stack(ammo,6+Math.floor(random()*8),true));
  if (random()<.45) put(rig,stack('bandage',1,true));
  if (random()<.20) put(rig,stack('relay',1,true));
  for (let i=0,n=1+Math.floor(random()*3);i<n;i++) {
    const salvage=['relay','copper','life06','ind02','intel'] as const;
    put(bag,stack(salvage[Math.floor(random()*salvage.length)],1,true));
  }
  if (random()<.3) put(bag,stack(ammo,8,true));
  if (random()<.25) put(bag,stack('bandage',1,true));
  if (loadout.weight===5 && random()<.08) put(bag,stack('life33',1,true));
  for (let i=0,n=Math.floor(random()*3);i<n;i++)
    put(kit.pockets!,random()<.45 ? stack(ammo,3,true) : stack('bandage',1,true));
  if (!kit.gear.helmet) {
    const hat=random();
    if (hat<.48) kit.gear.helmet=stack('knitCap',1,true);
    else if (hat<.76) kit.gear.helmet=stack('workCap',1,true);
  }
  return kit;
}

export const salvagerLoadouts=[
  {tier:1,weight:55,primary:['k9','uzi'],helmet:'helmetLight',armor:'vest',rig:'rigStandard',pack:'packSmall',
    ammoTiers:[2],healing:['bandage'],injuries:['med_bandage','med_splint'],injuryChance:.25,
    lootWeights:[42,34,18.5,5,.5,0]},
  {tier:2,weight:33,primary:['akm','g36c','mp5'],helmet:'helmet_highcut',armor:'armor_light_tactical',rig:'rigUtility',pack:'packTactical',
    ammoTiers:[3],healing:['medkit','medkit_blue'],
    injuries:['med_bandage','med_splint','med_tourniquet','med_polymer_splint','med_surgery_kit'],injuryChance:.35,
    lootWeights:[28,31,29,8.5,1.9,0]},
  {tier:3,weight:12,primary:['mk47','ar56'],helmet:'helmet_composite',armor:'plate',rig:'rigTactical',pack:'packTactical',
    ammoTiers:[3,4],healing:['medkit_blue','medkit_purple'],
    injuries:['med_tourniquet','med_polymer_splint','med_surgery_kit','med_trauma_kit'],injuryChance:.45,
    lootWeights:[11,21,31,28.5,6.5,.4]},
] as const;

type SalvagerTier=typeof salvagerLoadouts[number]['tier'];
const eliteAmmoChance=.10,elitePurplePartChance=.10;
const elitePurpleSlots=['muzzle','stock','foregrip','reargrip'] as const;
const choose=<T>(options:readonly T[],random:()=>number)=>options[Math.floor(random()*options.length)]!;

export const salvagerCollectibles=(Object.keys(items) as ItemId[]).filter(id=>items[id].kind==='salvage'&&
  !isKeyItem(id)&&id!=='station_duty_record'&&id!=='director_badge'&&id!=='director_receiver');
const collectiblesByRarity=Array.from({length:6},(_,index)=>salvagerCollectibles.filter(id=>items[id].r===index+1));

export function salvagerAmmo(primary:WeaponId,tier:number) {
  return ammoIds.find(id=>ammunition[id].caliber===weapons[primary].caliber&&ammunition[id].tier===tier)!;
}

export function salvagerAttachmentOptions(primary:WeaponId,slot:ActiveModSlot,tier:SalvagerTier,attachments?:Attachments) {
  return attachmentIds.filter(id=>{
    const rarity=items[id].r;
    const allowed=tier===1 ? false : tier===2 ? rarity<=2
      : slot==='optic' ? rarity<=3 : slot==='handguard' ? rarity===2 : rarity===3||rarity===4;
    return allowed&&acceptsMod(primary,slot,id,attachments);
  });
}

function salvagerMods(primary:WeaponId,tier:2|3,random:()=>number):Attachments {
  const mods:Attachments={};
  if (tier===2) {
    const count=1+Math.floor(random()*2);
    for (let i=0;i<count;i++) {
      const available=modSlots.filter(slot=>!mods[slot]).map(slot=>({
        slot,parts:salvagerAttachmentOptions(primary,slot,tier,mods),
      })).filter(({parts})=>parts.length);
      const {slot,parts}=choose(available,random);
      mods[slot]=stack(choose(parts,random),1,true);
    }
  } else {
    const premium=random()<elitePurplePartChance ? choose(elitePurpleSlots,random) : undefined;
    for (const slot of modSlots) {
      const parts=salvagerAttachmentOptions(primary,slot,tier,mods).filter(id=>
        slot==='optic'||slot==='handguard'||items[id].r===(slot===premium ? 4 : 3));
      if (parts.length) mods[slot]=stack(choose(parts,random),1,true);
    }
  }
  return mods;
}

function salvagerHaul(rig:Stack[][],bag:Stack[][],weights:readonly number[],random:()=>number) {
  const count=1+Math.floor(random()*2);
  const used=new Set<ItemId>();
  for (let i=0;i<count;i++) {
    let roll=random()*weights.reduce((sum,weight)=>sum+weight,0);
    const rarity=weights.findIndex(weight=>(roll-=weight)<0);
    const grids=random()<.5 ? [...rig,...bag] : [...bag,...rig];
    for (let index=rarity;index>=0;index--) {
      const fits=collectiblesByRarity[index].filter(id=>!used.has(id)&&
        grids.some(entries=>findAvailablePosition(gridOf(entries)!,{id,key:'',qty:1})));
      if (!fits.length) continue;
      const id=choose(fits,random),entry=stack(id,1,true);
      if (grids.some(entries=>insert(entries,entry)===entry.qty)) used.add(id);
      break;
    }
  }
}

export function salvagerKit(id:string,random:()=>number):Kit {
  const kit=characterKit(id);
  const condition=random();
  let roll=condition*100;
  const loadout=salvagerLoadouts.find(config=>(roll-=config.weight)<0) ?? salvagerLoadouts[0];
  const {tier}=loadout,primary=choose(loadout.primary,random);
  const ammoTier=tier===3&&random()<eliteAmmoChance ? 4 : loadout.ammoTiers[0];
  const ammo=salvagerAmmo(primary,ammoTier),gun=stack(primary,1,true);
  if (tier!==1) gun.attachments=salvagerMods(primary,tier,random);
  const {capacity}=effectiveWeapon(primary,gun.attachments);
  setAmmo(gun,[{id:ammo,count:capacity,provenance:'found'}]);
  gun.preferredAmmo=ammo;
  kit.gear.primary=gun;
  kit.gear.helmet=wearRecoveredArmor(stack(loadout.helmet,1,true),condition,true);
  kit.gear.armor=wearRecoveredArmor(stack(loadout.armor,1,true),1-condition,true);
  if (random()<.55&&armorDefinition(loadout.helmet)?.headsetCompatible) kit.gear.headset=stack('headsetScout',1,true);
  kit.gear.rig=stack(loadout.rig,1,true);
  kit.gear.backpack=stack(loadout.pack,1,true);
  const rig=kit.gear.rig?.contents ?? [], bag=kit.gear.backpack?.contents ?? [];
  const storage=[...rig,...bag];
  const recover=stack(choose(loadout.healing,random),1,true);
  storage.some(entries=>insert(entries,recover)>0);
  if (random()<loadout.injuryChance) {
    const medicine=stack(choose(loadout.injuries,random),1,true);
    storage.some(entries=>insert(entries,medicine)>0);
  }
  let reserve=15+Math.floor(random()*31);
  for (const entries of [...quickGrids(kit),...bag]) {
    reserve-=insert(entries,stack(ammo,reserve,true));
    if (!reserve) break;
  }
  salvagerHaul(rig,bag,loadout.lootWeights,random);
  return kit;
}

/* 回收按物品的统一基准价结算。专门设了回收价的商品优先使用该值，
   耐久、剩余次数和容量按实际比例折算。护甲有独立磨损曲线，配件按各自原价计入。 */
export function sellPrice(entry:Stack) {
  const armorPrice=armorResale(entry);
  if (armorPrice!==undefined) return armorPrice;
  const def = items[entry.id];
  const maximum=def.kind==='charm' ? (entry.maxDurability ?? charmMaxDurability)
    : isInjuryMedicine(entry.id) ? medicineStats(entry.id).uses
    : isKeyItem(entry.id) ? undefined
    : capacityMedicine(entry.id)?.capacity;
  const condition=maximum===undefined ? 1
    : Math.max(0,Math.min(1,(entry.integrity ?? maximum)/Math.max(1e-6,maximum)));
  const factor=isKeyItem(entry.id) ? keyRatio(entry) : condition;
  const attachedValue=modSlots.reduce((sum,slot)=>{
    const part=entry.attachments?.[slot];
    return sum+(part ? items[part.id].price : 0);
  },0);
  const basePrice=merchantResalePrices[entry.id]??def.price;
  return Math.max(1, Math.floor(basePrice * factor+attachedValue));
}

export function insert(entries:Stack[], entry:Stack,rotation=entry.rotation):number {
  const {maxStack} = items[entry.id];
  const grid=gridOf(entries);
  if (entries.includes(entry) || !acceptsInventoryItem(grid,entry)) return 0;
  let remaining = entry.qty;
  if (maxStack > 1) {
    for (const existing of entries) {
      if (existing===entry || grid?.locked?.(existing) || !canStack(existing,entry)) continue;
      const added = Math.min(maxStack - existing.qty, remaining);
      existing.qty += added;
      remaining -= added;
      if (!remaining) return entry.qty;
    }
  }
  while (remaining>0) {
    const position=grid && findAvailablePosition(grid,entry,rotation);
    if (grid && !position) break;
    const qty = Math.min(remaining, maxStack);
    const placed={...entry,key:remaining===entry.qty && qty===entry.qty ? entry.key : stack(entry.id).key,qty};
    if (grid && position) place(grid,placed,position);
    entries.push(placed);
    remaining -= qty;
  }
  return entry.qty - remaining;
}

export function remove(entries:Stack[], entry:Stack, qty:number) {
  const index = entries.indexOf(entry);
  if (index < 0 || qty <= 0) return;
  entry.qty -= qty;
  if (entry.qty <= 0) entries.splice(index, 1);
}

export function transfer(source:Stack[], dest:Stack[], entry:Stack,rotation=entry.rotation) {
  if (source === dest || !source.includes(entry) || gridOf(source)?.locked?.(entry)) return 0;
  const count = insert(dest,entry,rotation);
  remove(source, entry, count);
  return count;
}

export function transferAcross(source:Stack[],destinations:Stack[][],entry:Stack,rotation=entry.rotation) {
  if (!source.includes(entry) || gridOf(source)?.locked?.(entry)) return 0;
  const targets=destinations.filter(dest=>dest!==source && acceptsInventoryItem(gridOf(dest),entry));
  let moved=0;
  for (const dest of targets) {
    const grid=gridOf(dest);
    for (const existing of dest) {
      if (grid?.locked?.(existing) || !canStack(existing,entry)) continue;
      const count=Math.max(0,Math.min(items[entry.id].maxStack-existing.qty,entry.qty));
      existing.qty+=count;remove(source,entry,count);moved+=count;
      if (!entry.qty) return moved;
    }
  }
  for (const dest of targets) moved+=transfer(source,dest,entry,rotation);
  return moved;
}

export function storeInContainer(source:Inventory,container:Stack,item:Stack,rotation=item.rotation,commit=true) {
  if (!container.contents || !isStorage(container) || item===container || container.contents.includes(source.items) ||
      !source.items.includes(item) || source.locked?.(item)) return false;
  const layout=activeStorageLayout(container.id as keyof typeof storageTypes);
  const targets=container.contents.flatMap((entries,index)=>{
    const grid=gridOf(entries);
    if (!grid || !acceptsInventoryItem(grid,item) || item.contents?.includes(entries)) return [];
    const position=findAvailablePosition(grid,item,rotation);
    const part=layout[index];
    return [{grid,position,x:position?part.x+position.x:Infinity,y:position?part.y+position.y:Infinity}];
  }).sort((a,b)=>a.y-b.y||a.x-b.x);
  const first=targets[0];
  if (source.slotTarget)
    return Boolean(first?.position && equipmentMove(source.slotTarget,first.grid,item,first.position,[],commit));
  if (!commit) return targets.some(({grid,position})=>position || grid.items.some(other=>
    !grid.locked?.(other)&&canStack(other,item)&&other.qty<items[other.id].maxStack));
  return transferAcross(source.items,targets.map(({grid})=>grid.items),item,rotation)>0;
}

export function splitStack(source:Stack[],entry:Stack,qty:number) {
  const grid=gridOf(source);
  if (!grid || !source.includes(entry) || grid.locked?.(entry) || !Number.isInteger(qty) || qty<1 || qty>=entry.qty || items[entry.id].maxStack===1) return false;
  const at=findAvailablePosition(grid,entry);
  if (!at) return false;
  const piece={...entry,key:stack(entry.id).key,qty};
  place(grid,piece,at);
  entry.qty-=qty;source.push(piece);
  return true;
}

export function takeAmmo(entries:Stack[],id:AmmoId,amount:number):AmmoRun[] {
  let remaining=amount;
  const runs:AmmoRun[]=[];
  const grid=gridOf(entries);
  // Use unmarked reserves before ammunition that can count towards loot or a hand-in.
  for (const provenance of [undefined,'extracted','found'] as const) {
    for (let i = entries.length - 1; i >= 0 && remaining > 0; i--) {
      const entry = entries[i];
      if (entry.id!==id || grid?.locked?.(entry)) continue;
      const mark=entry.found?'found':entry.extracted?'extracted':undefined;
      if (mark!==provenance) continue;
      const count=Math.min(entry.qty,remaining);
      runs.push(provenance?{id,count,provenance}:{id,count});
      remove(entries,entry,count);
      remaining-=count;
    }
  }
  return runs;
}

export function equip(kit:Kit, source:Stack[], slot:Slot, entry:Stack):boolean {
  if (!compatible(slot,entry)||headsetConflict(slot,entry,kit)||!source.includes(entry)) return false;
  const previous = kit.gear[slot];
  const grid=gridOf(source);
  const vacated=grid && {...grid,items:source.filter(item=>item!==entry)};
  const room=previous && vacated ? findAvailablePosition(vacated,previous) : undefined;
  if (previous && vacated && !room) return false;
  const equipped = {...entry};
  delete equipped.inventoryId; delete equipped.x; delete equipped.y;
  remove(source, entry, 1);
  if (previous && grid && room && canPlaceItem(grid,previous,room.x,room.y,room.rotation)) {
    place(grid,previous,room); source.push(previous);
  } else if (previous) insert(source,previous);
  kit.gear[slot] = equipped;
  return true;
}

export function unequip(kit:Kit, dest:Stack[], slot:Slot) {
  const entry = kit.gear[slot];
  if (!entry || !insert(dest,entry)) return false;
  delete kit.gear[slot];
  return true;
}

export function kitEntries(kit:Kit) {
  return [...slots.flatMap(slot=>kit.gear[slot] ? [kit.gear[slot]!] : []),...carriedGrids(kit).flat()];
}

export function settleLootMarks(entries:readonly Stack[],extracted=false) {
  const visited=new Set<Stack>();
  const settle=(entry:Stack)=>{
    if (visited.has(entry)) return;
    visited.add(entry);
    if (extracted&&entry.found) entry.extracted=true;
    else delete entry.extracted;
    delete entry.found;
    if (entry.loadedAmmo?.some(run=>run.provenance)) {
      setAmmo(entry,entry.loadedAmmo.map(({id,count,provenance})=>
        extracted&&provenance==='found'?{id,count,provenance:'extracted'}:{id,count}));
    }
    for (const group of entry.contents??[]) group.forEach(settle);
    Object.values(entry.attachments??{}).forEach(settle);
  };
  entries.forEach(settle);
}
export function kitWeight(kit:Kit) {
  return kitEntries(kit).reduce((total,item)=>total+itemWeight(item)*item.qty,0);
}

/* 穿戴装备内的物品已有独立计重，随身小容器和无餍之囊则在容器上计重。 */
export const itemWeight=(item:Stack):number=>(items[item.id].kind==='weapon'
  ? effectiveWeapon(item.id as WeaponId,item.attachments).weight : items[item.id].weight)
  +(isPortableContainer(item) ? (item.contents??[]).flat().reduce((total,part)=>total+itemWeight(part)*part.qty,0) : 0)
  +(item.sac?.length ? item.sac.reduce((total,part)=>total+itemWeight(part)*part.qty,0) : 0);

export type SlotTarget={kit:Kit;slot:Slot};
export type MoveEndpoint=Inventory|SlotTarget;
const isSlot=(target:MoveEndpoint):target is SlotTarget=>'slot' in target;

export function equipmentMove(source:MoveEndpoint,target:MoveEndpoint,item:Stack,position:Placement,
  fallbacks:Inventory[],commit=false) {
  const fromSlot=isSlot(source),toSlot=isSlot(target);
  if (!fromSlot && !toSlot) return false;
  if (fromSlot ? source.kit.gear[source.slot]!==item : !source.items.includes(item) || source.locked?.(item)) return false;
  if (item.qty!==1 || hasUnsearchedContents(item) || (fromSlot && toSlot && source.kit===target.kit && source.slot===target.slot)) return false;
  if (!toSlot) {
    if (!fromSlot || target.type==='overflow' || !canPlaceItem(target,item,position.x,position.y,position.rotation)) return false;
    if (commit) { delete source.kit.gear[source.slot];place(target,item,position);target.items.push(item); }
    return true;
  }
  if (!compatible(target.slot,item)||headsetConflict(target.slot,item,target.kit)) return false;
  const old=target.kit.gear[target.slot];
  if (old && hasUnsearchedContents(old)) return false;
  let destination:{grid:Inventory;at:Placement}|undefined;
  const swapSlot=old&&fromSlot&&compatible(source.slot,old)&&!headsetConflict(source.slot,old,source.kit);
  if (old && !swapSlot) {
    for (const grid of [...(fromSlot ? [] : [source]),...fallbacks]) {
      if (grid.type==='overflow' || item.contents?.includes(grid.items) || old.contents?.includes(grid.items)) continue;
      const available={...grid,items:grid.items.filter(entry=>entry!==item)};
      const exact=grid===source && item.x!==undefined && item.y!==undefined
        ? {x:item.x,y:item.y,rotation:item.rotation ?? 0} : undefined;
      const at=exact && canPlaceItem(available,old,exact.x,exact.y,exact.rotation) ? exact : findAvailablePosition(available,old);
      if (at) {destination={grid,at};break;}
    }
    if (!destination) return false;
  }
  if (commit) {
    if (fromSlot) delete source.kit.gear[source.slot];
    else source.items.splice(source.items.indexOf(item),1);
    if (old && swapSlot && fromSlot) source.kit.gear[source.slot]=old;
    if (old && destination) {
      place(destination.grid,old,destination.at);destination.grid.items.push(old);
    }
    delete item.x;delete item.y;delete item.inventoryId;
    target.kit.gear[target.slot]=item;
  }
  return true;
}

/* 抽取前先按剩余空间过滤候选：放不下的物品不参与这次权重，
   而不是「抽中了再塞、塞不进就消失」。
   栈类物品即使网格已满，只要还能并进已有同种堆，也算放得下。 */
export function rollLoot(kind:Exclude<LootKind,'drop'>, random=Math.random, inventoryId?:string, table=lootTables[kind],
  guaranteed:readonly ItemId[]=[]) {
  const {count:[min,max], pool} = table;
  const entries:Stack[] = [];
  const grid=registerInventory(entries,containerType[kind],inventoryId,item=>!isLoaded(item));
  for (const id of guaranteed) insert(entries,wearRecoveredArmor(stack(id,1,true),.5));
  const choices = pool.slice();
  const draws = min + Math.floor(random() * (max - min + 1));
  const fits=(id:ItemId) => {
    const probe=stack(id,1,true);
    return entries.some(other=>canStack(other,probe) && other.qty<items[id].maxStack)
      || Boolean(findAvailablePosition(grid,probe));
  };
  for (let i=0; i<draws && choices.length; i++) {
    const usable=choices.filter(([id])=>fits(id));
    if (!usable.length) break;
    let roll = random() * usable.reduce((sum, row) => sum + row[1], 0);
    let index = usable.findIndex(row => (roll -= row[1]) < 0);
    if (index < 0) index = usable.length - 1;
    const picked = usable[index];
    choices.splice(choices.indexOf(picked),1);
    const [id,,low=1,high=low] = picked;
    const quantityRoll=random();
    insert(entries,wearRecoveredArmor(stack(id,low+Math.floor(quantityRoll*(high-low+1)),true),quantityRoll));
  }
  return entries;
}
