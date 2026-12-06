import './style.css';
import './skin-art.ts';
import { firearmSlots, isFirearmSlot, items, merchantBuys, merchantOfferUnitPrice, slots, vendors, weapons } from './data.ts';
import type { Slot, WeaponId } from './data.ts';
import { Audio } from './audio.ts';
import { HideoutMusic } from './hideout-music.ts';
import { Input } from './input.ts';
import { carriedContainerGrids, carriedGrids, compatible, equipmentMove, insert, isLoaded, isPortableContainer, kitEntries, packItem, pruneQuick, quickGrids, remove, splitStack, stack, storeInContainer, transfer, transferAcross, warehouseAmmoGrids } from './inventory.ts';
import { isTreatmentMedicine } from './health-medicine.ts';
import { manualMedicineKeys } from './quick-medicine.ts';
import { armorRepairQuote } from './armor-service.ts';
import { raidMaps } from './raid-maps.ts';
import { fillWeather, weatherAt, weatherConfig } from './coastal-weather.ts';
import type { MapId } from './raid-maps.ts';
import type { MarketExitId } from './supermarket.ts';
import type { Kit, SlotTarget, Stack } from './inventory.ts';
import { Raid, cacheGrids } from './raid.ts';
import { rangeKit, shootingRangeMap } from './shooting-range.ts';
import { RangeAdsPanel } from './range-ads-panel.ts';
import { HandTuningPanel } from './hand-tuning-panel.ts';
import type { Cache } from './raid.ts';
import { brickPurchaseBlock, decode, Saves, stashHasRoom, supplyRelief } from './save.ts';
import { isSecureCase, secureCaseUpgrade } from './secure-case.ts';
import type { Result, Settings } from './save.ts';
import { UI, credits } from './ui.ts';
import type { PlayPanel, Tab } from './ui.ts';
import { View } from './view.ts';
import { preloadGunModels } from './gun-glb.ts';
import { preloadItemModels } from './item-glb.ts';
import { ViewModelPanel } from './viewmodel-panel.ts';
import { findAvailablePosition, gridOf, movePlaced } from './grid-inventory.ts';
import { applyStashLayout, compactStash, stashSnapshot } from './stash-arrangement.ts';
import type { StashArrangement } from './stash-arrangement.ts';
import { facilities, isFacility, trainingBenefits } from './hideout-facilities.ts';
import { HideoutInterior } from './hideout-interior.ts';
import type { Inventory } from './grid-inventory.ts';
import type { InventoryMove, SacMove } from './grid-inventory-ui.ts';
import { isGlutSac, sacRejections, sacVerdict, swallow } from './glut-sac.ts';
import { StorageLayoutEditor } from './storage-layout-editor.ts';
import { currentStorageLayouts, serializeStorageLayouts, STORAGE_LAYOUT_KEY, useStorageLayouts } from './storage-layout.ts';
import type { StorageLayouts } from './storage-layout.ts';
import { attachmentIds, modSlots } from './weapon-stats.ts';
import { WeaponModPanel } from './weapon-mod-panel.ts';
import { installInventoryAttachment, removeInventoryAttachment } from './weapon-mods.ts';
import { AppearancePanel } from './appearance-panel.ts';
import { isSkin, skins } from './skins.ts';
import { caliberMatches, isAmmo } from './ballistics-data.ts';
import { changeGunAmmo } from './ammo-handling.ts';
import { BallisticsDebug, debugCombatItems } from './ballistics-debug.ts';
import { RaidClock, TimeManager, simulationStep, timeConfig, worldTimeText } from './game-time.ts';
import { daylightAt, lightPeriod } from './daylight.ts';
import { merchantOfferBlock, refreshMerchantStock, reserveMerchantStock } from './merchant-stock.ts';
import { mainQuestIds, questCategories } from './quests.ts';
import { quoteSale, refreshMarket } from './market-index.ts';
import type { QuestCategory, QuestId } from './quests.ts';
import { questExperience, recyclerLevel } from './recycler-experience.ts';

const tabs:Tab[]=['home','brief','stash','trade','quests','mail','settings'];

class Game {
  private readonly marketDebug=import.meta.env.DEV && new URLSearchParams(location.search).has('market-debug');
  private readonly modDebug=import.meta.env.DEV && new URLSearchParams(location.search).has('mod-debug');
  private readonly combatDebug=import.meta.env.DEV && new URLSearchParams(location.search).has('combat-debug');
  private readonly qaDebug=import.meta.env.DEV && new URLSearchParams(location.search).has('qa');
  private saves=this.modDebug||this.combatDebug ? new Saves({
    getItem:key=>sessionStorage.getItem((this.combatDebug?'combat-debug:':'mod-debug:')+key),
    setItem:(key,value)=>sessionStorage.setItem((this.combatDebug?'combat-debug:':'mod-debug:')+key,value),
  }) : this.marketDebug ? new Saves({getItem:()=>null,setItem:()=>{}}) : new Saves();
  private readonly time = new TimeManager(() => this.saves.profile.time);
  private lastTimeCheckpoint = this.saves.profile.time.playTime;
  private lastFacilitySecond = -1;
  private lastMerchantSecond = -1;
  private lastWorldMinute = -1;
  private departureWait = 0;
  private raidSequence = 0;
  private mapId:MapId=this.marketDebug ? 'supermarket' : 'sector07';
  private audio=new Audio();
  private music=new HideoutMusic();
  private view?:View;
  private viewModelPanel?:ViewModelPanel;
  private rangeAdsPanel?:RangeAdsPanel;
  private handTuningPanel?:HandTuningPanel;
  private input?:Input;
  private ui:UI;
  private interior?:HideoutInterior;
  private storageEditor?:StorageLayoutEditor;
  private weaponModPanel?:WeaponModPanel;
  private appearancePanel?:AppearancePanel;
  private ballisticsDebug?:BallisticsDebug;
  private lastCombatLog?:Raid['combatLog'];
  private raid?:Raid;
  private panel:PlayPanel=null;
  private cache?:Cache;
  private interruptedPanel?:{panel:PlayPanel;cache?:Cache};
  private tab:Tab='home';
  private stashPreview?:{layout:StashArrangement;revision:number};
  private stashUndo?:{layout:StashArrangement;snapshot:string;revision:number};
  private state:'hideout'|'raid'|'result'='hideout';
  private confirmReset=false;
  private confirmAbandon=false;
  private last=0;
  private frame=0;
  private step=0;
  private lastBriefFrame=-Infinity;
  private briefPreviewBlocked=false;
  private readonly reduceBriefMotion=matchMedia('(prefers-reduced-motion: reduce)');
  private waitingForPointer=false;
  private viewError='';
  private controller=new AbortController();

  constructor() {
    if (this.modDebug && !sessionStorage.getItem('mod-debug:seeded')) {
      for (const id of ['ar56','ar56','akm',...attachmentIds] as const) insert(this.saves.profile.stash,stack(id));
      insert(this.saves.profile.kit.pockets![2],stack('ammo_556_m193',30));
      this.saves.write();
      sessionStorage.setItem('mod-debug:seeded','1');
    }
    if (this.combatDebug&&!sessionStorage.getItem('combat-debug:seeded')) {
      for (const id of debugCombatItems()) insert(this.saves.profile.stash,stack(id,items[id].kind==='ammo'?12:1));
      this.saves.write();
      sessionStorage.setItem('combat-debug:seeded','1');
    }
    this.ui=new UI(document.querySelector('#app')!,document.querySelector('#notice')!,this.action,this.moveInventory,this.checkInventoryDrop,cue => {this.audio.wake();this.audio.ui(cue);});
    try {
      this.view=new View(document.querySelector('#viewport')!);
      this.input=new Input(this.view.canvas,(locked,voluntary) => this.pointerChanged(locked,voluntary),
        ()=>this.interrupted(true),this.pointerDenied);
      this.viewModelPanel=new ViewModelPanel(this.view.knifeRig,this.closeViewModel);
    } catch {
      this.viewError='无法初始化 3D 场景。请在启用 WebGL 2 的桌面浏览器中打开游戏。';
    }
    this.applySettings();
    this.hideout(this.marketDebug?'brief':'home');
    if (this.combatDebug) this.ballisticsDebug=new BallisticsDebug(()=>{
      this.ballisticsDebug?.update(this.view?.dynamic,this.raid);this.raid?.render();
    },entry=>{
      if (this.state!=='hideout') return '请回藏身处后生成物品';
      const added=insert(this.saves.profile.stash,entry);
      if (added) {
        this.saves.write();
        if (this.tab==='stash') this.hideout('stash');
      }
      const unit=isAmmo(entry.id)?'发':'件';
      return added===entry.qty?`已生成 ${added} ${unit}`:`仓库空间不足，已生成 ${added} / ${entry.qty} ${unit}`;
    });
    const {signal}=this.controller;
    window.addEventListener('resize',() => this.view?.resize(),{signal});
    document.addEventListener('keydown',this.key,{signal});
    document.addEventListener('click',event=>{
      if (event.isTrusted&&this.state==='hideout') this.music.wake();
    },{signal});
    document.addEventListener('visibilitychange',() => {
      if (document.hidden) this.pauseInterruptedRaid();
      this.time.update();
      this.updateFacilities(true);
      this.refreshWeatherTimeline();
      this.updateMerchantStock();
      this.checkpointTime(true);
    },{signal});
    window.addEventListener('pagehide',event => {
      if (event.persisted) this.pauseInterruptedRaid();
      this.time.pause('page-hide');
      this.saves.advanceFacilities();
      this.refreshWeatherTimeline();
      this.checkpointTime(true);
    },{signal});
    window.addEventListener('pageshow',() => this.time.resume('page-hide'),{signal});
    /* 浏览器拒绝锁定时，可以点击画面重试。 */
    this.view?.canvas.addEventListener('pointerdown',() => {
      if (this.state!=='raid' || this.panel || this.tuningViewModel || this.input?.locked) return;
      this.requestFieldLock();
    },{signal});
    this.frame=requestAnimationFrame(this.loop);
    if (import.meta.hot) import.meta.hot.dispose(() => this.dispose());
  }

  private applySettings() {
    const config=this.saves.profile.settings;
    this.view?.settings(config);
    this.audio.setVolume(config.volume);
    this.music.setVolume(config.volume);
  }

  private dispose() {
    this.interior?.dispose();
    this.ballisticsDebug?.dispose();
    this.appearancePanel?.dispose();
    this.storageEditor?.dispose();
    cancelAnimationFrame(this.frame);
    this.controller.abort();
    this.input?.dispose();
    this.raid?.dispose();
    this.audio.dispose();
    this.music.dispose();
    this.viewModelPanel?.dispose();
    this.rangeAdsPanel?.dispose();
    this.handTuningPanel?.dispose();
    this.view?.dispose();
    this.ui.dispose();
  }

  private readonly loop=(now:number) => {
    this.frame=requestAnimationFrame(this.loop);
    const delta=this.last ? Math.min(.09,(now-this.last)/1000) : 0;
    this.last=now;
    this.time.update();
    this.updateFacilities();
    this.refreshWeatherTimeline();
    this.updateMerchantStock();
    this.checkpointTime();
    const raid=this.raid;
    if (this.state==='hideout') {
      if (this.tab==='brief'&&this.view&&!this.briefPreviewBlocked&&!document.hidden&&now-this.lastBriefFrame>=1000/30) {
        this.lastBriefFrame=now;
        const {time,weather}=this.saves.profile;
        const target=time.worldTime+this.departureWait*60;
        try {this.view.preview(this.mapId,now/1000,daylightAt(target),weatherAt(weather,target),this.reduceBriefMotion.matches);}
        catch (error) {this.briefPreviewBlocked=true;console.error(error);}
      }
    } else if (raid && this.rangeAdsPanel?.open) {
      this.step=0;
      raid.render(this.rangeAdsPanel.preview(now));
    } else if (raid && this.handTuningPanel?.open) {
      this.step=0;
      raid.render(this.handTuningPanel.preview());
    } else if (raid && this.viewModelPanel?.open) {
      this.step=0;
      raid.render();
    } else if (raid && !this.time.paused) {
      const profile=this.saves.profile;
      const weather=weatherAt(profile.weather,profile.time.worldTime);
      if (raid.setWeather(weather)) this.ui.updateRaidWeather(raid.weather);
      raid.setWorldTime(profile.time.worldTime);
      raid.processClock();
      this.step+=delta;
      while (this.step>=simulationStep && this.raid===raid && !this.time.paused) {
        this.step-=simulationStep;
        if (this.inventoryWorld || !this.input?.locked) raid.updateWhileManaging(simulationStep);
        else raid.update(simulationStep);
      }
      if (this.raid===raid) {
        this.ui.update(raid.hud());
        if (this.panel==='map') this.ui.updateExits(raid.exitReports);
        if (this.panel==='inventory' && this.cache) this.ui.updateLootSearch(this.cache);
        if (!this.panel) {
          this.ballisticsDebug?.update(this.view?.dynamic,raid);
          raid.render();
        }
      }
    } else {
      this.step=0;
    }
  };

  private get inventoryWorld() { return this.panel==='inventory'||this.panel==='status'||this.panel==='map'; }
  private get tuningViewModel() {return this.viewModelPanel?.open || this.rangeAdsPanel?.open || this.handTuningPanel?.open;}

  private refreshWeatherTimeline() {
    const profile=this.saves.profile;
    const seconds=profile.time.worldTime;
    const minute=Math.floor(seconds/60);
    const segments=profile.weather.segments;
    if (minute!==this.lastWorldMinute||segments[0].endAt<=seconds||segments.at(-1)!.endAt<=seconds+weatherConfig.forecastSeconds) {
      this.lastWorldMinute=minute;
      fillWeather(profile.weather,seconds);
      if (this.state==='hideout'&&(this.tab==='home'||this.tab==='brief'))
        this.ui.updateWorldSchedule(seconds,this.departureWait,profile.weather);
    }
  }

  private updateMerchantStock(immediate=false) {
    const profile=this.saves.profile;
    const second=Math.floor(profile.time.playTime);
    if (!immediate && second===this.lastMerchantSecond&&profile.time.playTime<profile.market.nextAt) return;
    this.lastMerchantSecond=second;
    const marketChanged=refreshMarket(profile.market,profile.time.playTime);
    const refreshed=refreshMerchantStock(profile.merchantStock,profile.time.playTime,profile.merchantLoyalty);
    if (refreshed||marketChanged) this.checkpointTime(true);
    this.ui.updateMarket(profile);
    if (this.state!=='hideout'||this.tab!=='trade'||!this.ui.merchant) return;
    if (refreshed && this.ui.merchant.mode==='buy') this.hideout('trade');
    else this.ui.updateMerchantCountdown(profile);
  }

  private checkpointTime(force=false) {
    const playTime=this.saves.profile.time.playTime;
    if (playTime===this.lastTimeCheckpoint || !force && playTime-this.lastTimeCheckpoint<timeConfig.checkpointSeconds) return;
    this.lastTimeCheckpoint=playTime;
    this.saves.checkpointTime();
  }

  private updateFacilities(immediate=false) {
    const profile=this.saves.profile;
    const second=Math.floor(profile.time.playTime);
    if (!immediate&&second===this.lastFacilitySecond) return;
    this.lastFacilitySecond=second;
    const completed=this.saves.advanceFacilities();
    if (completed.includes('training')) {
      this.raid?.player.applyTraining(trainingBenefits(profile.facilities.training.level));
      this.ui.updateTraining(profile);
    }
    if (completed.length) {
      if (this.state==='hideout'&&(this.tab==='home'||this.tab==='stash'&&completed.includes('stash'))) this.hideout(this.tab);
      this.ui.toast(completed.map(id=>`${facilities[id].name} Lv.${profile.facilities[id].level}`).join('、')+' 施工完成');
    }
    if (this.state==='hideout'&&this.tab==='home') this.ui.updateFacilityTimers(profile);
  }

  private hideout(tab:Tab) {
    this.ballisticsDebug?.update(undefined,undefined);
    this.state='hideout';
    this.tab=tab;
    this.music.setScene(tab==='trade'&&this.ui.merchant?'shop':'hideout');
    const revision=this.saves.inventoryRevision;
    const previewExpired=Boolean(this.stashPreview&&tab==='stash'&&this.stashPreview.revision!==revision);
    if (tab!=='stash'||previewExpired) this.stashPreview=undefined;
    if (this.stashUndo?.revision!==revision) this.stashUndo=undefined;
    this.ui.stashArrangement=this.stashPreview?.layout;
    this.ui.canUndoStash=Boolean(this.stashUndo);
    this.lastBriefFrame=-Infinity;
    this.briefPreviewBlocked=false;
    this.ui.hideout(tab,this.saves.profile,this.viewError || this.saves.message,this.confirmReset,this.mapId,this.departureWait);
    if (previewExpired) this.ui.toast('库存已变动，请重新整理');
  }

  private deploy(training=false) {
    if (!this.view || !this.input || this.state!=='hideout') { if (this.viewError) this.ui.toast(this.viewError);return; }
    this.audio.wake();
    this.time.pause('loading');
    try {
      const map=training ? shootingRangeMap : raidMaps[this.mapId];
      const wait=training?0:this.departureWait*60;
      const worldAtEntry=this.saves.profile.time.worldTime+wait;
      this.refreshWeatherTimeline();
      const weather=training?undefined:weatherAt(this.saves.profile.weather,worldAtEntry);
      this.view.setMap(map.id,weather?.type);
      // Leave the equipped items in storage if the 3D raid cannot be prepared.
      const params=import.meta.env.DEV?new URLSearchParams(location.search):undefined;
      const legendArea=params?.get('director');
      const legendCompany=params?.get('company');
      const directorDebug=params?.has('director')?{
        area:legendArea==='broadcast'||legendArea==='security'?legendArea:undefined,
        company:legendCompany!==null&&legendCompany!==undefined&&/^[1-4]$/.test(legendCompany)?Number(legendCompany)-1:undefined,
      } as const:undefined;
      const profile=this.saves.profile;
      const kit=training ? rangeKit(profile.kit) : profile.kit;
      const clock=new RaidClock(`${map.id}:${++this.raidSequence}`,map.seconds);
      const raid=new Raid(this.view,this.audio,this.input,kit,this.saves.profile.settings,clock,{
        finish:result => this.finish(result),
        inventory:cache => this.openPanel('inventory',cache),
        map:() => this.openPanel('map'),
        notice:text => this.ui.toast(text),
        inventoryChanged:()=>this.inventoryChanged(),
        capacityChanged:entry=>this.ui.updateMedicalCapacity(entry),
      },map,weather,directorDebug,worldAtEntry,params?.has('throwable-debug'),this.combatDebug,
      trainingBenefits(profile.facilities.training.level),profile.quests.tutorial==='complete'&&profile.quests.recovery==='records'&&profile.quests.ready!=='records');
      if (map.id!=='range'&&raid.experience) {
        if (wait) this.time.skipWorldTime(wait);
        this.departureWait=0;
        const before=profile.recycler.totalExp;
        this.saves.deploy({id:raid.experience.id,map:map.id});
        raid.experience.addEntryDiscovery(profile.recycler.totalExp-before);
        if (this.saves.message && this.saves.message.includes('写入失败')) this.ui.toast(this.saves.message);
      }
      this.time.startRaid(clock);
      this.ballisticsDebug?.reset();
      this.lastCombatLog=undefined;
      this.raid=raid;
      this.state='raid';
      this.music.setScene(null);
      this.panel=null;
      this.step=0;
      this.cache=undefined;
      this.confirmAbandon=false;
      this.syncRaid();
      this.resume();
      this.input.enterFullscreen();
    } catch (error) {
      console.error(error);
      if (!this.raid) {
        this.time.endRaid();
        this.view.setMap('sector07');
      }
      this.ui.toast('行动场景初始化失败');
    } finally {
      this.last=0;
      this.time.resume('loading');
    }
  }

  private previewDeparture(value:string) {
    if (this.tab!=='brief'||this.state!=='hideout') return;
    const minutes=Number(value);
    if (!Number.isInteger(minutes)||minutes<0||minutes*60>timeConfig.maxSkipSeconds) return;
    this.departureWait=minutes;
    const profile=this.saves.profile;
    this.ui.updateWorldSchedule(profile.time.worldTime,minutes,profile.weather);
  }

  private confirmWait() {
    if (this.tab!=='brief'||this.state!=='hideout') return;
    const seconds=this.departureWait*60;
    if (!this.time.skipWorldTime(seconds)) return;
    const time=this.saves.profile.time;
    if (!this.saves.write()) {
      time.worldTime-=seconds;
      this.ui.toast(this.saves.message);
      return;
    }
    this.departureWait=0;
    this.refreshWeatherTimeline();
    this.ui.toast('已等到 '+worldTimeText(time.worldTime));
  }

  private pauseInterruptedRaid() {
    if (!this.raid || this.panel==='pause') return;
    this.viewModelPanel?.hide();
    this.rangeAdsPanel?.hide();
    this.handTuningPanel?.hide();
    this.interruptedPanel={panel:this.panel,cache:this.cache};
    this.openPanel('pause',undefined,true);
    this.time.resume('viewmodel');
  }

  private pointerChanged(locked:boolean,voluntary:boolean) {
    if (!this.raid) return;
    if (locked) {
      if (this.panel || this.tuningViewModel || document.hidden || !document.hasFocus()) {
        this.input?.release();return;
      }
      this.waitingForPointer=false;
      this.last=0;
      this.ui.pointerPrompt(false);
      this.raid.cleanupDrops();
      return;
    }
    if (!voluntary && !this.waitingForPointer) this.interrupted();
  }

  private interrupted(includeInventory=false) {
    if (this.raid && (!this.panel || includeInventory && this.inventoryWorld) && !this.tuningViewModel)
      this.pauseInterruptedRaid();
  }

  private readonly pointerDenied=()=>{
    if (this.raid && !this.panel && this.waitingForPointer) this.ui.pointerPrompt(true);
  };

  private requestFieldLock() {
    if (!this.raid || this.panel || this.tuningViewModel || document.hidden) return;
    if (document.pointerLockElement===this.input?.canvas) return;
    this.waitingForPointer=true;
    this.ui.pointerPrompt(true);
    this.input?.lock(this.pointerDenied);
  }

  private openPanel(panel:Exclude<PlayPanel,null>,cache?:Cache,preserveInteraction=false) {
    if (!this.raid) return;
    if (panel==='pause') {
      this.time.pause('raid-pause');
      this.checkpointTime(true);
    } else if (this.panel==='pause') {
      this.interruptedPanel=undefined;
      this.last=0;
      this.time.resume('raid-pause');
    }
    if (panel==='inventory') this.audio.bagZip();
    this.waitingForPointer=false;
    this.panel=panel;
    this.cache=cache;
    this.input?.release();
    this.raid.suspend(preserveInteraction);
    if (!preserveInteraction) this.raid.openLootPanel(panel==='inventory' ? cache : undefined);
    if (this.inventoryWorld) this.raid.resume();
    this.syncRaid();
  }

  private syncRaid() {
    const raid=this.raid;
    if (!raid) return;
    this.ui.raid(this.panel,raid.player.kit,this.cache,raid.player,-raid.player.yaw,this.confirmAbandon,raid.training,
      raid.combat.id==='ar56' && !raid.combat.usingKnife);
    this.ui.updateRaidWeather(raid.weather);
    this.ui.coastalConditions(raid.availableExits);
    this.ui.updateExits(raid.exitReports);
    const hud=raid.hud();
    const ads=this.rangeAdsPanel?.open?1:this.handTuningPanel?.open?this.handTuningPanel.ads:undefined;
    this.ui.update(ads===undefined?hud:{...hud,ads,aiming:ads===1});
    this.ui.pointerPrompt(!this.panel && this.waitingForPointer);
  }

  private resume() {
    if (!this.raid || document.hidden) return;
    const closed=this.cache;
    this.panel=this.interruptedPanel?.panel ?? null;
    this.cache=this.interruptedPanel?.cache;
    this.interruptedPanel=undefined;
    this.confirmAbandon=false;
    this.raid.openLootPanel(this.cache);
    this.raid.resume();
    this.audio.wake();
    this.syncRaid();
    this.requestFieldLock();
    this.last=0;
    this.time.resume('raid-pause');
    this.time.resume('viewmodel');
    if (closed) this.ui.toast('已离开 '+closed.name);
  }

  private finish(result:Result) {
    const raid=this.raid;
    if (!raid) return;
    this.time.endRaid();
    this.lastCombatLog=raid.combatLog;
    this.ballisticsDebug?.update(undefined,undefined);
    this.state=raid.training?'hideout':'result';
    this.raid=undefined;
    this.panel=null;
    this.cache=undefined;
    this.interruptedPanel=undefined;
    this.viewModelPanel?.hide();
    this.rangeAdsPanel?.hide();
    this.handTuningPanel?.hide();
    this.waitingForPointer=false;
    this.input?.endSession();
    const compensated=!raid.training&&this.saves.finish(result,raid.player.kit);
    if (raid.training) this.checkpointTime(true);
    this.time.resume('raid-pause');
    this.time.resume('viewmodel');
    this.time.pause('loading');
    try {
      raid.dispose();
      this.view?.setMap('sector07');
      if (raid.training) {this.hideout('brief');return;}
      if (result.outcome==='escaped') this.audio.play('extract');
      else if (result.outcome==='dead') this.audio.fallen();
      this.ui.result(result,raid.map.name,raid.damageReview.entries);
      if (compensated) this.ui.toast('回收调度寄来一封补偿邮件');
      if (result.outcome==='dead') this.ballisticsDebug?.showDeath(this.lastCombatLog);
      this.music.setScene('hideout');
    } finally {
      this.last=0;
      this.time.resume('loading');
    }
  }

  private readonly key=(event:KeyboardEvent) => {
    if (!this.raid) return;
    const code=event.code;
    if (event.repeat) {
      if (code==='Escape' && this.input?.capturesEscape) event.preventDefault();
      return;
    }
    const viewModel=this.viewModelPanel;
    if (this.handTuningPanel?.open) {
      if (code==='F9' || code==='Escape') {
        event.preventDefault();
        this.closeHandTuning();
      }
      return;
    }
    if (viewModel?.open) {
      if (code==='F8' || code==='Escape') {
        event.preventDefault();
        this.closeViewModel();
      }
      return;
    }
    if (code==='KeyX' && (this.raid.cancelMedicalWheel()||this.raid.cancelTreatment())) {
      event.preventDefault();
      this.ui.update(this.raid.hud());
      return;
    }
    if (code==='KeyX' && this.raid.training) {
      event.preventDefault();
      this.raid.finish('abandoned');
      return;
    }
    if (this.rangeAdsPanel?.open) {
      if (code==='Escape' || code==='F7') {
        event.preventDefault();
        this.closeRangeAds();
      }
      return;
    }
    if (code==='F7' && this.raid.training) {
      event.preventDefault();
      this.openRangeAds();
      return;
    }
    if (code==='F9' && (!this.panel || this.panel==='pause')) {
      event.preventDefault();
      this.openHandTuning();
      return;
    }
    if (code==='F8' && viewModel && !this.panel) {
      event.preventDefault();
      if (!this.raid.combat.usingKnife) {
        this.ui.toast('切换到小刀后按 F8 调试 ViewModel');
        return;
      }
      this.time.pause('viewmodel');
      viewModel.show();
      this.input?.release();
      this.raid.suspend();
      return;
    }
    if (code==='Escape') {
      if (!this.panel&&(this.raid.cancelMedicalWheel()||this.raid.combat.cancelAmmoWheel())&&this.input?.capturesEscape) {
        event.preventDefault();
        this.ui.update(this.raid.hud());
        return;
      }
      // In windowed fallback the native unlock is the signal to pause.
      if (!this.panel && this.input?.locked && !this.input.capturesEscape) return;
      event.preventDefault();
      if (this.confirmAbandon) {
        this.confirmAbandon=false;
        this.syncRaid();
        return;
      }
      if (this.panel) {this.resume();return;}
      this.openPanel('pause');
      return;
    }
    if (this.input?.locked) return;
    if (code==='KeyE' && this.panel==='inventory' && this.cache) {
      event.preventDefault();
      this.resume();
      return;
    }
    /* 面板打开时再按同一个键，等于关掉它：Tab 关背包/地图，M 只关地图 */
    if (!this.panel) return;
    if (code==='Tab' && this.inventoryWorld) {
      event.preventDefault();
      this.resume();
      return;
    }
    if (code==='KeyM' && this.panel==='map') {
      event.preventDefault();
      this.resume();
    }
  };

  private readonly closeViewModel=()=>{
    if (!this.viewModelPanel?.open) return;
    this.viewModelPanel.hide();
    this.resume();
  };

  private openRangeAds() {
    const raid=this.raid;
    if (!raid?.training || !this.view || this.tuningViewModel) return;
    if (!raid.combat.id) {this.ui.toast('切换到枪械后再调试开镜抖动');return;}
    this.time.pause('viewmodel');
    this.panel=null;
    this.waitingForPointer=false;
    (this.rangeAdsPanel??=new RangeAdsPanel(this.view.rangeAdsMotion,this.closeRangeAds)).show();
    this.input?.release();
    raid.suspend();
    this.syncRaid();
  }

  private readonly closeRangeAds=()=>{
    this.rangeAdsPanel?.hide();
    this.resume();
  };

  private openHandTuning() {
    const raid=this.raid,view=this.view;
    if (!raid || !view || this.tuningViewModel) return;
    if (raid.combat.id!=='ar56'||raid.combat.usingKnife) {
      this.ui.toast('切换到 M4A1 后再调试手部');
      return;
    }
    raid.combat.render({phase:0,pace:0,kickEnvelope:0,ads:0});
    const pose=view.ar56HandPose;
    if (!pose) return;
    this.time.pause('viewmodel');
    this.panel=null;
    this.confirmAbandon=false;
    this.waitingForPointer=false;
    (this.handTuningPanel??=new HandTuningPanel(view.ar56HandTunings,this.closeHandTuning,()=>this.syncRaid())).show(pose.variant);
    this.input?.release();
    raid.suspend();
    this.syncRaid();
  }

  private readonly closeHandTuning=()=>{
    this.handTuningPanel?.hide();
    this.resume();
  };

  private setOption(key:keyof Settings,value:string) {
    if (key==='volume' || key==='sensitivity' || key==='resolution') {
      const number=Number(value);
      if (!Number.isFinite(number)) return;
      this.saves.profile.settings[key]=number;
    } else if (key==='bob' || key==='subtitles') {
      this.saves.profile.settings[key]=value==='true';
    } else if (key==='aimMode' && (value==='hold'||value==='toggle')) {
      this.saves.profile.settings.aimMode=value;
    } else {
      return;
    }
    this.applySettings();
    if (!this.saves.write()) this.ui.toast(this.saves.message);
    if (key==='volume') {
      this.audio.wake();
      this.audio.play('ping');
    }
  }

  private applyStorageLayout(layouts:StorageLayouts) {
    const previous=currentStorageLayouts();
    useStorageLayouts(layouts);
    let adapted;
    try {
      adapted=decode(JSON.parse(JSON.stringify(this.saves.profile)));
      localStorage.setItem(STORAGE_LAYOUT_KEY,serializeStorageLayouts(layouts));
    } catch {
      useStorageLayouts(previous);
      throw new Error('布局无法保存，请检查本地存储是否可用。');
    }
    const total=(entries:Stack[])=>entries.reduce((sum,item)=>sum+item.qty,0);
    const added=total(adapted.overflow)>total(this.saves.profile.overflow);
    this.saves.profile=adapted;
    const saved=this.saves.write();
    this.hideout('stash');
    this.ui.toast(!saved ? this.saves.message : added ? '布局已应用，放不下的物品已移到待领取物资' : '容量布局已保存');
  }

  private arrangeStash(action:string) {
    if (this.tab!=='stash'||this.ui.inventoryDragging) return;
    if (action==='stash-arrange-cancel') {
      this.stashPreview=undefined;this.hideout('stash');return;
    }
    const grid=gridOf(this.saves.profile.stash)!;
    const revision=this.saves.inventoryRevision;
    if (!this.saves.storedInventoryMatches()) {
      this.stashPreview=undefined;this.stashUndo=undefined;this.hideout('stash');
      this.ui.toast('存档已变动或暂不可用，无法整理仓库');return;
    }
    if (action==='stash-arrange') {
      const layout=compactStash(grid);
      if (!layout) {this.ui.toast('当前布局无需整理');return;}
      this.stashPreview={layout,revision};
      this.hideout('stash');this.ui.scrollToStashStart();return;
    }
    const undo=action==='stash-arrange-undo';
    const transaction=undo?this.stashUndo:this.stashPreview;
    const expected=undo?this.stashUndo?.snapshot:this.stashPreview?.layout.snapshot;
    this.stashPreview=undefined;
    if (!transaction||!expected||transaction.revision!==revision||
        !applyStashLayout(grid,expected,undo?transaction.layout.before:transaction.layout.after)) {
      if (undo) this.stashUndo=undefined;
      this.hideout('stash');this.ui.toast(undo?'库存已变动，无法撤销':'库存已变动，请重新整理');return;
    }
    const snapshot=stashSnapshot(grid);
    if (!this.saves.write()) {
      applyStashLayout(grid,snapshot,undo?transaction.layout.after:transaction.layout.before);
      this.hideout('stash');this.ui.toast(this.saves.message);return;
    }
    this.stashUndo=undo?undefined:{layout:transaction.layout,snapshot,revision:this.saves.inventoryRevision};
    this.hideout('stash');
    if (undo) this.ui.toast('已撤销仓库整理');
  }

  private readonly action=(action:string,id:string,value:string) => {
    if (action==='hideout' && this.state==='result') { this.hideout('home');return; }
    if (action==='detach-attachment') {this.detachAttachment(id,value);return;}
    if (action==='open-storage'||action==='close-storage') {this.storageWindow(id,action==='open-storage');return;}
    if (this.raid) { this.raidAction(action,id,value);return; }
    /* 走到这里说明不在行动里：无餍之囊只肯在局内张口 */
    if (action==='open-sac') {this.ui.toast('只能在行动中打开无餍之囊');return;}
    if (this.state!=='hideout') return;
    if (this.tab==='quests'&&action==='quest-group'&&questCategories.includes(id as QuestCategory)) {
      const group=id as QuestCategory,open=this.ui.openQuestGroups;
      if (open.has(group)) open.delete(group);
      else open.add(group);
      this.hideout('quests');
      this.ui.focusQuestButton(action,group);
      return;
    }
    if (this.tab==='quests'&&action==='quest-select'&&mainQuestIds.includes(id as QuestId)) {
      this.ui.selectedQuest=id as QuestId;this.hideout('quests');
      this.ui.focusQuestButton(action,this.ui.selectedQuest);
      return;
    }
    if (this.tab==='quests'&&action==='quest-complete'&&mainQuestIds.includes(id as QuestId)) {
      const quest=id as QuestId,progress=this.saves.profile.recycler;
      const before=progress.totalExp;
      const error=this.saves.completeQuest(quest);
      if (error) {this.ui.toast(error);return;}
      const level=recyclerLevel(progress.totalExp).level;
      const promotion=level>recyclerLevel(before).level?` · 升至 Lv.${level}`:'';
      this.ui.selectedQuest=quest;
      this.audio.ui('confirm');this.hideout('quests');
      this.ui.toast(`任务已完成 · +${questExperience[quest]} EXP${promotion} · 奖励邮件已发送`);return;
    }
    if (action==='tutorial'&&this.tab==='quests'&&(id==='accept'||id==='prepare')) {
      const error=this.saves.tutorialAction(id);
      if (error) {this.ui.toast(error);return;}
      this.audio.ui('confirm');this.hideout('quests');
      return;
    }
    if (action==='mail-open'&&this.tab==='mail') {
      if (!this.saves.profile.mailbox.some(message=>message.id===id)) return;
      this.ui.selectedMail=id;
      this.hideout('mail');
      return;
    }
    if (action==='mail-claim'&&this.tab==='mail') {
      const error=this.saves.claimMail(id);
      if (error) {this.ui.toast(error);return;}
      this.audio.ui('confirm');this.hideout('mail');this.ui.toast('邮件附件已领取');
      return;
    }
    if (action.startsWith('stash-arrange')) {this.arrangeStash(action);return;}
    if (action==='stash-upgrade') {
      if (this.tab!=='stash'||this.ui.inventoryDragging||this.stashPreview) return;
      this.ui.selectFacility(this.saves.profile,'stash');
      this.hideout('home');
      return;
    }
    if (action==='facility-select'&&this.tab==='home'&&isFacility(id)) {
      this.ui.selectFacility(this.saves.profile,id);return;
    }
    if (this.tab==='home'&&['facility-build','facility-produce','facility-collect'].includes(action)) {
      this.time.update();
      this.updateFacilities(true);
      const error=action==='facility-produce'?this.saves.startProduction(id):!isFacility(id)?'设施不存在':
        action==='facility-build'?this.saves.buildFacility(id):this.saves.collectProduction(id);
      if (error) {this.ui.toast(error);return;}
      this.audio.ui('confirm');this.hideout('home');
      this.ui.toast(action==='facility-build'?'已安排施工':action==='facility-produce'?'已安排生产':'产物已存入仓库');
      return;
    }
    if (action==='hideout-enter'&&this.tab==='home'&&!this.interior?.open) {
      try {this.interior=new HideoutInterior(room=>this.ui.selectFacility(this.saves.profile,room));}
      catch (error) {console.error(error);this.ui.toast('无法加载藏身处室内场景');}
      return;
    }
    if (action==='storage-layout') {
      if (!import.meta.env.DEV||this.tab!=='settings') return;
      (this.storageEditor ??=new StorageLayoutEditor(layouts=>this.applyStorageLayout(layouts))).show();
      return;
    }
    const profile=this.saves.profile;
    const {stash,kit}=profile;
    if (action==='heal') {this.ui.toast('藏身处生命值已满');return;}
    if (action==='armor-repair'||action==='armor-repair-confirm') {
      if (this.tab!=='stash'&&(this.tab!=='trade'||this.ui.merchant?.id!=='mara')) return;
      const entry=[...stash,...kitEntries(kit),...this.ui.stashWindows.grids.flat()].find(item=>item.key===id);
      if (!entry) return;
      if (action==='armor-repair') {this.ui.showArmorRepair(entry,profile.credits);return;}
      const quote=armorRepairQuote(entry);
      if (!quote||value!==`${quote.current}/${quote.maximum}/${quote.fee}`) {this.ui.toast('装备状态已变动，请重新查看报价');return;}
      if (profile.credits<quote.fee) {this.ui.toast('信用点不足');return;}
      const {integrity,maxDurability}=entry;
      entry.integrity=entry.maxDurability=quote.repaired;
      profile.credits-=quote.fee;
      if (!this.saves.write()) {
        entry.integrity=integrity;entry.maxDurability=maxDurability;profile.credits+=quote.fee;
        this.ui.toast(this.saves.message);return;
      }
      this.audio.ui('confirm');this.hideout(this.tab);this.ui.toast('已维修 '+items[entry.id].name);return;
    }
    if (action==='gun-ammo-fill'||action==='gun-ammo-unload') {
      const carried=carriedGrids(kit).filter(grid=>grid!==kit.secure);
      const gun=[...stash,...carried.flat(),...firearmSlots.map(slot=>kit.gear[slot])].find(entry=>entry?.key===id);
      if (!gun||items[gun.id].kind!=='weapon') return;
      if (action==='gun-ammo-fill'&&!isAmmo(value)) return;
      const result=action==='gun-ammo-fill'&&isAmmo(value)?
        changeGunAmmo(gun,{type:'fill',ammo:value},[stash,...carried,...warehouseAmmoGrids(stash)],[stash]):
        changeGunAmmo(gun,{type:'unload'},[],stash.includes(gun)?[stash,...carried]:[...carried,stash]);
      this.ui.toast(result.ok?`${action==='gun-ammo-fill'?'已装填':'已退弹'} ${result.count} 发`:result.reason);
      if (result.ok) {
        this.saves.write();
        this.audio.play(action==='gun-ammo-fill'?'reload':'grab');
        this.hideout(this.tab);
      }
      return;
    }
    if (action==='select-load-ammo') {
      if (this.selectLoadAmmo(kit,id,value)) this.hideout(this.tab);
      return;
    }
    const item=stash.find(entry => entry.key===id);
    const source=[...carriedGrids(kit),...this.ui.stashWindows.grids].find(grid=>grid.some(entry=>entry.key===id));
    const carried=source?.find(entry=>entry.key===id);
    let moved=false;
    if (action==='tab' && tabs.includes(id as Tab)) {
      if (id==='trade') this.ui.merchant=undefined;
      if (id==='mail') this.ui.selectedMail=undefined;
      if (id==='quests'&&this.tab!=='quests') this.ui.selectedQuest=undefined;
      this.confirmReset=false;this.hideout(id as Tab);return;
    }
    if (this.tab==='trade' && action.startsWith('merchant-')) {
      const screen=this.ui.merchant;
      const vendor=vendors.find(entry=>entry.id===screen?.id);
      if (action==='merchant-open') {
        const match=vendors.find(entry=>entry.id===id);
        if (!match) return;
        this.ui.merchant={id:match.id,mode:match.offers.length?'buy':'sell',filter:'all'};
      } else if (action==='merchant-back') this.ui.merchant=undefined;
      else if (!screen || !vendor) return;
      else if (action==='merchant-mode' && (id==='sell'||id==='buy'&&vendor.offers.length)) {
        screen.mode=id;screen.selected=undefined;
      } else if (action==='merchant-filter' &&
        (id==='all'||vendor.offers.some(([item])=>items[item].kind===id))) {
        screen.filter=id;screen.selected=undefined;
      } else if (action==='merchant-item') screen.selected=id;
      this.hideout('trade');return;
    }
    if (action==='raid-map' && Object.hasOwn(raidMaps,id)) {
      this.mapId=id as MapId;this.hideout('brief');return;
    }
    if (action==='preview-departure') {this.previewDeparture(value);return;}
    if (action==='briefing-map'&&this.tab==='brief') {this.ui.showBriefingMap();return;}
    if (action==='confirm-wait') {this.confirmWait();return;}
    if (action==='deploy') { this.deploy();return; }
    if (action==='enter-range' && this.tab==='brief') {this.deploy(true);return;}
    if (action==='setting') { this.setOption(id as keyof Settings,value);return; }
    if (action==='reset' || action==='cancel-reset') {
      this.confirmReset=action==='reset';this.hideout('settings');return;
    }
    if (action==='confirm-reset' && this.confirmReset) {
      this.time.update();
      this.saves.reset();this.lastTimeCheckpoint=this.saves.profile.time.playTime;this.lastFacilitySecond=-1;this.departureWait=0;
      this.confirmReset=false;this.applySettings();this.hideout('settings');
      this.ui.toast('档案已重置');return;
    }
    if (action==='hideout-workbench' && this.tab==='home') {this.ui.showWorkbench(profile);return;}
    if (action==='weapon-mod' && item && (this.tab==='home'||this.tab==='stash')) {
      (this.weaponModPanel??=new WeaponModPanel(
        purchases=>(purchases.length?this.saves.writeMerchantPurchase(purchases):this.saves.write()) ? undefined : this.saves.message,
        ()=>{this.hideout(this.tab);this.ui.toast('已应用枪械改装');},
      )).show(profile,item.key);
      return;
    }
    if (action==='edit-appearance' && this.tab==='stash') {
      (this.appearancePanel??=new AppearancePanel(appearance=>{
        const current=this.saves.profile.kit,previous=current.appearance;
        current.appearance=appearance;
        if (!this.saves.write()) {current.appearance=previous;return this.saves.message;}
        this.hideout('stash');this.ui.toast('形象已保存');
      })).show(kit.appearance);
      return;
    }
    if (action==='pack' && item) {
      if (items[item.id].stashOnly) {this.ui.toast('此类物品不可携带');return;}
      moved=this.takeIntoKit(stash,kit,item);
    }
    if (action==='unpack' && carried && source) moved=transfer(source,stash,carried)>0;
    if (action==='quick-equip' || action==='quick-item' || action==='split') {
      this.quickInventoryAction(action,id,value);return;
    }
    if (action==='claim-overflow') {
      const entry=profile.overflow.find(row=>row.key===id);
      if (entry) moved=transfer(profile.overflow,stash,entry)>0;
    }
    if (action==='unequip' && slots.includes(id as Slot)) moved=this.stow({kit,slot:id as Slot},[stash,...carriedGrids(kit)]);
    if (action==='equip-stash' && item) moved=this.wear(gridOf(stash)!,kit,value,item);
    if (action==='equip-bag' && carried && source) moved=this.wear(gridOf(source)!,kit,value,carried);
    if (action==='quick-bind' && carried && source) moved=this.bindQuick(kit,source,carried,value);
    if (action==='relief') moved=supplyRelief(profile);
    if (action==='buy') {
      const screen=this.ui.merchant;
      if (this.tab!=='trade'||screen?.mode!=='buy') return;
      const offer=vendors.find(vendor=>vendor.id===screen.id)?.offers.find(([key,qty])=>key===id&&String(qty)===value);
      if (!offer) return;
      const [key,qty]=offer, price=merchantOfferUnitPrice(offer)*qty;
      const locked=merchantOfferBlock(profile,screen.id,key);
      if (locked) {this.ui.toast(locked);return;}
      if (key===secureCaseUpgrade.id) {
        const blocked=brickPurchaseBlock(profile);
        if (blocked) {this.ui.toast(blocked==='任务未完成'?'先完成主线任务「失联记录」':blocked);return;}
      }
      const skin=items[key].skin;
      if (isSkin(skin)&&profile.unlockedSkins.includes(skin)) {this.ui.toast('此涂装已解锁');return;}
      if (profile.credits<price) { this.ui.toast('信用点不足');return; }
      if (!isSkin(skin)&&!stashHasRoom(profile,key,qty)) { this.ui.toast('仓库空间不足，先出售一些物资');return; }
      this.time.update();
      this.updateMerchantStock(true);
      const reservation=reserveMerchantStock(profile.merchantStock,[{vendorId:screen.id,id:key,qty}]);
      if (!reservation.ok) {this.ui.toast(reservation.reason);return;}
      const purchase=[{vendorId:screen.id,price}];
      if (isSkin(skin)) {
        profile.credits-=price;
        profile.unlockedSkins.push(skin);
        if (!this.saves.writeMerchantPurchase(purchase)) {
          profile.credits+=price;
          profile.unlockedSkins.pop();
          reservation.undo();
          this.ui.toast(this.saves.message);return;
        }
        this.audio.wake();this.audio.ui('confirm');
        this.hideout('trade');
        const finish=skins[skin];
        this.ui.toast(`已永久解锁「${finish.name} · ${items[finish.previewWeapon].name}」`);
        return;
      }
      const previousQuantities=stash.map(entry=>entry.qty);
      const undoPurchase=()=>{
        reservation.undo();
        stash.length=previousQuantities.length;
        stash.forEach((entry,index)=>entry.qty=previousQuantities[index]);
      };
      if (insert(stash,stack(key,qty))!==qty) {
        undoPurchase();this.ui.toast('仓库空间不足，先出售一些物资');return;
      }
      profile.credits-=price;
      if (!this.saves.writeMerchantPurchase(purchase)) {
        profile.credits+=price;undoPurchase();this.ui.toast(this.saves.message);return;
      }
      this.audio.wake();this.audio.ui('confirm');
      this.hideout('trade');this.ui.toast('已购买 '+items[key].name);return;
    }
    if (action==='sell' && item && !isSecureCase(item.id) && !isLoaded(item)) {
      if (this.tab==='trade' && (!this.ui.merchant || this.ui.merchant.mode!=='sell' ||
        !merchantBuys(this.ui.merchant.id,item.id))) return;
      this.time.update();
      this.updateMerchantStock(true);
      const quote=quoteSale(item,profile.market);
      if (value!==quote.token) {
        this.ui.toast('报价已更新，请确认新价格后出售');
        return;
      }
      const vendorId=this.tab==='trade'?this.ui.merchant?.id:undefined;
      if (!this.saves.commitMerchantSale(item,quote.total,vendorId)) {
        this.ui.toast(this.saves.message);
        return;
      }
      this.audio.wake();
      this.audio.sell();
      this.hideout(this.tab);
      this.ui.toast('入账 '+credits(quote.total)+' CR');
      return;
    }
    if (moved) {
      this.audio.wake();
      if (action!=='equip-stash' && action!=='equip-bag' && action!=='unequip') this.audio.play('grab');
      this.inventoryChanged();
    } else this.ui.toast('背包容量不足或当前物品不可移动');
  };

  private inventoryContext() {
    const {stash,kit,overflow}=this.saves.profile;
    if (this.raid && this.panel==='inventory') {
      const player=this.raid.player.kit;
      const cache=this.cache && this.raid.caches.includes(this.cache) ? this.cache : undefined;
      const corpse=cache?.character;
      const external=corpse ? carriedGrids(corpse)
        : cache ? [...cacheGrids(cache),...cache.entries.filter(entry=>!isPortableContainer(entry)).flatMap(entry=>entry.contents ?? [])] : [];
      return {entries:[...carriedGrids(player),...external,...this.ui.stashWindows.grids],kits:corpse ? [player,corpse] : [player]};
    }
    if (this.state==='hideout' && this.tab==='stash')
      return {entries:[stash,overflow,...carriedGrids(kit),...this.ui.stashWindows.grids],kits:[kit]};
    return this.state==='hideout' && this.tab==='trade' ? {entries:[stash],kits:[kit]} : {entries:[],kits:[]};
  }

  private storageWindow(key:string,open:boolean) {
    if (this.raid ? this.panel!=='inventory' : this.state!=='hideout'||this.tab!=='stash'||Boolean(this.stashPreview)) return;
    if (open) {
      const entry=this.inventoryContext().entries
        .flatMap(grid=>grid.filter(item=>item.key===key&&!gridOf(grid)?.locked?.(item)))[0];
      if (!entry?.contents || this.raid&&!isPortableContainer(entry)) return;
      this.ui.stashWindows.open(entry);
    } else this.ui.stashWindows.close(key);
    if (this.raid) this.syncRaid();
    else this.hideout(this.tab);
  }

  private fallbacks(kit:Kit) {
    const grids=carriedGrids(kit);
    if (this.state==='hideout' && this.tab==='stash') grids.push(this.saves.profile.stash);
    return grids.map(entries=>gridOf(entries)!);
  }

  private inventoryWeapon(key:string,{entries,kits}=this.inventoryContext()) {
    const fromGrid=entries.flatMap(grid=>grid.filter(entry=>entry.key===key&&!gridOf(grid)?.locked?.(entry)))[0];
    const gun=fromGrid??kits.flatMap(kit=>firearmSlots.map(slot=>kit.gear[slot])).find(entry=>entry?.key===key);
    return gun&&items[gun.id].kind==='weapon' ? gun : undefined;
  }

  private detachAttachment(key:string,value:string) {
    const slot=modSlots.find(slot=>slot===value),gun=this.inventoryWeapon(key);
    if (!slot || !gun?.attachments?.[slot]) return;
    if (this.stashPreview) {this.ui.toast('请先结束仓库整理预览');return;}
    const raid=this.raid,kit=raid?.player.kit;
    const target=raid ? '背包' : '仓库';
    const entries=kit ? kit.gear.backpack?.contents??[] : [this.saves.profile.stash];
    const destinations=entries.flatMap(entry=>{
      const grid=gridOf(entry);
      return grid ? [grid] : [];
    });
    if (!destinations.length) {this.ui.toast(raid?'请先装备背包':'仓库当前无法使用');return;}
    const result=removeInventoryAttachment(gun,slot,destinations);
    if (!result.ok) {this.ui.toast(target+result.reason);return;}
    this.audio.play('grab');
    this.inventoryChanged(Boolean(kit&&firearmSlots.some(slot=>kit.gear[slot]===gun)));
  }

  private approvedMove(move:InventoryMove,commit:boolean) {
    const {source,item}=move;
    const {entries,kits}=this.inventoryContext();
    const available=(grid:Inventory)=>grid.slotTarget
      ? kits.includes(grid.slotTarget.kit) && slots.includes(grid.slotTarget.slot)
      : entries.includes(grid.items) && gridOf(grid.items)===grid;
    if (!available(source)) return false;
    if ('weaponKey' in move) {
      if (this.stashPreview) return false;
      const gun=this.inventoryWeapon(move.weaponKey,{entries,kits});
      return Boolean(gun&&installInventoryAttachment(source,item,gun,move.slot,commit).ok);
    }
    if ('sac' in move) {
      /* 投喂只做一次：拖动预览一律给通过，落手时再判定并给出具体拒绝文案。 */
      return commit ? this.depositSac(move) : true;
    }
    if ('container' in move) {
      const {parent,container,rotation}=move;
      return available(parent) && parent.items.includes(container) && !parent.locked?.(container) && storeInContainer(source,container,item,rotation,commit);
    }
    const {target,position,mergeCell}=move;
    if (!available(target)) return false;
    if (this.raid&&(source.slotTarget?.slot==='secure'||target.slotTarget?.slot==='secure')) return false;
    if (source.slotTarget || target.slotTarget) {
      const owner=target.slotTarget?.kit ?? source.slotTarget!.kit;
      return equipmentMove(source.slotTarget ?? source,target.slotTarget ?? target,item,position,this.fallbacks(owner),commit);
    }
    return commit && movePlaced(source,target,item,position,mergeCell);
  }

  /* 把物品拖到无餍之囊上：局内才生效，判定全部交给 glut-sac 的规则。 */
  private depositSac(move:SacMove) {
    const raid=this.raid;
    if (!raid||raid.training) {this.ui.toast(sacRejections.outside);return false;}
    const {source,item,sac}=move;
    const {entries}=this.inventoryContext();
    const grid=entries.find(entry=>entry===source.items);
    if (!grid||!grid.includes(item)) return false;
    const verdict=sacVerdict(sac,item);
    if (!verdict.ok) {this.ui.toast(verdict.message);return false;}
    swallow(sac,item);
    remove(grid,item,1);
    this.ui.refreshSacWindow();
    return true;
  }

  private readonly checkInventoryDrop=(move:InventoryMove)=>this.approvedMove(move,false);
  private readonly moveInventory=(move:InventoryMove)=>{
    if (!this.approvedMove(move,true)) return false;
    this.audio.play('grab');
    const own=this.raid?.player.kit;
    const changed=(grid:Inventory)=>grid.slotTarget?.kit===own && own!==undefined;
    this.inventoryChanged(changed(move.source)||('target' in move&&changed(move.target))||
      ('weaponKey' in move&&Boolean(own&&firearmSlots.some(slot=>own.gear[slot]?.key===move.weaponKey))));
    return true;
  };

  private inventoryChanged(equipment=false) {
    const raid=this.raid;
    if (raid) {
      pruneQuick(raid.player.kit);
      raid.player.updateLoad();
      if (equipment) raid.combat.inventoryChanged();
      raid.cleanupDrops();
      if (!raid.training&&!this.saves.checkpointSecure(raid.player.kit)) this.ui.toast(this.saves.message);
      this.syncRaid();
    } else {
      pruneQuick(this.saves.profile.kit);
      if (!this.saves.write()) this.ui.toast(this.saves.message);
      this.hideout(this.tab);
    }
  }

  private takeIntoKit(source:Stack[],kit:Kit,item:Stack) {
    return transferAcross(source,packItem(kit,item),item)>0;
  }

  private quickInventoryAction(action:string,id:string,value:string) {
    const {entries,kits}=this.inventoryContext(), owner=kits[0];
    if (!owner) return;
    const source=entries.find(grid=>grid.some(item=>item.key===id));
    const item=source?.find(item=>item.key===id);
    if (action==='quick-item' && value && source && item && items[item.id].kind==='attachment') {
      const grid=gridOf(source);
      if (grid && this.moveInventory({source:grid,item,weaponKey:value})) return;
    }
    if (action==='quick-item' && source && item && this.state==='hideout' && this.tab==='stash' && !this.stashPreview) {
      const {stash}=this.saves.profile;
      const {entries:windows,grids}=this.ui.stashWindows;
      const fromWindow=grids.includes(source);
      const fromStashOrBag=source===stash || owner.gear.backpack?.contents?.includes(source);
      const active=windows.at(-1);
      const target=fromStashOrBag&&active!==item?active:undefined;
      if (fromWindow || target) {
        const moved=fromWindow ? transfer(source,stash,item)>0 : storeInContainer(gridOf(source)!,target!,item);
        if (moved) {this.audio.play('grab');this.inventoryChanged();}
        else this.ui.toast(fromWindow?'仓库空间不足':`${items[target!.id].name}空间不足或无法收纳此物品`);
        return;
      }
    }
    const equipped=kits.flatMap(kit=>slots.map(slot=>({kit,slot}))).find(({kit,slot})=>kit.gear[slot]?.key===id);
    if (item&&items[item.id].stashOnly&&(action==='quick-equip'||action==='quick-item'&&source!==this.saves.profile.overflow)) {
      this.ui.toast('此类物品不可携带');return;
    }
    let changed=false,gear=false;
    if (action==='split' && source && item) changed=splitStack(source,item,Number(value));
    if (action==='quick-equip' || action==='quick-item') {
      const entry=item ?? (equipped && equipped.kit.gear[equipped.slot]);
      const origin=source ? gridOf(source) : equipped;
      if (entry && origin && equipped?.kit!==owner) {
        const matching=slots.filter(slot=>compatible(slot,entry));
        const slot=matching.find(slot=>!owner.gear[slot]) ?? (action==='quick-equip' ? matching[0] : undefined);
        if (slot) gear=this.wear(origin,owner,slot,entry);
      }
    }
    if (action==='quick-item' && !gear) {
      const raid=this.raid, profile=this.saves.profile;
      if (equipped) {
        const entry=equipped.kit.gear[equipped.slot]!;
        const targets=equipped.kit!==owner ? packItem(owner,entry) : raid
          ? (this.cache ? this.externalDestinations(entry) : packItem(owner,entry)) : [profile.stash];
        changed=this.stow(equipped,targets);
        if (changed) {this.inventoryChanged(equipped.kit===owner);return;}
      } else if (source && item) {
        if (raid && carriedContainerGrids(owner).includes(source)) {
          changed=this.takeIntoKit(source,owner,item);
        } else if (carriedGrids(owner).includes(source)) {
          const targets=!raid ? [profile.stash] : this.cache || !isTreatmentMedicine(item.id) ? this.externalDestinations(item)
            : packItem(owner,item);
          changed=transferAcross(source,targets,item)>0;
        } else if (source===profile.overflow) changed=transfer(source,profile.stash,item)>0;
        else changed=this.takeIntoKit(source,owner,item);
      }
    }
    if (changed||gear) {
      /* wear()/stow() 成功时已各自播放装备音，这里只补拆分等其他移动的拾取音。 */
      if (changed) this.audio.play('grab');
      this.inventoryChanged(gear);
    }
    else this.ui.toast(action==='split' ? '当前网格没有足够空间拆分' : '没有合适的装备槽或存放空间');
  }

  private externalDestinations(item:Stack) {
    const cache=this.cache;
    if (!cache || !this.raid?.caches.includes(cache)) return [];
    return cache.character ? packItem(cache.character,item) : cacheGrids(cache);
  }

  private wear(source:Inventory|SlotTarget,kit:Kit,slot:string,item:Stack) {
    if (!slots.includes(slot as Slot)) return false;
    if (this.raid&&(slot==='secure'||'slot' in source&&source.slot==='secure')) return false;
    if (equipmentMove(source,{kit,slot:slot as Slot},item,{x:0,y:0,rotation:0},this.fallbacks(kit),true)) {
      this.audio.gear(slot);return true;
    }
    return false;
  }

  private stow(source:SlotTarget,grids:Stack[][]) {
    if (this.raid&&source.slot==='secure') return false;
    const item=source.kit.gear[source.slot];
    if (!item) return false;
    for (const entries of grids) {
      const target=gridOf(entries)!;
      const at=findAvailablePosition(target,item);
      if (at && equipmentMove(source,target,item,at,[],true)) {this.audio.gear(source.slot);return true;}
    }
    return false;
  }

  private bindQuick(kit:Kit,source:Stack[],item:Stack,key:string) {
    if (!manualMedicineKeys.some(slot=>slot===key)||!quickGrids(kit).includes(source)||!isTreatmentMedicine(item.id)) return false;
    if (kit.quick![key]===item.key) delete kit.quick![key];
    else kit.quick![key]=item.key;
    return true;
  }

  private raidAction(action:string,id:string,value:string) {
    const raid=this.raid;
    if (!raid) return;
    if (action==='restore-pointer' && !this.panel) {this.requestFieldLock();return;}
    if (action==='exit-range' && raid.training) {raid.finish('abandoned');return;}
    if (action==='range-ads' && this.panel==='pause') {this.openRangeAds();return;}
    if (action==='hand-tuning' && this.panel==='pause') {this.openHandTuning();return;}
    if (!this.panel) return;
    if (action==='cancel-treatment') {raid.cancelTreatment();this.ui.update(raid.hud());return;}
    if (action==='heal'&&(this.panel==='inventory'||this.panel==='status')) {
      const kit=raid.player.kit;
      const entry=carriedGrids(kit).filter(grid=>grid!==kit.secure).flat().find(row=>row.key===id);
      if (entry&&isTreatmentMedicine(entry.id)) {
        if (raid.heal(entry.id,entry)) this.ui.update(raid.hud());
      } else this.ui.toast('请先将医疗品放入随身装备或背包');
      return;
    }
    if (action==='open-sac') { this.ui.openSacWindow(id);return; }
    if (action==='resume') { this.resume();return; }
    if (action==='equipment-tab' && (id==='inventory'||id==='status'||id==='map')) {this.openPanel(id,this.cache);return;}
    if (action==='map') { this.openPanel('map');return; }
    if (action==='abandon' || action==='cancel-abandon') {
      this.confirmAbandon=action==='abandon';this.syncRaid();return;
    }
    if (action==='confirm-abandon' && this.confirmAbandon) { raid.finish('abandoned');return; }
    if (this.panel!=='inventory') return;
    if (action==='search-item' || action==='search-all') {
      const cache=this.cache, search=cache?.lootSearch;
      if (!search || !cache) return;
      if (action==='search-all') search.start();
      else {
        const entries=(cache.character ? carriedGrids(cache.character) : cacheGrids(cache)).flat();
        const entry=entries.find(item=>item.key===id);
        if (entry) search.start(entry);
      }
      this.ui.updateLootSearch(cache);
      return;
    }
    if (action==='quick-equip' || action==='quick-item' || action==='split') {
      this.quickInventoryAction(action,id,value);return;
    }
    const kit=raid.player.kit;
    if (action==='gun-ammo-unload') {
      const grids=raid.combat.fieldAmmoGrids();
      const gun=[...firearmSlots.map(slot=>kit.gear[slot]),...grids.flat()].find(entry=>entry?.key===id);
      if (!gun) return;
      const result=changeGunAmmo(gun,{type:'unload'},[],grids);
      this.ui.toast(result.ok?`已退弹 ${result.count} 发`:result.reason);
      if (result.ok) {
        raid.combat.stopReload(gun);
        this.audio.play('grab');
        this.inventoryChanged();
      }
      return;
    }
    if (action==='select-load-ammo') {
      if (this.selectLoadAmmo(kit,id,value)) this.inventoryChanged();
      return;
    }
    const cache=this.cache && raid.caches.includes(this.cache) ? this.cache : undefined;
    const source=[...carriedGrids(kit),...carriedContainerGrids(kit)].find(grid=>grid.some(row=>row.key===id));
    const external=cache ? cacheGrids(cache) : [];
    const entry=source?.find(row=>row.key===id), found=external.flat().find(row=>row.key===id);
    const corpse=cache?.character;
    let moved=false, gearChanged=false;
    if (action==='collect' && cache && found) moved=raid.collect(cache,found)>0;
    if (action==='collect-all' && cache) {
      for (const item of external.flat()) if (raid.collect(cache,item)>0) moved=true;
      if (moved && external.some(grid=>grid.some(item=>!cache.lootSearch?.isHidden(item)))) this.ui.toast('剩余已识别物资放不进背包');
    }
    if (action==='put' && cache && entry && source) moved=transferAcross(source,this.externalDestinations(entry),entry)>0;
    if (action==='take-from-container' && entry && source) moved=this.takeIntoKit(source,kit,entry);
    if (action==='drop' && entry) moved=raid.drop(entry,source);
    if (action==='use-provision' && entry && source!==kit.secure) {
      if (raid.player.useProvision(entry)) {this.audio.ui('confirm');this.inventoryChanged();}
      else this.ui.toast('体力已满或补给不可用');
      return;
    }
    if (action==='quick-bind' && entry && source) moved=this.bindQuick(kit,source,entry,value);
    if (action==='raid-unequip' && slots.includes(id as Slot)) gearChanged=this.stow({kit,slot:id as Slot},carriedGrids(kit));
    if (action==='raid-equip' && entry && source) gearChanged=this.wear(gridOf(source)!,kit,value,entry);
    if (action==='drop-equipped' && slots.includes(id as Slot)) {
      const slot=id as Slot,equipped=kit.gear[slot];
      if (slot!=='secure' && equipped && raid.drop(equipped,[equipped])) {delete kit.gear[slot];gearChanged=true;}
    }
    if (corpse && slots.includes(id as Slot)) {
      const slot=id as Slot,equipped=corpse.gear[slot];
      if (action==='corpse-equip' && equipped) {
        const vacant=isFirearmSlot(slot)&&kit.gear[slot]
          ? firearmSlots.find(other=>!kit.gear[other]&&compatible(other,equipped)) : undefined;
        gearChanged=this.wear({kit:corpse,slot},kit,vacant??slot,equipped);
      }
      if (action==='corpse-take' && equipped) moved=this.stow({kit:corpse,slot},packItem(kit,equipped));
    }
    if (action==='corpse-item' || action==='ground-item' || action==='ground-equip') {
      const grids=corpse ? carriedGrids(corpse) : [...(cache?.entries ?? []).flatMap(row=>row.contents ?? []),...external];
      const origin=grids.find(grid=>grid.some(row=>row.key===id));
      const loot=origin?.find(row=>row.key===id);
      if (origin && loot) {
        if (action==='ground-equip') gearChanged=this.wear(gridOf(origin)!,kit,value,loot);
        else moved=this.takeIntoKit(origin,kit,loot);
      }
    }
    if (moved || gearChanged) this.inventoryChanged(gearChanged);
    else this.ui.toast('背包容量不足或当前物品不可移动');
  }

  private selectLoadAmmo(kit:Kit,key:string,id:string) {
    const gun=firearmSlots.map(slot=>kit.gear[slot]).find(entry=>entry?.key===key);
    if (!gun||!caliberMatches(weapons[gun.id as WeaponId].ammo,id)||
      !quickGrids(kit).some(grid=>grid.some(entry=>entry.id===id))) return false;
    gun.preferredAmmo=id;
    if (!this.raid) this.saves.write();
    this.ui.toast('装填优先 · '+items[id].name);
    return true;
  }

  /* 仅 ?qa 调试：一次性推进特效时间，用于验证弹孔淡出，不受无头浏览器帧率节流影响。 */
  ageEffects(seconds:number) { this.view?.animate(seconds,0); }

  combatRecords() {
    return (this.raid?.combatLog??this.lastCombatLog)?.records.map(record=>({...record}))??[];
  }

  debugMarket(seconds:number,id?:MarketExitId) {
    if (!this.marketDebug || !this.raid?.market || !Number.isFinite(seconds) || seconds<0) return;
    this.raid.advanceClock(seconds,id);
    return this.raid?.exitReports;
  }

  /* 仅 ?qa 调试：把局内时钟往前推，用来验证回收员的回撤与撤离，不用真等 25 分钟。 */
  debugClock(seconds:number) {
    if (!this.qaDebug || !Number.isFinite(seconds) || seconds<=0) return;
    this.raid?.advanceClock(seconds);
    return this.raid?.enemies.units.map(unit => ({kind:unit.kind,state:unit.state,gone:unit.gone}));
  }

  diagnostics() {
    const p=this.raid?.player;
    const r=this.view?.renderer.info;
    const combat=this.raid?.combat;
    const legend=this.raid?.enemies.legendSquad;
    const time=this.saves.profile.time;
    const raidClock=this.time.raid;
    const simplify=(entry:Stack) => ({id:entry.id,qty:entry.qty,rounds:entry.rounds,found:entry.found,attachments:entry.attachments});
    return {
      state:this.state,panel:this.panel,locked:this.input?.locked,map:this.raid?.map.id ?? this.mapId,exits:this.raid?.exitReports,
      time:{...time,worldDate:worldTimeText(time.worldTime),period:lightPeriod(time.worldTime),paused:this.time.paused,
        raid:raidClock && {id:raidClock.id,elapsed:raidClock.elapsed,remaining:raidClock.remaining}},
      weather:this.raid?.weather??weatherAt(this.saves.profile.weather,time.worldTime).type,
      coastalWeather:this.raid?.map.id==='coastal_highway'?this.raid.weather:undefined,availableExits:this.raid?.availableExits.map(site=>site.id),
      player:p ? {x:p.x,z:p.z,y:p.feet,yaw:p.yaw,pitch:p.pitch,hp:p.hp,crouched:p.crouched,staminaMax:p.staminaMax,carryLimit:p.carryLimit} : null,
      facilities:this.saves.profile.facilities,
      hideoutPosition:this.interior?.position,
      stamina:p ? p.stamina : null,
      charm:p?.kit.gear.charm ? {id:p.kit.gear.charm.id,integrity:p.kit.gear.charm.integrity} : null,
      bag:p ? carriedGrids(p.kit).flat().map(simplify) : undefined, combat:combat?.usingKnife ? 'knife' : combat?.id,
      melee:combat?.melee.active, hud:this.raid?.hud(),
      weaponStats:combat?.stats, cameraFov:this.view?.camera.fov,
      caches:this.raid?.caches.map(c => ({x:c.x,z:c.z,name:c.name,kind:c.kind,searched:c.searched,
        highlight:Boolean(c.outline?.visible),
        entries:c.entries.map(simplify)})),
      enemies:this.raid?.enemies.units.map(unit => ({x:unit.x,z:unit.z,kind:unit.kind,hp:unit.hp,state:unit.state,gone:unit.gone,
        lastVisual:unit.lastVisual,
        exit:unit.exit?.id,squadId:unit.rival?.squadId,strength:unit.strength,legend:Boolean(unit.legend)})),
      legend:legend ? {id:legend.definitionId,area:legend.home.id,state:legend.state,living:legend.memberIds.size,defeated:!legend.leaderId} : undefined,
      rendering:r ? {calls:r.render.calls,geometries:r.memory.geometries,textures:r.memory.textures} : null,
      fx:this.view?.fxStats,
      sounds:this.audio.sampleCount,
    };
  }
}

/* 枪械 GLB 必须先解析完：View 构造时就会把所有枪的视图模型建好。
   用 async 包裹而不是顶层 await —— 离线构建是 iife 格式，不支持顶层 await。 */
async function boot() {
  await preloadGunModels();
  /* 贴图收集品：图标、检视、掉落物都靠它，加载失败会退回占位方块 */
  await preloadItemModels();
  const game=new Game();
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('combat-debug'))
    Object.assign(window,{deadFrequencyCombatLog:()=>game.combatRecords()});
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('qa')) {
    Object.assign(window,{
      deadFrequencyState:() => game.diagnostics(),
      deadFrequencyAgeFx:(seconds:number) => game.ageEffects(seconds),
      deadFrequencyMarket:(seconds:number,id?:MarketExitId) => game.debugMarket(seconds,id),
      deadFrequencyClock:(seconds:number) => game.debugClock(seconds),
    });
  }
}

void boot();
