import { items, lootTables } from './data.ts';
import { charmEyeHalfArc, charmEyeKeep, charmEyeSight, charmLungSeconds, charmTailLock, charmTailRegen, charmTailThreshold, charmTongueSeconds } from './data.ts';
import { charmRule, eyeWearPerSecond, healScale, searchTimeScale } from './charms.ts';
import type { RaidClock } from './game-time.ts';
import { daylightAt } from './daylight.ts';
import type { EnemyKind, ItemId, LootKind, WeaponId } from './data.ts';
import { RaidExperience } from './recycler-experience.ts';
import { isStudioItem } from './studio-placement.ts';
import { isGlbItem } from './item-glb-ids.ts';
import { isBatchedProp } from './props.ts';
import { humanHealth, isAmmo } from './ballistics-data.ts';
import type { Exit, Point } from './sector.ts';
import { buildingAt } from './sector.ts';
import { dutyRecordId } from './quests.ts';
import { raidMaps } from './raid-maps.ts';
import type { RaidMap } from './raid-maps.ts';
import { MarketExtraction } from './market-extraction.ts';
import { marketExits } from './supermarket.ts';
import type { MarketExit, MarketExitId } from './supermarket.ts';
import type { RoomDoor } from './room-doors.ts';
import type { BallisticResult } from './ballistics.ts';
import { CombatLog, PlayerDamageReview } from './combat-log.ts';
import type { DamageSource } from './combat-log.ts';
import type { AmmoWheel } from './combat.ts';
import { armorImpact, loadedAmmo } from './ballistics.ts';
import { Collision, Navigator } from './collision.ts';
import { Player } from './player.ts';
import { injuryLabels, medicineStats } from './injury-data.ts';
import type { InjuryMedicineId } from './injury-data.ts';
import type { InjuryReading } from './injuries.ts';
import { healthMedicines, isHealthMedicine, isTreatmentMedicine, recoveryDose } from './health-medicine.ts';
import type { HealthMedicineId, TreatmentMedicineId } from './health-medicine.ts';
import { manualMedicineKeys, medicineWheelHold, medicineWheelRadius, medicineWheelSelection, quickMedicineGroups } from './quick-medicine.ts';
import type { QuickMedicineChoice, QuickMedicineWheel } from './quick-medicine.ts';
import { Enemies } from './enemies.ts';
import type { DirectorDebug, LegendRole } from './director.ts';
import { Combat } from './combat.ts';
import { carriedContainerGrids, carriedGrids, defaultHearing, hearingFor, isLoaded, isPortableContainer, kitEntries, packItem, pruneQuick, quickGrids, remove, rollLoot, stack, takeValue, transfer, transferAcross } from './inventory.ts';
import type { Kit, Stack } from './inventory.ts';
import type { Settings, Result } from './save.ts';
import type { Input } from './input.ts';
import type { View } from './view.ts';
import type { Audio } from './audio.ts';
import { Box3, Vector3 } from 'three';
import type { Group, LineSegments } from 'three';
import { knifeName } from './melee.ts';
import { activeMagnification } from './weapon-stats.ts';
import { containerType, gridOf, registerInventory } from './grid-inventory.ts';
import { LootSearch, opening, WIRE_SECONDS } from './loot-search.ts';
import { keyUsesLeft, keyUsesMax } from './key-durability.ts';
import { rivalPois, rivalSpawns } from './rivals.ts';
import { anomalyRemains } from './echo-rules.ts';
import { coastalAvailableExitIds, coastalLooseLoot, coastalTransfers } from './coastal-layout.ts';
import { coastalWeather as weatherPresets } from './coastal-weather.ts';
import type { WeatherSegment } from './coastal-weather.ts';
import type { shootingRangeMap } from './shooting-range.ts';
import type { AdsMotionPreview } from './ads-motion.ts';
import { ThrowableController } from './throwables/controller.ts';
import { ThrowableWorld } from './throwables/world.ts';
import type { ThrowableActor } from './throwables/world.ts';
import { isThrowable } from './throwables/definitions.ts';
import { throwOrigin } from './throwables/physics.ts';

export type Cache = Point & {
  key:string; name:string; kind:LootKind; h:number; y?:number; entries:Stack[]; searched:boolean; model?:Group;
  stationBuilding?:string;
  outline?:LineSegments; character?:Kit; lootSearch?:LootSearch; cracked?:boolean;
  layers?:{title:string;entries:Stack[]}[]; pose?: (time:number,charged:boolean)=>void;
};
export const cacheGrids=(cache:Cache)=>[cache.entries,...(cache.layers?.map(layer=>layer.entries)??[])];
type Search = {cache:Cache; remaining:number; duration:number; origin:Point; mode:'open'|'wire'};
/* 投放式破解：接线后机器自己响 20 秒，和玩家在哪、看哪都没关系。
   破解期间持续向敌人广播高噪音，这就是它全部的代价——箱子本身没人会来抢。 */
type Breaking = {cache:Cache; remaining:number; duration:number; tick:number; stage:number; noise:number};
const registerLoot={count:[1,1],pool:[['life02',5],['life06',4],['elec03',2]]} satisfies typeof lootTables.file;
type TreatmentTimer={entry:Stack;remaining:number;duration:number};
type HealthTreatment=TreatmentTimer & {kind:'health';id:HealthMedicineId;preparing:boolean;capacity:number;scale?:number};
type InjuryTreatment=TreatmentTimer & {kind:'injury';id:InjuryMedicineId};
const quickMedicalKits=['medkit','medkit_blue','medkit_purple'] as const;
const medicalTimerTolerance=1e-8;
export type HudData = {
  ammoWheel?:AmmoWheel;
  medicalWheel?:QuickMedicineWheel;
  quickMedicine?:QuickMedicineChoice;
  hp:number; stamina:number; staminaMax:number; time:number; weapon:string; rounds:number; reserve:number; ammo:string;
  hpMax:number; injuries:InjuryReading[];
  treatment?:{name:string; remaining:number; duration:number; phase?:'startup'|'recovery'};
  knife:boolean;
  armor:number; area:string; heading:number; extraction:number; exit:string; prompt:string; progress:number;
  crack:string; crackUrgent:boolean;
  charm:string; charmUrgent:boolean;
  marks:{x:number;y:number;edge:boolean}[];
  damage:number; hit:number; headshot:boolean; ads:number; aimSettle:number; aiming:boolean; moving:number; caption:string;
  cross:{inner:number;arm:number;x:number;y:number;hot:number};
};
type RaidEvents = {
  finish:(result:Result)=>void; inventory:(cache?:Cache)=>void; map:()=>void; notice:(text:string)=>void;
  inventoryChanged?:()=>void;
  capacityChanged?:(entry:Stack)=>void;
};

export class Raid {
  readonly player:Player;
  readonly combat:Combat;
  readonly enemies:Enemies;
  readonly experience?:RaidExperience;
  private readonly throwableController:ThrowableController;
  private readonly throwableWorld:ThrowableWorld;
  readonly caches:Cache[];
  readonly start: RaidMap['starts'][number];
  readonly market?:MarketExtraction;
  readonly availableExits:readonly Exit[];
  private readonly nav:Navigator;
  private control?:MarketExit;
  private controlJob?:{site:MarketExit;origin:Point;left:number};
  private passableGates=new Set<MarketExitId>();
  private readonly collision:Collision;
  private get elapsed() { return this.clock.elapsed; }
  private kills=0;
  private searched=0;
  private readonly stationSearches=new Set<string>();
  private seq=0;
  private running=true;
  private target?:Cache;
  private doorTarget?:RoomDoor;
  private exit?:Exit;
  private transfer?:typeof coastalTransfers[number];
  private extracting=0;
  private activeExit?:Exit;
  private search?:Search;
  private cracks:Breaking[]=[];
  private looting?:Cache;
  private searchNoise=0;
  private captionText='';
  private captionTime=0;
  private treatment?:HealthTreatment|InjuryTreatment;
  private medicalDefault?:TreatmentMedicineId;
  private medicalHold?:{elapsed:number;long:boolean;x:number;y:number};
  private medicalWheel?:QuickMedicineWheel;
  private alertStage=0;
  private damageLabel='';
  readonly combatLog?:CombatLog;
  readonly damageReview=new PlayerDamageReview();
  private simulationTime=0;
  private aimLatched=false;
  private lightTime=-1;
  private weatherSegment?:WeatherSegment;
  /* 异常饰品的运行期状态：主动/触发型的冷却，以及上一帧血量（用于低血触发） */
  private charmCooldown=0;
  private charmHp?:number;
  /* 不眠之眼的标记：敌人 id → 过期时刻（秒）。离开视野后再保留 2 秒。 */
  private charmMarks=new Map<string,number>();
  private readonly markProj=new Vector3();

  constructor(private view:View, private audio:Audio, private input:Input, kit:Kit, private settings:Settings, private readonly clock:RaidClock,
    private events:RaidEvents,readonly map:RaidMap|typeof shootingRangeMap=raidMaps.sector07,weather?:WeatherSegment,directorDebug?:DirectorDebug,
    worldTime=12*3600,throwableDebug=false,combatDebug=false,trainingBenefits={stamina:0,carry:0},recoveryRecord=false,
    experience?:RaidExperience) {
    if (map.id!=='range') this.experience=experience??new RaidExperience();
    this.start=map.starts[Math.floor(Math.random()*map.starts.length)];
    this.player=new Player(this.start,kit,trainingBenefits);
    const bound=quickGrids(kit).flat().find(entry=>entry.key===kit.quick?.['5']);
    if (bound&&isTreatmentMedicine(bound.id)) this.medicalDefault=bound.id;
    this.view.setArmAppearance(kit.appearance);
    if (combatDebug) this.combatLog=new CombatLog(()=>this.simulationTime);
    this.market=map.id==='supermarket' ? new MarketExtraction() : undefined;
    const coast=map.id==='coastal_highway';
    const eligible=coast ? coastalAvailableExitIds(this.start.id) : undefined;
    this.availableExits=eligible ? map.exits.filter(site=>eligible.some(id=>id===site.id)) : map.exits;
    this.collision=new Collision(view.solids,map.id==='sector07' ? undefined : map.nav);
    this.nav=new Navigator(this.collision,map.nav);
    const recordSite=map.id==='sector07'&&recoveryRecord
      ? map.containers.find(site=>site.kind==='file'&&(site.y??0)<1&&buildingAt(site.x,site.z)?.id==='security')
      : undefined;
    this.caches=map.containers.map((site,index) => {
      const key='c'+this.seq++;
      const table=site.lootTable ?? ('register' in site && site.register ? registerLoot : undefined);
      const stationBuilding=map.id==='sector07'?buildingAt(site.x,site.z)?.id:undefined;
      const guaranteed:readonly ItemId[]|undefined=site===recordSite?[dutyRecordId,...(site.guaranteed??[])]:site.guaranteed;
      return {...site,name:site===recordSite?'值班档案柜':site.name,key,stationBuilding,
        entries:rollLoot(site.kind,Math.random,key,table,guaranteed),searched:false,outline:this.view.cacheOutlines[index]};
    });
    /* 受雇回收员只出现在主图：他们在玩家没用的入口进场，专挑高资容器跑。 */
    const rivals=map.id==='sector07' ? rivalSpawns(this.start,undefined,undefined,Math.random,
      point=>!this.collision.blocked(point.x,point.z,.5)) : [];
    const pois=map.id==='sector07' ? rivalPois(map.containers) : [];
    this.enemies=new Enemies(view,this.collision,this.nav,audio,
      (kind,x,z,kit,legend,credited) => this.death(kind,x,z,kit,legend,credited),
      (damage,label,region,ballistic,source) => this.hurt(damage,label,region,ballistic,source),
      (message,origin) => this.caption(message,origin),map.enemySites,
      rivals,pois,1,
      map.id==='sector07'?{start:this.start,debug:directorDebug}:undefined,
      this.combatLog,
    );
    this.combat=new Combat(this.player,view,this.collision,this.enemies,audio,events.notice);
    this.throwableController=new ThrowableController(kit,events.notice);
    this.throwableWorld=new ThrowableWorld(view.dynamic,this.collision,id=>view.assets.prop(id),()=>this.throwableActors(),(kind,origin)=>{
      this.audio.throwableCue(kind,origin);
      this.enemies.alert(origin.x,origin.z,kind==='blast'?32:kind==='flash'?13:6,this.elapsed);
    },throwableDebug);
    this.enemies.sightObstruction=(...args)=>this.throwableWorld.blocksSight(...args);
    if (coast) for (const site of coastalLooseLoot) {
      const cache=this.spawnCache('drop','散落物资',site.x,site.z,[stack(site.id,site.qty,true)],true,site.y??0);
      this.syncDropModels(cache);
    }
    this.audio.setHearing(hearingFor(kit));
    if (weather) this.setWeather(weather);
    this.setWorldTime(worldTime);
    this.render();
  }

  get weather() {return this.weatherSegment?.type;}
  private get rain() {return this.weatherSegment?.type==='rain'?this.weatherSegment.intensity:0;}

  setWeather(segment:WeatherSegment) {
    if (this.training||this.weatherSegment===segment) return false;
    this.weatherSegment=segment;
    this.enemies.setWeatherVision(this.market?1:weatherPresets[segment.type].vision);
    this.view.setWeather(segment.type,segment.intensity);
    return true;
  }

  setWorldTime(seconds:number) {
    if (this.training || this.lightTime===seconds) return;
    this.lightTime=seconds;
    const light=daylightAt(seconds);
    this.enemies.setDaylight(light.sight,light.fireRange);
    this.view.setDaylight(light);
  }

  get exitReports() {
    return this.market ? marketExits.map(site=>({
      id:site.id,name:site.name,status:this.market!.state(site.id,this.elapsed),text:this.market!.label(site.id,this.elapsed),
    })) : [];
  }

  get training() {return this.map.id==='range';}

  private get aiming() {
    return !this.treatment && !this.medicalWheel && !this.throwableController.active && this.combat.id!==undefined && this.combat.equipProgress>=1 &&
      (this.settings.aimMode==='toggle' ? this.aimLatched : this.input.aim);
  }

  update(dt:number) {
    if (!this.running) return;
    this.simulationTime+=dt;
    const p=this.player;
    this.updateTreatment(dt);
    if (p.hp<=0) {this.finish('dead');return;}
    this.captionTime=Math.max(0,this.captionTime-dt);
    const {combat,input}=this;
    if (input.pop('Tab')&&!this.training) {this.search=undefined;this.events.inventory();return;}
    if (input.pop('KeyM')&&!this.training) {this.events.map();return;}
    const choosingMedicine=this.updateMedicalInput(dt);
    const mouseButtons=input.takeMouseButtons();
    const previousWeapon=combat.entry?.key;
    let wieldingWeapon=false;
    if (!this.treatment&&!choosingMedicine) combat.selectFrom(input,()=>{
      wieldingWeapon=true;
      if (!this.throwableController.active) return;
      this.throwableController.cancel();
      input.shot=input.altShot=input.fire=input.aim=false;
    });
    if (input.pop('KeyG')&&!this.treatment&&!choosingMedicine&&!wieldingWeapon&&!combat.melee.active&&!combat.ammoWheel) {
      if (this.throwableController.active) input.shot=input.altShot=input.fire=input.aim=false;
      if (this.throwableController.equip()) {
        if (combat.entry && combat.reload) combat.stopReload(combat.entry);
        combat.clearQueuedActions();this.aimLatched=false;p.resetAim();
      }
    }
    const throwing=this.throwableController.active;
    const choosingAmmo=!this.treatment&&!choosingMedicine&&!throwing&&combat.reloadInput(dt,input);
    if (this.treatment||choosingMedicine) {
      input.pop('KeyR');
      input.fire=input.shot=input.altShot=false;
    }
    if (choosingMedicine) {
      for (const key of ['Digit1','Digit2','Digit3','KeyQ']) input.pop(key);
      input.clearWheel();
    }
    const weaponStats=combat.stats,sightZoom=weaponStats?.zoom??1;
    const choosing=choosingAmmo||choosingMedicine;
    if (!choosing) p.look(input,this.settings.sensitivity/(sightZoom>=3 ? activeMagnification(sightZoom,p.ads) : 1));
    if (!combat.id || combat.entry?.key!==previousWeapon) this.aimLatched=false;
    else if (!throwing && this.settings.aimMode==='toggle' && input.altShot) this.aimLatched=!this.aimLatched;
    const swinging=!throwing && combat.usingKnife && Boolean(combat.melee.active || input.fire || input.shot || input.altShot);
    p.update(dt,input,this.collision,!choosing&&this.aiming,!this.treatment&&!throwing&&!swinging&&!choosing,weaponStats);
    this.audio.position(p,p.yaw);
    const inside=this.map.indoors(p.x,p.z);
    if (p.step || p.landed) {
      this.audio.play(inside ? 'metalStep' : 'step');
      this.enemies.alert(p.x,p.z,p.crouched ? 2.7 : p.sprint>.55 ? 12 : 5.5,this.elapsed);
    }
    this.audio.ambience(true,inside,this.rain);
    if (input.pop('KeyH')&&!choosingMedicine) this.heal();
    if (input.pop('KeyV')&&!choosingMedicine) this.useCharm();
    for (const key of manualMedicineKeys) if (input.pop('Digit'+key)&&!choosingMedicine) {
      const entry=quickGrids(p.kit).flat().find(item=>item.key===p.kit.quick?.[key]);
      if (entry&&isTreatmentMedicine(entry.id)) this.heal(entry.id,entry);
    }
    if (throwing) {
      const released=this.throwableController.released;
      // Throw inputs must not carry through to the weapon that is restored afterward.
      input.shot=input.altShot=input.fire=input.aim=false;
      const committed=this.throwableController.update(dt,input.pop('KeyR'),mouseButtons,(id,low)=>{
        const {x,y,z}=throwOrigin(this.collision,p.x,p.eyeY,p.z,p.yaw);
        this.throwableWorld.launch(id,low,x,y,z,p.yaw,p.pitch);
      });
      if (committed) p.updateLoad();
      if (released && !this.throwableController.active) combat.raiseAfterThrow();
    }
    this.combat.update(dt,this.elapsed,this.input);
    this.updateCharm(dt);
    this.updateCracks(dt);
    this.updateThrowables(dt);
    this.enemies.update(dt,this.elapsed,p);
    this.updateRoomDoors(dt);
    this.view.animate(dt,this.elapsed);
    if (p.hp<=0) { this.finish('dead');return; }
    this.findTarget();
    if (this.controlJob) {
      const job=this.controlJob;
      if (this.control!==job.site || Math.hypot(p.x-job.origin.x,p.z-job.origin.z)>.28) this.controlJob=undefined;
      else if ((job.left-=dt)<=0) {
        this.controlJob=undefined;
        if (this.market?.start(job.site.id,this.elapsed)) {
          this.events.notice(job.site.name+' · '+this.market.label(job.site.id,this.elapsed));
          this.updateGates();
        }
      }
    }
    this.view.updateCaches(this.caches,p.x,p.z,p.feet,this.elapsed,this.target?.key);
    for (const cache of this.caches) if (cache.pose) cache.pose(this.elapsed,cacheGrids(cache).some(grid=>grid.length>0));
    if (this.input.pop('KeyE')&&!choosingMedicine) this.interact();
    if (this.search) {
      const {cache,origin}=this.search;
      if (Math.hypot(p.x-origin.x,p.z-origin.z)>.5 || this.target!==cache) {
        this.search=undefined;
        this.events.notice('搜索中断');
      } else {
        this.search.remaining-=dt;
        if (this.search.remaining<=0) {
          const mode=this.search.mode;
          this.search=undefined;
          if (mode==='wire') this.beginCrack(cache);
          else this.open(cache);
        }
      }
    }
    this.updateExtraction(dt);
  }

  /* 异常饰品：持续型按局内时间磨损，触发型与主动型按次扣。
     只算玩家存活的时间；归零即销毁，正在生效的效果一并清掉。
     死亡时饰品会在结算里保留装备位，但这一局已经磨掉的部分照扣。 */
  private updateCharm(dt:number) {
    this.charmCooldown=Math.max(0,this.charmCooldown-dt);
    const charm=this.player.kit.gear.charm;
    if (charm?.id!=='charm_sleepless_eye') this.charmMarks.clear();
    if (!charm || charm.integrity===undefined) { this.charmHp=this.player.hp; return; }
    if (this.charmHp===undefined) { this.charmHp=this.player.hp; return; }
    const rule=charmRule(charm.id);
    if (rule?.meter==='drain' && !this.training) {
      charm.integrity=Math.max(0,charm.integrity-(rule.drainPerMinute??0)/60*dt);
      if (charm.integrity===0) this.breakCharm(charm);
    }
    if (charm.id==='charm_sleepless_eye') this.updateEye(charm,dt);
    /* 怯懦者的尾巴：血量从三成以上跌进三成以下时借一口力气，致死伤不触发 */
    const line=humanHealth*charmTailThreshold;
    if (charm.id==='charm_craven_tail' && this.player.hp>0 &&
        this.charmHp>=line && this.player.hp<line) this.triggerTail(charm);
    this.charmHp=this.player.hp;
  }

  /* 不眠之眼：把玩家实际看见的敌人挂上标记，离开视野后保留 2 秒；
     按当前标记数量扣耐久，标记越多耗得越快，0 个不耗。 */
  private updateEye(charm:Stack,dt:number) {
    const now=this.elapsed,p=this.player;
    const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),cosArc=Math.cos(charmEyeHalfArc);
    for (const unit of this.enemies.units) {
      if (unit.gone||unit.state==='dead') continue;
      const dx=unit.x-p.x,dz=unit.z-p.z,dist=Math.hypot(dx,dz);
      if (dist>charmEyeSight||dist<.001) continue;
      if ((dx*fx+dz*fz)/dist<cosArc) continue;
      if (!this.collision.visible(p.x,p.eyeY,p.z,unit.x,1.5,unit.z)) continue;
      this.charmMarks.set(unit.id,now+charmEyeKeep);
    }
    for (const [id,until] of this.charmMarks) if (until<now) this.charmMarks.delete(id);
    if (this.training) return;
    const wear=eyeWearPerSecond(this.charmMarks.size);
    if (wear<=0) return;
    charm.integrity=Math.max(0,charm.integrity!-wear*dt);
    if (charm.integrity===0) { this.charmMarks.clear(); this.breakCharm(charm); }
  }

  private triggerTail(charm:Stack) {
    const rule=charmRule(charm.id);
    if (!rule?.cost || this.charmCooldown>0 || charm.integrity!<rule.cost) return;
    this.player.stamina=Math.min(this.player.staminaMax,this.player.stamina+charmTailRegen);
    this.player.regenLock=charmTailLock;
    this.charmCooldown=rule.cooldown??0;
    this.spendCharm(charm,rule.cost);
    this.events.notice('怯懦者的尾巴 · 借回一口力气');
  }

  /* 主动型：借来的肺。允许零体力时释放，效果期间冲刺不耗体力。 */
  private useCharm() {
    const charm=this.player.kit.gear.charm;
    const rule=charmRule(charm?.id);
    /* 没装主动饰品时按 V 不提示，避免误触刷屏 */
    if (!charm || !rule?.active) return;
    /* 蜕壳：没有流血就不该释放，也不该因此进冷却或扣耐久 */
    if (charm.id==='charm_molt') {
      if (!this.player.injuries.bleeding) { this.events.notice('蜕壳 · 身上没有流血'); return; }
      if (this.charmCooldown>0) { this.events.notice(`蜕壳 · 冷却 ${Math.ceil(this.charmCooldown)} 秒`); return; }
      if (charm.integrity!<(rule.cost??0)) { this.events.notice('蜕壳 · 耐久不足'); return; }
      this.player.injuries.clear('bleeding');
      this.charmCooldown=rule.cooldown??0;
      this.spendCharm(charm,rule.cost??0);
      this.events.notice('蜕壳 · 流血已止');
      this.audio.play('ping');
      return;
    }
    if (this.player.sprintFree>0) return;
    if (this.charmCooldown>0) { this.events.notice(`${items[charm.id].name} · 冷却 ${Math.ceil(this.charmCooldown)} 秒`); return; }
    if (charm.integrity!<(rule.cost??0)) { this.events.notice(`${items[charm.id].name} 耐久不足`); return; }
    this.player.sprintFree=charmLungSeconds;
    this.charmCooldown=rule.cooldown??0;
    this.spendCharm(charm,rule.cost??0);
    this.events.notice(`借来的肺 · ${charmLungSeconds} 秒内冲刺不耗体力`);
    this.audio.play('ping');
  }

  private spendCharm(charm:Stack,cost:number) {
    charm.integrity=Math.max(0,charm.integrity!-cost);
    if (charm.integrity===0) this.breakCharm(charm);
  }

  /* 饰品销毁只摘掉装备位：最后一次付清耐久的那口效果要完整跑完 */
  private breakCharm(charm:Stack) {
    const gear=this.player.kit.gear;
    if (gear.charm!==charm) return;
    delete gear.charm;
    this.events.notice(items[charm.id].name+' 已损毁');
  }

  /* 替罪人偶：把刚施加的骨折转到人偶身上。伤害已经结算，这里只撤状态。
     冷却中或耐久不足一次时不拦，骨折照常留在身上。 */
  private absorbFracture() {
    const charm=this.player.kit.gear.charm,rule=charmRule(charm?.id);
    if (charm?.id!=='charm_scapegoat'||charm.integrity===undefined||!rule) return false;
    if (this.charmCooldown>0||charm.integrity<(rule.cost??0)) return false;
    if (!this.player.injuries.clear('fracture')) return false;
    this.charmCooldown=rule.cooldown??0;
    this.spendCharm(charm,rule.cost??0);
    this.events.notice('替罪人偶 · 骨折已转移到它身上');
    this.audio.play('ping');
    return true;
  }

  /* 缄默之舌：压住重伤带来的手抖，生命上限的削减仍然生效。
     直接写抑制计时器，跟止痛药共用同一套读数，HUD 会显示剩余秒数。 */
  private muffleSevere() {
    const charm=this.player.kit.gear.charm,rule=charmRule(charm?.id);
    if (charm?.id!=='charm_silent_tongue'||charm.integrity===undefined||!rule) return;
    if (this.charmCooldown>0||charm.integrity<(rule.cost??0)) return;
    this.player.injuries.suppress('severe',charmTongueSeconds);
    this.charmCooldown=rule.cooldown??0;
    this.spendCharm(charm,rule.cost??0);
    this.events.notice(`缄默之舌 · 痛觉已被咽下 ${charmTongueSeconds} 秒`);
    this.audio.play('ping');
  }

  updateWhileManaging(dt:number) {
    if (!this.running) return;
    this.simulationTime+=dt;
    this.updateTreatment(dt);
    if (this.player.hp<=0) {this.finish('dead');return;}
    this.updateCharm(dt);
    this.audio.ambience(true,this.map.indoors(this.player.x,this.player.z),this.rain);
    this.captionTime=Math.max(0,this.captionTime-dt);
    this.updateCracks(dt);
    this.updateThrowables(dt);
    this.enemies.update(dt,this.elapsed,this.player);
    if (this.player.hp<=0) {this.finish('dead');return;}
    const cache=this.looting;
    const search=cache?.lootSearch;
    if (cache && search?.active) {
      this.searchNoise-=dt;
      if (this.searchNoise<=0) {
        this.searchNoise=.55;
        this.enemies.alert(cache.x,cache.z,2.5,this.elapsed);
      }
      const revealed=search.update(dt);
      if (revealed) this.audio.reveal(items[revealed.id].r);
    }
    this.audio.searching(Boolean(search?.active));
    this.updateExtraction(dt);
  }

  openLootPanel(cache?:Cache) {
    if (cache===this.looting) return;
    this.looting?.lootSearch?.stop();
    this.looting=cache;
    this.searchNoise=0;
    if (!cache || cache.kind==='drop') {
      this.audio.searching(false);
      return;
    }
    cache.lootSearch??=new LootSearch(cache.character ? carriedGrids(cache.character) : cacheGrids(cache),searchTimeScale(this.player.kit));
    cache.lootSearch.start();
  }

  private updateExtraction(dt:number) {
    if (this.activeExit) {
      if (this.exit!==this.activeExit) {
        this.activeExit=undefined;
        this.extracting=0;
        this.events.notice('离开撤离区，撤离已中止');
      } else {
        const old=Math.ceil(this.extracting);
        this.extracting=Math.max(0,this.extracting-dt);
        if (!this.extracting) { this.finish('escaped'); return; }
        if (Math.ceil(this.extracting)<old) this.audio.play('ping');
      }
    }
  }

  advanceClock(dt:number,debugExit?:MarketExitId) {
    if (!this.running) return;
    this.clock.advance(dt);
    this.processClock(debugExit);
  }

  processClock(debugExit?:MarketExitId) {
    if (!this.running) return;
    const remain=this.clock.remaining;
    if (remain<=0) { this.finish('timeout');return; }
    this.enemies.advanceStation(this.elapsed,this.player,this.map.exits);
    const ready=this.market?.activate(this.elapsed,Math.random,debugExit);
    if (ready) {this.events.notice(ready.name+' · '+this.market!.label(ready.id,this.elapsed));this.audio.play('ping');}
    if (this.market) this.updateGates();
    const stage=remain<30 ? 2 : remain<120 ? 1 : 0;
    if (stage>this.alertStage) {
      this.alertStage=stage;
      this.events.notice(stage===2 ? '频段将在 30 秒后关闭' : '最后 2 分钟 · 前往撤离点');
      this.audio.play('ping');
    }
  }

  suspend(preserveInteraction=false) {
    const previewing=this.throwableController.previewing;
    this.throwableController.cancel();
    this.audio.flashStatus(0);
    this.aimLatched=false;
    this.player.resetAim();
    if (!preserveInteraction) {
      this.search=undefined;
      this.controlJob=undefined;
    }
    this.audio.searching(false);
    this.audio.marketDoor(false);
    this.cancelMedicalWheel();
    this.combat.clearQueuedActions();
    this.audio.ambience(false);
    if (previewing) this.render();
  }

  /* 关闭面板回现场：环境音按当前是否在室内重新起，下一帧 update 会继续接管 */
  resume() {
    this.audio.setHearing(hearingFor(this.player.kit));
    this.audio.ambience(true,this.map.indoors(this.player.x,this.player.z),this.rain);
  }

  private findTarget() {
    const p=this.player;
    const forwardX=-Math.sin(p.yaw)*Math.cos(p.pitch), forwardZ=-Math.cos(p.yaw)*Math.cos(p.pitch), forwardY=Math.sin(p.pitch);
    this.exit=this.map.exits.find(e => p.feet<1.2 && Math.hypot(e.x-p.x,e.z-p.z)<e.radius);
    this.transfer=this.map.id==='coastal_highway' && p.feet<1.2 ? coastalTransfers.find(site=>{
      const dx=site.x-p.x,dy=1.3-p.eyeY,dz=site.z-p.z;
      const distance=Math.hypot(dx,dy,dz);
      return distance>0 && distance<site.radius && (dx*forwardX+dy*forwardY+dz*forwardZ)/distance>.74 &&
        this.collision.visible(p.x,p.eyeY,p.z,site.x,1.3,site.z);
    }) : undefined;
    this.control=this.market ? marketExits.find(site=>{
      const dx=site.control.x-p.x,dy=1.23-p.eyeY,dz=site.control.z-p.z;
      const distance=Math.hypot(dx,dy,dz);
      return distance>0 && distance<2.5 && (dx*forwardX+dy*forwardY+dz*forwardZ)/distance>.8 &&
        this.collision.visible(p.x,p.eyeY,p.z,site.control.x,1.23,site.control.z);
    }) : undefined;
    this.doorTarget=undefined;
    if (this.view.market) {
      const hit=this.collision.cast(p.x,p.eyeY,p.z,forwardX,forwardY,forwardZ,2.8).hit;
      if (hit) this.doorTarget=this.view.market.roomDoors.find(({door})=>door.colliders.includes(hit))?.door;
    }
    this.target=undefined;
    let best=-Infinity;
    for (const cache of this.caches) {
      if (cache.kind==='drop' && !cache.entries.length) continue;
      const x=cache.x-p.x,y=(cache.y??0)+Math.max(.23,cache.h*.76)-p.eyeY,z=cache.z-p.z;
      const length=Math.hypot(x,y,z);
      if (length>3.06) continue;
      const dot=(x*forwardX+y*forwardY+z*forwardZ)/length;
      if (dot<.72) continue;
      const hit=this.collision.cast(p.x,p.eyeY,p.z,x/length,y/length,z/length,length-.03);
      if (hit.hit && (Math.hypot(hit.hit.x-cache.x,hit.hit.z-cache.z)>.10 || Math.abs(hit.hit.y-(cache.y??0))>.09)) continue;
      const score=dot*2-length*.14;
      if (score>best) { best=score;this.target=cache; }
    }
  }

  private interact() {
    if (this.activeExit || this.search || this.controlJob) return;
    if (this.control && this.market) {
      if (this.market.state(this.control.id,this.elapsed)==='READY') {
        this.controlJob={site:this.control,origin:{x:this.player.x,z:this.player.z},left:1};
        this.audio.unlock(this.control.control);
      } else this.events.notice(this.market.label(this.control.id,this.elapsed));
      return;
    }
    if (this.exit) {
      if (!this.availableExits.includes(this.exit)) {this.events.notice('当前出生路线未开放此出口');return;}
      if (this.market && this.market.state(this.exit.id as MarketExitId,this.elapsed)!=='OPEN') {
        this.events.notice(this.market.label(this.exit.id as MarketExitId,this.elapsed));return;
      }
      this.activeExit=this.exit;
      this.extracting=this.map.extractSeconds;
      this.audio.play('ping');
      return;
    }
    if (this.doorTarget) {
      const door=this.doorTarget;
      const key=door.mode.kind==='locked'?door.mode.key:undefined;
      const result=door.use(this.player,this.hasDoorKey(door),this.doorOccupants());
      if (result==='locked'||result==='wrongSide') this.events.notice(door.prompt(this.player,false));
      else if (result==='blocked') this.events.notice('门边有人，暂时无法关门');
      else {
        if (result==='unlock') { this.audio.unlock(door.site); if (key) this.spendDoorKey(key); }
        else this.audio.play(result==='kick'?'hit':'open',door.site);
        this.enemies.alert(door.site.x,door.site.z,result==='kick'?17:3,this.elapsed);
      }
      return;
    }
    const cache=this.target;
    if (!cache) {
      if (this.transfer) this.events.notice(this.transferLabel(this.transfer));
      return;
    }
    if (cache.searched) { this.open(cache);return; }
    /* 站桩读条只负责「撬开」；看清里面有什么交给面板里的扫描 */
    const spec=opening[cache.kind];
    /* 破解完成的容器会从 cracks 里摘掉，所以用 cache.cracked 判断「已经破解过」，
       不能只看 crackOf()——否则完成后再按 E 会重新接一次线。 */
    if (spec.crack && !cache.cracked) {
      const breaking=this.crackOf(cache);
      if (breaking) {
        /* 破解中按 E 只报剩余时间——这套机制没有「取消」这个入口 */
        this.events.notice(`${cache.name} · 破解中 ${Math.ceil(breaking.remaining)} 秒`);
        return;
      }
      /* 接线 2 秒：整套流程里唯一能被受击打断的一环 */
      this.search={cache,remaining:WIRE_SECONDS,duration:WIRE_SECONDS,origin:{x:this.player.x,z:this.player.z},mode:'wire'};
      this.audio.openContainer(cache.kind,spec.cue,cache);
      this.enemies.alert(cache.x,cache.z,5,this.elapsed);
      return;
    }
    /* 已经破解完（或本来就不是破解容器）：往下走普通开箱。
       窃财之手把搜索读条压到 0.8，只改操作时间，不改掉落与噪音。 */
    const {seconds:base,cue,noise}=spec;
    const duration=base*searchTimeScale(this.player.kit);
    this.search={cache,remaining:duration,duration,origin:{x:this.player.x,z:this.player.z},mode:'open'};
    this.audio.openContainer(cache.kind,cue,cache);
    this.enemies.alert(cache.x,cache.z,noise,this.elapsed);
  }

  private crackOf(cache:Cache) {
    return this.cracks.find(breaking=>breaking.cache===cache);
  }

  /* 接线完成：机器开始自己响。这一段不可取消，只受玩家死亡或撤离影响。 */
  private beginCrack(cache:Cache) {
    const crack=opening[cache.kind].crack;
    if (!crack || this.crackOf(cache)) return;
    this.cracks.push({cache,remaining:crack.seconds,duration:crack.seconds,
      tick:1,stage:5,noise:0});
    /* 接线完成的那一下交给阶段声，滴声从第 1 秒才开始，免得两声叠在一起 */
    this.audio.crackStage(cache);
    this.enemies.alert(cache.x,cache.z,crack.noise,this.elapsed);
    this.events.notice(`${cache.name} · 破解开始 · ${crack.seconds} 秒`);
  }

  /* 破解的墙钟：不看玩家在哪，也不看面板开着没。
     噪音每 0.55s 刷一次（和普通搜索同一节奏），最后 5 秒滴声升调。
     完成的那一刻把条目摘掉，HUD 的倒计时条随之消失。 */
  private updateCracks(dt:number) {
    if (!this.cracks.length) return;
    for (const breaking of [...this.cracks]) {
      const {cache}=breaking;
      breaking.remaining-=dt;
      breaking.tick-=dt;
      breaking.stage-=dt;
      breaking.noise-=dt;
      if (breaking.tick<=0) {
        breaking.tick+=1;
        this.audio.crackTick(cache,breaking.remaining<=5);
      }
      if (breaking.stage<=0) {
        breaking.stage+=5;
        this.audio.crackStage(cache);
      }
      if (breaking.noise<=0) {
        breaking.noise+=.55;
        this.enemies.alert(cache.x,cache.z,opening[cache.kind].crack!.noise,this.elapsed);
      }
      if (breaking.remaining<=0) {
        breaking.remaining=0;
        this.cracks.splice(this.cracks.indexOf(breaking),1);
        cache.cracked=true;
        this.audio.crackDone(cache);
        this.enemies.alert(cache.x,cache.z,opening[cache.kind].crack!.end,this.elapsed);
        this.events.notice(cache.name+' · 破解完成');
        this.caption('破解完成 · '+cache.name,cache);
      }
    }
  }

  private hasDoorKey(door:RoomDoor) {
    const mode=door.mode;
    return mode.kind==='locked'&&Boolean(this.findDoorKey(mode.key));
  }

  private findDoorKey(id:ItemId) {
    const kit=this.player.kit;
    for (const grid of [...carriedGrids(kit),...carriedContainerGrids(kit)]) {
      const entry=grid.find(item=>item.id===id&&item.qty>0&&keyUsesLeft(item)>0);
      if (entry) return {grid,entry};
    }
  }

  /* 开一次锁扣一格；扣到 0 的钥匙当场报废并从背包里消失，不再占格子。 */
  private spendDoorKey(id:ItemId) {
    const kit=this.player.kit;
    const usable=this.findDoorKey(id);
    if (!usable) return;
    const {entry,grid}=usable,left=Math.max(0,keyUsesLeft(entry)-1);
    entry.integrity=left;
    if (left>0) this.events.notice(`已使用钥匙 · 还能开 ${left} 次`);
    else {
      grid.splice(grid.indexOf(entry),1);
      pruneQuick(kit);
      this.events.notice('钥匙已经磨平，开完这一次就报废了');
    }
    this.events.inventoryChanged?.();
  }

  private doorOccupants() {
    return [{x:this.player.x,z:this.player.z,feet:this.player.feet,radius:.34},
      ...this.enemies.units.filter(unit=>unit.state!=='dead'&&!unit.gone)
        .map(unit=>({x:unit.x,z:unit.z,feet:0,radius:.36}))];
  }

  private updateRoomDoors(dt:number) {
    const doors=this.view.market?.roomDoors;
    if (!doors?.some(({door})=>door.moving)) return;
    const occupants=this.doorOccupants();
    for (const {door,pose} of doors) {
      const wasPassable=door.passable;
      if (!door.update(dt,occupants)) continue;
      door.sync((solid,shape)=>this.collision.moveSolid(solid,shape));
      pose();
      if (door.moving&&wasPassable===door.passable) continue;
      const {x,z,width}=door.site;
      this.nav.refreshNear({x,z,w:width*2,d:width*2,h:door.site.height,y:0,surface:'steel'});
      for (const unit of this.enemies.units) {unit.route.length=0;unit.nextPath=0;}
    }
  }

  private updateGates() {
    const state=this.market, scene=this.view.market;
    if (!state || !scene) return;
    for (const site of marketExits) {
      const fraction=state.fraction(site.id,this.elapsed);
      scene.boundary.set(site.id,fraction,state.state(site.id,this.elapsed)==='READY');
      const gate=scene.gates.get(site.id)!.collider;
      if (gate.y>=1.72 && !this.passableGates.has(site.id)) {
        this.passableGates.add(site.id);
        this.nav.refreshNear(gate);
        for (const unit of this.enemies.units) {unit.route.length=0;unit.nextPath=0;}
      }
    }
    this.audio.marketDoor(state.state('A',this.elapsed)==='OPENING',marketExits[0]);
  }

  private open(cache:Cache) {
    if (!cache.searched) {
      this.searched++;
      cache.searched=true;
      if (this.experience&&this.map.id!=='range') this.experience.search(cache,this.map.id,cache.kind);
      if (cache.stationBuilding) this.stationSearches.add(cache.stationBuilding);
    }
    this.audio.play('grab',cache);
    this.events.inventory(cache);
  }

  private death(kind:EnemyKind,x:number,z:number,kit?:Kit,legend?:LegendRole,credited?:object) {
    if (credited) {
      this.kills++;
      if (this.experience&&this.map.id!=='range') this.experience.kill(credited,this.map.id,kind,legend);
    }
    const remains=anomalyRemains[kind];
    if (remains) return ()=>{
      const [main,...additional]=remains.layers;
      const position=this.remainsPosition(x,z);
      const entries=rollLoot(remains.kind,Math.random,undefined,lootTables[main.pool]);
      const cache=this.spawnCache(remains.kind,remains.name,position.x,position.z,entries,false,position.y);
      cache.h=remains.height;
      if (additional.length) cache.layers=additional.map(layer=>({title:layer.title,
        entries:rollLoot(remains.kind,Math.random,`${cache.key}:${layer.id}`,lootTables[layer.pool])}));
    };
    const name=legend ? legend==='leader'?'台长':'台长亲信' : kind==='salvager' ? '受雇回收员尸体' : '拾荒者尸体';
    const cache=this.spawnCache('corpse',name,x,z,kit ? [] : rollLoot('corpse'),false);
    cache.character=kit;
  }

  private remainsPosition(x:number,z:number) {
    const radius=.23;
    const y=this.collision.floor(x,z,radius,.24);
    for (const distance of [0,.28,.54,.84,1.10]) {
      for (let i=0;i<(distance ? 8 : 1);i++) {
        const a=i*Math.PI/4, px=x+Math.cos(a)*distance,pz=z+Math.sin(a)*distance;
        const floor=this.collision.floor(px,pz,radius,y+.21);
        if (Math.abs(floor-y)>.2 || this.collision.blocked(px,pz,radius,floor,.52)) continue;
        if (distance && !this.collision.visible(x,y+.45,z,px,floor+.45,pz)) continue;
        return {x:px,z:pz,y:floor};
      }
    }
    // The living unit's movement already guarantees a clear central footprint.
    return {x,z,y};
  }

  private spawnCache(kind:LootKind,name:string,x:number,z:number,entries:Stack[],searched:boolean,y=0) {
    const core=kind==='echo_core' ? this.view.assets.echoCore() : undefined;
    const model=core ? core.root : this.view.assets.cache(kind as Exclude<LootKind,'echo_core'>);
    model.position.set(x,y,z);
    model.rotation.y=Math.random()*6.28;
    this.view.dynamic.add(model);
    const cache:Cache={key:'c'+this.seq++,x,z,y,h:.49,name,kind,entries,searched,model,
      outline:model.userData.outline as LineSegments|undefined,pose:core?.pose};
    core?.pose(this.elapsed,entries.length>0);
    const grid=gridOf(entries) ?? registerInventory(entries,containerType[kind],undefined,item=>kind==='drop'||!isLoaded(item));
    grid.inventoryId=cache.key;
    for (const entry of entries) entry.inventoryId=cache.key;
    this.caches.push(cache);
    return cache;
  }

  collect(cache:Cache,entry:Stack) {
    const source=cacheGrids(cache).find(grid=>grid.includes(entry));
    if (!source) return 0;
    const added=transferAcross(source,packItem(this.player.kit,entry),entry);
    if (added) this.audio.play('grab');
    return added;
  }

  drop(entry:Stack,source?:Stack[]) {
    const bag=source ?? carriedGrids(this.player.kit).find(grid=>grid.includes(entry));
    if (!bag?.includes(entry)) return false;
    const p=this.player;
    const dx=-Math.sin(p.yaw)*1.28,dz=-Math.cos(p.yaw)*1.28;
    const point={x:p.x,z:p.z};
    this.collision.slide(point,dx,dz,.22,p.feet,.5);
    const y=this.collision.floor(point.x,point.z,.22,p.feet+.22);
    if (Math.abs(y-p.feet)>.85) {point.x=p.x;point.z=p.z;}
    const floor=this.collision.floor(point.x,point.z,.22,p.feet+.22);
    let cache=this.caches.find(c => c.kind==='drop' && Math.abs((c.y??0)-floor)<.42 && Math.hypot(c.x-point.x,c.z-point.z)<.75);
    if (!cache) cache=this.spawnCache('drop','遗落物资',point.x,point.z,[],true,floor);
    cache.model!.visible=true;
    if (transfer(bag,cache.entries,entry)>0) {this.syncDropModels(cache);return true;}
    const alternative=this.spawnCache('drop','遗落物资',point.x,point.z,[],true,floor);
    if (!transfer(bag,alternative.entries,entry)) return false;
    this.syncDropModels(alternative);
    return true;
  }

  private syncDropModels(cache:Cache) {
    const {model,entries}=cache;
    if (!model) return;
    const guns=entries.filter(entry=>items[entry.id].kind==='weapon');
    const usesMeasuredFootprint=(entry:Stack)=>{
      const {cat,kind}=items[entry.id];
      return cat==='elec'||cat==='ind'||cat==='intel'||
        (cat==='odd'&&kind==='salvage'&&isBatchedProp(entry.id))||
        ((cat==='mil'||cat==='life'||cat==='collect'||cat==='med'||cat==='occult')&&kind==='salvage');
    };
    const props=entries.filter(entry=>isStudioItem(entry.id)||isGlbItem(entry.id)||isAmmo(entry.id)||
      isThrowable(entry.id)||isTreatmentMedicine(entry.id)||isPortableContainer(entry)||
      items[entry.id].kind==='charm'||usesMeasuredFootprint(entry)).slice(0,3);
    const centerProps=props.some(usesMeasuredFootprint);
    const displayed=[...guns,...props];
    for (const child of [...model.children])
      if (child.userData.dropKey && !displayed.some(entry=>entry.key===child.userData.dropKey)) child.removeFromParent();
    guns.forEach((entry,index)=>{
      let gun=model.children.find(child=>child.userData.dropKey===entry.key);
      if (!gun) {
        const built=this.view.assets.gun(entry.id as WeaponId,false,entry);
        gun=built.root;
        gun.userData.dropKey=entry.key;
        built.flash.removeFromParent();model.add(gun);
      }
      gun.scale.setScalar(.58);
      gun.rotation.z=Math.PI/2;
      gun.position.set(.18+index*.14,.42,.21);
    });
    props.forEach((entry,index)=>{
      const ammo=isAmmo(entry.id);
      let prop=model.children.find(child=>child.userData.dropKey===entry.key);
      if (!prop) {
        prop=this.view.assets.prop(entry.id);
        if (ammo) prop.scale.setScalar(2.3);
        if (isTreatmentMedicine(entry.id)) prop.scale.setScalar(.7);
        if (usesMeasuredFootprint(entry)) {
          const {min,max}=new Box3().setFromObject(prop);
          prop.userData.dropFootprint={width:max.x-min.x,center:(min.x+max.x)/2};
        }
        prop.userData.dropKey=entry.key;
        model.add(prop);
      }
      const spacing=.17;
      const position=centerProps ? index-(props.length-1)/2 : index-1;
      const footprint=prop.userData.dropFootprint as {width:number;center:number}|undefined;
      const scale=footprint && props.length>1 ? Math.min(1,(spacing-.014)/footprint.width) : 1;
      if (footprint) prop.scale.setScalar(scale);
      prop.position.set(position*spacing-(footprint?.center??0)*scale,.34,-.12);
    });
  }

  cleanupDrops() {
    for (let i=this.caches.length-1;i>=0;i--) {
      const cache=this.caches[i];
      if (cache.kind==='drop' && !cache.entries.length) {
        if (cache.model) this.view.assets.disposeCache(cache.model);
        this.caches.splice(i,1);
      } else if (cache.kind==='drop') this.syncDropModels(cache);
      else cache.pose?.(this.elapsed,cacheGrids(cache).some(grid=>grid.length>0));
    }
  }

  private preferredMedicine(groups:ReturnType<typeof quickMedicineGroups>) {
    return (this.medicalDefault&&groups.get(this.medicalDefault))||groups.values().next().value;
  }

  private useQuickMedicine(id?:TreatmentMedicineId) {
    const groups=quickMedicineGroups(this.player.kit);
    const medicine=id?groups.get(id):this.preferredMedicine(groups);
    if (!medicine) {
      this.events.notice(id?'所选药品已用完':'随身没有可用的医疗品');
      return;
    }
    this.medicalDefault=medicine.id;
    if (this.treatment&&this.treatment.id!==medicine.id) this.cancelTreatment('已切换医疗品');
    this.heal(medicine.id,medicine.entry);
  }

  cancelMedicalWheel() {
    const open=Boolean(this.medicalWheel);
    this.medicalHold=undefined;
    this.medicalWheel=undefined;
    return open;
  }

  private updateMedicalInput(dt:number) {
    const input=this.input;
    if (input.pop('Digit5')) this.medicalHold={elapsed:0,long:false,x:0,y:0};
    const hold=this.medicalHold;
    if (!hold) return false;
    const pressed=input.down.has('Digit5');
    if (pressed&&!hold.long&&(hold.elapsed+=dt)>=medicineWheelHold-1e-8) {
      hold.long=true;
      const choices=[...quickMedicineGroups(this.player.kit).values()];
      if (!choices.length) this.events.notice('随身没有可用的医疗品');
      else if (this.combat.melee.active) this.events.notice('双手正忙，稍后再治疗');
      else {
        this.combat.clearQueuedActions();
        this.throwableController.cancel();
        this.aimLatched=false;
        this.player.resetAim();
        this.medicalWheel={choices,selected:-1,x:0,y:0};
      }
    }
    const wheel=this.medicalWheel;
    if (wheel) {
      hold.x+=input.dx;hold.y+=input.dy;
      const distance=Math.hypot(hold.x,hold.y);
      if (distance>medicineWheelRadius) {
        hold.x*=medicineWheelRadius/distance;
        hold.y*=medicineWheelRadius/distance;
      }
      wheel.selected=medicineWheelSelection(hold.x,hold.y,wheel.choices.length);
      wheel.x=hold.x;
      wheel.y=hold.y;
      input.dx=input.dy=0;
      input.fire=input.aim=input.shot=input.altShot=false;
    }
    if (!pressed) {
      const choice=wheel?.choices[wheel.selected];
      this.cancelMedicalWheel();
      if (choice||!hold.long) this.useQuickMedicine(choice?.id);
    }
    return Boolean(wheel);
  }

  private treatmentSource(entry:Stack) {
    const kit=this.player.kit;
    return carriedGrids(kit).find(grid=>grid!==kit.secure&&grid.includes(entry));
  }

  private startTreatment(id:TreatmentMedicineId,entry:Stack) {
    if (entry.id!==id||!this.treatmentSource(entry)) return false;
    let treatment:HealthTreatment|InjuryTreatment;
    if (isHealthMedicine(id)) {
      if (this.player.hp>=this.player.hpMax) {
        this.events.notice('生命值已满');return false;
      }
      const medical=healthMedicines[id],capacity=medical.singleUse?medical.capacity:entry.integrity??medical.capacity;
      if (capacity<=0) return false;
      treatment={kind:'health',id,entry,preparing:true,capacity,remaining:medical.startup,duration:medical.startup};
    } else {
      if (!entry.integrity||!this.player.injuries.canTreat(id)) {
        this.events.notice('当前没有可处理的损伤');return false;
      }
      const duration=medicineStats(id).seconds;
      treatment={kind:'injury',id,entry,remaining:duration,duration};
    }
    if (this.throwableController.active||this.combat.melee.active) {
      this.events.notice('双手正忙，稍后再治疗');return false;
    }
    if (this.combat.entry&&this.combat.reload) this.combat.stopReload(this.combat.entry);
    this.combat.clearQueuedActions();
    this.input.fire=this.input.shot=this.input.altShot=this.input.aim=false;
    this.aimLatched=false;
    this.player.resetAim();
    this.treatment=treatment;
    return true;
  }

  cancelTreatment(message='已取消治疗') {
    if (!this.treatment) return false;
    this.treatment=undefined;
    this.events.notice(message);
    return true;
  }

  private updateTreatment(dt:number) {
    const p=this.player,bleeding=p.injuries.update(dt);
    if (bleeding>0) {
      const lost=Math.min(p.hp,bleeding);
      p.hp-=lost;
      this.damageReview.record(this.simulationTime,lost,{label:'流血'},true);
      if (p.hp===0) this.combatLog?.damage('player',lost,0,lost,lost,{attackerId:'unknown',label:'流血',damageType:'other'});
    }
    const job=this.treatment;
    if (!job||p.hp<=0) return;
    if (job.kind==='health') {
      this.updateHealthTreatment(job,dt);
      return;
    }
    const source=this.treatmentSource(job.entry);
    if (!source||!job.entry.integrity) {this.cancelTreatment();return;}
    job.remaining-=dt;
    if (job.remaining>medicalTimerTolerance) return;
    this.treatment=undefined;
    if (!p.injuries.treat(job.id)) return;
    if (--job.entry.integrity===0) remove(source,job.entry,1);
    pruneQuick(p.kit);
    p.updateLoad();
    this.audio.play('grab');
    this.events.notice('已使用 '+items[job.id].name);
    this.events.inventoryChanged?.();
  }

  private updateHealthTreatment(job:HealthTreatment,dt:number) {
    const p=this.player,medical=healthMedicines[job.id];
    const openedDressing=medical.singleUse&&job.scale!==undefined;
    const source=openedDressing?undefined:this.treatmentSource(job.entry);
    if (!openedDressing&&!source) {this.cancelTreatment();return;}
    job.remaining-=dt;
    while (job.remaining<=medicalTimerTolerance&&this.treatment===job) {
      if (job.preparing) {
        job.preparing=false;
        job.duration=medical.interval;
        job.remaining+=medical.interval;
        continue;
      }
      const scale=job.scale??healScale(p.kit);
      const {spent,healed}=recoveryDose(medical,job.capacity,p.hpMax-p.hp,scale);
      if (spent<=medicalTimerTolerance) {
        this.treatment=undefined;
        return;
      }
      let inventoryChanged=false;
      if (job.scale===undefined) {
        job.scale=scale;
        if (medical.singleUse&&source) {remove(source,job.entry,1);inventoryChanged=true;}
        const charm=p.kit.gear.charm;
        if (charm?.id==='charm_blood_leech') {
          const cost=charmRule(charm.id)?.cost;
          if (cost) {this.spendCharm(charm,cost);inventoryChanged=true;}
        }
        this.audio.play('grab');
      }
      p.hp=Math.min(p.hpMax,p.hp+healed);
      job.capacity=Math.max(0,job.capacity-spent);
      const depleted=job.capacity<=medicalTimerTolerance;
      if (!medical.singleUse) {
        job.entry.integrity=depleted?0:job.capacity;
        if (depleted&&source) {remove(source,job.entry,1);inventoryChanged=true;}
      }
      if (depleted||p.hpMax-p.hp<=medicalTimerTolerance) {
        this.treatment=undefined;
        this.events.notice('已使用 '+items[job.id].name);
      } else job.remaining+=medical.interval;
      if (inventoryChanged) {
        pruneQuick(p.kit);
        p.updateLoad();
        this.events.inventoryChanged?.();
      } else if (!medical.singleUse) this.events.capacityChanged?.(job.entry);
    }
  }

  heal(preferred?:TreatmentMedicineId,entry?:Stack) {
    if (!this.running||this.player.hp<=0) return false;
    if (this.treatment) {this.events.notice('正在治疗');return false;}
    if (preferred&&entry) return this.startTreatment(preferred,entry);
    const p=this.player,entries=quickGrids(p.kit).flat();
    const order:readonly TreatmentMedicineId[]=preferred?[preferred]:
      p.hp<=49?[...quickMedicalKits,'bandage']:['bandage',...quickMedicalKits];
    for (const id of order) {
      const candidate=entries.find(item=>item.id===id&&item.integrity!==0);
      if (candidate) return this.startTreatment(id,candidate);
    }
    this.events.notice(p.hp>=p.hpMax ? '生命值已满' : '口袋或弹挂内无可用医疗品');
    return false;
  }

  private hurt(damage:number,label:string,region:'head'|'body'='body',ballistic?:BallisticResult,source?:DamageSource) {
    if (this.player.hp<=0) return;
    const before=this.player.hp,final=this.player.hurt(damage,region,Boolean(ballistic));
    let injury=ballistic&&this.player.hp>0 ? this.player.injuries.hit(ballistic) : undefined;
    /* 损伤饰品在同一时刻只可能戴一件，所以拦截顺序就是「先骨折、再重伤」，
       两者共用 charmCooldown；没拦到就按原样留下状态。 */
    if (injury==='fracture'&&this.absorbFracture()) injury=undefined;
    else if (injury==='severe') this.muffleSevere();
    if (injury) this.player.hp=Math.min(this.player.hp,this.player.hpMax);
    this.damageReview.record(this.simulationTime,final,source??{label});
    this.combatLog?.damage('player',before,this.player.hp,damage,final,
      source??{attackerId:'unknown',label,damageType:'other'},ballistic);
    const feedback=armorImpact(ballistic);
    this.damageLabel=injury?injuryLabels[injury].name:feedback?.label??label;
    if (this.search) this.events.notice('受伤 · 搜索中断');
    this.search=undefined;
    this.controlJob=undefined;
    this.audio.play(feedback?.sound??'hurt');
    if (this.player.hp<35) this.audio.breath();
  }

  private *throwableActors():Iterable<ThrowableActor> {
    const p=this.player;
    if (p.hp>0) yield {x:p.x,y:p.feet,z:p.z,eyeY:p.eyeY,yaw:p.yaw,pitch:p.pitch,
      hurt:(amount,label,_origin,damageType)=>this.hurt(amount,label,'body',undefined,{attackerId:'player',label,damageType}),
      flash:(strength,duration)=>this.throwableWorld.flashPlayer(strength,duration)};
    yield* this.enemies.throwableActors();
  }

  private updateThrowables(dt:number) {
    const p=this.player;
    this.throwableWorld.update(dt,{x:p.x,y:p.eyeY+p.viewBob(this.settings),z:p.z});
    this.audio.flashStatus(this.throwableWorld.flash);
  }

  private caption(text:string,origin:Point) {
    if (!this.settings.subtitles) return;
    const p=this.player;
    const offset=(origin.x-p.x)*Math.cos(p.yaw)-(origin.z-p.z)*Math.sin(p.yaw);
    this.captionText=text+(Math.abs(offset)>2 ? offset>0 ? ' · 右侧' : ' · 左侧' : ' · 附近');
    this.captionTime=2.4;
  }

  private transferLabel(site:typeof coastalTransfers[number]) {
    return raidMaps[site.targetMapId].name+' · 路线暂未开放';
  }

  hud():HudData {
    const p=this.player,c=this.combat,id=c.id,weapon=c.stats;
    const throwable=this.throwableController.id;
    const nearby=this.control ?? this.exit;
    const marketPrompt=this.market && nearby ? this.market.label(nearby.id as MarketExitId,this.elapsed) : '';
    const target=this.target;
    const targetCrack=target && opening[target.kind].crack ? this.crackOf(target) : undefined;
    const progress=this.activeExit ? 1-this.extracting/this.map.extractSeconds : this.controlJob ? 1-this.controlJob.left
      : this.search ? 1-this.search.remaining/this.search.duration
      : targetCrack ? 1-targetCrack.remaining/targetCrack.duration : -1;
    const prompt=this.activeExit ? '保持在撤离区内'
      : this.search ? (this.search.mode==='wire' ? '接线中 · 保持站定' : '搜索中 · 保持站定')
      : this.controlJob ? '操作中 · 保持站定' : this.control ? (this.market?.state(this.control.id,this.elapsed)==='READY' ? 'E  启动控制装置' : marketPrompt)
      : this.exit ? (!this.availableExits.includes(this.exit) ? '当前出生路线未开放此出口' :
        this.market && this.market.state(this.exit.id as MarketExitId,this.elapsed)!=='OPEN' ? marketPrompt : 'E  请求撤离')
      : this.doorTarget ? this.doorTarget.prompt(p,this.hasDoorKey(this.doorTarget))
      : target ? (target.searched ? 'E  查看 '+target.name
        : targetCrack ? `破解中 · 剩余 ${Math.ceil(targetCrack.remaining)} 秒`
        : 'E  '+(target.cracked ? '开箱 ' : opening[target.kind].crack ? '破解 ' : '搜索 ')+target.name)
      : this.transfer ? 'E  '+this.transferLabel(this.transfer) : '';
    /* 破解中的容器在 HUD 上常驻一条：玩家跑到隔壁房间也知道还剩几秒。 */
    let breaking:Breaking|undefined;
    for (const item of this.cracks) if (!breaking || item.remaining<breaking.remaining) breaking=item;
    const crackText=breaking ? `${breaking.cache.name} · 破解 ${Math.ceil(breaking.remaining)} 秒` : '';
    /* 主动饰品要显示剩余时间与冷却；触发型只在冷却期露一行，避免常驻占屏 */
    const charm=p.kit.gear.charm,charmCost=charmRule(charm?.id)?.cost??0;
    let charmText='',charmUrgent=false;
    if (charm?.id==='charm_borrowed_lung') {
      if (p.sprintFree>0) {charmText=`借来的肺 · ${p.sprintFree.toFixed(1)} 秒`;charmUrgent=true;}
      else if (this.charmCooldown>0) charmText=`借来的肺 · 冷却 ${Math.ceil(this.charmCooldown)} 秒`;
      else if (charm.integrity!>=charmCost) charmText='V  借来的肺 · 冲刺不耗体力';
    } else if (charm?.id==='charm_craven_tail' && this.charmCooldown>0) {
      charmText=`怯懦者的尾巴 · 冷却 ${Math.ceil(this.charmCooldown)} 秒`;
    } else if (charm?.id==='charm_molt') {
      /* 流血时才提示可释放；没有流血就只在冷却期露一行，避免常驻占屏 */
      if (p.injuries.bleeding) {
        charmText=this.charmCooldown>0 ? `蜕壳 · 冷却 ${Math.ceil(this.charmCooldown)} 秒` : 'V  蜕壳 · 清除流血';
        charmUrgent=this.charmCooldown<=0;
      } else if (this.charmCooldown>0) charmText=`蜕壳 · 冷却 ${Math.ceil(this.charmCooldown)} 秒`;
    } else if ((charm?.id==='charm_scapegoat'||charm?.id==='charm_silent_tongue') && this.charmCooldown>0) {
      charmText=`${items[charm.id].name} · 冷却 ${Math.ceil(this.charmCooldown)} 秒`;
    }
    /* 不眠之眼的屏幕标记：已标记敌人在屏幕上的归一化坐标，透墙可见 */
    const marks:{x:number;y:number;edge:boolean}[]=[];
    if (charm?.id==='charm_sleepless_eye' && this.charmMarks.size) {
      for (const id of this.charmMarks.keys()) {
        const unit=this.enemies.units.find(u=>u.id===id);
        if (!unit||unit.gone||unit.state==='dead') continue;
        this.markProj.set(unit.x,1.5,unit.z).project(this.view.camera);
        marks.push({x:this.markProj.x*.5+.5,y:-this.markProj.y*.5+.5,edge:this.markProj.z>1});
      }
    }
    return {
      ammoWheel:c.ammoWheel,hp:Math.ceil(p.hp),hpMax:p.hpMax,injuries:p.injuries.readings(),
      medicalWheel:this.medicalWheel,quickMedicine:this.preferredMedicine(quickMedicineGroups(p.kit)),
      treatment:this.treatment&&{name:items[this.treatment.id].name,remaining:this.treatment.remaining,duration:this.treatment.duration,
        phase:this.treatment.kind==='health'?(this.treatment.preparing?'startup':'recovery'):undefined},
      stamina:Math.ceil(p.stamina),staminaMax:p.staminaMax,time:Math.ceil(this.clock.remaining),
      weapon:throwable ? items[throwable].name : id ? items[id].name : knifeName,
      rounds:c.entry?.rounds ?? 0,reserve:c.reserve,knife:c.usingKnife||Boolean(throwable),
      ammo:throwable ? '按住左键或右键预览 · 松开投出 · R 切换' : c.usingKnife ? c.melee.label : c.reload>0 ? '装填中' :
        c.cycling ? (weapon?.cycle?.kind==='bolt'?'拉栓中':'泵动中') : weapon&&c.entry
        ? items[loadedAmmo(c.entry,weapon.ammo).at(-1)?.id??c.entry.preferredAmmo??weapon.ammo].name+' / '+
          (weapon.automatic?'自动':weapon.cycle?.kind==='bolt'?'栓动':weapon.cycle?.kind==='pump'?'泵动':'半自动') : '',
      armor:Math.ceil(p.kit.gear.armor?.integrity ?? 0),area:this.map.area(p.x,p.z,p.feet),heading:(((-p.yaw*180/Math.PI)%360)+360)%360,
      extraction:this.extracting,exit:this.activeExit?.name ?? this.exit?.name ?? '',prompt,progress,
      crack:crackText,crackUrgent:Boolean(breaking && breaking.remaining<=5),
      charm:charmText,charmUrgent,marks,
      damage:p.damaged,hit:c.hit,headshot:c.headshot,ads:p.ads,aimSettle:p.aimSettle,aiming:this.aiming,moving:p.speed,
      caption:this.captionTime>0 ? this.captionText : p.damaged>.6 ? this.damageLabel+' · 受伤' : '',
      cross:c.gunplay.crosshair(),
    };
  }

  render(preview?:AdsMotionPreview) {
    const p=this.player,c=this.combat;
    const held=this.throwableController;
    const ads=preview?1:p.ads;
    const zoom=activeMagnification(c.stats?.zoom??1,ads);
    const baseFov=71-ads*19+p.sprint*3*(1-ads);
    const fov=zoom===1 ? baseFov : Math.atan(Math.tan(baseFov*Math.PI/360)/zoom)*360/Math.PI;
    const handlingPitch=preview||held.active ? 0 : c.handlingPitch*ads/Math.sqrt(zoom);
    this.view.aim(p.x,p.eyeY+(preview?0:p.viewBob(this.settings)),p.z,held.active?p.yaw:c.aimYaw,
      (held.active?p.pitch:c.aimPitch)+this.throwableWorld.shake+handlingPitch,fov);
    this.view.throwableHeld(held.id,p.phase,Math.min(1,p.speed/4),held.progress,held.released,held.low);
    if (!held.active) this.combat.render(preview);
    const origin=held.previewing?throwOrigin(this.collision,p.x,p.eyeY,p.z,p.yaw):undefined;
    this.throwableWorld.preview(held.id,held.low,origin,p.yaw,p.pitch);
    this.throwableWorld.render(this.view.camera.quaternion);
    this.view.draw(true,this.throwableWorld.smokeFog,this.throwableWorld.flash);
  }

  finish(outcome:Result['outcome']) {
    if (!this.running) return;
    this.running=false;
    const entries=[...kitEntries(this.player.kit),...carriedContainerGrids(this.player.kit).flat()];
    const secure=this.player.kit.secure ?? [];
    const secured=[...secure,...secure.flatMap(entry=>entry.contents?.flat()??[])];
    /* 饰品不跟随普通掉落：死亡时也留在装备位，所以不算进损失。 */
    const charm=this.player.kit.gear.charm;
    const caseItem=this.player.kit.gear.secure;
    const kept=outcome==='escaped' ? entries : [...secured,...(caseItem?[caseItem]:[]),...(charm?[charm]:[])];
    const found=kept.filter(entry => entry.found);
    this.events.finish({
      outcome, exit:outcome==='escaped' ? this.activeExit?.name : undefined, elapsed:this.elapsed,
      ...(this.experience&&this.map.id!=='range'?{experience:this.experience.report(this.map.id,outcome)}:{}),
      kills:this.kills,searched:this.searched,found:found.reduce((n,e)=>n+e.qty,0),
      ...(this.stationSearches.size?{stationSearches:[...this.stationSearches]}:{}),
      haul:found.reduce((n,e)=>n+takeValue(e),0),
      lost:entries.reduce((n,e)=>n+(kept.includes(e)?0:takeValue(e)),0),
      secured:outcome==='escaped' ? 0 : secured.reduce((n,e)=>n+e.qty,0),
    });
  }

  dispose() {
    this.audio.marketDoor(false);
    this.openLootPanel();
    this.audio.setHearing(defaultHearing);
    this.audio.flashStatus(0);
    this.throwableWorld.dispose();
    this.enemies.dispose();
    this.caches.forEach(cache => { if (cache.model) this.view.assets.disposeCache(cache.model); });
    this.view.resetEffects();
    this.audio.ambience(false);
  }
}
