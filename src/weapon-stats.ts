import { items, weapons } from './data.ts';
import type { ItemId, WeaponId } from './data.ts';
import type { Stack } from './inventory.ts';

export const modSlots=['optic','muzzle','magazine','stock','handguard','foregrip','reargrip'] as const;
export type ActiveModSlot=typeof modSlots[number];
export type ModSlot=ActiveModSlot|'tactical';
export const modSlotNames={optic:'瞄具',muzzle:'枪口',magazine:'弹匣',stock:'枪托',handguard:'护木',foregrip:'前握把',reargrip:'后握把'};
export type Attachments=Partial<Record<ModSlot,Stack>>;
type AttachmentDefinition={
  slot:ActiveModSlot; family:'shared'|'shotgun'|WeaponId; vertical?:number; horizontal?:number;
  spread?:number; weight?:number; capacity?:number; zoom?:number; ergonomics?:number;
  aimMovement?:number; foregripMount?:boolean; raiseDelay?:number; settleTime?:number;
  flashScale?:number; suppressed?:boolean; pelletSpreadScale?:number; reloadSeconds?:number;
};
export const ironSightTiming={aimRaiseTime:.220,aimSettleTime:.160};
export type WeaponAim=typeof ironSightTiming & {aimMovement:number};
export const attachmentDefinitions={
  optic_test_01:{slot:'optic',family:'shared',zoom:1.20,raiseDelay:.010,settleTime:.090},
  optic_test_02:{slot:'optic',family:'shared',zoom:1.25,raiseDelay:.025,settleTime:.130},
  optic_micro:{slot:'optic',family:'shared',zoom:1.10,raiseDelay:.005,settleTime:.080},
  optic_tube:{slot:'optic',family:'shared',zoom:1.35,raiseDelay:.018,settleTime:.105},
  optic_prism:{slot:'optic',family:'shared',zoom:2,raiseDelay:.040,settleTime:.150},
  optic_3x:{slot:'optic',family:'shared',zoom:3,raiseDelay:.070,settleTime:.175},
  optic_mosin_3x:{slot:'optic',family:'mosin',zoom:3,raiseDelay:.090,settleTime:.195},
  optic_svd_35x:{slot:'optic',family:'svd',zoom:3.5,raiseDelay:.100,settleTime:.200},
  optic_4x:{slot:'optic',family:'shared',zoom:4,raiseDelay:.105,settleTime:.205},
  optic_6x:{slot:'optic',family:'shared',zoom:6,raiseDelay:.150,settleTime:.270},
  muzzle_test_01:{slot:'muzzle',family:'shared',vertical:-2,horizontal:-1},
  muzzle_test_02:{slot:'muzzle',family:'shared',vertical:-1,horizontal:-2},
  muzzle_dual_chamber:{slot:'muzzle',family:'shared',vertical:-5},
  muzzle_square_compensator:{slot:'muzzle',family:'shared',horizontal:-5},
  muzzle_trident:{slot:'muzzle',family:'shared',vertical:-2,horizontal:-2,flashScale:.4},
  muzzle_short_suppressor:{slot:'muzzle',family:'shared',vertical:-3,horizontal:-2,ergonomics:-8,suppressed:true},
  muzzle_heavy_brake:{slot:'muzzle',family:'shared',vertical:-7,horizontal:-3,ergonomics:-7},
  muzzle_enclosed_flash_hider:{slot:'muzzle',family:'shared',vertical:-2,horizontal:-3,flashScale:.15},
  muzzle_hybrid_suppressor:{slot:'muzzle',family:'shared',vertical:-4,horizontal:-3,ergonomics:-5,flashScale:.25,suppressed:true},
  magazine_test_01:{slot:'magazine',family:'ar56',capacity:30,weight:.15},
  magazine_test_02:{slot:'magazine',family:'ar56',capacity:20,weight:-.1},
  shotgun_choke:{slot:'muzzle',family:'shotgun',pelletSpreadScale:.90},
  shotgun_precision_choke:{slot:'muzzle',family:'shotgun',pelletSpreadScale:.78,ergonomics:-5},
  shotgun_heavy_brake:{slot:'muzzle',family:'shotgun',vertical:-8,horizontal:-5,ergonomics:-7},
  shotgun_tactical_muzzle:{slot:'muzzle',family:'shotgun',pelletSpreadScale:.90,vertical:-5,horizontal:-3,ergonomics:-4},
  shotgun_suppressor:{slot:'muzzle',family:'shotgun',suppressed:true,ergonomics:-10,flashScale:.20},
  s12k_extended_magazine:{slot:'magazine',family:'s12k',capacity:8,weight:.10,ergonomics:-4,reloadSeconds:.12},
  s12k_drum:{slot:'magazine',family:'s12k',capacity:12,weight:.38,ergonomics:-16,reloadSeconds:.45},
  handguard_s12k_modular:{slot:'handguard',family:'s12k',weight:0,foregripMount:true},
  stock_test_01:{slot:'stock',family:'shared',vertical:-3,horizontal:-2,ergonomics:-8,weight:.16},
  stock_test_02:{slot:'stock',family:'shared',vertical:1,horizontal:1,ergonomics:12,weight:-.12},
  stock_reinforced:{slot:'stock',family:'shared',vertical:-4,horizontal:-2,ergonomics:-5,weight:.10},
  stock_compact:{slot:'stock',family:'shared',ergonomics:15,weight:-.15},
  stock_heavy:{slot:'stock',family:'shared',vertical:-5,horizontal:-5,ergonomics:-12,weight:.25},
  stock_race:{slot:'stock',family:'shared',vertical:1,horizontal:2,ergonomics:22,weight:-.20},
  stock_hybrid:{slot:'stock',family:'shared',vertical:-2,horizontal:-2,ergonomics:12,weight:0},
  handguard_ar56_modular:{slot:'handguard',family:'ar56',weight:0,foregripMount:true},
  handguard_g36c_modular:{slot:'handguard',family:'g36c',weight:0,foregripMount:true},
  handguard_akm_modular:{slot:'handguard',family:'akm',weight:0,foregripMount:true},
  foregrip_test_01:{slot:'foregrip',family:'shared',vertical:-3,ergonomics:-5},
  foregrip_test_02:{slot:'foregrip',family:'shared',vertical:-1,ergonomics:6,aimMovement:.05},
  foregrip_skeleton:{slot:'foregrip',family:'shared',horizontal:-3,ergonomics:3},
  foregrip_reinforced:{slot:'foregrip',family:'shared',vertical:-5,ergonomics:-4},
  foregrip_compact:{slot:'foregrip',family:'shared',vertical:-2,horizontal:-1,ergonomics:10,aimMovement:.08},
  foregrip_heavy:{slot:'foregrip',family:'shared',vertical:-7,horizontal:-2,ergonomics:-8,aimMovement:-.03},
  foregrip_canted:{slot:'foregrip',family:'shared',vertical:-1,horizontal:-7,ergonomics:2},
  foregrip_ergonomic:{slot:'foregrip',family:'shared',vertical:-5,horizontal:-5,ergonomics:6,aimMovement:.04},
  reargrip_polymer:{slot:'reargrip',family:'shared',ergonomics:4,weight:0},
  reargrip_light:{slot:'reargrip',family:'shared',ergonomics:8,weight:-.04},
  reargrip_textured:{slot:'reargrip',family:'shared',horizontal:-2,ergonomics:3,weight:.06},
  reargrip_palm_rest:{slot:'reargrip',family:'shared',vertical:-1,horizontal:-1,ergonomics:7,weight:.07},
} satisfies Partial<Record<ItemId,AttachmentDefinition>>;
export type AttachmentId=keyof typeof attachmentDefinitions;
export const attachmentIds=Object.keys(attachmentDefinitions) as AttachmentId[];
const definitions:Partial<Record<ItemId,AttachmentDefinition>>=attachmentDefinitions;
const opticAndMuzzle=['optic','muzzle'] as const;
const sharedSlots=[...opticAndMuzzle,'stock'] as const;
const rearGripSlots=[...sharedSlots,'reargrip'] as const;
const modularSlots=[...sharedSlots,'handguard','reargrip'] as const;
const factoryRailSlots=[...rearGripSlots,'foregrip'] as const;
const supportedSlots:Partial<Record<ItemId,readonly ActiveModSlot[]>>={
  ar56:['optic','muzzle','magazine','stock','handguard','reargrip'],akm:modularSlots,g36c:modularSlots,
  aks74u:rearGripSlots,ak12:factoryRailSlots,nl545gp:factoryRailSlots,
  fal:rearGripSlots,scarh:factoryRailSlots,ak308:factoryRailSlots,
  aug:opticAndMuzzle,hk416:factoryRailSlots,
  scar:factoryRailSlots,mk47:factoryRailSlots,mp5:sharedSlots,uzi:sharedSlots,
  p12:['muzzle'],s12k:[...opticAndMuzzle,'magazine','handguard'],
  mosin:['optic'],sv98:['optic'],svd:['optic'],
};
export function weaponSlots(id:ItemId,attachments?:Attachments):readonly ActiveModSlot[] {
  const slots=supportedSlots[id]??[];
  const guard=attachments?.handguard && definitions[attachments.handguard.id];
  return guard?.slot==='handguard' && guard.family===id && guard.foregripMount && slots.includes('handguard')
    ? [...slots,'foregrip'] : slots;
}
export const supportsMods=(id:ItemId)=>weaponSlots(id).length>0;
export function acceptsMod(gun:ItemId,slot:ActiveModSlot,part:ItemId,attachments?:Attachments) {
  const def=definitions[part];
  if (!def||def.slot!==slot||!weaponSlots(gun,attachments).includes(slot)) return false;
  if (slot==='muzzle'&&weapons[gun as WeaponId]?.caliber==='12x70') return def.family==='shotgun';
  return def.family==='shared'||def.family===gun;
}

const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
export function effectiveWeapon(id:WeaponId,attachments?:Attachments) {
  const base=weapons[id];
  let vertical=base.recoil*1000,horizontal=(base.horizontalRecoil??base.recoil)*1000,spread=base.spread*1000;
  let weight=items[id].w,capacity=base.capacity,zoom=1,ergonomics=base.ergonomics??100,aimMovement=1;
  let aimRaiseTime=ironSightTiming.aimRaiseTime,aimSettleTime=ironSightTiming.aimSettleTime;
  let suppressed=false,reload=base.reload,pelletSpreadScale=1;
  for (const slot of modSlots) {
    const part=attachments?.[slot];
    if (!part || !acceptsMod(id,slot,part.id,attachments)) continue;
    const def=definitions[part.id]!;
    vertical+=def.vertical??0;
    horizontal+=def.horizontal??0;
    spread+=def.spread??0;
    weight+=def.weight??items[part.id].w;
    capacity=def.capacity??capacity;
    zoom=def.zoom??zoom;
    ergonomics+=def.ergonomics??0;
    aimMovement+=def.aimMovement??0;
    aimRaiseTime+=def.raiseDelay??0;
    aimSettleTime=def.settleTime??aimSettleTime;
    suppressed=def.suppressed??suppressed;
    reload+=def.reloadSeconds??0;
    pelletSpreadScale*=def.pelletSpreadScale??1;
  }
  ergonomics=clamp(ergonomics,60,140);
  return {...base,recoil:clamp(vertical,5,100)/1000,horizontalRecoil:clamp(horizontal,5,100)/1000,
    spread:clamp(spread,3,120)/1000,weight,capacity,zoom,ergonomics,aimSpeed:ergonomics/100,aimMovement,
    aimRaiseTime:aimRaiseTime/(ergonomics/100),aimSettleTime,suppressed,reload,pelletSpreadScale};
}
export const gunAppearanceKey=(id:ItemId,attachments?:Attachments,finish?:string)=>
  [id,finish??'',...modSlots.map(slot=>attachments?.[slot]?.id??'')].join(':');

export const activeMagnification=(zoom:number,ads:number)=>1+ads*(zoom-1);
