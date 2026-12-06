import { charmMaxDurability, charmSacSlots, charmSacWear, inventorySizes, items, slots } from './data.ts';
import type { ItemId, MerchantId, WeaponId } from './data.ts';
import { armorDefinition, caliberMatches, isAmmo, legacyArmorEntry, normalizeAmmoId } from './ballistics-data.ts';
import { readAmmo, setAmmo, trimAmmo } from './ballistics.ts';
import { ammoRunStack, bindContents, compatible, characterKit, insert, isLoaded, kitEntries, quickGrids, settleLootMarks, stack } from './inventory.ts';
import type { Kit, Stack } from './inventory.ts';
import { canPlaceItem, footprint, gridOf, place, registerInventory } from './grid-inventory.ts';
import { readAppearance } from './appearance.ts';
import { constructionIssue, constructionSeconds, costIssue, facilityStashRows, finishConstruction, nextUpgrade, readFacilities, recipeById } from './hideout-facilities.ts';
import type { Construction, FacilityId, FacilityStates, ItemAmount } from './hideout-facilities.ts';
import { readTimeState } from './game-time.ts';
import type { TimeState } from './game-time.ts';
import { isInjuryMedicine, medicineStats } from './injury-data.ts';
import { capacityMedicine } from './health-medicine.ts';
import { readMerchantStock } from './merchant-stock.ts';
import type { MerchantStock } from './merchant-stock.ts';
import { fillWeather, readWeather } from './coastal-weather.ts';
import type { WeatherState } from './coastal-weather.ts';

export const SAVE_KEY = 'dead-frequency.profile';
import { acceptsMod, effectiveWeapon, modSlots } from './weapon-stats.ts';
import { isSkin, supportsSkin } from './skins.ts';
import { cityFinishByWeapon } from './skin-series.ts';
import type { CitySkinId } from './skin-series.ts';
import { isKeyItem, keyMaxUses } from './key-durability.ts';
import type { SkinId } from './skins.ts';
import { countRecoveryRelays, isRecoveryRelay, questStatus, readRecovery, readTutorial, recoveryOrder, recoveryRaid, recoveryRelays, recoveryRewardMail,
  tutorial, tutorialLoadout, tutorialRaid, tutorialRewardMail, tutorialSale } from './quests.ts';
import type { QuestId, QuestProgress, TutorialAction } from './quests.ts';
import { secureCaseUpgrade } from './secure-case.ts';
import type { SecureCaseCapacity } from './secure-case.ts';
import { planMailClaim, queueMail } from './mail.ts';
import type { MailDraft, MailMessage } from './mail.ts';
import { compensationRules, raidCompensationMail } from './raid-compensation.ts';
import { isGlutSac, sacLoot, wearSac } from './glut-sac.ts';
import type { RaidCompensationState } from './raid-compensation.ts';
import { newMarket, readMarket } from './market-index.ts';
import type { MarketState } from './market-index.ts';
import { discoverRaidMap, grantExperience, questExperience, readRecyclerProgress, settleRaidExperience } from './recycler-experience.ts';
import type { ExperienceSettlement, RaidExperienceReport, RecyclerProgress } from './recycler-experience.ts';
import type { MapId } from './raid-maps.ts';
import { addMerchantProgress, readMerchantLoyalty, refreshMerchantLoyalty } from './merchant-loyalty.ts';
import type { MerchantLoyalty, MerchantRepReward, MerchantTrade } from './merchant-loyalty.ts';

const VERSION = 31;
const splitCitySeriesVersion=29;
const legacyStashRows = [inventorySizes.stash[1],26,33,40,46,52] as const;
const version12StashBonusRows = [0,0,1,4,10,18] as const;
export type Settings = { volume:number; sensitivity:number; aimMode:'hold'|'toggle'; resolution:number; bob:boolean; subtitles:boolean };
type Stats = { raids:number; escapes:number; kills:number; earnings:number };
export type Profile = {
  version:number; credits:number; stashLevel:number; stash:Stack[]; overflow:Stack[]; kit:Kit; settings:Settings;
  stashBonusRows?:number;
  facilities:FacilityStates;
  stats:Stats; active:boolean;
  recycler:RecyclerProgress;
  activeExpedition?:string;
  time:TimeState;
  merchantStock:MerchantStock;
  merchantLoyalty:MerchantLoyalty;
  market:MarketState;
  weather:WeatherState;
  quests:QuestProgress;
  mailbox:MailMessage[];
  raidCompensation:RaidCompensationState;
  unlockedSkins:SkinId[];
  unrecognizedItems?:unknown[];
};
export type Result = {
  outcome:'escaped' | 'dead' | 'timeout' | 'abandoned'; exit?:string;
  elapsed:number; kills:number; searched:number; found:number; haul:number; lost:number; secured?:number;
  stationSearches?:readonly string[];
  experience?:RaidExperienceReport;
  experienceSettlement?:ExperienceSettlement;
};
export const defaults:Settings = {volume:.55, sensitivity:1, aimMode:'hold', resolution:1, bob:true, subtitles:true};

export function newProfile():Profile {
  const {stash,overflow,kit}=storageGrids();
  Object.assign(kit.gear,{secondary:stack('k9'),armor:stack('vest'),rig:stack('rigLight'),backpack:stack('packLegacy')});
  for (const entry of [stack('p12'),stack('ammo_1270_00buck',10),stack('ammo_919_rip',24),stack('bandage',2)]) insert(stash,entry);
  insert(kit.pockets![0],stack('ammo_919_rip',24));
  for (const index of [1,3]) insert(kit.pockets![index],stack('bandage'));
  const time=readTimeState();
  const weather=readWeather(undefined,time.worldTime);
  fillWeather(weather,time.worldTime);
  return {
    version:VERSION, credits:45000, stashLevel:0, active:false, unlockedSkins:[], facilities:readFacilities(undefined),
    time,weather,quests:{tutorial:'offer',recovery:'survey'},mailbox:[],raidCompensation:{consecutiveDeaths:0,availableAt:0},
    merchantStock:readMerchantStock(undefined,0),
    merchantLoyalty:readMerchantLoyalty(undefined,0),
    market:newMarket(time.playTime),
    recycler:readRecyclerProgress(undefined),
    stash,overflow,kit,
    settings:{...defaults}, stats:{raids:0,escapes:0,kills:0,earnings:0},
  };
}

function emptyKit(secureCapacity:SecureCaseCapacity=2):Kit {
  const kit=characterKit('player',secureCapacity);kit.appearance=readAppearance(undefined);
  return kit;
}
function storageGrids(rows:number=inventorySizes.stash[1],secureCapacity:SecureCaseCapacity=2) {
  const stash:Stack[]=[],overflow:Stack[]=[];
  registerInventory(stash,'stash').rows=rows;
  registerInventory(overflow,'overflow');
  return {stash,overflow,kit:emptyKit(secureCapacity)};
}

export const profileStashRows=(profile:Pick<Profile,'stashLevel'|'stashBonusRows'|'facilities'>)=>
  facilityStashRows(profile.facilities.stash.level,legacyStashRows[profile.stashLevel]+(profile.stashBonusRows??0));

function retainOverflow(overflow:Stack[],entry:Stack) {
  const grid=gridOf(overflow)!;
  grid.columns=Math.max(grid.columns,items[entry.id].width);
  let remaining=entry.qty;
  while (remaining>0) {
    const added=insert(overflow,{...entry, key:remaining===entry.qty ? entry.key : stack(entry.id).key,qty:remaining});
    remaining-=added;
    if (remaining) grid.rows+=Math.max(items[entry.id].height,items[entry.id].width);
  }
}

function storeOrOverflow(dest:Stack[],overflow:Stack[],entry:Stack) {
  const added=insert(dest,entry);
  if (added<entry.qty) retainOverflow(overflow,{...entry,qty:entry.qty-added,key:added ? stack(entry.id).key : entry.key});
}

const record = (value:unknown):Record<string,unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
  ? value as Record<string,unknown> : {};
const number = (value:unknown, fallback:number, min:number, max:number) => typeof value === 'number' && Number.isFinite(value)
  ? Math.min(max, Math.max(min,value)) : fallback;
const integer = (value:unknown, fallback:number, min=0, max=1_000_000_000) => Math.floor(number(value,fallback,min,max));

const savedItemId=(id:string)=>legacyArmorEntry(id)?.[0]??normalizeAmmoId(id);

function restoreEntry(value:unknown):Stack | null {
  const row = record(value);
  if (typeof row.id!=='string') return null;
  const normalized=savedItemId(row.id);
  if (!Object.hasOwn(items,normalized)) return null;
  const id=normalized as ItemId;
  const qty = integer(row.qty,1,0,10000);
  if (!qty) return null;
  const entry = stack(id,qty);
  if (typeof row.key==='string' && /^[a-z0-9_-]{1,80}$/i.test(row.key)) entry.key=row.key;
  if (row.found===true) entry.found=true;
  if (row.extracted===true) entry.extracted=true;
  if (typeof row.x==='number' && Number.isInteger(row.x)) entry.x=row.x;
  if (typeof row.y==='number' && Number.isInteger(row.y)) entry.y=row.y;
  if (row.rotation===90 && items[id].rotatable) entry.rotation=90;
  else if (row.rotation===0) entry.rotation=0;
  /* 无餍之囊吞下的东西：保留顺序与内容，最多四个槽；坐标属于外层格子，不能带进来。 */
  if (isGlutSac(id) && Array.isArray(row.sac)) {
    const swallowed=row.sac.slice(0,charmSacSlots)
      .map(value=>restoreEntry(value))
      .filter((item):item is Stack=>Boolean(item));
    for (const item of swallowed) {delete item.x;delete item.y;delete item.rotation;delete item.inventoryId;}
    if (swallowed.length) entry.sac=swallowed;
  }
  /* 钥匙的「耐久」就是剩余开锁次数：老存档没有这两个字段的按满耐久补上。
     已经磨到 0 的钥匙直接丢掉，不再占一格。 */
  if (isKeyItem(id)) {
    const factory=keyMaxUses[id]!;
    const maximum=integer(row.maxDurability,factory,0,factory);
    const current=integer(row.integrity,maximum,0,maximum);
    if (!current) return null;
    entry.maxDurability=maximum;
    entry.integrity=current;
  }
  if (isInjuryMedicine(id)) {
    const maximum=medicineStats(id).uses;
    const uses=integer(row.integrity,maximum,0,maximum);
    if (!uses) return null;
    entry.integrity=uses;
    entry.maxDurability=maximum;
  }
  const medical=capacityMedicine(id);
  if (medical) {
    const capacity=number(row.integrity,medical.capacity,0,medical.capacity);
    if (capacity<=0) return null;
    entry.integrity=capacity;
    entry.maxDurability=medical.capacity;
  }
  /* 异常饰品：耐久是剩余使用时长，允许多次存档间保留小数；归零的实例丢弃。 */
  if (items[id].kind==='charm') {
    const maximum=integer(row.maxDurability,charmMaxDurability,0,charmMaxDurability);
    const current=number(row.integrity,maximum,0,maximum);
    if (current<=0) return null;
    entry.maxDurability=maximum;
    entry.integrity=current;
  }
  return entry;
}

const legacyDurability:Partial<Record<ItemId,number>>={vest:65,plate:110,helmetLight:35,helmetHeavy:62};
const previousFactory:Partial<Record<ItemId,number>>={vest:50,plate:55,helmetLight:20,helmetHeavy:30};

export function decode(value:unknown):Profile {
  const row = record(value);
  const version=row.version;
  if (typeof version!=='number' || !Number.isInteger(version) || version<1 || version>VERSION) throw new Error('不支持的存档版本');
  if (!Array.isArray(row.stash) || !row.kit || !row.stats || !row.settings || typeof row.credits !== 'number') {
    throw new Error('缺少存档字段');
  }
  const rawKit = record(row.kit);
  const rawGear = record(rawKit.gear);
  const rawStats = record(row.stats);
  const config = record(row.settings);
  const stats = {raids:integer(rawStats.raids,0), escapes:integer(rawStats.escapes,0),
    kills:integer(rawStats.kills,0), earnings:integer(rawStats.earnings,0)};
  const level=row.stashLevel;
  const stashLevel=typeof level==='number' && Number.isInteger(level) && level>=0 && level<legacyStashRows.length ? level : 0;
  // Keep the rows already purchased under the previous capacity curve, including on later upgrades.
  const legacyRows=version12StashBonusRows[stashLevel]??0;
  const stashBonusRows=version===12 ? legacyRows : integer(row.stashBonusRows,0,0,legacyRows);
  const time=readTimeState(row.time);
  const {states:facilities}=finishConstruction(readFacilities(row.facilities,stashLevel),time.playTime);
  const secureCapacity=row.secureCapacity===4?4:2;
  const {stash,overflow,kit}=storageGrids(profileStashRows({stashLevel,stashBonusRows,facilities}),secureCapacity);
  if (version>=27) delete kit.gear.secure;
  const keys=new Set<string>();
  const unlockedSkins=new Set<SkinId>(Array.isArray(row.unlockedSkins)?row.unlockedSkins.filter(isSkin):[]);
  const unrecognizedItems:unknown[]=[];
  const readEntry=(raw:unknown,unlockSkin=true)=>{
    const value=record(raw);
    if (typeof value.id==='string'&&!Object.hasOwn(items,savedItemId(value.id)))
      unrecognizedItems.push(raw);
    const entry=restoreEntry(raw);
    const skin=entry&&items[entry.id].skin;
    if (unlockSkin&&isSkin(skin)) {unlockedSkins.add(skin);return null;}
    return entry;
  };
  const restore=(raw:unknown,unlockSkin=true)=>{
    const entry=readEntry(raw,unlockSkin);
    if (entry) {
      if (keys.has(entry.key)) entry.key=stack(entry.id).key;
      keys.add(entry.key);
      bindContents(entry);
      const contents=record(raw).contents;
      if (Array.isArray(contents)) contents.forEach((part,index)=>load(part,entry.contents?.[index] ?? overflow,unlockSkin));
      const saved=record(raw),protection=armorDefinition(entry.id);
      if (protection) {
        const prototype=typeof saved.id==='string'?legacyArmorEntry(saved.id):undefined;
        const oldFactory=prototype?.[1]??(version<7?legacyDurability[entry.id]:version<9?previousFactory[entry.id]:undefined)??protection.max;
        const maximum=version<7?oldFactory:number(saved.maxDurability,oldFactory,0,oldFactory);
        const current=number(saved.integrity,maximum,0,maximum);
        const ratio=protection.max/oldFactory;
        entry.maxDurability=maximum*ratio;
        entry.integrity=current*ratio;
      }
      if (entry.rounds!==undefined) {
        const mods=record(record(raw).attachments);
        for (const slot of modSlots) {
          const part=readEntry(mods[slot]);
          if (!part || items[part.id].kind!=='attachment' || keys.has(part.key)) continue;
          keys.add(part.key);
          if (part.qty!==1 || !acceptsMod(entry.id,slot,part.id,entry.attachments)) {retainOverflow(overflow,part);continue;}
          delete part.x;delete part.y;delete part.rotation;
          (entry.attachments??={})[slot]=part;
        }
        const {ammo,capacity}=effectiveWeapon(entry.id as WeaponId,entry.attachments);
        const count=integer(saved.rounds,entry.rounds,0,10000);
        const runs=version>=7&&Array.isArray(saved.loadedAmmo)?readAmmo(saved.loadedAmmo,ammo):count?[{id:ammo,count}]:[];
        if (version>=7&&Array.isArray(saved.loadedAmmo)) for (const rawRun of saved.loadedAmmo) {
          const run=record(rawRun);
          if (typeof run.id!=='string') continue;
          const id=normalizeAmmoId(run.id),qty=integer(run.count,0,0,10000);
          if (!qty||caliberMatches(ammo,id)) continue;
          const provenance=run.provenance==='found'||run.provenance==='extracted'?run.provenance:undefined;
          if (isAmmo(id)) retainOverflow(overflow,ammoRunStack({id,count:qty,provenance}));
          else unrecognizedItems.push({id:run.id,qty,
            ...(provenance==='found'?{found:true}:provenance==='extracted'?{extracted:true}:{})});
        }
        const {kept,excess}=trimAmmo(runs,capacity);
        setAmmo(entry,kept);
        for (const run of excess) retainOverflow(overflow,ammoRunStack(run));
        const preference=typeof saved.preferredAmmo==='string'?normalizeAmmoId(saved.preferredAmmo):'';
        if (caliberMatches(ammo,preference)) entry.preferredAmmo=preference;
        const savedFinish=record(raw).finish;
        const finish=version<splitCitySeriesVersion && savedFinish==='city'
          ? (cityFinishByWeapon as Partial<Record<WeaponId,CitySkinId>>)[entry.id as WeaponId] : savedFinish;
        if (typeof finish==='string' && /^[a-z0-9_-]{1,40}$/i.test(finish)) entry.finish=finish;
        if (version<11&&isSkin(finish)&&supportsSkin(finish,entry.id)) unlockedSkins.add(finish);
      }
    }
    return entry;
  };
  const load=(raw:unknown,dest:Stack[],unlockSkin=true)=>{
    if (!Array.isArray(raw)) return;
    const grid=gridOf(dest)!;
    const displaced:Stack[]=[], unstacked:Stack[]=[];
    for (const value of raw) {
      const entry=restore(value,unlockSkin);
      if (!entry) continue;
      const {x,y}=entry, rotation=entry.rotation ?? 0;
      const {maxStack}=items[entry.id];
      if (maxStack===1 && entry.qty>1) {
        for (let i=1;i<entry.qty;i++) {
          const extra=stack(entry.id,1,entry.found);
          if (entry.extracted) extra.extracted=true;
          extra.rotation=rotation;
          keys.add(extra.key);
          unstacked.push(extra);
        }
        entry.qty=1;
      }
      if (version>=3 && x!==undefined && y!==undefined && entry.qty<=maxStack &&
          (grid.type!=='overflow' || y<raw.length*6) ) {
        const rows=grid.rows;
        if (grid.type==='overflow') grid.rows=Math.max(rows,y+footprint(entry).height);
        if (canPlaceItem(grid,entry,x,y,rotation)) {
          place(grid,entry,{x,y,rotation}); dest.push(entry); continue;
        }
        grid.rows=rows;
      }
      if (row.version===1 || row.version===2) entry.rotation=0;
      displaced.push(entry);
    }
    for (const entry of [...displaced,...unstacked]) {
      if (dest===overflow) retainOverflow(overflow,entry);
      else storeOrOverflow(dest,overflow,entry);
    }
  };
  load(row.overflow,overflow);
  load(row.unrecognizedItems,overflow);
  load(row.stash,stash);
  kit.appearance=readAppearance(rawKit.appearance);
  for (const slot of slots) {
    const entry = restore(rawGear[slot]);
    if (!entry) continue;
    if (compatible(slot,entry) && entry.qty===1) {
      delete entry.x;delete entry.y;kit.gear[slot]=entry;
    } else storeOrOverflow(stash,overflow,entry);
  }
  if (version<4 && !kit.gear.backpack && (row.active!==true || (Array.isArray(rawKit.bag) && rawKit.bag.length)))
    kit.gear.backpack=stack('packLegacy');
  if (version<4) load(rawKit.bag,kit.bag);
  if (Array.isArray(rawKit.pockets)) rawKit.pockets.forEach((p,i)=>load(p,kit.pockets?.[i] ?? overflow));
  if (version<27) load(rawKit.secure,kit.secure??overflow);
  const bindings=record(rawKit.quick);
  for (const key of ['4','5','6','7']) {
    const id=bindings[key];
    if (typeof id==='string' && quickGrids(kit).flat().some(entry=>entry.key===id && items[entry.id].kind==='medical'))
      kit.quick![key]=id;
  }
  const mailbox:MailMessage[]=[];
  const mailIds=new Set<string>();
  if (Array.isArray(row.mailbox)) for (const raw of row.mailbox) {
    const {id,sender,title,body,credits:amount,attachments:contents,claimed}=record(raw);
    if (typeof id!=='string'||!id||mailIds.has(id)||typeof title!=='string'||!title) continue;
    const attachments:Stack[]=[];
    if (claimed!==true&&Array.isArray(contents)) for (const value of contents) {
      const item=restore(value,false);
      if (!item) continue;
      delete item.x;delete item.y;delete item.inventoryId;
      attachments.push(item);
    }
    const credits=integer(amount,0);
    if (claimed!==true&&!attachments.length&&!credits) continue;
    mailIds.add(id);
    mailbox.push({id,sender:typeof sender==='string'?sender:'系统',title,body:typeof body==='string'?body:'',
      credits,attachments,claimed:claimed===true});
  }
  const savedQuests=record(row.quests),previousTutorial=savedQuests.tutorial;
  const quests:QuestProgress={tutorial:readTutorial(previousTutorial),recovery:readRecovery(savedQuests.recovery)};
  if (previousTutorial==='reward') {
    quests.tutorial=mailbox.some(message=>message.id===tutorial.mailId)?'complete':'sell';
  }
  const ready=previousTutorial==='reward'?'tutorial':savedQuests.ready;
  if (ready==='tutorial'&&quests.tutorial==='sell') quests.ready=ready;
  if ((ready==='survey'||ready==='records')&&quests.tutorial==='complete'&&quests.recovery===ready) {
    quests.ready=ready;
  }
  const savedCompensation=record(row.raidCompensation);
  const raidCompensation={
    consecutiveDeaths:integer(savedCompensation.consecutiveDeaths,0,0,compensationRules.consecutiveDeaths),
    availableAt:number(savedCompensation.availableAt,0,0,time.playTime+compensationRules.cooldownSeconds),
  };
  const weather=readWeather(row.weather,time.worldTime);
  fillWeather(weather,time.worldTime);
  if (version<splitCitySeriesVersion && unlockedSkins.has('city'))
    for (const variant of Object.values(cityFinishByWeapon)) unlockedSkins.add(variant);
  const recycler=readRecyclerProgress(row.recycler);
  return {
    version:VERSION, credits:integer(row.credits,0), stashLevel,facilities,stash,overflow,kit,stats,active:row.active === true,
    time,weather,merchantStock:readMerchantStock(row.merchantStock,time.playTime),market:readMarket(row.market,time.playTime),
    merchantLoyalty:readMerchantLoyalty(row.merchantLoyalty,recycler.totalExp),
    quests,mailbox,raidCompensation,recycler,
    ...(row.active===true&&typeof row.activeExpedition==='string'&&/^\d{1,10}(?:-\d{1,10}){3}$/.test(row.activeExpedition)
      ? {activeExpedition:row.activeExpedition}:{}),
    ...(stashBonusRows?{stashBonusRows}:{}),
    unlockedSkins:[...unlockedSkins],
    ...(unrecognizedItems.length?{unrecognizedItems}:{}),
    settings:{volume:number(config.volume, defaults.volume,0,1), sensitivity:number(config.sensitivity,1,.25,2.5),
      aimMode:config.aimMode==='toggle' ? 'toggle' : defaults.aimMode,
      resolution:config.resolution === 2 ? 2 : 1, bob:config.bob !== false, subtitles:config.subtitles !== false},
  };
}

function inventoryState(data:unknown) {
  const profile=record(data),kit=record(profile.kit),stashFacility=record(record(profile.facilities).stash);
  return JSON.stringify([profile.version,profile.stashLevel,profile.stashBonusRows,stashFacility.level,profile.stash,profile.overflow,
    kit.gear,kit.pockets,profile.active]);
}

function withoutMaterials(stash:Stack[],materials:readonly ItemAmount[],accepts?:(entry:Stack)=>boolean) {
  const outstanding=new Map(materials);
  return stash.flatMap(entry=>{
    if (isLoaded(entry)||accepts&&!accepts(entry)) return [entry];
    const count=Math.min(entry.qty,outstanding.get(entry.id)??0);
    if (!count) return [entry];
    outstanding.set(entry.id,(outstanding.get(entry.id)??0)-count);
    return count===entry.qty?[]:[{...entry,qty:entry.qty-count}];
  });
}

export class Saves {
  profile:Profile;
  message = '';
  private protectedVersion = false;
  private storage?:Pick<Storage,'getItem'|'setItem'>;
  private storedSave:string|null=null;
  private inventoryState='';
  private revision=0;

  get inventoryRevision() { return this.revision; }

  constructor(storage?:Pick<Storage,'getItem'|'setItem'>) {
    this.profile = newProfile();
    try {
      this.storage = storage ?? localStorage;
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) {
        if (!storage) this.write();
        return;
      }
      const data:unknown = JSON.parse(raw);
      this.storedSave=raw;
      const version = record(data).version;
      if (typeof version === 'number' && version > VERSION) {
        this.protectedVersion = true;
        this.message = '检测到较新版本的存档。本次进度仅保留到关闭页面，原存档可在设置中重置。';
        return;
      }
      this.profile = decode(data);
      if (this.profile.active) {
        this.profile.active = false;
        delete this.profile.activeExpedition;
        this.profile.raidCompensation.consecutiveDeaths=0;
        this.message = '上次行动中断，安全箱和箱内物资已带回。';
        this.write();
      } else if (version !== VERSION || JSON.stringify(this.profile)!==JSON.stringify(data)) {
        this.write();
      }
    } catch {
      this.message = '存档无法读取，已开启新的档案。';
      try {
        if (!this.storage) throw new Error('Storage unavailable');
        const raw = this.storage.getItem(SAVE_KEY);
        if (raw) this.storage.setItem(SAVE_KEY + '.recovery',raw);
      } catch {
        this.message = '本地存储不可用，进度仅保留在本次页面。';
      }
    } finally {
      this.inventoryState=inventoryState(this.profile);
    }
  }

  storedInventoryMatches() {
    if (this.protectedVersion||!this.storage) return false;
    try {
      const raw=this.storage.getItem(SAVE_KEY);
      if (raw===this.storedSave) return true;
      return Boolean(raw&&this.storedSave&&inventoryState(JSON.parse(raw))===inventoryState(JSON.parse(this.storedSave)));
    } catch {return false;}
  }

  checkpointTime() {
    if (this.protectedVersion || !this.storage) return;
    try {
      if (this.storage.getItem(SAVE_KEY) === this.storedSave) this.write();
    } catch {
      // A time checkpoint is best-effort, including while the page is closing.
    }
  }

  writeMerchantPurchase(trades:readonly MerchantTrade[]=[]) {
    return this.writeMerchantTrades(trades,'存档已变动或暂不可用，请重新载入后购买。');
  }

  private writeMerchantTrades(trades:readonly MerchantTrade[],message:string) {
    const previous=this.profile.merchantLoyalty;
    for (const {vendorId,price} of trades) {
      this.profile.merchantLoyalty=addMerchantProgress(this.profile.merchantLoyalty,vendorId,'turnover',price);
    }
    if (this.writeIfCurrent(message)) return true;
    this.profile.merchantLoyalty=previous;
    return false;
  }

  commitMerchantSale(item:Stack,amount:number,vendorId?:MerchantId) {
    const {stash,stats,quests}=this.profile,position=stash.indexOf(item);
    if (position<0) return false;
    const ready=quests.ready;
    stash.splice(position,1);
    this.profile.credits+=amount;
    stats.earnings+=amount;
    tutorialSale(quests,item);
    const trades=vendorId?[{vendorId,price:amount}]:[];
    if (this.writeMerchantTrades(trades,'存档已变动或暂不可用，请重新载入后出售。')) return true;
    stash.splice(position,0,item);
    this.profile.credits-=amount;
    stats.earnings-=amount;
    if (ready===undefined) delete quests.ready;
    else quests.ready=ready;
    return false;
  }

  private writeIfCurrent(message:string) {
    try {
      if (!this.protectedVersion&&this.storage&&this.storage.getItem(SAVE_KEY)===this.storedSave) return this.write();
    } catch {
      // The save must still match before committing a one-time transaction.
    }
    this.message=message;
    return false;
  }

  write() {
    if (this.protectedVersion) return true;
    const previous=this.profile.merchantLoyalty;
    try {
      if (!this.storage) throw new Error('Storage unavailable');
      this.profile.merchantLoyalty=refreshMerchantLoyalty(previous,this.profile.recycler.totalExp);
      const raw=JSON.stringify(this.profile);
      this.storage.setItem(SAVE_KEY,raw);
      this.storedSave=raw;
      const inventory=inventoryState(this.profile);
      if (inventory!==this.inventoryState) {
        this.inventoryState=inventory;
        this.revision++;
      }
      return true;
    } catch {
      this.profile.merchantLoyalty=previous;
      this.message = '本地存储写入失败，当前进度可能在关闭页面后丢失。';
      return false;
    }
  }

  private commitFacilities(facilities:FacilityStates,newStash?:Stack[],cost=0) {
    const profile=this.profile;
    try {
      if (this.protectedVersion||!this.storage||this.storage.getItem(SAVE_KEY)!==this.storedSave)
        return '存档已变动或暂不可用，请重新载入';
    } catch {return '本地存储不可用，暂时无法操作';}
    const {stash,facilities:before,credits}=profile;
    const grid=gridOf(stash)!;
    const entries=newStash?stash.slice():undefined,rows=grid.rows;
    if (newStash) stash.splice(0,stash.length,...newStash);
    profile.credits-=cost;
    profile.facilities=facilities;
    grid.rows=profileStashRows(profile);
    if (this.write()) return;
    if (entries) stash.splice(0,stash.length,...entries);
    profile.credits=credits;
    profile.facilities=before;
    grid.rows=rows;
    return '存档写入失败，已撤销本次变更';
  }

  buildFacility(id:FacilityId) {
    const {facilities,stash,credits,time,active}=this.profile;
    if (active) return '请在藏身处施工';
    const issue=constructionIssue(facilities,id);
    if (issue) return issue;
    const state=facilities[id],upgrade=nextUpgrade(state,id)!;
    const missing=costIssue(stash,credits,upgrade.credits,upgrade.materials,upgrade.tools);
    if (missing) return missing;
    const target=(state.level+1) as Construction['target'];
    const construction={target,doneAt:time.playTime+constructionSeconds[target]};
    return this.commitFacilities({...facilities,[id]:{...state,construction}},withoutMaterials(stash,upgrade.materials),upgrade.credits);
  }

  advanceFacilities() {
    const {facilities,time}=this.profile;
    const {states,completed}=finishConstruction(facilities,time.playTime);
    if (completed.length&&!this.commitFacilities(states)) return completed;
    return [];
  }

  startProduction(recipeId:string) {
    const {facilities,stash,credits,time,active}=this.profile;
    if (active) return '请在藏身处安排生产';
    const recipe=recipeById.get(recipeId);
    if (!recipe) return '配方不存在';
    const id=recipe.facility,state=facilities[id];
    if (state.production) return '生产槽已占用';
    if (state.level<recipe.level) return `需要设施 Lv.${recipe.level}`;
    const issue=costIssue(stash,credits,recipe.credits,recipe.materials,recipe.tools);
    if (issue) return issue;
    const production={recipeId,doneAt:time.playTime+recipe.seconds,outputs:recipe.outputs};
    return this.commitFacilities({...facilities,[id]:{...state,production}},withoutMaterials(stash,recipe.materials),recipe.credits);
  }

  collectProduction(id:FacilityId) {
    const {facilities,stash,time,active}=this.profile;
    if (active) return '请在藏身处领取';
    const {production,...state}=facilities[id];
    if (!production || production.doneAt>time.playTime) return '生产尚未完成';
    const forecast=stash.map(entry=>items[entry.id].maxStack>1?{...entry}:entry);
    registerInventory(forecast,'stash').rows=profileStashRows(this.profile);
    for (const [item,qty] of production.outputs) {
      if (insert(forecast,stack(item,qty))!==qty) return '仓库空间不足，产物仍可领取';
    }
    return this.commitFacilities({...facilities,[id]:state},forecast);
  }

  tutorialAction(action:TutorialAction) {
    const {quests,kit,active}=this.profile;
    if (active) return '请在藏身处处理任务';
    const before=quests.tutorial;
    if (action==='accept'&&before==='offer') quests.tutorial='prepare';
    else if (action==='prepare'&&before==='prepare') {
      const {firearm,medical}=tutorialLoadout(kit);
      if (!firearm||!medical) return '请装备一把已装弹的枪，并在口袋或弹挂放入治疗品';
      quests.tutorial='search';
    } else return '当前阶段无法执行此操作';
    if (this.writeIfCurrent('存档已变动或暂不可用，请重新载入后继续任务。')) return;
    quests.tutorial=before;
    return this.message;
  }

  completeQuest(id:QuestId) {
    const {quests,stash,active,recycler}=this.profile;
    if (active||questStatus(quests,id,countRecoveryRelays(stash))!=='ready') return '当前任务无法完成';

    const previousStash=id==='relays'?stash.slice():undefined;
    if (previousStash) stash.splice(0,stash.length,...withoutMaterials(stash,[['relay',recoveryRelays]],isRecoveryRelay));
    const next:QuestProgress={tutorial:quests.tutorial,recovery:quests.recovery};
    if (id==='tutorial') next.tutorial='complete';
    else next.recovery=recoveryOrder[recoveryOrder.indexOf(id)+1]??'complete';
    this.profile.quests=next;
    const previousExperience=recycler.totalExp;
    grantExperience(recycler,questExperience[id]);
    const {merchantRep,...mail}=id==='tutorial'?tutorialRewardMail():recoveryRewardMail(id);
    const error=this.deliverMail(mail,merchantRep);
    if (!error) return;
    if (previousStash) stash.splice(0,stash.length,...previousStash);
    this.profile.quests=quests;
    recycler.totalExp=previousExperience;
    return error;
  }

  deliverMail(draft:MailDraft,reward?:MerchantRepReward) {
    const {mailbox}=this.profile;
    if (!queueMail(mailbox,draft)) return '邮件已寄送或没有可发放的附件';
    const previous=this.profile.merchantLoyalty;
    if (reward) this.profile.merchantLoyalty=addMerchantProgress(previous,reward.vendorId,'rep',reward.rep);
    if (this.writeIfCurrent('存档已变动或暂不可用，请重新载入后继续。')) return;
    this.profile.merchantLoyalty=previous;
    mailbox.shift();
    return this.message;
  }

  claimMail(id:string) {
    const {mailbox,stash,credits,active}=this.profile;
    if (active) return '请在藏身处领取邮件';
    const index=mailbox.findIndex(message=>message.id===id);
    const message=mailbox[index];
    if (!message||message.claimed) return '这封邮件没有可领取的附件';
    const forecast=planMailClaim(stash,message.attachments);
    if (!forecast) return '仓库空间不足，附件仍保留在邮件中';

    const previous=stash.slice();
    stash.splice(0,stash.length,...forecast);
    this.profile.credits+=message.credits;
    mailbox[index]={...message,attachments:[],claimed:true};
    if (this.writeIfCurrent('存档已变动或暂不可用，请重新载入后领取。')) return;
    stash.splice(0,stash.length,...previous);
    this.profile.credits=credits;
    mailbox[index]=message;
    return this.message;
  }

  reset() {
    this.protectedVersion = false;
    this.profile = newProfile();
    this.message = '';
    this.write();
  }

  deploy(expedition?:{id:string;map:MapId}):Kit {
    const kit = this.profile.kit;
    settleLootMarks(kitEntries(kit));
    this.profile.kit = emptyKit();
    this.profile.kit.appearance=readAppearance(kit.appearance);
    this.copySecure(kit);
    this.profile.active = true;
    if (expedition) {
      this.profile.activeExpedition=expedition.id;
      discoverRaidMap(this.profile.recycler,expedition.map,'visit');
    }
    this.profile.stats.raids++;
    this.write();
    return kit;
  }

  private copySecure(kit:Kit) {
    const stored=structuredClone(kit.gear.secure);
    if (stored) settleLootMarks([stored]);
    const gear=this.profile.kit.gear;
    if (JSON.stringify(gear.secure)===JSON.stringify(stored)) return false;
    if (stored) {
      bindContents(stored);
      gear.secure=stored;
    } else delete gear.secure;
    return true;
  }

  checkpointSecure(kit:Kit) {
    if (this.profile.active && this.copySecure(kit)) return this.write();
    return true;
  }

  finish(result:Result, kit:Kit) {
    const profile = this.profile;
    if (!profile.active||profile.activeExpedition!==result.experience?.id) return false;
    profile.quests.tutorial=tutorialRaid(profile.quests.tutorial,result,kit);
    const ready=recoveryRaid(profile.quests,result,kit);
    if (ready) profile.quests.ready=ready;
    profile.active = false;
    delete profile.activeExpedition;
    if (result.experience) result.experienceSettlement=settleRaidExperience(profile.recycler,result.experience,result.outcome);
    profile.stats.kills += result.kills;
    const sacLoot=this.settleSac(kit,result.outcome==='escaped');
    if (result.outcome === 'escaped') {
      profile.stats.escapes++;
      settleLootMarks(kitEntries(kit),true);
      profile.kit = kit;
      this.deliverSacLoot(sacLoot);
    } else {
      this.copySecure(kit);
      /* 饰品不跟随普通掉落：死亡也留在装备位，只承受已经发生的磨损。 */
      const charm=kit.gear.charm;
      if (charm) profile.kit.gear.charm=charm;
      else delete profile.kit.gear.charm;
    }
    const compensated=this.recordRaidCompensation(result.outcome);
    this.write();
    return compensated;
  }

  /* 无餍之囊：每个终局扣 10 点耐久；成功撤离把内容交给仓库，放不下就寄邮件。
     死亡时内容直接丢失，不经过安全箱；耐久耗尽则把囊一起销毁。 */
  private settleSac(kit:Kit,keep:boolean) {
    const loot:Stack[]=[];
    for (const sac of [...kitEntries(kit)]) {
      if (!isGlutSac(sac.id)) continue;
      const contents=sacLoot(sac);
      if (keep) loot.push(...contents);
      wearSac(sac,charmSacWear);
      if (sac.integrity===0) this.removeFromKit(kit,sac);
    }
    return loot;
  }

  private removeFromKit(kit:Kit,entry:Stack) {
    for (const slot of slots) if (kit.gear[slot]===entry) {delete kit.gear[slot];return;}
    const grids=[...(kit.pockets??[]),...(kit.secure?[kit.secure]:[]),
      ...(kit.gear.rig?.contents??[]),...(kit.gear.backpack?.contents??[])];
    for (const grid of grids) {
      const index=grid.indexOf(entry);
      if (index>=0) {grid.splice(index,1);return;}
    }
  }

  private deliverSacLoot(loot:Stack[]) {
    if (!loot.length) return;
    const {stash,mailbox,time}=this.profile,spilled:Stack[]=[];
    for (const entry of loot) {
      if (entry.found) {entry.found=false;entry.extracted=true;}
      const total=entry.qty,added=insert(stash,entry);
      if (added>=total) continue;
      const rest={...entry,key:stack(entry.id).key,qty:total-added};
      delete rest.x;delete rest.y;delete rest.rotation;delete rest.inventoryId;
      spilled.push(rest);
    }
    if (!spilled.length) return;
    queueMail(mailbox,{
      id:`sac-${Math.round(time.playTime)}-${mailbox.length}`,
      sender:'无餍之囊',
      title:'无餍之囊 · 溢出的东西',
      body:'它吃下去的东西仓库放不下，剩下的先寄存在这里。记得腾出位置再领取。',
      credits:0,
      attachments:spilled,
    });
  }

  private recordRaidCompensation(outcome:Result['outcome']) {
    const {raidCompensation:state,time,stats,mailbox}=this.profile;
    const {consecutiveDeaths:threshold,cooldownSeconds}=compensationRules;
    state.consecutiveDeaths=outcome==='dead'?Math.min(threshold,state.consecutiveDeaths+1):0;
    if (state.consecutiveDeaths<threshold||time.playTime<state.availableAt) return false;
    if (!queueMail(mailbox,raidCompensationMail(stats.raids))) return false;
    state.consecutiveDeaths=0;
    state.availableAt=time.playTime+cooldownSeconds;
    return true;
  }
}

export function needsRelief(profile:Profile) {
  return profile.credits<items.k9.price && ![...kitEntries(profile.kit),...profile.stash,...profile.overflow]
    .some(entry=>items[entry.id].kind==='weapon');
}

export function brickPurchaseBlock(profile:Profile) {
  if (profile.quests.tutorial!=='complete'||profile.quests.recovery!=='complete') return '任务未完成';
  const {id}=secureCaseUpgrade;
  if (profile.kit.gear.secure?.id===id||profile.stash.some(item=>item.id===id)||profile.overflow.some(item=>item.id===id))
    return '已拥有';
}

/* 仓库满时，只有「能并进已有堆」的物资还放得下。
   买入走这条判断；撤离带回不拦，允许溢出后再让玩家自己清理。 */
export function stashHasRoom(profile:Profile,id:ItemId,qty=1) {
  const forecast=profile.stash.map(entry=>({...entry}));
  registerInventory(forecast,'stash').rows=profileStashRows(profile);
  return insert(forecast,stack(id,qty))===qty;
}

export function supplyRelief(profile:Profile) {
  if (!needsRelief(profile)) return false;
  profile.kit.gear.secondary = stack('k9');
  storeOrOverflow(profile.stash,profile.overflow,stack('ammo_919_rip',18));
  storeOrOverflow(profile.stash,profile.overflow,stack('bandage'));
  return true;
}
