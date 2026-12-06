import { headsets, catNames, charmMaxDurability, charmSacSlots, firearmHotkeys, firearmSlots, inventorySizes, isFirearmSlot, isProvision, items, primarySlots, rarityNames, slots, slotNames, weapons } from './data.ts';
import { charmEffectText, charmLifeText } from './charms.ts';
import { isGlutSac, sacContents, sacThreshold, sacValue } from './glut-sac.ts';
import type { Cat, ItemId, Slot, WeaponId } from './data.ts';
import { timeConfig, timeText, worldTimeText } from './game-time.ts';
import { lightPeriod } from './daylight.ts';
import { carriedGrids, compatible, isLoaded, isPortableContainer, isStorage, itemWeight, kitEntries, kitWeight, quickAmmo, quickGrids, sellPrice, takeValue, usedSpace, warehouseAmmoGrids, wornProtectionModifiers } from './inventory.ts';
import { ammunition, armorDefinition, armorMaterials, calibers, humanHealth, isAmmo, regionLabels } from './ballistics-data.ts';
import { injuryKinds, injuryLabels, isInjuryMedicine, medicineStats } from './injury-data.ts';
import type { InjuryKind } from './injury-data.ts';
import { injuryStrip, treatmentProgress, updateInjuryStrip, updateTreatmentProgress } from './injury-ui.ts';
import { capacityMedicine, capacityText, healthMedicines, isHealthMedicine, isTreatmentMedicine } from './health-medicine.ts';
import { manualMedicineKeys } from './quick-medicine.ts';
import { updateMedicineShortcut, updateMedicineWheel } from './quick-medicine-ui.ts';
import { effectiveProtection, loadedAmmo, maxArmorDurability } from './ballistics.ts';
import { armorCondition, armorRepairQuote } from './armor-service.ts';
import { ammoChoices } from './ammo-handling.ts';
import type { Kit, Stack } from './inventory.ts';
import { drawSectorMap } from './sector-map.ts';
import { drawMarketMap } from './supermarket-map.ts';
import { drawCoastalMap } from './coastal-map.ts';
import { briefingMap, drawBriefingMap } from './briefing-map.ts';
import { coastalExits, coastalTransfers } from './coastal-layout.ts';
import { coastalWeather, weatherAt } from './coastal-weather.ts';
import type { CoastalWeatherId, WeatherState } from './coastal-weather.ts';
import { forecastRows } from './weather-ui.ts';
import { raidMaps } from './raid-maps.ts';
import type { MapId } from './raid-maps.ts';
import type { ExitState } from './market-extraction.ts';
import type { Exit, Point } from './sector.ts';
import { needsRelief, profileStashRows } from './save.ts';
import { itemIcon } from './icons.ts';
import type { Profile, Result } from './save.ts';
import type { DamageReviewEntry } from './combat-log.ts';
import type { Cache, HudData } from './raid.ts';
import { cacheGrids } from './raid.ts';
import { acceptsInventoryItem, gridOf } from './grid-inventory.ts';
import type { Inventory } from './grid-inventory.ts';
import type { StashArrangement } from './stash-arrangement.ts';
import { StashWindows } from './stash-windows.ts';
import { GridInventory, InventoryDrag } from './grid-inventory-ui.ts';
import type { InventoryMove } from './grid-inventory-ui.ts';
import { InventoryPreview } from './inventory-preview.ts';
import { hasProp } from './props.ts';
import { isSecureCase } from './secure-case.ts';
import { activeStorageLayout, layoutCapacity, layoutExtent } from './storage-layout.ts';
import type { StorageId } from './storage-layout.ts';
import './inventory-screen.css';
import { InstanceIcons } from './instance-icons.ts';
import { attachmentIds, effectiveWeapon, modSlotNames, weaponSlots } from './weapon-stats.ts';
import { canCustomizeWeapon } from './weapon-mods.ts';
import type { AttachmentId } from './weapon-stats.ts';
import { merchantPage } from './merchant-ui.ts';
import type { MerchantScreen } from './merchant-ui.ts';
import { quoteSale } from './market-index.ts';
import type { MarketState } from './market-index.ts';
import { itemMarketQuote, marketBanner, marketCountdown, marketSalePreview } from './market-ui.ts';
import { experienceSummary, recyclerProfile } from './recycler-ui.ts';
import { facilityDetails, facilityStatus, hideoutOverview } from './hideout-overview.ts';
import { isFacility, trainingBenefits } from './hideout-facilities.ts';
import type { FacilityId } from './hideout-facilities.ts';
import { carryWeightLimit } from './player.ts';
import { questPage } from './quest-page.ts';
import { mailPage } from './mail-page.ts';
import type { QuestCategory, QuestId } from './quests.ts';

export type Tab = 'home'|'brief'|'stash'|'trade'|'quests'|'mail'|'settings';
export type PlayPanel = 'pause'|'inventory'|'status'|'map'|null;
type Action = (name:string,id:string,value:string)=>void;
type MenuItem = {label:string; action:string; id?:string; value?:string; danger?:boolean};

/* 分类数字按物品条目计数，容量单独按占格计算。 */
type StashFilter = 'all' | 'gear' | Cat;
const stashFilters:{key:StashFilter; name:string}[] = [
  {key:'all', name:'全部'},
  {key:'gear', name:'装备'},
  {key:'med', name:'医疗'},
  {key:'elec', name:'电子'},
  {key:'ind', name:'工业'},
  {key:'mil', name:'军品'},
  {key:'intel', name:'情报'},
  {key:'life', name:'生活'},
  {key:'collect', name:'收藏'},
  {key:'occult', name:'神秘学'},
  {key:'odd', name:'异常'},
  {key:'container', name:'收纳'},
];
const inFilter=(cat:Cat, filter:StashFilter) => filter==='all' ? true
  : filter==='gear' ? cat==='weapon' || cat==='ammo' || cat==='armor'
  : cat===filter;
const esc=(text:string) => text.replace(/[&<>"]/g,ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]!));
/* 格子里的短名：长型号（Remington 870）在 70px 格里会截断，用 short 兜住 */
const cellName=(def:{name:string; short?:string}) => def.short ?? def.name;

const controls = [
  ['W A S D','移动'],['鼠标','观察'],['SHIFT','奔跑'],['SPACE','跳跃'],['C / CTRL','蹲伏'],
  ['鼠标左键','射击 / 轻击（可长按连挥）'],['鼠标右键','瞄准 / 重刺'],['R','短按装填 · 长按更换弹种'],['1 / Q / 2 或滚轮','切换枪械'],['3','简易小刀'],
  ['G','持有 / 收起投掷物（口袋或弹挂）'],['持有投掷物','按住左键预览常规投掷，按住右键预览低抛，松开投出。R 切换种类'],
  ['E','搜索 / 撤离'],['5','短按用药 / 长按轮盘'],['H','快速回血'],['X','取消治疗 / 轮盘'],['TAB','背包'],['M','战术地图'],
  ['ESC','关闭面板 / 暂停'],
];
const tabNames:Record<Tab,string>={home:'藏身处',brief:'行动简报',stash:'仓库与整备',trade:'商人',quests:'任务',mail:'邮件',settings:'设置'};
const receiverIcons:Record<Tab,string>={
  home:'M2.5 11 12 3l9.5 8M5 9.5V21h5v-6h4v6h5V9.5',
  brief:'M2 12h4l2-5 2.5 10 3-13 2 11 2-3H22',
  stash:'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9M7.5 5.25l9 4.5v3',
  trade:'M3 8h17m-5-4 5 4-5 4m6 4H4m5-4-5 4 5 4',
  quests:'M7 5H4v16h16V5h-3M8 3h8v4H8zM8 12l2 2 5-4M8 17h8',
  mail:'M3 5h18v14H3zM3 6l9 7 9-7',
  settings:'m10 3-.5 2.4-1.4.6L6 4.7 4 6.8l1.3 2.1-.6 1.4L2.5 11v2.8l2.2.5.6 1.4L4 17.8l2 2.1 2.1-1.3 1.4.6.5 2.3h3l.5-2.3 1.4-.6 2.1 1.3 2.1-2.1-1.4-2.1.6-1.4 2.2-.5V11l-2.2-.7-.6-1.4 1.4-2.1-2.1-2.1-2.1 1.3-1.4-.6L13 3zM14.8 12.2a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0Z',
};
const receiverKey=(key:Tab,active:Tab,pending=0)=>`<button type="button" class="station-key" data-action="tab" data-id="${key}"${key===active?' aria-current="page"':''}
  ${key==='mail'?` data-pending-mail="${pending}" aria-label="邮件"${pending?` title="${pending} 封邮件待领取"`:''}`:''}>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${receiverIcons[key]}"/></svg>
  <span>${tabNames[key]}</span>${pending?`<span class="station-mail-count" aria-hidden="true">${pending>99?'99+':pending}</span>`:''}</button>`;
const fmt = new Intl.NumberFormat('zh-CN');
export const credits=(value:number) => fmt.format(Math.floor(value));

const button=(label:string,action:string,id='',value='',variant='') =>
  `<button type="button" class="${variant}" data-action="${action}" data-id="${id}" data-value="${value}">${label}</button>`;
const empty=(text:string) => `<p class="empty">${text}</p>`;
const departurePresets=[0,6,12,18,24];
const waitText=(minutes:number)=>minutes===0?'立即':`${Math.floor(minutes/60)} 小时 ${minutes%60} 分`;
const equipMenu=(entry:Stack,action:string) => slots.filter(slot => compatible(slot,entry)
  /* 异常饰品首测只允许局外换装：局内背包与地上拾取都不提供装备入口。 */
  && !((items[entry.id].kind==='charm'||slot==='secure') && (action==='raid-equip'||action==='ground-equip')))
  .map(slot => ({label:(slot==='secure'?'装备':isFirearmSlot(slot)?'装备到':'穿戴')+slotNames[slot],action,id:entry.key,value:slot}));

const mapMarkup=(map:MapId) => {
  const coastal=map==='coastal_highway';
  return `<canvas class="sector-map${coastal?' coastal-map':''}" data-map="detail"
    width="${coastal?1200:640}" height="${coastal?400:640}" aria-label="${raidMaps[map].name}导航图"></canvas>`;
};
const maxIntegrity=maxArmorDurability;
const durabilityText=(value:number)=>String(Number(value.toFixed(2)));
const repairMenu=(entry:Stack):MenuItem[]=>armorRepairQuote(entry)?[{label:'维修',action:'armor-repair',id:entry.key}]:[];
const integrityBar=(entry:Stack)=>entry.integrity===undefined ? '' :
  `<progress class="item-condition" max="${Math.max(1,maxIntegrity(entry))}" value="${entry.integrity}"
    aria-label="${capacityMedicine(entry.id)?'医疗容量':isInjuryMedicine(entry.id)?'剩余使用次数':'装备耐久'}"></progress>`;
const slotIcons:Partial<Record<Slot,string>>={
  helmet:'M5 27v-7a15 15 0 0 1 30 0v7H24v7h-8v-7Z',
  headset:'M6 26v-7a14 14 0 0 1 28 0v7M6 21h5v13H6Zm23 0h5v13h-5Z',
  armor:'m5 9 9-4 5 6h2l5-6 9 4-4 25H9Z M13 17h14v11H13Z',
  rig:'M4 10h32v22H4Z M12 14v14m8-14v14m8-14v14',
  backpack:'M8 10h24v24H8Z M14 10V5h12v5m-12 12h12v8H14Z',
  secure:'M5 11h30v22H5Z M5 15h30v4H5Z M16 19h8v5h-8Z',
  primary:'M3 22h8l4-5h16v3h6v4H23l-4 7h-6l2-7H9l-6 3Z',
  secondary:'M8 15h25v7H22l-4 9h-7l3-9H8Z',
  charm:'M13 34c-2-3-3-7-3-11V12a2 2 0 0 1 4 0v8h1V6a2 2 0 0 1 4 0v14h1V7a2 2 0 0 1 4 0v13h1V10a2 2 0 0 1 4 0v13c0 6-3 9-7 11Z',
};
const silhouette=(slot:Slot)=>`<svg aria-hidden="true" viewBox="0 0 40 40"><path d="${slotIcons[slot==='primary2'?'primary':slot]}" /></svg>`;
/* 扫描面纱上的放大镜（Lucide search 的路径） */
const LENS_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6.4"/><path d="M15 15l6 6"/></svg>';

export class UI {
  private readonly instanceIcons=new InstanceIcons();
  private readonly sacWindow:HTMLElement;
  private sacKey?:string;
  private mapId:MapId='sector07';
  private briefingMapExpanded=true;
  private mapLocation?:Point;
  private mapHeading=0;
  private mapExitStates:ExitState[]=[];
  private coastalExitIds?:ReadonlySet<string>;
  private hud?:HTMLElement;
  private hudValues=new Map<string,HTMLElement>();
  private lastHud?:HudData;
  private statusReadings?:{hp:Element;stamina:Element;clock:Element};
  private raidKit?:Kit;
  private noticeTimer=0;
  private controller=new AbortController();
  /* 浮层独立挂载，刷新网格时保持事件监听。 */
  private tip:HTMLElement;
  private menu:HTMLElement;
  private menus=new Map<string,MenuItem[]>();
  private menuRows:readonly MenuItem[]=[];
  private menuOrigin?:{cell:HTMLElement;x:number;y:number};
  private hoverKey?:string;
  private selection?:string;
  private detail=document.createElement('dialog');
  private preview=new InventoryPreview();
  private inspection?:InventoryPreview;
  /* 仓库的筛选状态放在实例上：动作触发的整页重建不会把玩家挑好的分类冲掉 */
  private stashFilter:StashFilter='all';
  private stashQuery='';
  /* 搜索与分类可以折叠，把工具栏的高度让给仓库网格 */
  private stashFolded=false;
  private stashProfile?:Profile;
  private market?:MarketState;
  private marketRound?:number;
  stashArrangement?:StashArrangement;
  canUndoStash=false;
  private ammoWheelKey='';
  readonly stashWindows:StashWindows;
  private readonly weaponWindows:StashWindows;
  private readonly gunViews=new Map<string,{preview:InventoryPreview;markup:string;element:HTMLElement}>();
  merchant?:MerchantScreen;
  selectedMail?:string;
  selectedQuest?:QuestId;
  readonly openQuestGroups=new Set<QuestCategory>(['main']);
  private lastTab?:Tab;
  private selectedFacility:FacilityId='stash';
  private carryBonus=0;
  private scanCache?:Cache;
  private searchCells=new Map<string,{entry:Stack;render:()=>string}>();
  private revealedAt=new WeakMap<Stack,number>();

  private grids=new Map<string,Inventory>();
  private drag:InventoryDrag;
  get inventoryDragging() { return this.drag.active; }
  scrollToStashStart() { this.host.querySelector('[data-inventory-scroll="stash"]')?.scrollTo(0,0); }
  constructor(private host:HTMLElement,private noticeRoot:HTMLElement,private act:Action,move:(request:InventoryMove)=>void,check:(request:InventoryMove)=>boolean,private sfx?:(cue:'click'|'tap'|'confirm'|'notify')=>void) {
    this.tip=document.createElement('aside');
    this.tip.className='item-tip';this.tip.hidden=true;
    this.menu=document.createElement('div');
    this.menu.className='ctx';this.menu.hidden=true;
    this.detail.className='gear-detail';
    this.sacWindow=document.createElement('aside');
    this.sacWindow.className='sac-window';this.sacWindow.hidden=true;
    this.stashWindows=new StashWindows(host,this.controller.signal);
    this.weaponWindows=new StashWindows(host,this.controller.signal);
    document.body.append(this.tip,this.menu,this.detail,this.sacWindow);
    this.sacWindow.addEventListener('click',event=>{
      if ((event.target as HTMLElement).closest('[data-sac-close]')) this.closeSacWindow();
    },{signal:this.controller.signal});
    this.detail.addEventListener('close',()=>{if (!this.detail.open) this.inspection?.show();},{signal:this.controller.signal});
    this.detail.addEventListener('click',event=>{if (event.target===this.detail) this.detail.close();},{signal:this.controller.signal});
    this.drag=new InventoryDrag(host,id=>this.grids.get(id),move,()=>this.closeLayers(),check,request=>{
      const {item}=request;
      if ('weaponKey' in request) {
        this.toast('无法装配 · 请检查槽位兼容性及来源库存空间');
        return;
      }
      if ('container' in request) {
        this.toast(items[item.id].stashOnly?'此类物品不可携带':`${items[request.container.id].name}空间不足或无法收纳此物品`);
        return;
      }
      /* 投喂的拒绝文案由 main 在提交时给出，这里不需要再弹通用提示 */
      if ('sac' in request) return;
      const {target}=request;
      if (acceptsInventoryItem(target,item)) return;
      if (items[item.id].stashOnly) this.toast('此类物品不可携带');
      else {
        const container=this.stashWindows.entries.find(entry=>entry.contents?.includes(target.items));
        if (container?.id==='ammoCase') this.toast('弹药盒只可存放弹药');
        if (container?.id==='junkCase') this.toast('杂物箱只可存放收藏品和工业材料');
        if (container?.id==='documentBag') this.toast('文件包只可收纳纸质物品和钥匙');
      }
    });
    host.addEventListener('pointerover',event=>{
      const cell=(event.target as HTMLElement).closest<HTMLElement>('.inventory-item .cell');
      if (cell && !cell.contains(event.relatedTarget as Node|null) && this.menu.hidden && !this.drag.active) {
        if (this.stillScanning(cell)) { this.hoverKey=undefined;this.tip.hidden=true;return; }
        this.hoverKey=cell.dataset.key;this.showTip(cell);
      }
    },{signal:this.controller.signal});
    host.addEventListener('pointerout',event=>{
      const cell=(event.target as HTMLElement).closest<HTMLElement>('.inventory-item .cell');
      if (cell && !cell.contains(event.relatedTarget as Node|null)) {
        this.hoverKey=undefined;this.tip.hidden=true;
      }
    },{signal:this.controller.signal});

    host.addEventListener('click',event => {
      const target=event.target as HTMLElement;
      const injury=target.closest<HTMLButtonElement>('button[data-injury]');
      if (injury) {
        const anchor=injury.getBoundingClientRect();
        this.injuryMenu(injury,anchor.left,anchor.bottom+4);
        return;
      }
      /* 折叠只切工具栏的类，不重建面板——否则搜索焦点和滚动位置都会丢。 */
      const fold=target.closest<HTMLElement>('[data-stash-fold]');
      if (fold) { this.setStashFolded(!this.stashFolded); return; }
      /* 筛选状态只改变格子上的提示，不替换节点或库存坐标。 */
      const pill=target.closest<HTMLElement>('[data-stash-filter]');
      if (pill) { this.stashFilter=pill.dataset.stashFilter as StashFilter; this.closeLayers(); this.syncStashBar(); this.refreshStash(); return; }
      if (target.closest('[data-stash-reset]')) {
        this.stashFilter='all';this.stashQuery='';
        const input=this.host.querySelector<HTMLInputElement>('[data-stash-search]');
        if (input) input.value='';
        this.closeLayers();this.syncStashBar();this.refreshStash();return;
      }
      const installed=event.ctrlKey && event.button===0 && target.closest<HTMLElement>('[data-attachment-installed]');
      if (installed) {
        event.preventDefault();
        this.closeLayers();
        this.act('detach-attachment',installed.dataset.attachmentWeapon!,installed.dataset.attachmentSlot!);
        return;
      }
      const element=target.closest<HTMLButtonElement>('button[data-action]');
      if (element) {
        this.sfx?.('click');
        this.closeLayers();
        if (element.dataset.action==='inspect-knife') this.showDetail('knife');
        else if (element.dataset.action==='close-weapon-window') this.closeWeaponWindow(element.dataset.id!);
        else if (element.dataset.action==='briefing-map-toggle') {
          this.briefingMapExpanded=!this.briefingMapExpanded;
          element.setAttribute('aria-expanded',String(this.briefingMapExpanded));
          element.textContent=this.briefingMapExpanded?'收起地图':'展开地图';
        }
        else this.act(element.dataset.action!,element.dataset.id ?? '',element.dataset.value ?? '');
        return;
      }
      const cell=target.closest<HTMLElement>('.cell');
      if (cell) {
        if (this.stillScanning(cell)) return;
        const key=cell.dataset.key;
        if (key && cell.closest('[data-merchant-sale]') && !event.altKey && !event.ctrlKey) {
          this.closeLayers();this.act('merchant-item',key,'');return;
        }
        if (key && (event.altKey || event.ctrlKey)) {
          event.preventDefault();
          this.closeLayers();
          if (event.altKey) this.act('quick-equip',key,'');
          else if (event.detail<=1) this.act('quick-item',key,this.weaponWindows.entries.at(-1)?.key??'');
          return;
        }
        this.selectItem(cell);this.showTip(cell);return;
      }
      this.closeLayers();
    },{signal:this.controller.signal});
    host.addEventListener('input',event => {
      const departure=(event.target as HTMLElement).closest<HTMLInputElement>('[data-departure-slider]');
      if (departure) {this.act('preview-departure','',departure.value);return;}
      const input=(event.target as HTMLElement).closest<HTMLInputElement>('[data-stash-search]');
      if (!input) return;
      this.stashQuery=input.value;
      this.closeLayers();
      this.refreshStash();
    },{signal:this.controller.signal});
    host.addEventListener('wheel',event=>{
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX)>=Math.abs(event.deltaY)) return;
      const target=event.target as Element;
      const column=target.closest('.stash-column')?.querySelector<HTMLElement>('[data-inventory-scroll="stash"]');
      if (!column || column.scrollHeight<=column.clientHeight) return;
      const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? column.clientHeight : 1;
      event.preventDefault();
      column.scrollTop+=event.deltaY*unit;
    },{passive:false,signal:this.controller.signal});
    host.addEventListener('contextmenu',event => {
      const target=event.target as HTMLElement;
      const injury=target.closest<HTMLButtonElement>('button[data-injury]');
      if (injury) {
        event.preventDefault();
        this.injuryMenu(injury,event.clientX,event.clientY);
        return;
      }
      const cell=target.closest<HTMLElement>('.cell');
      if (!cell) return;
      event.preventDefault();
      if (this.stillScanning(cell)) return;
      this.showMenu(cell,event.clientX,event.clientY);
    },{signal:this.controller.signal});
    host.addEventListener('dblclick',event => {
      const cell=(event.target as HTMLElement).closest<HTMLElement>('.cell');
      if (!cell) return;
      if (this.stillScanning(cell)) return;
      if (!(event.ctrlKey || event.altKey) && cell.dataset.key) {
        event.preventDefault();
        this.closeLayers();
        const entry=this.entries.get(cell.dataset.key);
        const warehouse=Boolean(cell.closest('[data-stash-grid]'));
        if (entry && items[entry.id].kind==='weapon') this.showDetail(entry.key);
        else if (entry && isGlutSac(entry.id)) this.act('open-sac',entry.key,'');
        else if (entry && isTreatmentMedicine(entry.id)) this.act('heal',entry.key,'');
        else if (entry && isSecureCase(entry.id) && cell.closest('[data-slot="secure"]')) return;
        else this.act(entry&&(isPortableContainer(entry)||warehouse&&isStorage(entry))?'open-storage':'quick-item',cell.dataset.key,'');
      }
    },{signal:this.controller.signal});
    host.addEventListener('change',event => {
      const input=(event.target as HTMLElement).closest<HTMLInputElement | HTMLSelectElement>('[data-setting]');
      if (input) this.act('setting',input.dataset.setting!,input instanceof HTMLInputElement && input.type==='checkbox' ? String(input.checked) : input.value);
    },{signal:this.controller.signal});
    this.menu.addEventListener('click',event => {
      const row=(event.target as HTMLElement).closest<HTMLElement>('[data-mi]');
      if (!row) return;
      this.sfx?.('click');
      const item=this.menuRows[Number(row.dataset.mi)];
      this.closeLayers();
      if (item) this.perform(item);
    });
    /* 键盘也能开详情；ESC 先收浮窗/菜单，不打断外层面板逻辑 */
    host.addEventListener('keydown',event => {
      if (event.key!=='Enter' && event.key!==' ') return;
      const cell=(event.target as HTMLElement).closest<HTMLElement>('.cell');
      if (!cell) return;
      event.preventDefault();
      if (!this.stillScanning(cell)) {this.selectItem(cell);this.showTip(cell);}
    },{signal:this.controller.signal});
    document.addEventListener('keydown',event => {
      if (event.code==='Delete' && !event.repeat && !this.drag.active && !this.detail.open &&
          !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) {
        const key=this.hoverKey ?? this.selection;
        const drop=key && this.menus.get(key)?.find(item=>item.action==='drop'||item.action==='drop-equipped');
        if (drop) {event.preventDefault();this.perform(drop);return;}
      }
      if (event.code==='Escape' && this.detail.open) {
        this.detail.close();event.preventDefault();event.stopImmediatePropagation();return;
      }
      /* 浮窗/菜单算最内层：ESC 只收它们，不把暂停页也一起弹出来 */
      if (event.key==='Escape' && !this.menu.hidden) {
        this.closeLayers();
        event.stopImmediatePropagation();return;
      }
      const gun=event.key==='Escape' && this.weaponWindows.entries.at(-1);
      if (gun) {
        this.closeWeaponWindow(gun.key);
        event.preventDefault();event.stopImmediatePropagation();return;
      }
      const storage=event.key==='Escape' && this.stashWindows.entries.at(-1);
      if (storage && isPortableContainer(storage)) {
        this.act('close-storage',storage.key,'');
        event.preventDefault();event.stopImmediatePropagation();
      }
    },{signal:this.controller.signal});
    document.addEventListener('pointerdown',event=>{
      if (!this.menu.contains(event.target as Node) && event.button===0) this.closeLayers();
    },{signal:this.controller.signal});
    window.addEventListener('resize',() => this.closeLayers(),{signal:this.controller.signal});
    document.addEventListener('scroll',() => {
      this.tip.hidden=true;
      if (!this.menuOrigin || this.menu.hidden) return;
      const {cell,x,y}=this.menuOrigin,rect=cell.getBoundingClientRect();
      if (!cell.isConnected || Math.abs(rect.x-x)>.5 || Math.abs(rect.y-y)>.5) this.closeLayers();
    },{capture:true,signal:this.controller.signal});
  }

  dispose() {
    this.drag.dispose();
    this.controller.abort();
    window.clearTimeout(this.noticeTimer);
    this.preview.dispose();this.inspection?.dispose();
    this.weaponWindows.retain([]);
    this.renderWeaponWindows();
    this.instanceIcons.dispose();
    this.tip.remove();this.menu.remove();this.detail.remove();
  }

  toast(message:string) {
    this.noticeRoot.textContent=message;
    this.noticeRoot.classList.add('on');
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer=window.setTimeout(() => this.noticeRoot.classList.remove('on'),2700);
  }

  updateLootSearch(cache:Cache) {
    const search=cache.lootSearch;
    if (!search || cache!==this.scanCache) return;
    for (const cell of this.host.querySelectorAll<HTMLElement>('[data-search-item]')) {
      const key=cell.dataset.searchItem!, view=this.searchCells.get(key);
      if (!view) continue;
      if (!search.isHidden(view.entry)) {
        this.revealedAt.set(view.entry,performance.now());
        this.searchCells.delete(key);
        const focused=cell.contains(document.activeElement),tile=cell.parentElement;
        cell.outerHTML=view.render();
        if (focused) tile?.querySelector<HTMLElement>('.cell')?.focus({preventScroll:true});
      } else {
        const active=search.active===view.entry;
        const state=active ? 'active' : search.automatic ? 'queued' : 'idle';
        if (cell.dataset.searchState!==state) {
          cell.dataset.searchState=state;
          const label=active ? '搜索中' : search.automatic ? '排队' : '未搜索';
          cell.querySelector('[data-search-label]')!.textContent=label;
          cell.querySelector('button')!.setAttribute('aria-label',active ? label : label+'，点击优先搜索');
        }
        if (active) cell.style.setProperty('--search-progress',search.progress.toFixed(3));
      }
    }
    const status=this.host.querySelector('[data-search-status]');
    const text=!search.remaining ? '搜索完毕' : search.automatic ? `自动搜索中 · 剩余 ${search.remaining} 件`
      : search.active ? `正在搜索指定物品 · 剩余 ${search.remaining} 件` : `剩余 ${search.remaining} 件 · 点击物品搜索`;
    if (status && status.textContent!==text) status.textContent=text;
    const auto=this.host.querySelector<HTMLButtonElement>('button[data-action="search-all"]');
    if (auto) auto.hidden=!search.remaining || search.automatic;
    const collect=this.host.querySelector<HTMLButtonElement>('button[data-action="collect-all"]');
    if (collect) collect.disabled=!cacheGrids(cache).some(grid=>grid.some(entry=>!search.isHidden(entry)));
  }

  private lootMark(entry:Stack) {
    return this.raidKit ? (entry.found?'本局获得':'') : (entry.extracted?'成功带回':'');
  }

  /* 物品卡与菜单共用实例键，网格组件负责尺寸与位置。 */
  private cell(entry:Stack,menu:MenuItem[],withName=false,interactive=true) {
    const def=items[entry.id];
    if (this.scanCache?.lootSearch?.isHidden(entry)) {
      this.searchCells.set(entry.key,{entry,render:()=>this.cell(entry,menu,withName)});
      return `<div class="cell search-unknown" data-search-item="${esc(entry.key)}">
        <button type="button" class="scan-veil" data-action="search-item" data-id="${esc(entry.key)}" aria-label="点击搜索">
          <span class="scan-line" aria-hidden="true"></span><span class="scan-lens" aria-hidden="true">${LENS_SVG}</span>
          <span data-search-label>未搜索</span></button></div>`;
    }
    /* 名称只在网格里显示：只要物品占不止一格就带标签，旋转后也不会消失。
       竖排（只有一格宽）的格子交给 .narrow 让名称占满整格。 */
    const shown=entry.rotation===90 ? {width:def.height,height:def.width} : {width:def.width,height:def.height};
    const showName=withName&&(def.kind==='ammo'||shown.width*shown.height>1);
    const narrow=showName && shown.width===1;
    const split=def.maxStack>1 && entry.qty>1 && (this.lastTab==='stash'||Boolean(this.host.querySelector('#raid-panel'))) &&
      menu.some(option=>['drop','pack','unpack','collect','corpse-item','ground-item'].includes(option.action));
    if (interactive) {
      const open=isPortableContainer(entry)&&(this.raidKit||this.lastTab==='stash')
        ? [{label:'打开收纳',action:'open-storage',id:entry.key}] : [];
      this.menus.set(entry.key,[...open,...menu,...(split ? [{label:'拆分堆叠',action:'split',id:entry.key}] : []),
        {label:'查看详情',action:'item-detail',id:entry.key}]);
      this.entries.set(entry.key,entry);
    }
    const medicine=isInjuryMedicine(entry.id)?medicineStats(entry.id):undefined;
    const medical=capacityMedicine(entry.id);
    const qty=medical?`<i data-medical-capacity>${capacityText(entry.integrity??medical.capacity,medical.capacity)}</i>`
      : medicine&&medicine.uses>1 ? `<i>${entry.integrity??medicine.uses}/${medicine.uses}</i>`
      : entry.qty>1 ? `<i>${entry.qty}</i>` : '';
    const icon=this.instanceIcons.get(entry);
    const gear=isSecureCase(entry.id)?'secure':def.kind==='helmet'||def.kind==='headset'||def.kind==='rig'||def.kind==='backpack' ? def.kind : undefined;
    const face=icon
      ? `<img class="cell-img" src="${icon}" alt="" draggable="false">`
      : gear ? `<span class="inventory-slot-icon">${silhouette(gear)}</span>` : `<span class="cell-mark">${def.mark}</span>`;
    const duration=[120,220,380,600,900,1300][def.r-1];
    const elapsed=performance.now()-(this.revealedAt.get(entry) ?? -Infinity);
    const revealing=elapsed<duration;
    const reveal=revealing ? ` style="--reveal-duration:${duration}ms;--reveal-delay:${-Math.round(elapsed)}ms"` : '';
    const selected=interactive&&this.selection===entry.key;
    const loot=this.lootMark(entry);
    return `<div class="cell r${def.r}${def.kind==='charm' ? ' charm-frame' : ''}${showName ? ' with-name' : ''}${narrow ? ' narrow' : ''}${icon ? ' has-icon' : ''}${loot?' has-loot-mark':''}${revealing ? ' search-revealed' : ''}${revealing && def.r>=5 ? ' search-rare' : ''}${selected?' item-selected':''}"${reveal} data-key="${entry.key}" title="${def.name}"
      ${interactive?`tabindex="0" role="button" aria-label="${def.name}${entry.qty>1 ? ' ×'+entry.qty : ''}${loot?'，'+loot:''}，右键更多操作"`:''}>
      ${face}${qty}${integrityBar(entry)}${showName ? `<span class="cell-name">${cellName(def)}</span>` : ''}${loot?`<span class="loot-mark" aria-hidden="true" title="${loot}">✓</span>`:''}</div>`;
  }

  private selectItem(cell:HTMLElement) {
    this.selection=cell.dataset.key;
    for (const previous of this.host.querySelectorAll('.item-selected')) previous.classList.remove('item-selected');
    if (this.selection) cell.classList.add('item-selected');
  }

  private grid(entries:Stack[], build:(entry:Stack) => {menu:MenuItem[]}, visible=entries) {
    const grid=gridOf(entries);
    if (!grid) return '';
    this.grids.set(grid.inventoryId,grid);
    return GridInventory(grid,visible,entry => {
      const spec=build(entry);
      return this.cell(entry,spec.menu,true);
    });
  }

  /* 储物板：母网格只负责定位，坐标就是纯格子倍数，间距全部交给 CSS 的边缘内缩。
     分区之间不额外留位，所以 2×3 主舱和它旁边的 1×2 侧袋在任何缩放比例下都对得上。 */
  private storageGrid(entry:Stack|undefined,render:(entries:Stack[])=>string) {
    if (!entry?.contents) return '';
    const layout=activeStorageLayout(entry.id as StorageId);
    const {columns,rows}=layoutExtent(layout);
    return `<div class="storage-board" data-storage-layout="${entry.id}"
      style="width:calc(${columns} * var(--inventory-cell));height:calc(${rows} * var(--inventory-cell))">${entry.contents.map((entries,index)=>{
      const part=layout[index];
      return `<div class="storage-part" data-storage-part="${index+1}" data-part-x="${part.x}" data-part-y="${part.y}"
        data-part-columns="${part.columns}" data-part-rows="${part.rows}"
        style="left:calc(${part.x} * var(--inventory-cell));top:calc(${part.y} * var(--inventory-cell));
          width:calc(${part.columns} * var(--inventory-cell));height:calc(${part.rows} * var(--inventory-cell))">${render(entries)}</div>`;
    }).join('')}</div>`;
  }

  private preserveGridScroll() {
    const offsets=new Map([...this.host.querySelectorAll<HTMLElement>('[data-grid]')].map(grid=>{
      const scroll=grid.parentElement!;
      return [grid.dataset.grid!,[scroll.scrollLeft,scroll.scrollTop] as const];
    }));
    const columns=new Map([...this.host.querySelectorAll<HTMLElement>('[data-inventory-scroll]')]
      .map(el=>[el.dataset.inventoryScroll!,[el.scrollLeft,el.scrollTop] as const]));
    return ()=>{
      for (const grid of this.host.querySelectorAll<HTMLElement>('[data-grid]')) {
        const offset=offsets.get(grid.dataset.grid!);
        if (offset) grid.parentElement!.scrollTo(...offset);
      }
      for (const column of this.host.querySelectorAll<HTMLElement>('[data-inventory-scroll]')) {
        const offset=columns.get(column.dataset.inventoryScroll!);
        if (offset) column.scrollTo(...offset);
      }
    };
  }

  private syncInventoryMarkup(root:HTMLElement,markup:string) {
    const template=document.createElement('template');
    template.innerHTML=markup;
    const current=root.firstElementChild,next=template.content.firstElementChild;
    if (!current || !next || current.getAttribute('data-inventory-screen')!==next.getAttribute('data-inventory-screen')) {
      root.replaceChildren(template.content);return;
    }
    const patch=(oldNode:Element,newNode:Element)=>{
      if (oldNode.matches('[data-character-preview]') || oldNode.isEqualNode(newNode)) return;
      if (oldNode.matches('[data-inventory-screen], .equipment-content, .character-inventory, .equipment-column, .carried-column, .external-column, .protection-layout, .weapon-slots')
          && oldNode.children.length===newNode.children.length) {
        Array.from(newNode.children).forEach((child,i)=>patch(oldNode.children[i],child));
      } else oldNode.replaceWith(newNode);
    };
    patch(current,next);
  }

  private slotView(kit:Kit,slot:Slot,raid:boolean,own:boolean) {
    const item=kit.gear[slot],inventoryId=(kit.characterId ?? 'player')+':slot:'+slot;
    const weapon=isFirearmSlot(slot),charm=slot==='charm';
    const emptyStorage=!raid&&own&&!item&&(slot==='rig'||slot==='backpack'||slot==='secure');
    this.grids.set(inventoryId,{inventoryId,type:'pocket',columns:1,rows:1,items:item ? [item] : [],slotTarget:{kit,slot}});
    const menu:MenuItem[]=!item||charm&&(raid||!own)||slot==='secure'&&raid ? [] : own
      ? [{label:'卸下',action:raid?'raid-unequip':'unequip',id:slot},
         ...(raid ? [{label:'丢弃装备',action:'drop-equipped',id:slot,danger:true}] : [])]
      : [{label:'装备到身上',action:'corpse-equip',id:slot},{label:'拾取到随身库存',action:'corpse-take',id:slot}];
    const def=item ? items[item.id] : undefined;
    const protection=armorDefinition(item?.id);
    if (item&&own&&!raid) menu.push(...repairMenu(item));
    if (item&&own&&weapon) {
      menu.push(...this.gunAmmoMenu(item,raid));
      const {ammo}=weapons[item.id as WeaponId];
      for (const [id,count] of quickAmmo(kit,ammo,item.preferredAmmo)) {
        const selected=id===(item.preferredAmmo??ammo);
        menu.push({label:`${selected?'✓ ':''}装填优先 · ${items[id].name}（${count}）`,action:'select-load-ammo',id:item.key,value:id});
      }
    }
    const hotkey=weapon&&own ? firearmHotkeys[slot] : '';
    const ammo=weapon && item ? `${item.rounds ?? 0}/${effectiveWeapon(item.id as WeaponId,item.attachments).capacity}` : '';
    const durability=item?.integrity===undefined ? '' : charm
      ? `${Math.ceil(item.integrity)}/${Math.max(1,Math.ceil(item.maxDurability??charmMaxDurability))} · ${charmLifeText(item.integrity,item.id)}`
      : `${durabilityText(item.integrity)}/${durabilityText(maxIntegrity(item))}`;
    const inactiveHeadset=slot==='headset'&&item&&armorDefinition(kit.gear.helmet?.id)?.headsetCompatible===false;
    const state=(protection ? `<span class="gear-protection">Lv.${protection.level}</span>` : '')+
      (durability ? `<span class="gear-durability">${durability}</span>` : '')+
      (ammo ? `<span class="gear-ammo">${ammo}</span>` : '')+(inactiveHeadset?'<span>未生效</span>':'');
    /* 装备槽自身就是物品卡片：.cell 退成透明的图标 + 拖拽/右键交互层，
       名称、耐久、弹数、快捷键全部覆盖式排布，不再套一层库存格边框。 */
    return `<div class="gear-slot ${weapon&&slot!=='secondary' ? 'weapon-slot' : ''} ${item ? 'is-equipped' : 'is-empty'} ${emptyStorage?'storage-drop-slot':''} ${def ? 'r'+def.r : ''}" data-slot="${slot}">
      <div class="gear-head"><small>${slotNames[slot]}</small>${hotkey ? `<kbd class="gear-hotkey">${hotkey}</kbd>` : ''}</div>
      <div class="gear-target" data-grid="${inventoryId}" aria-label="${slotNames[slot]}">
        ${item ? `<div class="inventory-item">${this.cell(item,menu)}</div>` : `<span class="slot-empty">${emptyStorage?'拖入装备':silhouette(slot)}</span>`}
        ${def ? `<span class="gear-name" title="${esc(def.name)}">${esc(def.name)}</span>` : ''}
        ${state ? `<span class="gear-state">${state}</span>` : ''}
      </div></div>`;
  }

  private CharacterInventoryPanel(kit:Kit,name:string,raid:boolean,own:boolean,cache?:Cache) {
    const compact=!own;
    const carriedGrid=(entries:Stack[],quick:boolean)=>this.grid(entries,entry=>{
      const menu:MenuItem[]=own ? [...equipMenu(entry,raid?'raid-equip':'equip-bag')] :
        [{label:'拾取',action:'corpse-item',id:entry.key},...equipMenu(entry,'ground-equip')];
      if (own) menu.push(...this.gunAmmoMenu(entry,raid));
      if (own && !raid) menu.push(...repairMenu(entry));
      if (own && quick && isTreatmentMedicine(entry.id)) {
        for (const key of manualMedicineKeys) menu.push({label:(kit.quick?.[key]===entry.key?'取消绑定 ':'绑定 ')+key,action:'quick-bind',id:entry.key,value:key});
      }
      if (own && !raid) menu.push({label:'存回仓库',action:'unpack',id:entry.key});
      if (own && raid) {
        if (entries!==kit.secure&&isTreatmentMedicine(entry.id))
          menu.unshift({label:'使用',action:'heal',id:entry.key});
        if (entries!==kit.secure&&isProvision(entry.id)) menu.push({label:'使用补给',action:'use-provision',id:entry.key});
        if (cache) menu.push({label:cache.character ? '放入尸体库存' : '放入容器',action:'put',id:entry.key});
        menu.push({label:'丢弃',action:'drop',id:entry.key,danger:true});
      }
      return {menu};
    });
    const rig=kit.gear.rig?.contents ?? [],pack=kit.gear.backpack?.contents ?? [];
    const quickText=own&&raid ? `<span>${manualMedicineKeys.map(key=>{
      const entry=quickGrids(kit).flat().find(item=>item.key===kit.quick?.[key]);
      return key+' '+(entry ? items[entry.id].short ?? items[entry.id].name : '—');
    }).join(' · ')}</span>` : '';
    const capacity=(groups:Stack[][])=>groups.length ? `${groups.reduce((sum,grid)=>sum+usedSpace(grid),0)} / ${groups.reduce((sum,entries)=>{
      const grid=gridOf(entries)!;return sum+grid.columns*grid.rows;
    },0)} 格` : '未装备';
    const storage=(slot:'rig'|'backpack'|'secure',groups:Stack[][])=>{
      const collapsed=!raid&&own&&!kit.gear[slot];
      return `<section class="carried-section${collapsed?' storage-collapsed':''}" data-carried="${slot}">
        <div class="storage-head">${this.slotView(kit,slot,raid,own)}${collapsed?'':`<span class="capacity">${capacity(groups)}</span>`}</div>
        ${this.storageGrid(kit.gear[slot],entries=>carriedGrid(entries,slot==='rig'))}</section>`;
    };
    const pockets=(kit.pockets??[]).map((entries,index)=>{
      const grid=carriedGrid(entries,true);
      if (raid||!own) return grid;
      const key=String(4+index),binding=quickGrids(kit).flat().find(entry=>entry.key===kit.quick?.[key]);
      const title=binding?`${key} · ${items[binding.id].name}`:`快捷键 ${key} · 未绑定`;
      return `<div class="stash-pocket">${grid}<kbd class="pocket-key" title="${esc(title)}">${key}</kbd></div>`;
    }).join('');
    /* 近战武器是固定装备，没有 data-grid：展示规范与其它槽一致，检视按钮直接铺在展示区里 */
    const melee=own ? `<div class="gear-slot melee-slot is-equipped" data-slot="melee">
      <div class="gear-head"><small>近战武器</small><kbd class="gear-hotkey">3</kbd></div>
      <div class="gear-target"><button class="melee-inspect" data-action="inspect-knife" aria-label="查看简易小刀"><svg viewBox="0 0 30 100" aria-hidden="true"><path d="M10 4h10v22H10Z"/><path d="M6 26h18v6H6Z"/><path d="M10 32h10v52l-5 12-5-12Z"/></svg></button>
        <span class="gear-name">简易小刀</span></div></div>` : '';
    return `<section class="character-inventory ${compact ? 'compact-character' : ''}" aria-label="${name}">
      <div class="equipment-column" data-inventory-scroll="equipment-${own}"><div class="equipment-column-head"><h3>${name} · 角色装备</h3>
        ${!raid&&own?button('编辑形象','edit-appearance','','','quiet'):''}</div>
        <div class="protection-layout">
          ${!compact ? '<div class="character-preview" data-character-preview aria-label="角色 3D 预览，拖动旋转"></div>' : ''}
          ${(['helmet','headset','armor'] as const).map(slot=>this.slotView(kit,slot,raid,own)).join('')}
          ${melee}
          ${this.slotView(kit,'charm',raid,own)}
          ${this.slotView(kit,'secondary',raid,own)}
        </div>
        <div class="weapon-slots">${primarySlots.map(slot=>this.slotView(kit,slot,raid,own)).join('')}</div>
      </div>
      <div class="carried-column" data-inventory-scroll="carried-${own}"><h3>随身库存</h3>
        ${storage('rig',rig)}
        <section class="carried-section pocket-section" data-carried="pockets"><div class="section-head"><h4>口袋</h4><span>${capacity(kit.pockets ?? [])}</span></div>
          <div class="gear-partitions">${pockets}</div>${quickText}</section>
        ${storage('backpack',pack)}
        ${own ? storage('secure',kit.gear.secure?.contents ?? []) : ''}
      </div>
    </section>`;
  }

  /* 负重与回收价单独成块：仓库页把它拆到装备栏底部，其余页面仍拼在整条 footer 里 */
  private carrySummary(kit:Kit,resale=true) {
    const weight=kitWeight(kit);
    const limit=carryWeightLimit(kit,this.carryBonus);
    const {moveSpeed,aimSpeed}=wornProtectionModifiers(kit);
    const wearing=[moveSpeed<1?`移速 −${Math.round((1-moveSpeed)*100)}%`:null,aimSpeed<1?`瞄准速度 −${Math.round((1-aimSpeed)*100)}%`:null].filter(Boolean);
    const value=kitEntries(kit).reduce((total,entry)=>total+takeValue(entry),0);
    return `<div class="carry-weight ${weight>=14 ? 'burdened' : ''}"><span>负重</span>
      <strong>${weight.toFixed(1)} kg</strong><progress value="${Math.min(weight,limit)}" max="${limit}" aria-label="负重，超过 14 kg 影响冲刺"></progress>
      <small>${weight>=14?'冲刺受负重影响':'14 kg 起影响冲刺'}</small>${resale?`<small data-carry-resale>基准估值 ${credits(value)} CR</small>`:''}
      ${wearing.length?`<small>${wearing.join(' · ')}</small>`:''}</div>`;
  }

  private inventoryHints(raid=true) {
    return `<div class="inventory-hints">长按拖拽 <kbd>R</kbd> 旋转 <kbd>双击</kbd> 枪械详情 / 用药 <kbd>Ctrl＋左键</kbd> 快捷移动 <kbd>Alt</kbd> 装备 ${raid ? '<kbd>Tab</kbd> 关闭' : ''}</div>`;
  }

  private inventoryFooter(kit:Kit,raid=true) {
    return `<footer class="equipment-footer">${this.carrySummary(kit)}${this.inventoryHints(raid)}</footer>`;
  }

  private stashSpec(entry:Stack,mode:'stash'|'trade') {
    const open:MenuItem[] = isStorage(entry)&&!isPortableContainer(entry) ? [{label:'打开收纳',action:'open-storage',id:entry.key}] : [];
    if (isSecureCase(entry.id)) return {menu:[...equipMenu(entry,'equip-stash'),...open]};
    const sale={label:'出售',action:'sell',id:entry.key};
    const mod=canCustomizeWeapon(entry.id) ? [{label:weaponSlots(entry.id).length ? '改装' : '涂装',action:'weapon-mod',id:entry.key}] : [];
    return {
      menu:mode==='trade'
        ? [...(isLoaded(entry) ? [] : [sale]),{label:'放入背包',action:'pack',id:entry.key}]
        : [{label:'放入背包',action:'pack',id:entry.key},...this.gunAmmoMenu(entry,false),...repairMenu(entry),...mod,...equipMenu(entry,'equip-stash'),...open,...(isLoaded(entry) ? [] : [sale])],
    };
  }

  private stashGrid(profile:Profile) {
    const preview=this.stashArrangement;
    if (preview) {
      const positions=new Map(preview.after.map(position=>[position.key,position]));
      const tiles=profile.stash.map(entry=>({...entry,...positions.get(entry.key)}));
      return GridInventory(gridOf(profile.stash)!,tiles,item=>this.cell(item,[],true,false));
    }
    return this.grid(profile.stash,entry=>this.stashSpec(entry,'stash'));
  }

  private stashWindowLayer(kit?:Kit) {
    return `<div class="stash-window-layer">${this.stashWindows.entries.map(entry=>{
      const name=items[entry.id].name,key=esc(entry.key);
      const occupied=entry.contents!.reduce((sum,entries)=>sum+usedSpace(entries),0);
      const layout=activeStorageLayout(entry.id as StorageId);
      const own=kit&&carriedGrids(kit).some(grid=>grid.includes(entry));
      const menu=(item:Stack):MenuItem[]=>kit
        ? own ? [{label:'取出到随身物资',action:'take-from-container',id:item.key},{label:'丢弃',action:'drop',id:item.key,danger:true}]
          : [{label:'拾取',action:'quick-item',id:item.key}]
        : [{label:'存回仓库',action:'unpack',id:item.key},...equipMenu(item,'equip-bag')];
      return `<section class="stash-window" data-stash-window="${key}" aria-label="${name}内部库存"
        style="--container-columns:${layoutExtent(layout).columns}">
        <header data-stash-window-handle><h3>${name}</h3><span>${occupied} / ${layoutCapacity(layout)} 格</span>
          <button type="button" data-action="close-storage" data-id="${key}" aria-label="关闭${name}浮窗">×</button></header>
        <div class="stash-window-scroller" data-inventory-scroll="storage-${key}" tabindex="0" aria-label="${name}物资格">
          ${this.storageGrid(entry,grid=>this.grid(grid,item=>({menu:menu(item)})))}</div></section>`;
    }).join('')}</div>`;
  }

  private weaponWindowMarkup(entry:Stack) {
    const id=entry.id as WeaponId,def=items[id],key=esc(entry.key);
    const stats=effectiveWeapon(id,entry.attachments),ammo=ammunition[stats.ammo];
    const nextRound=loadedAmmo({...entry},stats.ammo).at(-1)?.id??entry.preferredAmmo??stats.ammo;
    const slots=weaponSlots(id,entry.attachments);
    const workbench=!this.hud && this.stashProfile?.stash.includes(entry) && canCustomizeWeapon(id);
    const icon=this.instanceIcons.get(entry);
    return `<section class="stash-window gun-window" data-stash-window="${key}" role="dialog" aria-label="${esc(def.name)}详情">
      <header data-stash-window-handle><div><h3>${esc(def.name)}</h3><small>${calibers[ammo.caliber].name} · ${catNames[def.cat]}</small></div>
        <button type="button" data-action="close-weapon-window" data-id="${key}" aria-label="关闭枪械详情">×</button></header>
      <div class="stash-window-scroller gun-window-body">
        <div class="gun-window-preview" data-attachment-weapon="${key}" aria-label="枪械预览，拖动旋转">
          ${icon ? `<img src="${icon}" alt="">` : ''}</div>
        <div class="gun-window-meta"><span>整枪重量 <strong>${itemWeight(entry).toFixed(2)} kg</strong></span>
          <span>回收估值 <strong>${credits(sellPrice(entry))} CR</strong></span></div>
        ${slots.length ? `<div class="gun-window-slots" aria-label="配件槽">${slots.map(slot=>{
          const part=entry.attachments?.[slot],item=part && items[part.id];
          const image=part && this.instanceIcons.get(part);
          return `<div class="gun-window-slot ${item ? 'r'+item.r : ''}" data-attachment-weapon="${key}" data-attachment-slot="${slot}"${item?' data-attachment-installed title="Ctrl＋左键拆卸到'+(this.hud?'背包':'仓库')+'"':''}>
            <span>${modSlotNames[slot]}</span>
            ${image ? `<img src="${image}" alt="">` : `<i aria-hidden="true">${item?.mark??'+'}</i>`}
            <strong>${item?.name??'空槽'}</strong></div>`;
        }).join('')}</div><p class="gun-window-hint">拖入槽位安装 · Ctrl＋左键安装或拆卸到${this.hud?'背包':'仓库'}</p>` : '<p class="gun-window-meta">无可装配槽位</p>'}
        <dl class="gun-window-stats">
          <div><dt>纵向后坐</dt><dd>${(stats.recoil*1000).toFixed(1)} mrad</dd></div>
          <div><dt>横向后坐</dt><dd>${(stats.horizontalRecoil*1000).toFixed(1)} mrad</dd></div>
          <div><dt>人体工学</dt><dd>${stats.ergonomics}</dd></div>
          <div><dt>装弹</dt><dd>${entry.rounds??0} / ${stats.capacity}</dd></div>
          <div><dt>下一发</dt><dd>${items[nextRound].name}</dd></div>
          <div><dt>有效射程</dt><dd>${stats.range} m</dd></div></dl>
        ${workbench ? button(slots.length ? '进入完整改装' : '更换涂装','weapon-mod',entry.key) : ''}
      </div></section>`;
  }

  private renderWeaponWindows() {
    let layer=this.host.querySelector<HTMLElement>('.gun-window-layer');
    const entries=this.weaponWindows.entries;
    for (const [key,view] of this.gunViews) if (!entries.some(entry=>entry.key===key)) {
      view.preview.dispose();view.element.remove();this.gunViews.delete(key);
    }
    if (!entries.length) {layer?.remove();return;}
    if (!layer) {
      layer=document.createElement('div');
      layer.className='stash-window-layer gun-window-layer';
      this.host.append(layer);
    }
    for (const entry of entries) {
      let view=this.gunViews.get(entry.key);
      const markup=this.weaponWindowMarkup(entry);
      if (!view || view.markup!==markup) {
        const template=document.createElement('template');
        template.innerHTML=markup;
        const element=template.content.firstElementChild as HTMLElement;
        if (view) {
          const oldBody=view.element.querySelector('.gun-window-body')!;
          const top=oldBody.scrollTop;
          const nextPreview=element.querySelector('.gun-window-preview')!;
          const oldPreview=oldBody.querySelector('.gun-window-preview')!;
          oldPreview.querySelector('img')?.remove();
          const image=nextPreview.querySelector('img');
          if (image) oldPreview.prepend(image);
          nextPreview.replaceWith(oldPreview);
          view.element.replaceWith(element);
          element.querySelector('.gun-window-body')!.scrollTop=top;
        }
        view={element,markup,preview:view?.preview??new InventoryPreview('weapon-window')};
        this.gunViews.set(entry.key,view);
      }
      if (view.element.parentElement!==layer) layer.append(view.element);
      view.preview.show(view.element.querySelector<HTMLElement>('.gun-window-preview')!,undefined,entry);
    }
    this.weaponWindows.layout();
  }

  private closeWeaponWindow(key:string) {
    this.weaponWindows.close(key);
    this.renderWeaponWindows();
  }

  private stashPanel(profile:Profile) {
    this.stashProfile=profile;
    const total=usedSpace(profile.stash),limit=inventorySizes.stash[0]*profileStashRows(profile);
    const preview=this.stashArrangement;
    const value=profile.stash.reduce((sum,entry)=>sum+takeValue(entry),0);
    const counts=new Map<StashFilter,number>();
    for (const filter of stashFilters)
      counts.set(filter.key,profile.stash.filter(entry => inFilter(items[entry.id].cat,filter.key)).length);
    return `<section class="external-column stash-column" aria-label="仓库库存">
      <header class="stash-toolbar${this.stashFolded?' is-folded':''}">
        <div class="stash-head"><h3>仓库库存</h3><em class="stash-count${total>limit?' over':''}">${total} / ${limit} 格</em>
          <button type="button" class="mini stash-fold" data-stash-fold aria-expanded="${!this.stashFolded}">${this.stashFolded?'展开筛选':'收起筛选'}</button>
          ${preview?'':button('整理仓库','stash-arrange','','','secondary')+button('仓库升级','stash-upgrade','','','secondary')}</div>
        <div class="stash-tools"><input type="search" data-stash-search placeholder="搜索名称 / 描述" aria-label="搜索仓库"
          value="${esc(preview?'':this.stashQuery)}" ${preview?'disabled':''}>
          <button type="button" class="mini" data-stash-reset hidden>清除筛选</button></div>
        <div class="stash-filter" aria-label="仓库分类">${stashFilters.map(filter=>{
          const count=counts.get(filter.key)??0,active=filter.key===(preview?'all':this.stashFilter);
          return `<button type="button" class="pill${active?' on':''}${count?'':' zero'}" data-stash-filter="${filter.key}"
            aria-pressed="${active}" ${preview?'disabled':''}>${filter.name} <em>${count}</em></button>`;
        }).join('')}</div>
        <div class="stash-matches" data-stash-matches role="status" hidden></div>
        ${preview?`<div class="stash-arrange-controls"><span role="status">紧凑整理 · 将移动 ${preview.moved} 件物品</span>
          ${button('应用','stash-arrange-apply','','','stash-apply')}${button('取消','stash-arrange-cancel')}</div>`:
          this.canUndoStash?`<div class="stash-arrange-controls"><span role="status">已整理仓库</span>${button('撤销','stash-arrange-undo')}</div>`:''}
      </header>
      <div class="stash-scroller" data-inventory-scroll="stash" tabindex="0" aria-label="仓库物资格">
        <div class="stash-grid${preview?' stash-preview':''}" data-stash-grid ${preview?'inert':''}>${this.stashGrid(profile)}</div>
        ${profile.overflow.length?`<div class="section-head"><h3>待领取物资</h3><span>拖到仓库或背包</span></div>
          ${this.grid(profile.overflow,entry=>({menu:[{label:'领取到仓库',action:'claim-overflow',id:entry.key}]}))}`:''}
        ${needsRelief(profile)?`<p class="relief">${button('领取免费救济装备','relief')}</p>`:''}
      </div>
      <div class="stash-foot"><span>基准估值 <b>${credits(value)} CR</b></span>${this.inventoryHints(false)}</div>
    </section>`;
  }

  private setStashFolded(folded:boolean) {
    this.stashFolded=folded;
    this.host.querySelector<HTMLElement>('.stash-toolbar')?.classList.toggle('is-folded',folded);
    const button=this.host.querySelector<HTMLButtonElement>('[data-stash-fold]');
    if (button) {
      button.textContent=folded?'展开筛选':'收起筛选';
      button.setAttribute('aria-expanded',String(!folded));
    }
    /* 收起时把焦点还给页面，免得在看不见的输入框里继续打字 */
    if (folded) this.host.querySelector<HTMLInputElement>('[data-stash-search]')?.blur();
    this.closeLayers();
  }

  private syncStashBar() {
    for (const pill of this.host.querySelectorAll<HTMLElement>('[data-stash-filter]')) {
      const on=pill.dataset.stashFilter===this.stashFilter;
      pill.classList.toggle('on',on);
      pill.setAttribute('aria-pressed',String(on));
    }
  }

  private refreshStash() {
    const profile=this.stashProfile;
    if (!profile||this.stashArrangement) return;
    const query=this.stashQuery.trim().toLowerCase();
    const filtering=Boolean(query)||this.stashFilter!=='all';
    const matches=new Set(profile.stash.filter(entry=>{
      const def=items[entry.id];
      return inFilter(def.cat,this.stashFilter)&&(!query||[def.name,def.short,def.mark,def.description,catNames[def.cat],rarityNames[def.r]]
        .some(text=>text?.toLowerCase().includes(query)));
    }).map(entry=>entry.key));
    for (const cell of this.host.querySelectorAll<HTMLElement>('[data-stash-grid] .cell[data-key]')) {
      const match=matches.has(cell.dataset.key!);
      cell.classList.toggle('stash-dimmed',filtering&&!match);
      cell.classList.toggle('stash-matched',filtering&&match);
    }
    const counter=this.host.querySelector<HTMLElement>('[data-stash-matches]');
    if (counter) {counter.hidden=!filtering;counter.textContent=`匹配 ${matches.size} / ${profile.stash.length} 件`;}
    const reset=this.host.querySelector<HTMLElement>('[data-stash-reset]');
    if (reset) reset.hidden=!filtering;
  }

  /* ---------------- 浮窗与菜单 ---------------- */
  /* 面纱还在的格子连名称都不露出：悬浮、回车、双击一律先挡住 */
  private stillScanning(cell:HTMLElement) {
    return cell.classList.contains('search-unknown');
  }

  private showTip(cell:HTMLElement) {
    if (this.stillScanning(cell)) return;
    const key=cell.dataset.key!;
    const entry=this.findEntry(key);
    if (!entry) return;
    const def=items[entry.id];
    const protection=armorDefinition(entry.id);
    const medicine=isInjuryMedicine(entry.id)?medicineStats(entry.id):undefined;
    const medical=capacityMedicine(entry.id);
    const condition=entry.rounds!==undefined ? `余弹 ${entry.rounds} / ${effectiveWeapon(entry.id as WeaponId,entry.attachments).capacity}`
      : medical ? `容量 ${capacityText(entry.integrity??medical.capacity,medical.capacity)} HP`
      : medicine ? `剩余 ${entry.integrity??medicine.uses} / ${medicine.uses} 次`
      : entry.integrity!==undefined ? `耐久 ${durabilityText(entry.integrity)} / ${durabilityText(maxIntegrity(entry))}` : '';
    const hint=def.kind==='weapon' ? '双击查看枪械详情 · Ctrl＋左键快捷移动或装备'
      : isTreatmentMedicine(entry.id) ? '双击使用 · Ctrl＋左键快捷移动'
      : isPortableContainer(entry)||cell.closest('[data-stash-grid]')&&isStorage(entry) ? '双击打开容器浮窗 · 右键查看详情'
      : '右键菜单含详情 · 双击或 Ctrl＋左键快捷操作';
    const loot=this.lootMark(entry);
    this.tip.className='item-tip r'+def.r;
    const tipIcon=this.instanceIcons.get(entry);
    this.tip.innerHTML=`<div class="tip-head"><span class="tip-mark${tipIcon ? ' has-icon' : ''}">${tipIcon ? `<img src="${tipIcon}" alt="">` : def.mark}</span>
        <div><strong>${def.name}</strong><small>${rarityNames[def.r]} · ${catNames[def.cat]}</small></div></div>
      ${def.description.split(/\n{2,}/).map(part => `<p>${part}</p>`).join('')}
      <dl><div><dt>占用</dt><dd>${def.width}×${def.height} 格</dd></div><div><dt>重量</dt><dd>${itemWeight(entry).toFixed(2)} kg</dd></div>
      <div><dt>${protection?'回收价':'单价'}</dt><dd>${credits(protection?sellPrice(entry):def.price)} CR</dd></div>
      ${this.market&&quoteSale(entry,this.market).indexed?this.itemQuoteRow(entry):''}
      ${loot?`<div><dt>来源</dt><dd>${loot}</dd></div>`:''}
      ${protection?`<div><dt>防护等级</dt><dd>Lv.${protection.level}</dd></div>`:''}${condition ? `<div><dt>状态</dt><dd>${condition}</dd></div>` : ''}</dl>
      ${def.kind==='charm'&&charmEffectText[entry.id]?`<p class="tip-effect"><b>效果</b>${charmEffectText[entry.id]}</p>`:''}
      <small class="tip-hint">${hint}</small>`;
    this.tip.hidden=false;
    const r=cell.getBoundingClientRect();
    const w=this.tip.offsetWidth||250;
    const left=r.right+10+w>window.innerWidth-8 ? Math.max(8,r.left-w-10) : r.right+10;
    const top=Math.max(8,Math.min(r.top,window.innerHeight-this.tip.offsetHeight-8));
    this.tip.style.left=left+'px';this.tip.style.top=top+'px';
  }

  private showMenu(cell:HTMLElement,x:number,y:number) {
    const key=cell.dataset.key!;
    const menu=this.menus.get(key);
    if (!menu) return;
    const entry=this.entries.get(key),market=this.market;
    this.showContextMenu(cell,entry&&market?menu.map(item=>{
      if (item.action!=='sell') return item;
      const quote=quoteSale(entry,market);
      return {...item,label:`出售 · +${credits(quote.total)} CR`,value:quote.token};
    }):menu,x,y);
  }

  private itemQuoteRow(entry:Stack) {
    return this.market?`<div data-market-item="${esc(entry.key)}">${itemMarketQuote(entry,this.market)}</div>`:'';
  }

  private injuryMenu(cell:HTMLButtonElement,x:number,y:number) {
    const kind=cell.dataset.injury as InjuryKind,kit=this.raidKit;
    if (!kit||!injuryKinds.includes(kind)) return;
    const rows:MenuItem[]=[];
    for (const grid of carriedGrids(kit)) {
      if (grid===kit.secure) continue;
      for (const entry of grid) {
        if (!isInjuryMedicine(entry.id)||!entry.integrity) continue;
        const {cures,suppresses}=medicineStats(entry.id);
        if (cures?.includes(kind)||suppresses?.some(injury=>injury===kind))
          rows.push({label:`使用 ${items[entry.id].name} · 剩 ${entry.integrity} 次`,action:'heal',id:entry.key});
      }
    }
    if (rows.length) this.showContextMenu(cell,rows,x,y);
    else {this.closeLayers();this.toast(`${injuryLabels[kind].name} · 随身背包没有对应药品`);}
  }

  private showContextMenu(cell:HTMLElement,menu:readonly MenuItem[],x:number,y:number) {
    const anchor=cell.getBoundingClientRect();
    this.menuOrigin={cell,x:anchor.x,y:anchor.y};
    this.menuRows=menu;
    this.menu.innerHTML=menu.map((item,i) =>
      `<div class="ctx-row${item.danger ? ' danger' : ''}" data-mi="${i}">${item.label}</div>`).join('');
    this.menu.hidden=false;
    const w=this.menu.offsetWidth||150,h=this.menu.offsetHeight||40;
    this.menu.style.left=Math.max(8,Math.min(x,window.innerWidth-w-8))+'px';
    this.menu.style.top=Math.max(8,Math.min(y,window.innerHeight-h-8))+'px';
    this.tip.hidden=true;
  }

  private perform(item:MenuItem) {
    const id=item.id ?? '';
    if (item.action==='item-detail') {this.showDetail(id);return;}
    if (item.action==='gun-ammo-load') {this.showGunLoad(id);return;}
    if (item.action==='split') {
      const entry=this.entries.get(id);
      if (!entry || entry.qty<2) return;
      this.openDetail(`<h2>拆分 ${items[entry.id].name}</h2><form>
        <label>拆出数量 <input name="quantity" type="number" min="1" max="${entry.qty-1}" value="${Math.floor(entry.qty/2)}" required></label>
        <div class="detail-actions"><button type="button" data-close>取消</button><button type="submit">拆分</button></div></form>`);
      this.detail.querySelector('form')!.addEventListener('submit',event=>{
        event.preventDefault();
        const quantity=String(new FormData(event.currentTarget as HTMLFormElement).get('quantity'));
        this.detail.close();this.act('split',id,quantity);
      });
      return;
    }
    const entry=item.action==='drop-equipped'
      ? [...this.grids.values()].find(grid=>grid.slotTarget?.kit.characterId==='player' && grid.slotTarget.slot===id)?.items[0]
      : this.entries.get(id);
    /* 「贵重物品」按稀有度判断（稀见及以上），不再用绝对价格：
       价格量级已经放大到 10 万级，写死数字会在调价后立刻失效。 */
    if ((item.action==='drop'||item.action==='drop-equipped') && entry && (isLoaded(entry) || items[entry.id].r>=4)) {
      this.openDetail(`<h2>丢弃 ${items[entry.id].name}？</h2><p>${isLoaded(entry) ? '内部物品会一同落到地上。' : '确认将这件贵重物品放到地面。'}</p>
        <div class="detail-actions"><button data-close>取消</button><button data-confirm class="danger">确认丢弃</button></div>`);
      this.detail.querySelector('[data-confirm]')!.addEventListener('click',()=>{
        this.detail.close();this.act(item.action,id,item.value ?? '');
      });
      return;
    }
    this.act(item.action,id,item.value ?? '');
  }

  private gunAmmoMenu(entry:Stack,raid:boolean):MenuItem[] {
    if (items[entry.id].kind!=='weapon') return [];
    return [...(!raid?[{label:'装弹',action:'gun-ammo-load',id:entry.key}]:[]),
      ...((entry.rounds??0)>0?[{label:'退弹',action:'gun-ammo-unload',id:entry.key}]:[])];
  }

  private showGunLoad(key:string) {
    const entry=this.entries.get(key),profile=this.stashProfile;
    if (!entry||!profile||items[entry.id].kind!=='weapon') return;
    const gun=effectiveWeapon(entry.id as WeaponId,entry.attachments);
    const runs=loadedAmmo({...entry},gun.ammo);
    const grids=[profile.stash,...carriedGrids(profile.kit).filter(grid=>grid!==profile.kit.secure),...warehouseAmmoGrids(profile.stash)];
    const full=(entry.rounds??0)>=gun.capacity;
    const choices=ammoChoices(grids,gun.ammo,runs);
    const rows=choices.map(({id,reserve,loaded})=>{
      const pure=runs.every(run=>run.id===id);
      const need=pure?gun.capacity-(entry.rounds??0):gun.capacity;
      const available=reserve+(pure?0:loaded);
      return `<button type="button" data-load="${id}" ${available<need?'disabled':''}>
        ${items[id].name} · 库存 ${reserve} 发${loaded?` · 枪内 ${loaded} 发`:''}${available<need?` · 需 ${need} 发`:''}</button>`;
    }).join('');
    this.openDetail(`<h2>装弹 · ${items[entry.id].name}</h2><p>${full?'已装满，请先退弹后再更换弹种。':
      choices.length?'选择同口径弹药，数量足够时一次装满。':'仓库和随身库存没有同口径弹药。'}</p>
      ${full?'':`<div class="gun-load-options">${rows}</div>`}<div class="detail-actions"><button data-close>返回</button></div>`);
    this.detail.querySelectorAll<HTMLButtonElement>('[data-load]').forEach(button=>button.onclick=()=>{
      this.detail.close();this.act('gun-ammo-fill',key,button.dataset.load!);
    });
  }

  showWorkbench(profile:Profile) {
    const guns=profile.stash.filter(item=>canCustomizeWeapon(item.id));
    const choices=guns.map(entry=>{
      const icon=this.instanceIcons.get(entry);
      const def=items[entry.id];
      const mods=Object.keys(entry.attachments??{}).length;
      return `<button type="button" data-workbench-gun="${esc(entry.key)}"><span>${esc(def.name)}${mods?` · ${mods} 件配件`:''}</span>
        ${icon?`<img src="${icon}" alt="">`:''}</button>`;
    }).join('');
    this.openDetail(`<h2>枪械工坊</h2>${guns.length?`<p>选择仓库中要改装的枪械。</p><div class="hideout-workbench-list">${choices}</div>`:
      '<p>仓库暂无可改装的枪械。将已携带的兼容枪械放回仓库后即可改装。</p>'}
      <div class="detail-actions">${guns.length?'':'<button type="button" data-open-warehouse>前往仓库</button>'}
      <button type="button" data-close>关闭</button></div>`);
    this.detail.querySelector('[data-open-warehouse]')?.addEventListener('click',()=>this.act('tab','stash',''));
    for (const choice of this.detail.querySelectorAll<HTMLButtonElement>('[data-workbench-gun]')) choice.addEventListener('click',()=>{
      this.detail.close();this.act('weapon-mod',choice.dataset.workbenchGun!,'');
    });
  }

  private openDetail(markup:string,label?:string) {
    this.closeLayers();
    if (this.detail.open) this.detail.close();
    this.detail.innerHTML=markup;
    if (label) this.detail.setAttribute('aria-label',label);
    else this.detail.removeAttribute('aria-label');
    this.detail.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click',()=>this.detail.close()));
    this.detail.showModal();
  }

  showArmorRepair(entry:Stack,balance:number) {
    const quote=armorRepairQuote(entry);
    if (!quote) {this.toast('这件装备无需维修或已无法修复');return;}
    const {current,maximum,factory,repaired,fee}=quote;
    this.openDetail(`<h2>维修 · ${items[entry.id].name}</h2><dl>
      <div><dt>出厂最大耐久</dt><dd>${factory}</dd></div>
      <div><dt>当前耐久 / 上限</dt><dd>${durabilityText(current)} / ${durabilityText(maximum)}</dd></div>
      <div><dt>维修后耐久 / 上限</dt><dd>${durabilityText(repaired)} / ${durabilityText(repaired)}</dd></div>
      <div><dt>永久上限损耗</dt><dd>${durabilityText(maximum-repaired)}</dd></div>
      <div><dt>维修费用</dt><dd>${credits(fee)} CR</dd></div></dl>
      ${balance<fee?'<p>信用点不足</p>':''}<div class="detail-actions"><button data-close>取消</button>
      <button type="button" data-repair ${balance<fee?'disabled':''}>确认维修</button></div>`);
    this.detail.querySelector('[data-repair]')!.addEventListener('click',()=>{
      this.detail.close();this.act('armor-repair-confirm',entry.key,`${current}/${maximum}/${fee}`);
    });
  }

  private showDetail(key:string) {
    const entry=this.entries.get(key);
    if (!entry && key!=='knife') return;
    const def=entry && items[entry.id];
    if (entry && def?.kind==='weapon') {
      this.weaponWindows.open(entry);
      this.renderWeaponWindows();
      return;
    }
    const armorStats=armorDefinition(entry?.id);
    const condition=entry&&armorCondition(entry);
    const round=entry&&isAmmo(entry.id)?ammunition[entry.id]:undefined;
    const medicine=entry&&isInjuryMedicine(entry.id)?medicineStats(entry.id):undefined;
    const recovery=entry&&isHealthMedicine(entry.id)?healthMedicines[entry.id]:undefined;
    const headset=entry && headsets[entry.id as keyof typeof headsets];
    const loot=entry&&this.lootMark(entry);
    const info=entry && def ? [
      ['品质',rarityNames[def.r]],['分类',catNames[def.cat]],['占格',`${def.width} × ${def.height}`],['重量',itemWeight(entry).toFixed(2)+' kg'],
      ...(loot?[['来源',loot]]:[]),
      ...(armorStats&&condition ? [['防护等级',`Lv.${armorStats.level}`],['材质',armorMaterials[armorStats.material].name],
        ['当前耐久',durabilityText(condition.current)],['当前最大耐久',durabilityText(condition.maximum)],['出厂最大耐久',condition.factory],
        ['单格基准估值',credits(Math.round(sellPrice(entry)/(def.width*def.height)))+' CR'],
        ['有效防护',effectiveProtection(entry).toFixed(1)],
        ['覆盖区域',armorStats.coverage.map(region=>regionLabels[region]).join('、')],
        ...(armorStats.movement?[['移动修正','−'+Math.round(armorStats.movement*100)+'%']]:[]),
        ...(armorStats.ergonomics?[['瞄准速度','−'+Math.round(armorStats.ergonomics*100)+'%']]:[]),
        ...(armorStats.hearing?[['听觉范围','−'+Math.round(armorStats.hearing*100)+'%']]:[]),
        ...(armorStats.slot==='helmet'?[['耳机兼容',armorStats.headsetCompatible?'支持':'无法同时穿戴']]:[])] : []),
      ...(round ? [['型号',round.model],['口径',calibers[round.caliber].name],['弹药等级',round.tier],['单弹丸伤害',round.damage],
        ['穿透值',round.penetration],['致残率',Math.round(round.injuryChance*100)+'%'],['数量',`${entry.qty} / ${def.maxStack}`],
        ['单发价值',credits(def.price)+' CR'],['总价值',credits(def.price*entry.qty)+' CR'],
        ['总重量',(def.weight*entry.qty).toFixed(3)+' kg'],
        ...(round.projectileCount>1||round.caliber==='12x70'?[['弹丸数',round.projectileCount]]:[])] : []),
      ...(headset ? [['拾音距离',Math.round(headset.range*100)+'%'],['脚步声',Math.round(headset.steps*100)+'%'],['环境音',Math.round(headset.ambient*100)+'%'],['响声',Math.round(headset.loud*100)+'%']] : []),
      ...(medicine ? [['剩余次数',`${entry.integrity ?? medicine.uses} / ${medicine.uses}`],['使用时间',medicine.seconds+' 秒']] : []),
      ...(recovery ? [
        recovery.singleUse?['单次总回复',`${recovery.capacity} HP`]:
          ['剩余容量',capacityText(entry.integrity??recovery.capacity,recovery.capacity)+' HP'],
        ['启动时间',recovery.startup+' 秒'],['回血速度',`每 ${recovery.interval} 秒回复 ${recovery.amount} HP`],
      ] : []),
      ...(entry.contents ? [['内部容量',entry.contents.map(part=>{const g=gridOf(part)!;return g.columns+'×'+g.rows;}).join(' · ')]] : []),
    ] : [['快捷键','3']];
    const icon=entry ? this.instanceIcons.get(entry) : undefined;
    this.openDetail(`<div class="section-head"><h2>${def?.name ?? '简易小刀'}</h2><button data-close aria-label="关闭详情">Esc</button></div>
      ${!entry||hasProp(entry.id)||attachmentIds.includes(entry.id as AttachmentId) ? '<div class="inspection-preview" aria-label="物品 3D 检视，拖动旋转"></div>' : `<div class="detail-icon">${icon ? `<img src="${icon}" alt="">` : def!.mark}</div>`}
      ${condition?`<div class="armor-condition" role="img" aria-label="当前耐久 ${durabilityText(condition.current)}，当前上限 ${durabilityText(condition.maximum)}，出厂上限 ${condition.factory}">
        <span style="width:${condition.maximum/condition.factory*100}%"></span><i style="width:${condition.current/condition.factory*100}%"></i></div>`:''}
      <dl>${entry&&!isSecureCase(entry.id)?this.itemQuoteRow(entry):''}${info.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      ${entry&&def?.kind==='charm'&&charmEffectText[entry.id]?`<div class="charm-effect"><b>效果</b>${charmEffectText[entry.id]}</div>`:''}
      <p>${def?.description ?? '随身近战武器，可轻击和重刺。'}</p>`);
    const mount=this.detail.querySelector<HTMLElement>('.inspection-preview');
    if (mount) (this.inspection ??=new InventoryPreview()).show(mount,undefined,entry ?? 'knife');
  }

  /* 无餍之囊浮窗：四个横向槽位，标题写明下一件的最低价值。
     只做展示与关闭，投喂仍然靠把物品拖到囊上。 */
  openSacWindow(key:string) {
    const entry=this.entries.get(key);
    if (!entry||!isGlutSac(entry.id)) return;
    this.sacKey=key;
    this.renderSacWindow();
  }

  refreshSacWindow() {
    if (this.sacKey) this.renderSacWindow();
  }

  closeSacWindow() {
    this.sacKey=undefined;
    this.sacWindow.hidden=true;
  }

  private renderSacWindow() {
    const entry=this.sacKey ? this.entries.get(this.sacKey) : undefined;
    if (!entry||!isGlutSac(entry.id)) {this.closeSacWindow();return;}
    const list=sacContents(entry),minimum=sacThreshold(entry);
    const row=(item:Stack|undefined,index:number)=>{
      if (!item) return `<li class="sac-row is-empty"><span class="sac-slot">${index+1}</span><span class="sac-name">空槽</span></li>`;
      const image=this.instanceIcons.get(item)??itemIcon(item.id);
      return `<li class="sac-row"><span class="sac-slot">${index+1}</span>
        <span class="sac-icon">${image?`<img src="${image}" alt="">`:items[item.id].mark}</span>
        <span class="sac-name">${items[item.id].name}</span>
        <span class="sac-value">${credits(sacValue(item))} CR</span></li>`;
    };
    this.sacWindow.innerHTML=`<header>
        <div><strong>无餍之囊</strong><small>${list.length} / ${charmSacSlots}</small></div>
        <button type="button" data-sac-close aria-label="关闭无餍之囊">×</button></header>
      <p class="sac-hint">下一件最低 <b>${credits(minimum)} CR</b>${list.length?' · 必须比上一件更贵':' · 首件门槛'}</p>
      <ol class="sac-list">${Array.from({length:charmSacSlots},(_,index)=>row(list[index],index)).join('')}</ol>
      <footer>把物品拖到囊上即可投喂 · 只进不出<br>撤离时内容归仓，死亡则全部丢失 · 耐久 ${Math.ceil(entry.integrity??charmMaxDurability)} / ${charmMaxDurability}</footer>`;
    this.sacWindow.hidden=false;
  }

  private closeLayers() {
    this.tip.hidden=true;this.menu.hidden=true;
    this.menuOrigin=undefined;
  }

  /* 当前页面上所有条目的索引：渲染时菜单里只存了 key，
     浮窗要完整物品信息，所以从最近一次渲染的数据里查。 */
  private entries=new Map<string,Stack>();
  private findEntry(key:string) { return this.entries.get(key); }
  private index(entries:Stack[]) {
    for (const entry of entries) this.entries.set(entry.key,entry);
  }

  /* ---------------- 藏身处 ---------------- */
  hideout(tab:Tab,profile:Profile,warning:string,confirmReset:boolean,map:MapId='sector07',waitMinutes=0) {
    this.market=profile.market;
    this.marketRound=profile.market.round;
    this.closeSacWindow();
    this.updateTraining(profile);
    this.mapId=map;
    this.mapExitStates=[];
    this.coastalExitIds=undefined;
    this.drag.cancel();this.grids.clear();
    const restore=this.lastTab===tab ? this.preserveGridScroll() : undefined;
    this.hud=undefined;this.lastHud=undefined;
    this.statusReadings=undefined;this.raidKit=undefined;
    this.closeLayers();
    if (this.detail.open) this.detail.close();
    this.stashWindows.retain(tab==='stash'
      ? [...profile.stash,...carriedGrids(profile.kit).flat().filter(isPortableContainer)] : []);
    /* 同一页内的动作（放入背包 / 出售）会整页重建，留住滚动位置，
       否则仓库翻到一半点一下就被弹回顶部。切页签时不保留。 */
    const previous=this.host.querySelector<HTMLElement>('.hideout');
    const scrollTop=this.lastTab===tab && previous ? previous.scrollTop : 0;
    this.menus.clear();this.entries.clear();
    this.index(profile.stash);this.index(kitEntries(profile.kit));this.index(profile.overflow);
    for (const grid of this.stashWindows.grids) this.index(grid);
    for (const slot of slots) { const entry=profile.kit.gear[slot]; if (entry) this.entries.set(entry.key,entry); }
    this.weaponWindows.retain(tab===this.lastTab ? this.entries.values() : []);
    const pendingMail=profile.mailbox.filter(message=>!message.claimed).length;
    const mailKey=receiverKey('mail',tab,pendingMail);
    const navigation=(['home','brief','stash','trade','quests'] as const).map(key=>receiverKey(key,tab)).join('')+mailKey;
    const sameStash=tab==='stash' && this.lastTab==='stash' && Boolean(previous?.querySelector('.stash-screen'));
    this.lastTab=tab;
    if (sameStash) {
      const root=previous!.querySelector<HTMLElement>('.hideout-body')!;
      this.syncInventoryMarkup(root,this.stash(profile));
      const balance=previous!.querySelector('.balance strong')!;
      balance.innerHTML=`${credits(profile.credits)} <span>CR</span>`;
      const recycler=previous!.querySelector<HTMLElement>('[data-recycler-exp]');
      if (recycler&&Number(recycler.dataset.recyclerExp)!==profile.recycler.totalExp)
        recycler.outerHTML=recyclerProfile(profile.recycler.totalExp);
      const previousMail=previous!.querySelector<HTMLElement>('[data-pending-mail]');
      if (previousMail&&previousMail.dataset.pendingMail!==String(pendingMail)) previousMail.outerHTML=mailKey;
      this.refreshStash();
      this.stashWindows.layout();
      this.renderWeaponWindows();
      restore?.();
      this.preview.show(this.host.querySelector<HTMLElement>('[data-character-preview]') ?? undefined,profile.kit);
      return;
    }
    this.host.innerHTML=`<div class="hideout ${tab==='brief'||tab==='home'?tab:'subpage'} ${tab==='stash'?'gear-hideout':''}">
      <header class="station-header"><div class="brand"><span class="signal-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        <strong>DEAD FREQUENCY</strong></div>
        <nav class="station-nav" aria-label="藏身处导航">${navigation}</nav>
        <div class="station-tools">${recyclerProfile(profile.recycler.totalExp)}${receiverKey('settings',tab)}<div class="balance"><small>信用点</small><strong>${credits(profile.credits)} <span>CR</span></strong></div></div></header>
      ${warning ? `<p class="save-warning">${warning}</p>` : ''}
      <div class="hideout-body">${tab==='home' ? hideoutOverview(profile,this.selectedFacility) : tab==='brief' ? this.brief(profile,waitMinutes) : tab==='stash' ? this.stash(profile) : tab==='trade' ? this.trade(profile) : tab==='quests' ? questPage(profile,this.selectedQuest,this.openQuestGroups) : tab==='mail' ? mailPage(profile,this.selectedMail) : this.settings(profile,confirmReset)}</div>
    </div>`;
    const next=this.host.querySelector<HTMLElement>('.hideout');
    if (next && scrollTop) next.scrollTop=scrollTop;
    if (tab==='stash') this.refreshStash();
    this.stashWindows.layout();
    this.renderWeaponWindows();
    restore?.();
    this.preview.show(this.host.querySelector<HTMLElement>('[data-character-preview]') ?? undefined,profile.kit);
    this.drawMap();
  }

  selectFacility(profile:Profile,id:FacilityId) {
    this.selectedFacility=id;
    const pane=this.host.querySelector('#hideout-facility-details');
    if (pane) pane.innerHTML=facilityDetails(profile,id);
    for (const button of this.host.querySelectorAll<HTMLButtonElement>('[data-action="facility-select"]'))
      button.setAttribute('aria-pressed',String(button.dataset.id===id));
  }

  focusQuestButton(action:'quest-group'|'quest-select',id:QuestCategory|QuestId) {
    this.host.querySelector<HTMLButtonElement>(`[data-action="${action}"][data-id="${id}"]`)?.focus();
  }

  updateFacilityTimers(profile:Profile) {
    const root=this.host.querySelector('.hideout-overview');
    if (!root) return;
    const pending=root.querySelector<HTMLElement>('[data-production-pending] time');
    if (pending && profile.time.playTime>=Number(pending.dataset.facilityDeadline))
      this.selectFacility(profile,this.selectedFacility);
    for (const element of root.querySelectorAll<HTMLElement>('time[data-facility-deadline]')) {
      const label=timeText(Math.ceil(Number(element.dataset.facilityDeadline)-profile.time.playTime));
      if (element.textContent!==label) element.textContent=label;
    }
    for (const element of root.querySelectorAll<HTMLElement>('[data-facility-status]')) {
      const id=element.dataset.facilityStatus??'';
      if (!isFacility(id)) continue;
      const label=facilityStatus(profile,id);
      if (element.textContent!==label) element.textContent=label;
    }
  }

  updateTraining(profile:Profile) {this.carryBonus=trainingBenefits(profile.facilities.training.level).carry;}

  private brief(profile:Profile,waitMinutes:number) {
    const armed=firearmSlots.some(slot=>Boolean(profile.kit.gear[slot]));
    const map=raidMaps[this.mapId];
    const summary={
      sector07:'园区与工业场站。经道路、院区和室内通道搜索，撤离点开局可用。',
      supermarket:'室内卖场与北侧仓储区。第五分钟公布单局出口，到对应控制室开启。',
      coastal_highway:'沿海公路连接住宅、商业街和货运区。撤离点按出生侧开放。',
    }[map.id];
    const current=profile.time.worldTime,target=current+waitMinutes*60;
    const action=armed?'开始出击':'持刀出击', delayed=armed?'等待后出击':'等待后持刀出击';
    return `<main class="brief-grid" aria-labelledby="brief-title"><section class="brief-copy">
      <h1 id="brief-title">行动简报</h1>
      <nav class="brief-maps" aria-label="选择地图">${Object.values(raidMaps).map(entry=>
        `<button type="button" data-action="raid-map" data-id="${entry.id}" aria-pressed="${entry.id===map.id}" class="secondary">${entry.name}</button>`).join('')}</nav>
      <p class="brief-text">${summary}</p>
      <section class="departure-schedule" aria-label="行动时间">
        <header><div><small>当前 <span data-world-weather>${coastalWeather[weatherAt(profile.weather,current).type].label}</span></small><strong data-world-now>${worldTimeText(current)}</strong></div>
          <div><small>预计出击 <span data-departure-period>${lightPeriod(target)}</span> · <span data-departure-weather>${coastalWeather[weatherAt(profile.weather,target).type].label}</span></small><strong data-departure-time>${worldTimeText(target)}</strong></div></header>
        <label>等待时间 <output for="departure-slider" data-departure-wait>${waitText(waitMinutes)}</output></label>
        <input id="departure-slider" data-departure-slider aria-label="等待时间" aria-valuetext="${waitText(waitMinutes)}" type="range" min="0" max="${timeConfig.maxSkipSeconds/60}" step="1" value="${waitMinutes}">
        <div class="departure-presets">${departurePresets.map(hours=>`<button type="button" data-action="preview-departure" data-value="${hours*60}" aria-pressed="${waitMinutes===hours*60}">${hours?'+'+hours+' 小时':'立即'}</button>`).join('')}
          <button type="button" data-action="confirm-wait" ${waitMinutes?'':'disabled'}>确认等待</button></div>
        <details class="brief-forecast"><summary>24 小时天气预报</summary><ol class="weather-forecast" data-weather-forecast>${forecastRows(profile.weather,current)}</ol></details>
      </section>
      <div class="brief-actions"><button type="button" class="primary" data-action="deploy" data-departure-now="${action}" data-departure-later="${delayed}">${waitMinutes?delayed:action}</button>${button('调整装备','tab','stash','','secondary')}${button('进入靶场','enter-range','','','secondary')}${button('地图总览','briefing-map','','','secondary brief-map-open')}
      ${needsRelief(profile)?button('领取免费救济装备','relief','','','secondary'):''}</div>
      <footer class="station-footer"><div><small>行动窗口</small><strong>${timeText(map.seconds)}</strong></div><div><small>已出击</small><strong>${profile.stats.raids}</strong></div>
      <div><small>成功撤离</small><strong>${profile.stats.escapes}</strong></div><div><small>击倒目标</small><strong>${profile.stats.kills}</strong></div></footer>
      </section><div class="brief-map-slot">${briefingMap(map.id,'briefing-map-card')}
        <button type="button" class="brief-map-toggle" data-action="briefing-map-toggle" aria-controls="briefing-map-card" aria-expanded="${this.briefingMapExpanded}">${this.briefingMapExpanded?'收起地图':'展开地图'}</button>
      </div></main>`;
  }

  showBriefingMap() {
    this.openDetail(`${briefingMap(this.mapId)}<div class="detail-actions"><button type="button" data-close>关闭地图</button></div>`,'地图总览');
    const canvas=this.detail.querySelector<HTMLCanvasElement>('canvas[data-map="compact"]');
    if (canvas) drawBriefingMap(canvas,this.mapId);
  }

  updateWorldSchedule(seconds:number,minutes:number,weather:WeatherState) {
    const set=(selector:string,text:string)=>{
      const element=this.host.querySelector(selector);
      if (element&&element.textContent!==text) element.textContent=text;
    };
    set('[data-world-now]',worldTimeText(seconds));
    set('[data-world-period]',lightPeriod(seconds));
    set('[data-world-weather]',coastalWeather[weatherAt(weather,seconds).type].label);
    const forecast=this.host.querySelector('[data-weather-forecast]');
    if (forecast) {
      const rows=forecastRows(weather,seconds);
      if (forecast.innerHTML!==rows) forecast.innerHTML=rows;
    }
    const slider=this.host.querySelector<HTMLInputElement>('[data-departure-slider]');
    if (!slider) return;
    const target=seconds+minutes*60;
    set('[data-departure-time]',worldTimeText(target));
    set('[data-departure-period]',lightPeriod(target));
    set('[data-departure-weather]',coastalWeather[weatherAt(weather,target).type].label);
    set('[data-departure-wait]',waitText(minutes));
    if (slider.valueAsNumber!==minutes) slider.value=String(minutes);
    slider.setAttribute('aria-valuetext',waitText(minutes));
    for (const button of this.host.querySelectorAll<HTMLButtonElement>('[data-action="preview-departure"]'))
      button.setAttribute('aria-pressed',String(Number(button.dataset.value)===minutes));
    const confirm=this.host.querySelector<HTMLButtonElement>('[data-action="confirm-wait"]')!;
    confirm.disabled=minutes===0;
    const deploy=this.host.querySelector<HTMLButtonElement>('[data-departure-later]')!;
    const label=minutes?deploy.dataset.departureLater!:deploy.dataset.departureNow!;
    if (deploy.textContent!==label) deploy.textContent=label;
  }

  private stash(profile:Profile) {
    const {kit}=profile;
    return `<section class="screen stash-screen equipment-screen" data-inventory-screen="stash">
      <div class="equipment-content inventory-three">
        <div class="stash-player">
          ${this.CharacterInventoryPanel(kit,'回收员',false,true)}
          <footer class="equipment-footer stash-carry">${this.carrySummary(kit,false)}</footer>
        </div>
        ${this.stashPanel(profile)}
      </div>${this.stashArrangement?'':this.stashWindowLayer()}</section>`;
  }

  private trade(profile:Profile) {
    return merchantPage(profile,this.merchant,sales=>this.grid(profile.stash,entry=>this.stashSpec(entry,'trade'),sales));
  }

  updateMerchantCountdown(profile:Profile) {
    const cycle=this.merchant&&profile.merchantStock[this.merchant.id];
    const clock=this.host.querySelector('[data-merchant-countdown]');
    if (cycle&&clock) {
      const value=timeText(Math.ceil(cycle.nextRestockAt-profile.time.playTime));
      if (clock.textContent!==value) clock.textContent=value;
    }
  }

  updateMarket(profile:Profile) {
    const {market,time}=profile;
    const changed=this.market!==market||this.marketRound!==market.round;
    this.market=market;this.marketRound=market.round;
    if (changed) {
      const banner=this.host.querySelector('[data-market-banner]');
      if (banner) banner.innerHTML=marketBanner(market,time.playTime);
      const sale=this.host.querySelector<HTMLElement>('[data-market-sale]');
      const entry=sale&&this.entries.get(sale.dataset.marketSale!);
      if (sale&&entry) sale.innerHTML=marketSalePreview(entry,market);
      for (const layer of [this.tip,this.detail]) {
        const row=layer.querySelector<HTMLElement>('[data-market-item]');
        const item=row&&this.entries.get(row.dataset.marketItem!);
        if (row&&item) row.innerHTML=itemMarketQuote(item,market);
      }
    }
    const clock=this.host.querySelector('[data-market-countdown]');
    if (clock) {
      const value=marketCountdown(market,time.playTime);
      if (clock.textContent!==value) clock.textContent=value;
    }
  }

  private settings(profile:Profile,conf: boolean) {
    const s=profile.settings;
    return `<section class="screen"><div class="screen-heading"><div><p class="overline">藏身处</p><h1>设置</h1></div></div>
      <div class="screen-grid"><section class="box settings"><h2>显示与操作</h2>
      <label>总音量 <input data-setting="volume" type="range" min="0" max="1" step=".05" value="${s.volume}"></label>
      <label>鼠标灵敏度 <input data-setting="sensitivity" type="range" min=".25" max="2.5" step=".05" value="${s.sensitivity}"></label>
      <label>右键瞄准 <select data-setting="aimMode"><option value="hold" ${s.aimMode==='hold'?'selected':''}>按住瞄准</option>
      <option value="toggle" ${s.aimMode==='toggle'?'selected':''}>按下切换</option></select></label>
      <label>渲染分辨率 <select data-setting="resolution"><option value="1" ${s.resolution===1?'selected':''}>原生</option>
      <option value="2" ${s.resolution===2?'selected':''}>性能优先</option></select></label>
      <label>行走镜头晃动 <input data-setting="bob" type="checkbox" ${s.bob?'checked':''}></label>
      <label>敌人声音提示 <input data-setting="subtitles" type="checkbox" ${s.subtitles?'checked':''}></label>
      <div class="settings-reset"><h3>本地档案</h3>${conf ? '<p>重置会清除这台浏览器中的装备、仓库、信用点和统计。</p>' : ''}
      ${button(conf?'确认清除档案':'重置存档',conf?'confirm-reset':'reset','','','danger')}${conf?button('取消','cancel-reset'):''}</div></section>
      <section class="box"><h2>操作手册</h2>${this.controlTable()}</section>
      ${import.meta.env.DEV?`<section class="box"><h2>开发工具</h2>${button('容量布局编辑器','storage-layout')}</section>`:''}</div></section>`;
  }

  private controlTable() {
    return `<dl class="controls">${controls.map(([key,description])=>`<div><dt><kbd>${key}</kbd></dt><dd>${description}</dd></div>`).join('')}</dl>`;
  }

  /* ---------------- 局内 ---------------- */
  raid(panel:PlayPanel,kit:Kit,cache:Cache|undefined,location:Point,heading:number,confirmAbandon:boolean,training=false,handTuning=false) {
    if (!this.hud) {
      this.ammoWheelKey='';
      this.host.innerHTML=`<div class="hud">
        <div class="damage" data-hud="damage"></div>
        <div class="hud-top"><div class="hud-location"><small>${training?'室内靶场':(this.mapId==='sector07'?'07':raidMaps[this.mapId].name)+' / 封锁区'}</small><strong data-hud="area"></strong>
          ${!training?`<small class="hud-weather" data-raid-weather ${this.mapId==='coastal_highway'?'data-coastal-weather':''}></small>`:''}</div>
          <div class="hud-compass"><span>·</span><strong data-hud="direction"></strong><span>·</span><small data-hud="heading"></small></div>
          <div class="hud-clock"><small>${training?'练习时限':'信号窗口'}</small><strong data-hud="clock"></strong></div></div>
        <div class="crosshair" data-hud="cross"><i></i><i></i><i></i><i></i><b></b></div>
        <div class="hitmarker" data-hud="hit" aria-hidden="true">×</div>
        <div class="ammo-wheel" data-hud="ammo-wheel" aria-label="弹药选择" hidden></div>
        <div class="medical-wheel" data-hud="medical-wheel" hidden></div>
        <div class="hud-interact" data-hud="interact" hidden>
          <strong data-hud="extraction"></strong><div data-hud="prompt"></div>
          <div class="progress" data-hud="progress" hidden><i data-hud="progress-fill"></i></div>
        </div>
        <div class="hud-caption" data-hud="caption"></div>
        <div class="hud-crack" data-hud="crack" hidden></div>
        <div class="hud-marks" data-hud="marks" hidden></div>
        <div class="hud-bottom"><div class="vitals"><div class="health-line"><span>生命</span><strong><span data-hud="hp"></span><span data-hud="hp-max"></span></strong></div>
          <div class="meter health"><i data-hud="health-fill"></i><i class="health-cap" data-hud="health-cap"></i></div>
          <div class="health-cap-note" data-hud="health-cap-note" hidden>生命上限受损</div>
          ${injuryStrip}
          <div class="meter stamina"><i data-hud="stamina-fill"></i></div>
          ${treatmentProgress()}
          <div class="hud-charm" data-hud="charm" hidden></div>
          <small data-hud="armor"></small></div>
          <div class="field-shortcuts">
            <div class="quick-medicine" data-hud="quick-medicine" title="短按 5 使用，长按 5 打开医疗轮盘"></div>
            <div>${training?'<kbd>R</kbd> 装填 &nbsp; <kbd>1</kbd> / <kbd>Q</kbd> 主武器 &nbsp; <kbd>2</kbd> 副武器 &nbsp; <kbd>F7</kbd> 开镜调试 &nbsp; <kbd>F9</kbd> 手部调试 &nbsp; <kbd>X</kbd> 退出靶场':'<kbd>TAB</kbd> 背包 &nbsp; <kbd>M</kbd> 地图 &nbsp; <kbd>3</kbd> 小刀'}</div>
          </div>
          <div class="weapon-hud"><span data-hud="weapon"></span><div data-hud="ammo-count"><strong data-hud="rounds"></strong><small data-hud="reserve"></small></div>
          <small data-hud="ammo"></small></div></div>
      </div><div id="raid-panel"></div><div class="pointer-prompt" hidden>
        ${button('点击继续行动','restore-pointer','','','primary')}
        ${training?button('退出靶场','exit-range'):''}
      </div>`;
      this.hud=this.host.querySelector('.hud')!;
      this.hudValues=new Map([...this.hud.querySelectorAll<HTMLElement>('[data-hud]')].map(el => [el.dataset.hud!,el]));
    }
    this.closeLayers();
    if (this.detail.open) this.detail.close();
    this.drag.cancel();this.grids.clear();
    this.scanCache=panel==='inventory' ? cache : undefined;
    this.searchCells.clear();
    this.raidKit=panel==='inventory'||panel==='status' ? kit : undefined;
    this.statusReadings=undefined;
    const root=this.host.querySelector<HTMLElement>('#raid-panel')!;
    if (panel!=='inventory') {this.stashWindows.retain([]);this.weaponWindows.retain([]);this.renderWeaponWindows();}
    if (!panel) { this.closeSacWindow();root.innerHTML='';this.preview.show();this.selection=undefined;return; }
    const restore=this.preserveGridScroll();
    this.menus.clear();this.entries.clear();
    if (cache) for (const grid of cacheGrids(cache)) this.index(grid);
    this.index(kitEntries(kit));
    if (cache?.character) this.index(kitEntries(cache.character));
    if (cache?.kind==='drop') for (const entry of cache.entries) for (const grid of entry.contents ?? []) this.index(grid);
    for (const slot of slots) { const entry=kit.gear[slot]; if (entry) this.entries.set(entry.key,entry); }
    if (panel==='inventory') {
      const visible=cache?.character ? carriedGrids(cache.character) : cache ? cacheGrids(cache) : [];
      this.stashWindows.retain([...carriedGrids(kit),...visible].flat().filter(entry=>
        isPortableContainer(entry)&&!cache?.lootSearch?.isHidden(entry)));
      for (const grid of this.stashWindows.grids) this.index(grid);
      this.weaponWindows.retain(this.entries.values());
    }
    const markup=panel==='inventory' ? this.raidInventory(kit,cache) : panel==='map' || panel==='status'
      ? `<section class="equipment-screen equipment-raid" data-inventory-screen="${panel}">
          ${this.equipmentNav(panel)}<section class="equipment-reading" data-inventory-scroll="${panel}">
          ${panel==='map' ? `<h2>${raidMaps[this.mapId].name}</h2>${mapMarkup(this.mapId)}
            ${this.mapId==='supermarket'?'<div class="map-key" data-exit-reports></div>':this.mapId==='coastal_highway'?
              `<div class="map-key coastal-routes" data-coastal-routes>${this.coastalRouteMarkup()}</div>`:
              '<div class="map-key"><span><i class="swatch entry"></i>当前位置</span><span><i class="swatch exit"></i>撤离区 · E 呼叫</span><span>虚线为预留出口</span></div>'}`
          : `<h2>行动状态</h2><dl class="raid-readings"><div><dt>生命</dt><dd data-equipment-hp></dd></div><div><dt>体力</dt><dd data-equipment-stamina></dd></div><div><dt>信号窗口</dt><dd data-equipment-clock></dd></div></dl>
             <div class="equipment-medical" data-equipment-medical>${injuryStrip}${treatmentProgress(true)}</div>`}
          </section>${this.inventoryFooter(kit)}</section>`
      : training ? `<section class="overlay"><div class="modal pause-dialog"><h2>靶场暂停</h2>
          <div class="modal-actions">${button('继续练习','resume','','','primary')}${button('开镜抖动调试','range-ads')}
          ${handTuning?button('持枪手部调试','hand-tuning'):''}${button('退出靶场','exit-range')}</div></div></section>`
      : `<section class="overlay"><div class="modal pause-dialog"><p class="overline">行动暂停</p><h2>${confirmAbandon ? '放弃这次行动？' : '信号待命'}</h2>
          ${confirmAbandon ? '<p>弃离后安全箱和箱内物资将一并带回。</p>' : '<p>点击返回现场继续行动。</p>'}
          <div class="modal-actions">${confirmAbandon ? button('确认弃离','confirm-abandon','','','danger')+button('取消','cancel-abandon')
            : button('返回现场','resume','','','primary')+button('战术地图','map')
              +(handTuning?button('持枪手部调试','hand-tuning'):'')+button('放弃行动','abandon','','','quiet')}</div></div></section>`;
    if (panel==='inventory') this.syncInventoryMarkup(root,markup);
    else root.innerHTML=markup;
    if (panel==='status') this.statusReadings={
      hp:root.querySelector('[data-equipment-hp]')!,stamina:root.querySelector('[data-equipment-stamina]')!,clock:root.querySelector('[data-equipment-clock]')!,
    };
    restore();
    this.preview.show(root.querySelector<HTMLElement>('[data-character-preview]') ?? undefined,kit);
    if (this.scanCache) this.updateLootSearch(this.scanCache);
    this.stashWindows.layout();
    this.renderWeaponWindows();
    this.drawMap(location,heading);
  }

  pointerPrompt(show:boolean) {
    const prompt=this.host.querySelector<HTMLElement>('.pointer-prompt');
    if (prompt) prompt.hidden=!show;
  }

  private equipmentNav(active:'inventory'|'status'|'map') {
    return `<header class="equipment-nav"><strong>DEAD FREQUENCY</strong><nav aria-label="行动面板">
      ${([['inventory','装备'],['status','状态'],['map','地图']] as const).map(([id,label])=>
        `<button type="button" data-action="equipment-tab" data-id="${id}" ${active===id ? 'aria-current="page"' : ''}>${label}</button>`).join('')}
      </nav><button type="button" data-action="resume" aria-label="返回现场">返回现场 <kbd>ESC</kbd></button></header>`;
  }

  private raidInventory(kit:Kit,cache?:Cache) {
    const corpse=cache?.character;
    const gridPanel=(title:string,entries:Stack[])=>{
      const grid=gridOf(entries);
      const loot=this.grid(entries,entry=>({menu:[{label:'拾取',action:'collect',id:entry.key},...equipMenu(entry,'ground-equip')]}));
      return `<div class="section-head"><h3>${title}</h3><span>${grid ? `${usedSpace(entries)} / ${grid.columns*grid.rows} 格` : ''}</span></div>${loot || empty('容器已空')}`;
    };
    return `<section class="equipment-screen equipment-raid inventory-dialog ${corpse ? 'corpse-dialog' : ''}" data-inventory-screen="${cache?.key ?? 'inventory'}">
      ${this.equipmentNav('inventory')}
      <div class="inventory-heading"><h2>${corpse ? '尸体搜刮' : cache?.name ?? '背包与装备'}</h2>
      ${cache?.lootSearch ? `<span data-search-status role="status"></span>${button('自动搜索','search-all')}` : ''}
      ${cache && cacheGrids(cache).some(grid=>grid.length) ? button(cache.lootSearch ? '拾取已识别' : '全部拾取','collect-all') : ''}</div>
      <div class="equipment-medical" data-equipment-medical><strong data-medical-hp></strong>${injuryStrip}${treatmentProgress(true)}</div>
      <div class="equipment-content ${corpse ? 'inventory-corpse' : cache ? 'inventory-three' : 'inventory-standalone'}">${this.CharacterInventoryPanel(kit,'回收员',true,true,cache)}
        ${corpse ? this.CharacterInventoryPanel(corpse,cache!.name,true,false) : cache ? `<section class="external-column" data-inventory-scroll="loot">${gridPanel('容器内容',cache.entries)}
        ${cache.layers?.map(layer=>gridPanel(layer.title,layer.entries)).join('')??''}
        ${cache.kind==='drop' ? cache.entries.filter(entry=>entry.contents&&!isPortableContainer(entry)).map(entry=>`<h3>${items[entry.id].name}</h3>${this.storageGrid(entry,grid=>this.grid(grid,item=>{
          const collect={label:'拾取',action:'ground-item',id:item.key};
          return {menu:[collect,...equipMenu(item,'ground-equip')]};
        }))}`).join('') : ''}</section>` : ''}</div>
    ${this.inventoryFooter(kit)}${this.stashWindowLayer(kit)}</section>`;
  }

  updateMedicalCapacity(entry:Stack) {
    const medical=capacityMedicine(entry.id);
    if (!this.raidKit||!medical||entry.integrity===undefined) return;
    const cell=this.host.querySelector(`.cell[data-key="${CSS.escape(entry.key)}"]`);
    const label=cell?.querySelector('[data-medical-capacity]');
    const bar=cell?.querySelector('progress');
    if (label) label.textContent=capacityText(entry.integrity,medical.capacity);
    if (bar) bar.value=entry.integrity;
  }

  update(data:HudData) {
    if (!this.hud) return;
    const get=(name:string) => this.hudValues.get(name)!;
    const previous=this.lastHud;
    updateMedicineShortcut(get('quick-medicine'),data.quickMedicine);
    updateMedicineWheel(get('medical-wheel'),data.medicalWheel);
    const wheel=data.ammoWheel, wheelRoot=get('ammo-wheel');
    const wheelKey=wheel?JSON.stringify(wheel):'';
    if (this.ammoWheelKey!==wheelKey) {
      this.ammoWheelKey=wheelKey;wheelRoot.hidden=!wheel;
      wheelRoot.innerHTML=wheel?`<div class="ammo-wheel-center">选择弹种<small>${wheel.selected<0?'移动鼠标选择':'松开 R 装填'}</small></div>`+
        wheel.choices.map(({id,reserve,loaded},index)=>{
          const angle=index*2*Math.PI/wheel.choices.length;
          return `<div class="ammo-wheel-choice${index===wheel.selected?' active':''}"
            style="--wheel-x:${Math.sin(angle).toFixed(4)};--wheel-y:${-Math.cos(angle).toFixed(4)}">
            <strong>${items[id].name}</strong><small>备弹 ${reserve===Infinity?'∞':reserve} · 枪内 ${loaded}</small></div>`;
        }).join(''):'';
    }
    const direction=['北','东北','东','东南','南','西南','西','西北'][Math.round(data.heading/45)%8];
    const set=(name:string,value:string|number) => {
      const el=get(name), text=String(value);
      if (el.textContent!==text) el.textContent=text;
    };
    set('area',data.area);set('direction',direction);set('heading',String(Math.round(data.heading)%360).padStart(3,'0')+'°');
    const hpText=`${data.hp} / ${data.hpMax}`;
    set('clock',timeText(data.time));set('hp',data.hp);set('hp-max',' / '+data.hpMax);
    if (data.hpMax!==previous?.hpMax) {
      get('health-cap').style.width=(100*(1-data.hpMax/humanHealth))+'%';
      get('health-cap-note').hidden=data.hpMax===humanHealth;
    }
    updateInjuryStrip(this.hud.querySelector('[data-injury-strip]')!,data.injuries);
    updateTreatmentProgress(this.hud.querySelector('[data-treatment-status]')!,data.treatment);
    const medicalPanel=this.raidKit&&this.host.querySelector<HTMLElement>('[data-equipment-medical]');
    if (medicalPanel) {
      const hp=medicalPanel.querySelector('[data-medical-hp]');
      const label='生命  '+hpText;
      if (hp&&hp.textContent!==label) hp.textContent=label;
      updateInjuryStrip(medicalPanel.querySelector('[data-injury-strip]')!,data.injuries,true);
      updateTreatmentProgress(medicalPanel.querySelector('[data-treatment-status]')!,data.treatment);
    }
    if (this.statusReadings) for (const [key,value] of [['hp',hpText],['stamina',data.stamina],['clock',timeText(data.time)]] as const) {
      const reading=this.statusReadings[key];
      if (reading.textContent!==String(value)) reading.textContent=String(value);
    }
    if (this.raidKit && data.hp!==previous?.hp) for (const slot of ['armor','helmet'] as const) {
      const gear=this.raidKit.gear[slot];
      const card=this.host.querySelector(`.character-inventory [data-slot="${slot}"]`);
      const bar=card?.querySelector('progress'),label=card?.querySelector('.gear-durability');
      if (gear?.integrity!==undefined && bar && label) {
        bar.value=gear.integrity;
        label.textContent=`${durabilityText(gear.integrity)}/${durabilityText(maxIntegrity(gear))}`;
      }
    }
    set('armor',data.armor ? '护甲  '+data.armor : '无有效护甲');
    set('weapon',data.weapon);set('rounds',String(data.rounds).padStart(2,'0'));set('reserve',' / '+(data.reserve===Infinity?'∞':data.reserve));
    if (data.knife!==previous?.knife) get('ammo-count').hidden=data.knife;
    set('ammo',data.ammo);set('prompt',data.prompt);set('caption',data.caption);
    set('crack',data.crack);
    get('crack').classList.toggle('urgent',data.crackUrgent);
    get('crack').hidden=!data.crack;
    set('charm',data.charm);
    get('charm').classList.toggle('urgent',data.charmUrgent);
    get('charm').hidden=!data.charm;
    const marks=get('marks');
    marks.hidden=!data.marks.length;
    if (data.marks.length) marks.innerHTML=data.marks.map(mark=>
      `<i${mark.edge?' class="edge"':''} style="left:${(mark.x*100).toFixed(2)}%;top:${(mark.y*100).toFixed(2)}%"></i>`).join('');
    set('extraction',data.extraction>0 ? `${data.exit} · ${data.extraction.toFixed(1)} 秒` : '');
    if (data.hp!==previous?.hp) get('health-fill').style.width=(100*data.hp/humanHealth)+'%';
    if (data.stamina!==previous?.stamina||data.staminaMax!==previous?.staminaMax)
      get('stamina-fill').style.width=(100*data.stamina/data.staminaMax)+'%';
    get('clock').classList.toggle('urgent',data.time<120);
    get('damage').style.opacity=String(data.damage*.80);
    get('hit').style.opacity=data.hit>0 ? '1' : '0';
    get('hit').classList.toggle('headshot',data.headshot);
    const cross=get('cross'),g=data.cross;
    cross.style.setProperty('--spread',g.inner.toFixed(1)+'px');
    cross.style.setProperty('--arm',g.arm.toFixed(1)+'px');
    cross.style.setProperty('--kx',g.x.toFixed(1)+'px');
    cross.style.setProperty('--ky',g.y.toFixed(1)+'px');
    cross.style.setProperty('--cross-color',`rgb(${Math.round(200+55*g.hot)},${Math.round(235-60*g.hot)},${Math.round(222-80*g.hot)})`);
    cross.hidden=Boolean(data.medicalWheel)||data.aiming||(!data.knife&&data.ads>.05);
    get('interact').hidden=!data.prompt;
    get('progress').hidden=data.progress<0;
    if (data.progress>=0) get('progress-fill').style.width=(data.progress*100)+'%';
    this.lastHud=data;
  }

  result(result:Result,mapName='07 号转播站',damageReview:readonly DamageReviewEntry[]=[]) {
    this.scanCache=undefined;
    this.searchCells.clear();
    this.drag.cancel();this.grids.clear();
    this.hud=undefined;
    this.statusReadings=undefined;this.raidKit=undefined;
    this.closeLayers();
    if (this.detail.open) this.detail.close();
    this.preview.show();this.selection=undefined;
    this.weaponWindows.retain([]);
    this.renderWeaponWindows();
    const won=result.outcome==='escaped';
    const dead=result.outcome==='dead';
    const titles={escaped:'撤离成功',dead:'阵亡',timeout:'信号窗口关闭',abandoned:'行动弃离'};
    const values=[
      ['行动时间',timeText(result.elapsed)],['击倒目标',result.kills],['搜索容器',result.searched],
      [won?'带回物资':'装备与物资损失',won ? result.found+' 件' : credits(result.lost)+' CR'],
      ...(won ? [['战利品基准估值',credits(result.haul)+' CR']] : [['安全箱保留',`${result.secured ?? 0} 件`]]),
    ];
    this.host.innerHTML=`<section class="overlay result-overlay"><div class="modal result-dialog ${won?'success':'failure'}${dead?' with-damage':''}">
      <div><p class="overline">行动结算 / ${mapName}</p><h1>${titles[result.outcome]}</h1>
      <p>${won ? `${result.exit} · 装备与战利品已随身带回。` : '安全箱和箱内物资已带回。'}</p>
      <dl>${values.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${result.experienceSettlement?experienceSummary(result.experienceSettlement):''}
      ${button('返回藏身处','hideout','','','primary loud')}</div>
      ${dead?`<aside class="death-review" aria-labelledby="death-review-title">
        <h2 id="death-review-title">最近交战伤害</h2>
        ${damageReview.length?`<div class="death-review-columns" aria-hidden="true"><span>伤害来源</span><span>伤害量</span></div>
          <ol aria-labelledby="death-review-title" tabindex="0"></ol>`:'<p>暂无伤害记录</p>'}
      </aside>`:''}</div></section>`;
    if (!dead||!damageReview.length) return;
    const list=this.host.querySelector('.death-review ol')!;
    const formatDamage=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
    for (const hit of damageReview) {
      const row=document.createElement('li');
      const source=document.createElement('span'),amount=document.createElement('strong');
      source.textContent=hit.weaponId?`${hit.label} · ${items[hit.weaponId].name}`:hit.label;
      amount.textContent=`${hit.damage<.01?'＜0.01':formatDamage.format(hit.damage)} HP`;
      row.append(source,amount);
      list.append(row);
    }
  }

  updateExits(reports:readonly {id:string;name:string;status:ExitState;text:string}[]) {
    const panel=this.host.querySelector<HTMLElement>('[data-exit-reports]');
    if (!panel) return;
    const lines=reports.map(row=>`<span>${row.id} · ${row.name} · ${row.text}</span>`).join('');
    if (panel.innerHTML!==lines) {
      panel.innerHTML=lines;
      this.mapExitStates=reports.map(row=>row.status);
      this.drawMap(this.mapLocation,this.mapHeading);
    }
  }

  updateRaidWeather(weather:CoastalWeatherId|undefined) {
    const hud=this.host.querySelector<HTMLElement>('[data-raid-weather]');
    if (hud) hud.textContent=weather?coastalWeather[weather].label:'';
  }

  coastalConditions(exits:readonly Exit[]) {
    if (this.mapId!=='coastal_highway') return;
    const previous=this.coastalExitIds;
    if (!previous || previous.size!==exits.length || exits.some(exit=>!previous.has(exit.id))) {
      this.coastalExitIds=new Set(exits.map(exit=>exit.id));
      this.drawMap(this.mapLocation,this.mapHeading);
    }
    const routes=this.host.querySelector<HTMLElement>('[data-coastal-routes]');
    if (routes) {
      const lines=this.coastalRouteMarkup();
      if (routes.innerHTML!==lines) routes.innerHTML=lines;
    }
  }

  private coastalRouteMarkup() {
    return coastalExits.map(exit=>{
      const open=this.coastalExitIds?.has(exit.id);
      return `<span data-coastal-exit="${exit.id}"><i class="swatch exit${open?'':' closed'}"></i>
        <strong>${exit.id} · ${exit.name}</strong><small>${open?'可用 · E 撤离':'此出生侧不可用'}</small></span>`;
    }).join('')+coastalTransfers.map(site=>
      `<span data-coastal-transfer="${site.id}"><i class="swatch transfer"></i><strong>${site.id} · ${raidMaps[site.targetMapId].name}</strong>
        <small>路线暂未开放</small></span>`).join('');
  }

  private drawMap(player?:Point,heading=0) {
    this.mapLocation=player;this.mapHeading=heading;
    for (const canvas of this.host.querySelectorAll<HTMLCanvasElement>('canvas[data-map]')) {
      if (canvas.dataset.map==='compact') drawBriefingMap(canvas,this.mapId);
      else if (this.mapId==='supermarket') drawMarketMap(canvas,player,heading,this.mapExitStates);
      else if (this.mapId==='coastal_highway') drawCoastalMap(canvas,player,heading,this.coastalExitIds);
      else drawSectorMap(canvas,player,heading);
    }
  }
}
