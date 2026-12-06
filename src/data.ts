import type { SkinId } from './skins.ts';
import { seriesSkinVariants, skinSeriesInfo } from './skin-series.ts';
import type { SeriesSkinItemId } from './skin-series.ts';
import { throwables, throwableIds } from './throwables/definitions.ts';
import type { ThrowableId } from './throwables/definitions.ts';
import { ammunition, armorIds, ballisticArmor, calibers, defaultAmmo, humanHealth } from './ballistics-data.ts';
import type { AmmoId, BallisticArmorId, CaliberId } from './ballistics-data.ts';
import { injuryMedicines } from './injury-data.ts';
import type { InjuryMedicineId } from './injury-data.ts';
import { isSecureCase, secureCaseUpgrade } from './secure-case.ts';
export type { AmmoId } from './ballistics-data.ts';

export const RAID_SECONDS = 30 * 60;
export const EXTRACT_SECONDS = 6;
export const inventorySizes={
  pocket:[1,1], secure:[1,2], rigTall:[1,2], rigWide:[2,2], smallBag:[4,4], mediumBag:[5,5], largeBag:[6,6], drawer:[4,2], toolbox:[3,3],
  supply:[5,4], storage:[6,5], safe:[4,3], weaponCase:[6,3], gearCase:[6,6], stash:[10,20], overflow:[10,1],
  junkStorage:[8,8],
  /* 分区网格的其余规格：独立小袋与连续分区共用同一套母网格步长（--inventory-cell）。 */
  wide2:[2,1], wide3:[3,1], tall3:[1,3], box23:[2,3], box33:[3,3], box34:[3,4],
} as const;
export const BAG_TYPE='largeBag';
export const BAG_CAPACITY = inventorySizes[BAG_TYPE][0]*inventorySizes[BAG_TYPE][1];
export const STASH_CAPACITY = inventorySizes.stash[0]*inventorySizes.stash[1];

export type Rifle545Id = 'aks74u' | 'ak12' | 'nl545gp';
export type WeaponId = 'k9' | 'ar56' | 'g36c' | 'akm' | 'sks' | 'scar' | 'mk47' | 'p12' | 'mp5' | 'uzi' | Rifle545Id
  | 'fal' | 'scarh' | 'ak308' | 'aug' | 'hk416' | 's12k' | 'mosin' | 'sv98' | 'svd';
export type ArmorId = 'vest' | 'plate';
export const primarySlots = ['primary','primary2'] as const;
export const firearmSlots = [...primarySlots,'secondary'] as const;
export type FirearmSlot = typeof firearmSlots[number];
export type Slot = FirearmSlot | 'helmet' | 'headset' | 'armor' | 'rig' | 'backpack' | 'charm' | 'secure';
export const firearmHotkeys:Record<FirearmSlot,string>={primary:'1',primary2:'Q',secondary:'2'};
export const isFirearmSlot=(slot:Slot):slot is FirearmSlot=>Object.hasOwn(firearmHotkeys,slot);
export type Kind = 'weapon' | 'ammo' | 'armor' | 'helmet' | 'headset' | 'rig' | 'backpack' | 'medical' | 'salvage' | 'attachment' | 'skin' | 'container' | 'throwable' | 'charm';

/* 主题分类：kind 管「能不能用」，cat 管「在哪一类里出现」。
   med 类战利品（注射器、X 光片）kind 仍是 salvage，不能回血，只是归类在医疗。
   r 是 1~6 的稀有度（白/绿/蓝/紫/金/红），w 是重量（公斤）。 */
export type Cat = 'weapon' | 'ammo' | 'armor' | 'med' | 'elec' | 'ind' | 'mil' | 'intel' | 'life' | 'collect' | 'occult' | 'odd' | 'container';

type ItemDef = {
  name: string; short?: string; mark: string; kind: Kind; cat: Cat; r: 1|2|3|4|5|6;
  /* 红色物品的内部价值档位：1 小红 / 2 中红 / 3 大红 / 4 顶级大红 / 5 传说级。
     只用于经济配置与未来的红池权重，不参与 UI 配色。 */
  redTier?: 1|2|3|4|5;
  /* kind 为 skin 时指向 skins.ts 里的涂装 ID；其余物品没有这个字段。 */
  skin?: SkinId;
  stashOnly?: boolean;
  w: number; price: number; stack: number; description: string;
};

export const ammoIds=Object.keys(ammunition) as AmmoId[];
const ammoItems=Object.fromEntries(ammoIds.map(id=>{
  const {name,short,tier,description,price,caliber}=ammunition[id];
  const {weight:w,stack}=calibers[caliber];
  return [id,{name,short,r:tier,w,price,stack,mark:short,kind:'ammo',cat:'ammo',description} satisfies ItemDef];
})) as Record<AmmoId,ItemDef>;
const armorItems=Object.fromEntries(armorIds.map(id=>{
  const {name,short,slot,level,rarity,weight,retailPrice,description}=ballisticArmor[id];
  return [id,{name,short,mark:`${slot==='armor'?'V':'H'}${level}`,kind:slot,cat:'armor',r:rarity,w:weight,
    price:retailPrice,stack:1,description} satisfies ItemDef];
})) as Record<BallisticArmorId,ItemDef>;

const baseCatalog = {
  ...Object.fromEntries(throwableIds.map(id=>[id,throwables[id].item])) as Record<ThrowableId,ItemDef>,
  ...ammoItems,...armorItems,
  junkCase:{name:'杂物箱',short:'杂物箱',mark:'JC',kind:'container',cat:'container',r:5,w:9.5,price:1600000,stack:1,stashOnly:true,
    description:'仓库专用。占 4×4 格，内部 8×8 格，可收纳收藏品和工业材料。'},
  ammoCase:{name:'弹药盒',short:'弹药盒',mark:'AC',kind:'container',cat:'container',r:4,w:2.2,price:600000,stack:1,stashOnly:true,
    description:'仓库专用。占 2×2 格，内部 5×5 格，可收纳各口径弹药。局外装弹可直接从盒内取弹。'},
  documentBag:{name:'文件包',short:'文件包',mark:'DOC',kind:'container',cat:'container',r:5,w:.28,price:500_000,stack:1,
    description:'带拉链的帆布文件包。外部占 2×1 格，内部为 3×3 格，只能收纳纸质物品和钥匙。可放进安全箱，包内的钥匙可直接开锁。'},
  secureAtom:{name:'Atom 安全箱',short:'原子',mark:'ATM',kind:'container',cat:'container',r:1,w:0,price:0,stack:1,
    description:'开局配发的安全箱。装备后有 1×2 格，阵亡或行动中断时保留箱体及物品。'},
  secureBrick:{name:secureCaseUpgrade.name,short:'砖头',mark:'BRK',kind:'container',cat:'container',r:3,w:0,price:secureCaseUpgrade.price,stack:1,
    description:'玛拉供应的方形安全箱。装备后有 2×2 格，阵亡或行动中断时保留箱体及物品。'},
  marketStockKey:{name:'贵重商品库钥匙',short:'库钥匙',mark:'KEY',kind:'salvage',cat:'intel',r:5,
    w:.04,price:1500000,stack:1,description:'丰裕超市贵重商品库的钥匙。黄铜齿口已经磨出弧度，插进锁里要抵着转半圈才吃得住。还能开十次。'},
  managerCollectionKey:{name:'超市经理收藏室钥匙',short:'收藏室',mark:'KEY',kind:'salvage',cat:'intel',r:6,
    w:.04,price:2750000,stack:1,description:'超市经理私人收藏室的钥匙，柄上挂着一块磨旧的塑料牌。连锁超商的人都知道，这间屋子的盘点表从来没交上去过。'},
  director_badge:{name:'台长的员工证',short:'员工证',mark:'ID',kind:'salvage',cat:'collect',r:4,w:.04,price:30000,stack:1,
    description:'一张属于07号转播站的旧员工证。照片已经模糊，背面记录着几个意义不明的无线电频率。'},
  director_receiver:{name:'改装短波接收机',short:'接收机',mark:'SW',kind:'salvage',cat:'elec',r:5,w:1.1,price:100000,stack:1,
    description:'经过多次改装的便携式短波接收设备，似乎能收到正常广播频段以外的信号。'},
  optic_test_01:{name:'简易反射瞄具',short:'反射镜',mark:'RDS',kind:'attachment',cat:'weapon',r:1,w:.09,price:1000,stack:1,description:'1.20× 单点准星，开镜时间 +10 ms，开镜后稳定用时 90 ms。'},
  optic_test_02:{name:'全息瞄具',short:'全息镜',mark:'HWS',kind:'attachment',cat:'weapon',r:2,w:.16,price:1200,stack:1,description:'1.25× 环点准星，开镜时间 +25 ms，开镜后稳定用时 130 ms。'},
  optic_micro:{name:'微型开放红点',short:'微红点',mark:'MRD',kind:'attachment',cat:'weapon',r:2,w:.06,price:3600,stack:1,description:'1.10× 单点准星，开镜时间 +5 ms，开镜后稳定用时 80 ms。'},
  optic_tube:{name:'管式红点',short:'管红点',mark:'TRD',kind:'attachment',cat:'weapon',r:3,w:.13,price:9800,stack:1,description:'1.35× 细环加中心点，开镜时间 +18 ms，开镜后稳定用时 105 ms。'},
  optic_prism:{name:'紧凑棱镜',short:'棱镜',mark:'2X',kind:'attachment',cat:'weapon',r:3,w:.21,price:14600,stack:1,description:'2× 倒 V 准星，开镜时间 +40 ms，开镜后稳定用时 150 ms。'},
  optic_3x:{name:'轻型定倍镜',short:'三倍镜',mark:'3X',kind:'attachment',cat:'weapon',r:4,w:.27,price:26000,stack:1,description:'3× 细十字中心点，开镜时间 +70 ms，开镜后稳定用时 175 ms。'},
  optic_mosin_3x:{name:'莫辛专用三倍镜',short:'莫辛镜',mark:'3X',kind:'attachment',cat:'weapon',r:3,w:.32,price:14800,stack:1,description:'莫辛专用。3× 定倍，复古三柱分划。开镜时间 +90 ms，开镜后稳定用时 195 ms。'},
  optic_svd_35x:{name:'SVD 专用 3.5 倍镜',short:'SVD',mark:'3.5',kind:'attachment',cat:'weapon',r:4,w:.39,price:29800,stack:1,description:'SVD 专用。3.5× 定倍，尖顶分划与下方辅助刻线。开镜时间 +100 ms，开镜后稳定用时 200 ms。'},
  optic_4x:{name:'中程定倍镜',short:'四倍镜',mark:'4X',kind:'attachment',cat:'weapon',r:4,w:.34,price:34500,stack:1,description:'4× 细十字带刻线，开镜时间 +105 ms，开镜后稳定用时 205 ms。'},
  optic_6x:{name:'远程定倍镜',short:'六倍镜',mark:'6X',kind:'attachment',cat:'weapon',r:5,w:.46,price:62000,stack:1,description:'6× 极细十字，开镜时间 +150 ms，开镜后稳定用时 270 ms。'},
  muzzle_test_01:{name:'简易制退器',short:'制退器',mark:'M1',kind:'attachment',cat:'weapon',r:1,w:.08,price:900,stack:1,description:'垂直 −2 mrad，水平 −1 mrad，重量 +0.08 kg。'},
  muzzle_test_02:{name:'鸟笼型消焰器',short:'鸟笼口',mark:'M2',kind:'attachment',cat:'weapon',r:2,w:.12,price:1100,stack:1,description:'垂直 −1 mrad，水平 −2 mrad，重量 +0.12 kg。'},
  muzzle_dual_chamber:{name:'双室制退器',short:'双室口',mark:'M3',kind:'attachment',cat:'weapon',r:3,w:.16,price:5200,stack:1,description:'纵向稳定专精。垂直后坐 −5 mrad。'},
  muzzle_square_compensator:{name:'方形战术补偿器',short:'方补偿',mark:'M4',kind:'attachment',cat:'weapon',r:3,w:.18,price:5600,stack:1,description:'横向稳定专精。水平后坐 −5 mrad。'},
  muzzle_trident:{name:'三叉型消焰器',short:'三叉口',mark:'M5',kind:'attachment',cat:'weapon',r:3,w:.13,price:6200,stack:1,description:'垂直与水平后坐各 −2 mrad，枪口火焰尺寸缩至 40%。'},
  muzzle_short_suppressor:{name:'短型消音器',short:'消音器',mark:'M6',kind:'attachment',cat:'weapon',r:4,w:.24,price:12800,stack:1,description:'垂直后坐 −3 mrad，水平后坐 −2 mrad，人体工学 −8。使用消音射击音效。'},
  muzzle_heavy_brake:{name:'重型双向制退器',short:'重制退',mark:'M7',kind:'attachment',cat:'weapon',r:4,w:.22,price:21800,stack:1,description:'垂直后坐 −7 mrad，水平后坐 −3 mrad，人体工学 −7，重量 +0.22 kg。'},
  muzzle_enclosed_flash_hider:{name:'封闭式消焰器',short:'封闭焰',mark:'M8',kind:'attachment',cat:'weapon',r:4,w:.15,price:18800,stack:1,description:'垂直后坐 −2 mrad，水平后坐 −3 mrad，重量 +0.15 kg，枪口火焰尺寸缩至 15%。'},
  muzzle_hybrid_suppressor:{name:'复合抑制器',short:'复合抑',mark:'M9',kind:'attachment',cat:'weapon',r:5,w:.30,price:49800,stack:1,description:'垂直后坐 −4 mrad，水平后坐 −3 mrad，人体工学 −5，重量 +0.30 kg。枪口火焰尺寸缩至 25%，使用消音音效，人类敌人听声的传播距离上限减半。'},
  magazine_test_01:{name:'扩容弹匣',short:'扩容匣',mark:'30',kind:'attachment',cat:'weapon',r:2,w:.28,price:1100,stack:1,description:'M4A1 容量 30 发，重量相对原厂 +0.15 kg。'},
  magazine_test_02:{name:'轻量化弹匣',short:'轻量匣',mark:'20',kind:'attachment',cat:'weapon',r:1,w:.03,price:900,stack:1,description:'M4A1 容量 20 发，重量相对原厂 −0.10 kg。'},
  shotgun_choke:{name:'标准收束器',short:'收束器',mark:'CH',kind:'attachment',cat:'weapon',r:2,w:.07,price:2500,stack:1,description:'霰弹枪专用，多弹丸散布 −10%。'},
  shotgun_precision_choke:{name:'精密收束器',short:'精收束',mark:'PC',kind:'attachment',cat:'weapon',r:3,w:.10,price:7400,stack:1,description:'霰弹枪专用，多弹丸散布 −22%，人体工学 −5。'},
  shotgun_heavy_brake:{name:'霰弹枪重型制退器',short:'重制退',mark:'HB',kind:'attachment',cat:'weapon',r:3,w:.18,price:8600,stack:1,description:'霰弹枪专用，垂直后坐 −8 mrad、水平后坐 −5 mrad，人体工学 −7。'},
  shotgun_tactical_muzzle:{name:'复合战术枪口',short:'复合口',mark:'TM',kind:'attachment',cat:'weapon',r:4,w:.14,price:15900,stack:1,description:'霰弹枪专用，多弹丸散布 −10%，垂直／水平后坐 −5／−3 mrad，人体工学 −4。'},
  shotgun_suppressor:{name:'霰弹枪消音器',short:'消音器',mark:'SS',kind:'attachment',cat:'weapon',r:4,w:.32,price:23800,stack:1,description:'霰弹枪专用，使用消音音效，人体工学 −10。'},
  s12k_extended_magazine:{name:'S12K 扩容弹匣',short:'扩容匣',mark:'8',kind:'attachment',cat:'weapon',r:3,w:.25,price:5400,stack:1,description:'容量 8 发。人体工学 −4，换弹延长 0.12 秒，整枪重量 +0.10 kg。'},
  s12k_drum:{name:'S12K 大型弹鼓',short:'大弹鼓',mark:'12',kind:'attachment',cat:'weapon',r:4,w:.53,price:16400,stack:1,description:'容量 12 发。人体工学 −16，换弹延长 0.45 秒，整枪重量 +0.38 kg。'},
  handguard_s12k_modular:{name:'S12K 模块化护木',short:'短轨木',mark:'HG',kind:'attachment',cat:'weapon',r:3,w:.36,price:8200,stack:1,description:'S12K 专用，底部短轨解锁前握把槽位。'},
  stock_test_01:{name:'通用稳固枪托',short:'稳固托',mark:'ST1',kind:'attachment',cat:'weapon',r:2,w:.48,price:2600,stack:1,description:'垂直后坐 −3 mrad，水平后坐 −2 mrad，人体工学 −8，整枪重量 +0.16 kg。'},
  stock_test_02:{name:'通用轻量枪托',short:'轻量托',mark:'ST2',kind:'attachment',cat:'weapon',r:2,w:.20,price:2200,stack:1,description:'垂直和水平后坐各 +1 mrad，人体工学 +12，整枪重量 −0.12 kg。'},
  stock_reinforced:{name:'加固战术枪托',short:'加固托',mark:'ST',kind:'attachment',cat:'weapon',r:3,w:.42,price:11800,stack:1,description:'垂直后坐 −4 mrad，水平后坐 −2 mrad，人体工学 −5，整枪重量 +0.10 kg。'},
  stock_compact:{name:'短型轻量枪托',short:'短轻托',mark:'ST',kind:'attachment',cat:'weapon',r:3,w:.17,price:13200,stack:1,description:'人体工学 +15，整枪重量 −0.15 kg。'},
  stock_heavy:{name:'重型稳固枪托',short:'重稳托',mark:'ST',kind:'attachment',cat:'weapon',r:4,w:.57,price:25800,stack:1,description:'垂直和水平后坐各 −5 mrad，人体工学 −12，整枪重量 +0.25 kg。'},
  stock_race:{name:'竞速骨架枪托',short:'竞速托',mark:'ST',kind:'attachment',cat:'weapon',r:4,w:.12,price:28800,stack:1,description:'垂直后坐 +1 mrad，水平后坐 +2 mrad，人体工学 +22，整枪重量 −0.20 kg。'},
  stock_hybrid:{name:'复合平衡枪托',short:'平衡托',mark:'ST',kind:'attachment',cat:'weapon',r:5,w:.32,price:56000,stack:1,description:'垂直和水平后坐各 −2 mrad，人体工学 +12。'},
  handguard_ar56_modular:{name:'M4A1 轻量模块化护木',short:'轻护木',mark:'HG',kind:'attachment',cat:'weapon',r:2,w:.29,price:4200,stack:1,description:'M4A1 专用。细长的黑色铝合金外观，两侧是成排接口，底部预留前握把挂点。'},
  handguard_g36c_modular:{name:'G36C 紧凑模块化护木',short:'短护木',mark:'HG',kind:'attachment',cat:'weapon',r:2,w:.31,price:4600,stack:1,description:'G36C 专用。保留紧凑斜肩轮廓，使用短侧轨和连续底轨。'},
  handguard_akm_modular:{name:'AKM 双段模块化护木',short:'双段木',mark:'HG',kind:'attachment',cat:'weapon',r:2,w:.34,price:3900,stack:1,description:'AKM 专用。深灰上护木配暗橄榄灰下护木，保留原厂护木的上下分层，底部预留前握把挂点。'},
  foregrip_test_01:{name:'简易垂直握把',short:'垂直握',mark:'FG',kind:'attachment',cat:'weapon',r:2,w:.12,price:1700,stack:1,description:'稳定型。垂直后坐 −3 mrad，人体工学 −5。可装在兼容的原厂或模块化护木下导轨上。'},
  foregrip_test_02:{name:'轻型斜角握把',short:'斜角握',mark:'FG',kind:'attachment',cat:'weapon',r:2,w:.08,price:1900,stack:1,description:'操控型。垂直后坐 −1 mrad，人体工学 +6，瞄准时移速 +5%。可装在兼容的原厂或模块化护木下导轨上。'},
  foregrip_skeleton:{name:'骨架式战术握把',short:'骨架握',mark:'FG',kind:'attachment',cat:'weapon',r:3,w:.10,price:8400,stack:1,description:'横向稳定型。水平后坐 −3 mrad，人体工学 +3。可装在兼容的原厂或模块化护木下导轨上。'},
  foregrip_reinforced:{name:'加固垂直握把',short:'加固握',mark:'FG',kind:'attachment',cat:'weapon',r:3,w:.15,price:11800,stack:1,description:'稳定型。垂直后坐 −5 mrad，人体工学 −4。'},
  foregrip_compact:{name:'短型操控握把',short:'操控握',mark:'FG',kind:'attachment',cat:'weapon',r:3,w:.085,price:12600,stack:1,description:'操控型。垂直后坐 −2 mrad，水平后坐 −1 mrad，人体工学 +10，瞄准时移速 +8%。'},
  foregrip_heavy:{name:'重型稳定握把',short:'重稳握',mark:'FG',kind:'attachment',cat:'weapon',r:4,w:.21,price:24800,stack:1,description:'纵向稳定特化。垂直后坐 −7 mrad，水平后坐 −2 mrad，人体工学 −8，瞄准时移速 −3%。'},
  foregrip_canted:{name:'斜向垂直握把',short:'斜垂握',mark:'FG',kind:'attachment',cat:'weapon',r:4,w:.13,price:26800,stack:1,description:'横向稳定特化。垂直后坐 −1 mrad，水平后坐 −7 mrad，人体工学 +2。'},
  foregrip_ergonomic:{name:'人体工学斜角握把',short:'工学握',mark:'FG',kind:'attachment',cat:'weapon',r:5,w:.12,price:58000,stack:1,description:'均衡型。垂直和水平后坐各 −5 mrad，人体工学 +6，瞄准时移速 +4%。'},
  reargrip_polymer:{name:'防滑聚合物后握把',short:'聚合握',mark:'RG',kind:'attachment',cat:'weapon',r:2,w:.11,price:3000,stack:1,description:'人体工学 +4。'},
  reargrip_light:{name:'轻量直式后握把',short:'直式握',mark:'RG',kind:'attachment',cat:'weapon',r:3,w:.07,price:8800,stack:1,description:'人体工学 +8，整枪重量 −0.04 kg。'},
  reargrip_textured:{name:'加厚防滑后握把',short:'加厚握',mark:'RG',kind:'attachment',cat:'weapon',r:3,w:.17,price:9800,stack:1,description:'水平后坐 −2 mrad，人体工学 +3，整枪重量 +0.06 kg。'},
  reargrip_palm_rest:{name:'掌托式后握把',short:'掌托握',mark:'RG',kind:'attachment',cat:'weapon',r:4,w:.18,price:19800,stack:1,description:'垂直和水平后坐各 −1 mrad，人体工学 +7，整枪重量 +0.07 kg。'},
  knitCap:{name:'旧翻边毛线帽', short:'毛线帽',mark:'KN',kind:'helmet',cat:'life',r:1,w:0.12,price:1400,stack:1,description:'深棕色针织帽。有一圈加厚翻边。无防护。'},
  workCap:{name:'旧工装鸭舌帽', short:'鸭舌帽',mark:'WC',kind:'helmet',cat:'life',r:1,w:0.09,price:1200,stack:1,description:'帽檐已经磨白的旧工帽。无防护。'},
  headsetScout:{name:'巡听耳机', short:'巡听',mark:'E1',kind:'headset',cat:'armor',r:2,w:0.32,price:7500,stack:1,description:'增强脚步并扩大拾音距离。'},
  headsetQuiet:{name:'降噪耳机', short:'降噪',mark:'E2',kind:'headset',cat:'armor',r:3,w:0.42,price:11500,stack:1,description:'重点压低环境和高音量声音。'},
  rigLight:{name:'简易弹挂', short:'简弹挂',mark:'R1',kind:'rig',cat:'armor',r:1,w:0.75,price:6000,stack:1,description:'四个 1×2 独立分区。'},
  rigStandard:{name:'标准弹挂', short:'标弹挂',mark:'R2',kind:'rig',cat:'armor',r:2,w:1.35,price:13000,stack:1,description:'四个 1×2 和四个 1×1 分区。'},
  rigUtility:{name:'多用途弹挂', short:'多弹挂',mark:'R3',kind:'rig',cat:'armor',r:3,w:1.75,price:19000,stack:1,description:'两个 2×2、四个 1×1 和两个 1×2 分区，可快速取用野战医疗包。'},
  packSmall:{name:'小型背包', short:'小背包',mark:'B1',kind:'backpack',cat:'armor',r:1,w:0.6,price:5750,stack:1,description:'内部 4×4。'},
  packTactical:{name:'战术背包', short:'战背包',mark:'B2',kind:'backpack',cat:'armor',r:2,w:1.15,price:12000,stack:1,description:'内部 5×5。'},
  packLegacy:{name:'旧式背包', short:'旧背包',mark:'B3',kind:'backpack',cat:'armor',r:2,w:1.4,price:14000,stack:1,description:'内部 6×6。'},
  /* 三件实验装备：储物容量被拆成多个独立分区，用来验证母网格布局。
     分区之间不通用，2×2 物品在胸挂和巡逻包里都放不进去。 */
  packPatrol:{name:'轻型巡逻背包', short:'巡背包',mark:'B4',kind:'backpack',cat:'armor',r:2,w:.85,price:8500,stack:1,description:'六个独立分区，共 14 格。2×3 主舱两侧各一只 1×2 侧袋，顶部两个 1×1 杂物袋，底部一条 2×1 横向袋。'},
  packExpedition:{name:'模块化远征背包', short:'远征包',mark:'B5',kind:'backpack',cat:'armor',r:4,w:2.2,price:26000,stack:1,description:'九个独立分区，共 30 格。3×4 主舱装得下最大的物资，四周的独立袋把工具和医疗用品分开放。'},
  rigTactical:{name:'多用途战术胸挂', short:'战弹挂',mark:'R4',kind:'rig',cat:'armor',r:3,w:1.15,price:17500,stack:1,description:'十个独立分区，共 16 格。四个纵向弹匣袋、六个杂物与通用袋。不防弹。'},
  /* ---------- 武器 / 弹药 / 护甲 ----------
     型号沿用潮汐线军械库，
     文案只说本作的机制，不抄潮汐线的穿透与弹道描述。 */
  k9:      {name:'Glock 17', short:'G17', mark:'G17', kind:'weapon', cat:'weapon', r:1, w:1.1, price:16000, stack:1, description:'Glock 17，使用 9×19mm 弹药。轻便的半自动自卫武器。'},
  ar56:    {name:'M4A1', short:'M4', mark:'M4', kind:'weapon', cat:'weapon', r:4, w:3.2, price:57500, stack:1, description:'使用 5.56×45mm 弹药的通用突击步枪。原厂性能均衡，可更换护木、弹匣等多类配件。'},
  akm:     {name:'AKM', short:'AKM', mark:'AKM', kind:'weapon', cat:'weapon', r:3, w:3.6, price:43000, stack:1, description:'木质枪托和护木的全自动步枪，使用 7.62×39mm 弹药。单发伤害高，连射时上跳明显。'},
  aks74u:  {name:'AKS-74U', short:'74U', mark:'74U', kind:'weapon', cat:'weapon', r:2, w:2.65, price:24500, stack:1,
    description:'使用 5.45×39mm 弹药的入门短突击步枪。轻便易携，持续射击时散布较大。'},
  ak12:    {name:'AK-12', short:'AK12', mark:'AK12', kind:'weapon', cat:'weapon', r:4, w:3.25, price:56000, stack:1,
    description:'使用 5.45×39mm 弹药的制式突击步枪。后坐与散布均衡，原厂护木可以安装前握把。'},
  nl545gp: {name:'NL545 GP', short:'NLGP', mark:'NLGP', kind:'weapon', cat:'weapon', r:5, w:3.4, price:83000, stack:1,
    description:'使用 5.45×39mm 弹药的高端改装平台。连续射击稳定，原厂护木可以安装前握把。'},
  sks:     {name:'SKS', short:'SKS', mark:'SKS', kind:'weapon', cat:'weapon', r:2, w:3.9, price:19500, stack:1, description:'SKS，使用 7.62×39mm 弹药。半自动，10 发固定弹仓，装弹要把子弹一发一发压进去。便宜、结实，拾荒者手里最常见的一把枪。'},
  g36c:    {name:'HK G36C', short:'G36', mark:'G36', kind:'weapon', cat:'weapon', r:2, w:2.8, price:27000, stack:1, description:'使用 5.56×45mm 弹药的紧凑突击步枪。轻便实惠，弹匣 30 发，连射时两轴后坐和散布都比 M4A1 更大。'},
  aug:     {name:'AUG', short:'AUG', mark:'AUG', kind:'weapon', cat:'weapon', r:4, w:3.35, price:67000, stack:1,
    description:'中高端无托突击步枪，使用 5.56×45mm 弹药。原厂两轴后坐都低，仅可更换枪口和瞄具。'},
  hk416:   {name:'HK416', short:'416', mark:'416', kind:'weapon', cat:'weapon', r:5, w:3.55, price:98000, stack:1,
    description:'使用 5.56×45mm 弹药的高端突击步枪。高射速带来更强的近距离火力，原厂后坐明显，压低后坐需要额外的改装投入。'},
  mp5:     {name:'MP5', short:'MP5', mark:'MP5', kind:'weapon', cat:'weapon', r:2, w:2.6, price:28500, stack:1, description:'紧凑型 9×19mm 冲锋枪。射速高、后坐力小，适合在室内快速补枪。'},
  uzi:     {name:'UZI', short:'UZI', mark:'UZI', kind:'weapon', cat:'weapon', r:2, w:3.4, price:18500, stack:1, description:'UZI，使用 9×19mm 弹。包钢冲压的老式全自动冲锋枪，25 发弹匣、600 发/分；便宜、粗糙、后坐和散布都比 MP5 大，是拾荒者手里最常见的连发枪。'},
  scar:    {name:'SCAR-L', short:'SCAR', mark:'SCAR', kind:'weapon', cat:'weapon', r:5, w:3.4, price:88000, stack:1, description:'使用 5.56×45mm 弹药的高端突击步枪。射速较慢，配合较低的后坐和散布，适合有节奏的短点射。'},
  fal:     {name:'FAL（SA-58）', short:'FAL', mark:'FAL', kind:'weapon', cat:'weapon', r:3, w:4.45, price:68000, stack:1,
    description:'7.62×51mm 战斗步枪。口径内的入门款，固定式枪托和长护木，举枪慢，持续射击需要压制后坐。'},
  scarh:   {name:'SCAR-H', short:'SC-H', mark:'SC-H', kind:'weapon', cat:'weapon', r:4, w:4.10, price:98000, stack:1,
    description:'7.62×51mm 战斗步枪。黑色机匣与直式弹匣，原厂操控均衡，护木自带前握把接口。'},
  ak308:   {name:'AK-308', short:'308', mark:'308', kind:'weapon', cat:'weapon', r:5, w:4.35, price:138000, stack:1,
    description:'7.62×51mm 战斗步枪。短护木、镂空伸缩托与宽直弹匣，可装瞄具、枪口装置、枪托和前后握把。'},
  mk47:    {name:'MK47 Mutant', short:'MK47', mark:'MK47', kind:'weapon', cat:'weapon', r:5, w:3.6, price:76000, stack:1, description:'CMMG MK47 Mutant，使用 7.62×39mm 弹药。AR 结构的机匣配 AK 弹匣，命中威力与 AKM 相同，但滑轨护木和更好的枪机让连射更好压住；只有高级商人和精锐回收员手里才有。'},
  p12:     {name:'Remington 870', short:'870', mark:'870', kind:'weapon', cat:'weapon', r:2, w:3.4, price:36000, stack:1, description:'Remington 870，使用 12×70mm 弹药。泵动供弹，逐发装填。'},
  s12k:    {name:'S12K',short:'S12K',mark:'S12K',kind:'weapon',cat:'weapon',r:3,w:3.8,price:48000,stack:1,
    description:'12×70mm 半自动霰弹枪，原厂 5 发弹匣。可改装枪口、弹匣、瞄具和护木，安装模块化护木后解锁前握把。'},
  mosin:   {name:'莫辛步枪',short:'莫辛',mark:'MOS',kind:'weapon',cat:'weapon',r:2,w:3.9,price:36000,stack:1,
    description:'7.62×54mm R 入门栓动步枪。5 发固定弹仓，逐发装填，可安装瞄具。'},
  sv98:    {name:'SV-98',short:'SV98',mark:'SV98',kind:'weapon',cat:'weapon',r:4,w:5.3,price:82000,stack:1,
    description:'7.62×54mm R 栓动狙击步枪。10 发弹匣，三把同口径步枪中射程最长。'},
  svd:     {name:'SVD',short:'SVD',mark:'SVD',kind:'weapon',cat:'weapon',r:5,w:4.45,price:108000,stack:1,
    description:'7.62×54mm R 半自动精确射手步枪。可较快补射，代价是较高的采购成本和连续射击散布。'},

  /* ---------- 医疗 ---------- */
  med_bandage:{name:'医用绷带',short:'绷带',mark:'绷带',kind:'medical',cat:'med',r:2,w:.10,price:1500,stack:1,description:'解除流血。使用时间 3 秒。'},
  med_tourniquet:{name:'快速止血带',short:'止血带',mark:'止血带',kind:'medical',cat:'med',r:3,w:.18,price:5800,stack:1,description:'解除流血。使用时间 1.5 秒。'},
  med_splint:{name:'简易固定夹板',short:'夹板',mark:'夹板',kind:'medical',cat:'med',r:2,w:.25,price:2400,stack:1,description:'解除骨折。使用时间 5 秒。'},
  med_polymer_splint:{name:'高分子固定夹板',short:'固定板',mark:'固定板',kind:'medical',cat:'med',r:3,w:.20,price:9800,stack:1,description:'解除骨折。使用时间 3 秒。'},
  med_surgery_kit:{name:'应急手术包',short:'手术包',mark:'手术',kind:'medical',cat:'med',r:3,w:.65,price:18000,stack:1,description:'解除重伤并解除生命上限限制。使用时间 12 秒。'},
  med_trauma_kit:{name:'综合创伤处理套件',short:'创伤包',mark:'创伤',kind:'medical',cat:'med',r:4,w:1.20,price:48000,stack:1,description:'同时解除重伤和流血。使用时间 8 秒。'},
  med_painkillers:{name:'普通止痛片',short:'止痛片',mark:'止痛片',kind:'medical',cat:'med',r:2,w:.05,price:3600,stack:1,description:'屏蔽骨折惩罚 60 秒。使用时间 3 秒。'},
  med_combat_analgesic:{name:'战斗镇痛注射剂',short:'镇痛剂',mark:'镇痛剂',kind:'medical',cat:'med',r:4,w:.10,price:12000,stack:1,description:'屏蔽骨折和重伤的行动与操控惩罚 120 秒。生命上限仍受重伤限制。使用时间 1.5 秒。'},
  bandage: {name:'压缩敷料', short:'敷料', mark:'+', kind:'medical', cat:'med', r:1, w:0.05, price:1300, stack:1, description:'一次性回血敷料，开始回血时消耗。'},
  medkit_blue:{name:'快速响应医疗包',short:'快反包',mark:'快反',kind:'medical',cat:'med',r:3,w:1.2,price:8500,stack:1,description:'便于快速取用的野战医疗包，可分次回血。'},
  medkit_purple:{name:'高级战术医疗包',short:'战术包',mark:'战术',kind:'medical',cat:'med',r:4,w:1.2,price:16000,stack:1,description:'快速部署的大容量医疗包，可分次回血。'},
  medkit:  {name:'制式野战医疗包', short:'医疗包', mark:'M+', kind:'medical', cat:'med', r:2, w:1.2, price:3500, stack:1, description:'M-17 型野战医疗包，采用耐磨帆布与可拆卸内部隔层，适用于高湿度、低照度及缺乏固定医疗设施的环境。\n\n军需部门曾为这一型号提出二十七项改进要求，其中包括：\n\n「所有主要器械必须能够在佩戴手套时取出。」\n\n「包装开启时不得产生过量噪声。」\n\n「医疗标识应当在泥水浸泡后仍保持可辨认。」\n\n最后一项测试因采购部门忘记准备泥水，最终改在军营后方的排水沟内完成。\n\n可分次使用，按实际恢复量消耗容量。'},
  med02:  {name:'注射器', short:'注射器', mark:'SY', kind:'salvage', cat:'med', r:2, w:0.15, price:4500, stack:1, description:'一支保存于独立包装中的医用注射器。针筒刻度清晰，推杆仍能正常活动。'},
  med03:  {name:'X 光片', short:'X光片', mark:'XR', kind:'salvage', cat:'med', r:2, w:0.1, price:5100, stack:1, description:'一张装在牛皮纸袋里的医学 X 光胶片。边角微微卷起，透过光线还能辨认出骨骼轮廓。'},

  /* ---------- 转播站电子 ---------- */
  relay:   {name:'氧化继电器', short:'继电器', mark:'RL', kind:'salvage', cat:'elec', r:1, w:0.3, price:880, stack:1, description:'送电时还会响一声。维克托收。'},
  elec01:  {name:'收音机', short:'收音机', mark:'RD', kind:'salvage', cat:'elec', r:2, w:0.9, price:3600, stack:1, description:'调到中波能听见东西。不是电台，是回响。'},
  elec03:  {name:'计算器', short:'计算器', mark:'CC', kind:'salvage', cat:'elec', r:2, w:0.2, price:2700, stack:1, description:'屏幕上留着最后一次运算的结果：0。'},
  elec02:  {name:'随身听', short:'随身听', mark:'WK', kind:'salvage', cat:'elec', r:4, w:0.35, price:29400, stack:1, description:'磁带还在里面。按播放键能出声，所以它很值钱——也很有用。'},
  board:   {name:'电路板', short:'电路板', mark:'PCB', kind:'salvage', cat:'elec', r:2, w:0.5, price:3900, stack:1, description:'实验所的标准件，外面已经没人生产了。'},

  /* ---------- 工业 / 机械 ---------- */
  copper:  {name:'密封铜线卷', short:'铜线', mark:'CU', kind:'salvage', cat:'ind', r:1, w:1.6, price:1050, stack:1, description:'防潮纸上盖着转播站的旧公章。'},
  ind02:   {name:'轴承', short:'轴承', mark:'BR', kind:'salvage', cat:'ind', r:2, w:2.2, price:3900, stack:1, description:'转起来还是顺的。手指一推能转很久。'},
  ind03:   {name:'压力表', short:'压力表', mark:'PG', kind:'salvage', cat:'ind', r:3, w:1.1, price:9600, stack:1, description:'一只工业弹簧管压力表，表盘玻璃已经碎裂，指针停在量程上限。内部测压机构可能曾遭受过载，单凭指针位置已无法判断最后一次实际压力。'},

  /* ---------- 情报 / 文档 ---------- */
  tape:    {name:'监听磁带', short:'磁带', mark:'T90', kind:'salvage', cat:'intel', r:2, w:0.12, price:3375, stack:1, description:'最后九秒只有空响，倒带以后却多出一段人声。'},
  intel:   {name:'07 号站密封卷宗', short:'卷宗', mark:'D7', kind:'salvage', cat:'intel', r:3, w:0.4, price:10200, stack:1, description:'封锁当夜的值班表有三行被划掉。'},
  station_duty_record:{name:'安保值班记录',short:'值班簿',mark:'LOG',kind:'salvage',cat:'intel',r:1,w:.1,price:200,stack:1,
    description:'安保中心的交接记录。最后一班留下了一条关于安全箱补发的备注。'},
  life02:  {name:'旧报纸', short:'旧报纸', mark:'NP', kind:'salvage', cat:'intel', r:1, w:0.2, price:700, stack:1, description:'日期停在事故前三天。头版是一场没人关心的听证会。'},
  art03:   {name:'摄影底片', short:'底片', mark:'NG', kind:'salvage', cat:'intel', r:3, w:0.05, price:11200, stack:1, description:'对着光看不出什么。需要显影，但你可能舍不得用掉它。'},

  /* ---------- 军用 ---------- */
  mil06:   {name:'军用罗盘', short:'罗盘', mark:'CP', kind:'salvage', cat:'mil', r:3, w:0.25, price:12400, stack:1, description:'采用液体阻尼结构的精密军用罗盘，带有可折叠瞄准镜片和夜光方位刻度。\n\n保护盖内侧固定着一面小镜子，外壳的防滑涂层已经磨损。与普通旅行指南针相比，它更耐碰撞，也更适合长时间野外测绘。'},

  /* ---------- 生活 ---------- */
  life01:  {name:'搪瓷缸', short:'搪瓷缸', mark:'MG', kind:'salvage', cat:'life', r:1, w:0.4, price:900, stack:1, description:'磕掉了一块瓷，露出底下的铁。里面的水早就干了。'},
  life06:  {name:'铝饭盒', short:'饭盒', mark:'BX', kind:'salvage', cat:'life', r:1, w:0.35, price:1100, stack:1, description:'盖子上敲了一串工号，敲得很深。厂子关了，号还留着。'},
  life03:  {name:'老式台灯', short:'台灯', mark:'LP', kind:'salvage', cat:'life', r:2, w:1.6, price:4200, stack:1, description:'灯罩烧黑了。插头还在墙上，墙已经不在了。'},
  life08:  {name:'玻璃糖罐', short:'糖罐', mark:'JR', kind:'salvage', cat:'life', r:2, w:0.9, price:3450, stack:1, description:'还剩半罐话梅糖，糖化了又凝住，把罐底和糖粘成一块。摇不动，也倒不出来。'},
  life11:  {name:'双铃闹钟', short:'闹钟', mark:'AL', kind:'salvage', cat:'life', r:3, w:0.6, price:9400, stack:1, description:'分针的传动齿轮缺了一齿，每转到 5:47 就卡住。上紧发条还能走，走到那个位置照样停。修表匠在背面贴了张纸条：齿轮缺一齿，非磁化，非进水。'},
  life33:  {name:'金丝眼镜', short:'眼镜', mark:'GL', kind:'salvage', cat:'life', r:5, w:0.03, price:105000, stack:1, description:'实金细框，镜腿内侧打着成色戳记，两片镜片都是手工磨边的。左眼的度数比右眼深很多。'},

  /* ---------- 异常 ---------- */
  crystal: {name:'低鸣玻璃', short:'低鸣', mark:'Δ', kind:'salvage', cat:'odd', r:4, w:0.6, price:39600, stack:1, description:'贴近耳边时，声音来自房间另一侧。'},
  core:    {name:'离线谐振芯', short:'谐振芯', mark:'Ω', kind:'salvage', cat:'odd', r:5, w:1.4, price:97000, stack:1, description:'封铅盒还未开封，内部计数器已在走动。'},

  /* TidalLine 首批收集品，重量沿用原表，售价按本站经济调整。 */
  med06:  {name:'组织切片标本盒',short:'切片盒',mark:'SL',kind:'salvage',cat:'med',r:4,w:.6,price:24600,stack:1,description:'木盒里排着玻璃载片，编号能与病理室图谱逐一对应。最末一格空着，盒盖上的「借出」已被划掉。'},
  life04: {name:'铁皮饼干盒',short:'饼干盒',mark:'BT',kind:'salvage',cat:'life',r:2,w:.7,price:2100,stack:1,description:'褪色的铁盒装着几卷针线，内壁全是针尖划过的痕迹。'},
  elec05: {name:'掌上电子游戏机',short:'掌机',mark:'HG',kind:'salvage',cat:'elec',r:4,w:.28,price:26250,stack:1,description:'单色液晶掌机，内置一款在涨潮前打捞货物的小游戏。按键已经松了，涨潮的提示音依然很响。'},
  ind01:  {name:'铜管', short:'铜管',mark:'CU',kind:'salvage',cat:'ind',r:1,w:3.4,price:1650,stack:1,description:'从旧管线上锯下来的长管。外壁已经氧化，切口内侧还看得出铜色。'},
  antiq02:{name:'黄铜怀表',short:'怀表',mark:'PW',kind:'salvage',cat:'collect',r:3,w:.2,price:7400,stack:1,description:'表盖内侧刻着两枚首字母。磨损最重的那一枚已经辨认不清。'},
  mil02:  {name:'制式军用水壶',short:'水壶',mark:'CT',kind:'salvage',cat:'mil',r:1,w:.45,price:950,stack:1,description:'橄榄绿漆下露出凹陷的铝壶身。壶盖仍由短绳系在壶颈上。'},
  intel06:{name:'潮位观测日志',short:'潮位',mark:'TL',kind:'salvage',cat:'intel',r:4,w:.6,price:23400,stack:1,description:'港口水文站的手记，夹着一截自动记录仪纸带。两份记录都写着同一天，曲线却对不上。'},
  occ14:  {name:'无声祈祷铃',short:'祈祷铃',mark:'PB',kind:'salvage',cat:'occult',r:5,w:.45,price:84000,stack:1,description:'守夜人用过的银质小铃。铃腹空着，内壁找不到安装铃舌的痕迹。'},
  odd02:  {name:'潮汐仪', short:'潮汐仪',mark:'TG',kind:'salvage',cat:'odd',r:5,w:.8,price:150000,stack:1,description:'黄铜刻度环围着一小片海。转动底座时，里面的海面依然保持水平，远处偶尔能看见灯塔。'},
  lux02:  {name:'金条', short:'金条',mark:'AU',kind:'salvage',cat:'collect',r:5,w:1,price:110000,stack:1,description:'一公斤金锭，成色钢印清楚。没有随附证书，商人会自行称重。'},

  /* ---------- 第二批收集品：补齐六档分布 ---------- */
  sewHead:  {name:'老式缝纫机头',short:'缝纫机',mark:'SM',kind:'salvage',cat:'life',r:4,w:2.8,price:32000,stack:1,description:'铸铁机头的手轮还能转，皮带早就断了。针板上卡着半截线头，颜色和机身一样旧。'},
  typewriter:{name:'便携式打字机',short:'打字机',mark:'TW',kind:'salvage',cat:'life',r:6,redTier:1,w:3.1,price:280000,stack:1,description:'提箱式的老打字机，滚筒上还卷着一张写到一半的纸。最后一行只敲了三个字母，之后是空的。'},
  valveBlock:{name:'液压控制阀组',short:'阀组',mark:'VB',kind:'salvage',cat:'ind',r:4,w:3.2,price:28000,stack:1,description:'从起重设备上拆下来的模块化阀体，几组黄铜接头分别连着不同的压力回路。其中两组的密封圈换过。'},
  gyro:     {name:'精密陀螺组件',short:'陀螺',mark:'GY',kind:'salvage',cat:'ind',r:5,w:2.1,price:125000,stack:1,description:'惯性导航设备的核心，高速转子和万向架都封在壳体里。用手轻轻一推，里面还能听见持续的嗡声。'},
  diffEngine:{name:'机械差分计算核心',short:'差分机',mark:'DE',kind:'salvage',cat:'ind',r:6,redTier:3,w:4.8,price:1280000,stack:1,description:'一台靠齿轮和摇柄运算的机械计算机，面板上留着上一次计算的刻度。转动手柄时，所有齿轮会同时咬合。'},
  vcr:      {name:'微型录像机',short:'录像机',mark:'VR',kind:'salvage',cat:'elec',r:3,w:1.3,price:12000,stack:1,description:'便携式录像设备，能用小录像带录制和回放。机身上贴着一张资产标签，边角写着「信号研究室」。'},
  datalogger:{name:'多通道数据记录器',short:'记录器',mark:'DL',kind:'salvage',cat:'elec',r:5,w:2.8,price:115000,stack:1,description:'同时读取多路传感器并写入磁介质的老式采集设备。校准单还夹在面板后面，最近一次检测在封锁前一周。'},
  signalAnalyzer:{name:'原型信号分析终端',short:'分析仪',mark:'SA',kind:'salvage',cat:'elec',r:6,redTier:3,w:4.6,price:1650000,stack:1,description:'一整柜的原型信号分析设备，屏幕上还留着一段没有结束的频谱。机柜背面用红漆写着「勿断电」。'},
  ecg:      {name:'便携式心电图机',short:'心电图',mark:'EC',kind:'salvage',cat:'med',r:3,w:2.4,price:13500,stack:1,description:'前端还卡着半截热敏纸，纸上印着一串突然中断的波形。提手位置磨得最厉害，看来经常被拎着跑。'},
  heartValve:{name:'人工心脏瓣膜',short:'瓣膜',mark:'HV',kind:'salvage',cat:'med',r:5,w:.15,price:95000,stack:1,description:'独立无菌包装，批号和植入方向标识都还清楚。两片黑色的瓣叶在保护壳里闭合，薄得像削过的指甲。'},
  heartSpecimen:{name:'透明人体心脏标本',short:'标本',mark:'HS',kind:'salvage',cat:'med',r:6,redTier:2,w:1.6,price:420000,stack:1,description:'固定在一只玻璃托盘里的心脏标本，血管被仔细分离并标注了编号。托盘边缘的封蜡完好，保存液早已挥发。'},
  signalLamp:{name:'制式信号灯',short:'信号灯',mark:'SL',kind:'salvage',cat:'mil',r:2,w:.7,price:4000,stack:1,description:'带遮光罩的手持信号灯，镜片还能转动。灯体上印着三短一长的旧编号，漆已经磨掉了一半。'},
  nvg:      {name:'单筒夜视仪',short:'夜视仪',mark:'NV',kind:'salvage',cat:'mil',r:4,w:1.1,price:45000,stack:1,description:'单筒微光夜视仪，目镜边缘有一圈被眼罩磨出的亮痕。装上电池后还能看见淡淡的绿色噪点。'},
  thermal:  {name:'热成像观察仪',short:'热成像',mark:'TH',kind:'salvage',cat:'mil',r:5,w:2.4,price:148000,stack:1,description:'早期便携式热成像设备，镜头比机身还沉。开机后画面只有几帧，但足够把还在发热的东西从背景里拎出来。'},
  cipherMachine:{name:'转轮密码机',short:'密码机',mark:'CM',kind:'salvage',cat:'mil',r:6,redTier:3,w:6.0,price:860000,stack:1,description:'一套完整的机械转轮密码机，转轮顺序被重新排过。机箱内侧贴着一张手写的密钥表，最后一组没有填完。'},
  surveyReport:{name:'异常区域勘测报告',short:'勘测',mark:'SR',kind:'salvage',cat:'intel',r:5,w:.7,price:88000,stack:1,description:'联合勘测小组的装订报告，地形测量、环境取样和仪器校准记录都在。附录里有一页被整页涂黑。'},
  preLockLog:{name:'封锁前原始观测记录',short:'观测',mark:'PL',kind:'salvage',cat:'intel',r:6,redTier:2,w:.45,price:680000,stack:1,description:'封锁前最后一班的值班手记，夹着一截自动记录仪纸带。两份记录都写到同一时刻，曲线却对不上。'},
  mask:     {name:'彩绘陶瓷面具',short:'面具',mark:'MS',kind:'salvage',cat:'collect',r:4,w:.4,price:26000,stack:1,description:'一张烧制得很薄的彩绘面具，眼窝和颧骨都做了起伏。颜料已经开裂，但图案仍能看出是某种仪式的队列。'},
  musicBox: {name:'珐琅音乐盒',short:'音乐盒',mark:'MB',kind:'salvage',cat:'collect',r:6,redTier:2,w:.8,price:560000,stack:1,description:'一只采用掐丝珐琅工艺制作的机械音乐盒，盒盖饰有深蓝色花卉纹样，边缘镶嵌鎏金铜饰。内部的黄铜音筒与音梳保存完好，至今仍能演奏出清脆悦耳的旋律。'},
  waxSeal:  {name:'密仪蜡印',short:'蜡印',mark:'WS',kind:'salvage',cat:'occult',r:3,w:.18,price:9500,stack:1,description:'印面由一整块黑色硬石雕成，刻着三组彼此嵌套的几何图形。手柄边缘磨圆了，印面的尖角却几乎没有损伤。'},
  scryingMirror:{name:'黑曜石卜镜',short:'卜镜',mark:'SC',kind:'salvage',cat:'occult',r:4,w:.7,price:38000,stack:1,description:'整块黑曜石磨成的圆镜，背面嵌在银支架里。它不追求清晰，照出来的人总比实际暗一档。'},
  codex:    {name:'第零页圣典',short:'圣典',mark:'FC',kind:'salvage',cat:'occult',r:6,redTier:3,w:.65,price:1880000,stack:1,description:'一部没有编号的厚书，扉页被整张撕掉，剩下的页面从「第一页」开始。书脊内侧还能看见被刮掉的藏书印。'},
  hourglass:{name:'逆流沙漏',short:'沙漏',mark:'RH',kind:'salvage',cat:'odd',r:6,redTier:4,w:.3,price:2600000,stack:1,description:'木框里的沙漏，沙却始终往上走。倒过来放，它只是停一会儿，然后继续往同一头堆。'},
  /* 隐藏彩蛋：不走常规掉落池，只在异常容器与回响核心里占一个极小的权重。 */
  odd15:    {name:'颂乐玩偶',short:'玩偶',mark:'OD',kind:'salvage',cat:'odd',r:6,redTier:5,w:.35,price:3333333,stack:1,
    description:'按下背后的开关，它会把那个姿势重演一遍：双臂垂落，肩部松垮，重心以放弃的方式向后沉，0.7 秒后停住，然后说「全——都不会弹——」。\n\n声学组的批注是：说话者对自己的结论没有一丝怀疑。这才是最令人不安的部分。'},
  microscope:{name:'黄铜显微镜',short:'显微镜',mark:'MC',kind:'salvage',cat:'collect',r:6,redTier:1,w:3.4,price:340000,stack:1,description:'黄铜筒身的立式显微镜，调焦齿条还能咬合。载物台上用蜡笔圈过一处，旁边写着「第 4 号，重复三次」。'},
  ballscrew:{name:'精密滚珠丝杠',short:'丝杠',mark:'BS',kind:'salvage',cat:'ind',r:6,redTier:1,w:5.2,price:280000,stack:1,description:'机床进给用的精密滚珠丝杠，螺纹段没有锈。两端支撑座还带着安装螺栓，翻转时螺母里能听见滚珠滚动。'},
  wireReel:{name:'钢丝录音卷',short:'录音卷',mark:'WR',kind:'salvage',cat:'intel',r:6,redTier:1,w:.9,price:300000,stack:1,description:'钢丝录音机的储线盘，钢丝缠得很满，摇起来仍然顺滑。盘缘贴着一张纸条：「值班室，02:10—02:47」。'},
  loot_bottled_water:{name:'瓶装水',short:'瓶装水',mark:'H2O',kind:'salvage',cat:'life',r:1,w:.52,price:650,stack:1,description:'标签褪了色，瓶盖的防拆环还在。饮用恢复 22 点体力。'},
  loot_ration_stock:{name:'耐储食品原料',short:'干粮料',mark:'DR',kind:'salvage',cat:'life',r:1,w:.28,price:1050,stack:1,description:'成袋的干粮原料，可带回生活区加工。'},
  hideout_ration:{name:'压缩口粮',short:'口粮',mark:'RC',kind:'salvage',cat:'life',r:2,w:.2,price:1950,stack:1,description:'生活区分装的便携口粮。食用恢复 38 点体力。'},
  loot_ceramic_fuse:{name:'陶瓷保险丝',short:'保险丝',mark:'FZ',kind:'salvage',cat:'elec',r:1,w:.09,price:950,stack:1,description:'用在旧式配电设备上，陶瓷管表面印着模糊的批号。'},
  loot_aa_battery_pair:{name:'五号电池组',short:'电池组',mark:'AA',kind:'salvage',cat:'elec',r:1,w:.05,price:750,stack:1,description:'用收缩膜包在一起的两节备用电池。'},
  loot_adhesive_roll:{name:'布基胶带',short:'布胶带',mark:'AT',kind:'salvage',cat:'ind',r:1,w:.16,price:850,stack:1,description:'灰色胶带，撕开时仍能看见编织底布。'},
  loot_contact_cleaner:{name:'电接点清洁剂',short:'清洁剂',mark:'CC',kind:'salvage',cat:'ind',r:2,w:.29,price:1650,stack:1,description:'维修台常备的喷罐，摇动时能听见里面还有少量液体。'},

  /* ---------- 基建补充材料：藏身处设施施工的常规消耗品 ---------- */
  mat_angle_steel:{name:'镀锌角钢',short:'角钢',mark:'AS',kind:'salvage',cat:'ind',r:1,w:2.4,price:1250,stack:1,
    description:'锯下来的 L 形型材，一面留着安装孔，切口还没磨。镀锌层在边角处起了白霜。'},
  mat_fasteners:{name:'盒装紧固件',short:'紧固件',mark:'FT',kind:'salvage',cat:'ind',r:1,w:.35,price:800,stack:1,
    description:'分格纸盒里混装着短螺栓、螺母和垫片，规格不完全统一，但都能拧上。盒盖内侧用铅笔标过数量。'},
  mat_canvas:{name:'粗帆布卷',short:'帆布',mark:'CV',kind:'salvage',cat:'life',r:1,w:.9,price:950,stack:1,
    description:'卡其色厚布卷，用两根短扎带捆着。布边没有锁，抽出来就会脱线。'},
  mat_medical_supplies:{name:'无菌耗材包',short:'耗材包',mark:'SU',kind:'salvage',cat:'med',r:1,w:.2,price:750,stack:1,
    description:'扁平的密封纸塑包，封口压得很实。批号印在背面，还能辨认出生产月份。'},
  mat_motor:{name:'小型工业电机',short:'电机',mark:'MT',kind:'salvage',cat:'elec',r:2,w:2.4,price:4300,stack:1,
    description:'带散热筋和安装底脚的旧电机，短轴上还卡着半片风叶。接线盒的盖子用两颗螺丝固定，摇起来里面有轻微的旷量。'},
  tool_repair_kit:{name:'维修工具组',short:'工具组',mark:'TK',kind:'salvage',cat:'ind',r:2,w:1.4,price:3600,stack:1,
    description:'便携工具袋拉开了一角，扳手、钳子和两把螺丝刀按长度插在布兜里。柄上的胶布换过，工具本身没有缺件。'},

  /* ---------- 异常饰品 ----------
     占一个饰品槽，只有装备时生效；耐久按局内时间磨损，归零销毁。 */
  charm_thief_hand:{name:'窃财之手',short:'窃财',mark:'CH',kind:'charm',cat:'occult',r:2,w:.15,price:16000,stack:1,
    description:'一只遇见财物就会自行伸指的干枯手掌，指节用细铜丝固定过。翻找东西时它比你先伸手，换弹时又总挡在弹匣井前面。'},
  charm_restless_heart:{name:'躁动之心',short:'躁心',mark:'RH',kind:'charm',cat:'occult',r:3,w:.35,price:48000,stack:1,
    description:'一颗始终在剧烈搏动的暗红心脏，隔着皮袋也能听见它的节拍。它让你跑得更快，也让你始终无法平静地停下来喘气。'},
  charm_craven_tail:{name:'怯懦者的尾巴',short:'怯尾',mark:'CT',kind:'charm',cat:'occult',r:3,w:.4,price:48000,stack:1,
    description:'一截仍会自己扭动的断尾，断口已经干硬。主人早就逃走了，逃跑的本能却留在这里，在血流过多的那一刻猛地抽紧。'},
  charm_borrowed_lung:{name:'借来的肺',short:'借肺',mark:'BL',kind:'charm',cat:'occult',r:3,w:.9,price:64000,stack:1,
    description:'玻璃罐里泡着一对干瘪的肺叶，罐口用蜡封住。掀开盖子深吸一口，你能借来一段比平时更长的气——代价是之后那阵窒息般的空。'},
  charm_burden_stone:{name:'驮罪石',short:'驮罪',mark:'BS',kind:'charm',cat:'occult',r:2,w:.65,price:12000,stack:1,
    description:'一块刻着负石人像的灰石。它替你承担肩上的重量，却把那份重量留在了脚下——走起来更稳，也更慢。'},
  charm_blood_leech:{name:'饥血蛭',short:'血蛭',mark:'LG',kind:'charm',cat:'occult',r:2,w:.30,price:10000,stack:1,
    description:'玻璃管里的水蛭永远喂不饱。它让伤口愈合得更快，但每次用药都要分给它一点。'},
  charm_sleepless_eye:{name:'不眠之眼',short:'眠眼',mark:'SE',kind:'charm',cat:'occult',r:5,w:.25,price:160000,stack:1,
    description:'一团布满眼球的暗红肉球。它不放过任何已经看见的身影，也从未学会闭眼。'},
  charm_scapegoat:{name:'替罪人偶',short:'替罪',mark:'SG',kind:'charm',cat:'occult',r:4,w:.35,price:64000,stack:1,
    description:'干草扎成的小人，胸口缠着红线和一小片撕下来的衣角。你把名字写在它背上，从此该折在你身上的骨头，会折在它身上。'},
  charm_molt:{name:'蜕壳',short:'蜕壳',mark:'ML',kind:'charm',cat:'occult',r:4,w:.18,price:48000,stack:1,
    description:'一具完整的浅琥珀色蝉蜕，背脊裂着一道缝。旧伤留在壳上，脱出来的身体仍少了那些已经流掉的血。'},
  charm_silent_tongue:{name:'缄默之舌',short:'缄舌',mark:'ST',kind:'charm',cat:'occult',r:4,w:.25,price:40000,stack:1,
    description:'一截被银线密密缝住的舌头，缝口以下还是湿的。它替你咽下所有喊不出的痛，而那些痛并不会因此消失，只是不再妨碍你的手。'},
  charm_glut_sac:{name:'无餍之囊',short:'无餍',mark:'GS',kind:'charm',cat:'occult',r:6,w:.65,price:480000,stack:1,
    description:'圆滚滚的紫色毛绒包，拉链是一张长满钝牙的嘴。它不在乎吃了多少，只在乎下一口是否更贵。吃下去的东西再也拿不出来。'},

  /* 涂装货单用于永久解锁。旧实体 ID 保留给存档迁移。 */
  skin_akm_zero_frequency:{name:'零度频率涂装 · AKM',short:'零度',mark:'冰蓝',kind:'skin',cat:'weapon',r:5,w:.35,price:200000,stack:1,skin:'zero-frequency',
    description:'冰蓝枪托和护木配深蓝灰机匣，石墨灰收边，亮青色漆标点缀。双段模块化护木、通用稳固枪托和通用轻量枪托有专门配色，其余兼容配件沿用冰蓝与石墨灰主题。'},
  skin_ar56_candy_riot:{name:'糖果暴动涂装 · M4A1',short:'糖暴',mark:'CR',kind:'skin',cat:'weapon',r:5,w:.35,price:160000,stack:1,skin:'candy-riot',
    description:'糖果粉、汽水蓝与炭黑涂鸦。机匣有棒棒糖和兔子图案，弹匣贴着软糖熊。M4A1 精良款，兼容配件各有独立图案，购买后永久解锁。'},
  skin_scar_violet_protocol:{name:'紫相协议涂装 · SCAR-L',short:'紫相',mark:'VP',kind:'skin',cat:'weapon',r:5,w:.35,price:160000,stack:1,skin:'violet-protocol',
    description:'Violet Protocol。石墨黑机匣切入暖灰白分区，深紫硬边斜纹延伸至枪托与弹匣。兼容枪托、前后握把、瞄具和枪口装置随枪着色。购买后永久解锁。'},
} satisfies Record<string, ItemDef>;

const seriesCatalog=Object.fromEntries(seriesSkinVariants.map(({item,weapon,series,skin})=>{
  const gun=baseCatalog[weapon];
  const {name,mark,pattern}=skinSeriesInfo[series];
  const def={name:`${name}涂装 · ${gun.name}`,short:gun.short,mark,
    kind:'skin',cat:'weapon',r:5,w:.35,price:40000,stack:1,skin,
    description:`${pattern}，按 ${gun.name} 的外壳分区布置。兼容配件随枪使用主题纯色。购买后永久解锁 ${gun.name} 的这款涂装。`,
  } satisfies ItemDef;
  return [item,def];
})) as Record<SeriesSkinItemId,ItemDef & {skin:SkinId}>;
const catalog={...baseCatalog,...seriesCatalog};

export type ItemId = keyof typeof catalog;
const footprints:Partial<Record<ItemId,readonly [number,number]>>={
  ...Object.fromEntries(throwableIds.map(id=>[id,throwables[id].size])),
  junkCase:[4,4],ammoCase:[2,2],documentBag:[2,1],secureAtom:[1,2],secureBrick:[2,2],
  director_receiver:[2,1],
  ...Object.fromEntries(armorIds.map(id=>[id,ballisticArmor[id].size])),
  magazine_test_01:[1,2],optic_test_02:[2,1],optic_prism:[2,1],optic_3x:[2,1],optic_mosin_3x:[2,1],optic_svd_35x:[2,1],optic_4x:[2,1],optic_6x:[3,1],
  muzzle_short_suppressor:[2,1],muzzle_enclosed_flash_hider:[2,1],
  shotgun_suppressor:[2,1],s12k_extended_magazine:[1,2],s12k_drum:[2,2],handguard_s12k_modular:[2,1],
  stock_test_01:[2,1],stock_test_02:[2,1],
  stock_reinforced:[2,1],stock_compact:[2,1],stock_heavy:[2,1],stock_race:[2,1],stock_hybrid:[2,1],
  handguard_ar56_modular:[2,1],handguard_g36c_modular:[2,1],handguard_akm_modular:[2,1],
  foregrip_test_01:[1,2],foregrip_test_02:[2,1],foregrip_skeleton:[2,1],
  foregrip_reinforced:[1,2],foregrip_compact:[1,1],foregrip_heavy:[1,2],foregrip_canted:[1,2],foregrip_ergonomic:[2,1],
  knitCap:[1,1],workCap:[1,1],headsetScout:[2,1],headsetQuiet:[2,1],
  rigLight:[2,2],rigStandard:[3,2],rigUtility:[3,3],packSmall:[2,2],packTactical:[3,2],packLegacy:[3,3],
  packPatrol:[2,2],packExpedition:[3,3],rigTactical:[3,2],
  k9:[1,2],ar56:[5,2],g36c:[4,2],akm:[5,2],sks:[5,2],scar:[5,2],mk47:[5,2],mp5:[4,2],uzi:[4,2],p12:[6,1],medkit:[1,2],medkit_blue:[1,2],medkit_purple:[1,2],
  aks74u:[4,2],ak12:[5,2],nl545gp:[5,2],fal:[6,2],scarh:[5,2],ak308:[6,2],aug:[4,2],hk416:[5,2],s12k:[5,2],
  mosin:[6,1],sv98:[6,2],svd:[6,2],
  med_surgery_kit:[2,1],med_trauma_kit:[2,2],
  elec01:[2,2],board:[3,1],elec02:[1,2],intel:[2,1],copper:[2,1],ind02:[2,1],
  ind03:[2,1],life03:[1,2],crystal:[1,2],core:[2,2],
  med06:[2,1],life04:[2,2],elec05:[1,2],ind01:[3,1],antiq02:[1,1],
  mil02:[1,2],intel06:[2,1],occ14:[1,2],odd02:[2,2],lux02:[1,1],
  sewHead:[2,2],typewriter:[2,2],valveBlock:[2,2],gyro:[2,2],diffEngine:[3,2],
  vcr:[2,2],datalogger:[2,2],signalAnalyzer:[2,3],ecg:[2,2],heartValve:[1,1],
  heartSpecimen:[1,2],signalLamp:[1,2],nvg:[2,1],thermal:[2,2],cipherMachine:[2,2],
  surveyReport:[2,1],preLockLog:[2,1],mask:[1,2],musicBox:[2,1],waxSeal:[1,1],
  scryingMirror:[1,1],codex:[1,2],hourglass:[1,2],
  microscope:[2,2],ballscrew:[3,1],wireReel:[2,2],odd15:[1,2],
  loot_bottled_water:[1,2],loot_contact_cleaner:[1,2],
  mat_angle_steel:[3,1],mat_fasteners:[1,1],mat_canvas:[2,1],
  mat_medical_supplies:[1,1],mat_motor:[2,2],tool_repair_kit:[2,1],
  charm_thief_hand:[1,1],charm_restless_heart:[1,1],charm_craven_tail:[1,1],charm_borrowed_lung:[1,2],
  charm_burden_stone:[1,1],charm_blood_leech:[1,1],charm_sleepless_eye:[1,1],
  charm_scapegoat:[1,1],charm_molt:[1,1],charm_silent_tongue:[1,1],charm_glut_sac:[2,2],
};
type GridItemDef=ItemDef & {id:ItemId;width:number;height:number;rotatable:boolean;maxStack:number;weight:number;icon:string};
export const items=Object.fromEntries((Object.keys(catalog) as ItemId[]).map(id=>{
  const item=catalog[id], [width,height]=footprints[id] ?? [1,1];
  const maxStack=item.kind==='ammo'?item.stack:1;
  return [id,{...item,id,width,height,rotatable:true,stack:maxStack,maxStack,weight:item.w,icon:item.mark}];
})) as Record<ItemId,GridItemDef>;
/* 六档：白 / 绿 / 蓝 / 紫 / 金 / 红。下标就是 r。 */
export const rarityNames = ['','寻常','良品','上乘','稀见','珍罕','孤品'] as const;
export const catNames: Record<Cat,string> = {
  weapon:'武器', ammo:'弹药', armor:'护甲', med:'医疗', elec:'电子',
  ind:'工业', mil:'军品', intel:'情报', life:'生活', collect:'收藏', occult:'神秘学', odd:'异常',container:'收纳',
};
export const slotNames: Record<Slot, string> = {primary:'主武器 1',primary2:'主武器 2',secondary:'副武器',armor:'护甲',helmet:'头盔',headset:'耳机',rig:'弹挂',backpack:'背包',charm:'异常饰品',secure:'安全箱'};
export const slots: Slot[] = ['helmet','headset','armor',...firearmSlots,'rig','backpack','charm','secure'];

/* 异常饰品：满耐久 100，不可修复，归零销毁。
   持续型按局内时间磨损：5 点/分钟，满耐久 20 分钟——待得越久、用得分越狠，
   5 分钟超市局只磨四分之一，15 分钟主力局磨掉四分之三，成本跟着局时走。
   触发型与主动型按次扣，数值写在各件的规则里（见 charms.ts）。 */
export const charmMaxDurability=100;
export const charmDrainPerMinute=5;

/* 003 窃财之手：搜索更快、换弹更慢。 */
export const charmSearchScale=.8;
export const charmReloadScale=1.2;

/* 001 躁动之心：跑得快、耗得省，但停下来回得慢。 */
export const charmHeartSprintSpeed=1.05;
export const charmHeartSprintDrain=.9;
export const charmHeartRegen=.85;

/* 007 怯懦者的尾巴：血量跌破三成时猛回一口体力，之后十秒喘不上气。
   每次触发扣 50，满耐久 2 次，和持续型的 2 局口径对齐。 */
export const charmTailCost=50;
export const charmTailCooldown=90;
export const charmTailRegen=40;
export const charmTailLock=10;
export const charmTailThreshold=.3;

/* 008 借来的肺：八秒冲刺不耗体力，结束那一刻体力清零。
   每次释放扣 12，一局里能用上几回，属于按次计价的主动型。 */
export const charmLungCost=12;
export const charmLungCooldown=60;
export const charmLungSeconds=8;

/* 004 驮罪石：负重上限 +15%，移动速度 -5%。持续型，5 点/分钟。 */
export const charmBurdenLoad=1.15;
export const charmBurdenSpeed=.95;

/* 005 饥血蛭：有效治疗量 +20%，每次治疗扣 12 耐久（按次计价的触发型）。 */
export const charmLeechHeal=1.20;
export const charmLeechWear=12;

/* 006 不眠之眼：看见的敌人自动建立轮廓标记，离开视野后保留 2 秒。
   同时标记 N 名敌人时每秒扣 0.1 × 2^(N−1) 点，0 个不耗。
   看见 = 距离在 55 米内、落在约 ±30° 视野角、且没有遮挡。 */
export const charmEyeWearBase=.1;
export const charmEyeKeep=2;
export const charmEyeSight=55;
export const charmEyeHalfArc=.52;

/* 009 替罪人偶：自动挡下一次即将施加的骨折，原始伤害与已有骨折不受影响。
   没拦到骨折不扣耐久，所以按次计价即可；CD 只防同一次爆炸伤害连吃两发。 */
export const charmScapegoatCost=20;
export const charmScapegoatCooldown=60;

/* 010 蜕壳：主动清空当前所有流血，不回血、不解除骨折。无流血不释放、不扣耐久。
   25 点/次，满耐久 4 次，按每局 1.5 次流血折算约 2.7 局。 */
export const charmMoltCost=25;
export const charmMoltCooldown=45;

/* 012 缄默之舌：受到重伤时压住操控惩罚 60 秒（开镜、换弹、体力恢复回到常值），
   生命上限 -20% 照旧。20 点/次，CD 90 秒，满耐久 5 次。 */
export const charmTongueCost=20;
export const charmTongueCooldown=90;
export const charmTongueSeconds=60;

/* 002 无餍之囊：四个独立吞入槽。首件需 >= 1200 CR（回收价），此后每件必须严格高于上一件。
   每个行动终局扣 10 点耐久，满耐久 10 局；红装不走 2~3 局口径，内容随撤离归仓。 */
export const charmSacSlots=4;
export const charmSacMinValue=1200;
export const charmSacWear=10;

type Weapon = {
  caliber: CaliberId; ammo: AmmoId; damage: number; interval: number; capacity: number; reload: number;
  recoil: number; spread: number; range: number; pellets: number; automatic: boolean;
  horizontalRecoil?:number; spreadGrowth?:number; ergonomics?:number;
  /* 单发装填：每次换弹只压一发，装完自动接着压下一发（R870 的弹药逐发上膛）。
     中断条件与「开火即取消」由 combat.ts 统一处理。 */
  singleLoad?:boolean;
  cycle?:{kind:'pump'|'bolt';duration:number};
  /* 完成开镜后的连射散布倍率，多弹丸在完全稳定时也保留这个基础比例。 */
  adsPrecision: number;
};

const firearmHandling:Record<WeaponId,Omit<Weapon,'ammo'|'damage'|'pellets'>> = {
  k9: {caliber:'9x19', interval:.23, capacity:12, reload:1.25, recoil:.026, spread:.010, range:30, automatic:false, adsPrecision:.24},
  ar56: {caliber:'556x45', interval:60/800, capacity:24, reload:1.65, recoil:.015, horizontalRecoil:.014,
    spread:.010, range:53, automatic:true, adsPrecision:.24},
  g36c: {caliber:'556x45', interval:60/750, capacity:30, reload:1.65*(2.5/2.4),
    recoil:.017, horizontalRecoil:.015, spread:.011, range:53,
    automatic:true, adsPrecision:.24},
  aug: {caliber:'556x45', interval:60/700, capacity:30, reload:1.85, recoil:.0115, horizontalRecoil:.0105,
    spread:.0096, spreadGrowth:.94, range:54, automatic:true, adsPrecision:.23, ergonomics:99},
  hk416: {caliber:'556x45', interval:60/850, capacity:30, reload:1.70, recoil:.018, horizontalRecoil:.016,
    spread:.0089, spreadGrowth:.89, range:55, automatic:true, adsPrecision:.225, ergonomics:104},
  // TidalLine gameplay ratios vs. M4A1, mapped onto the local rifle scale.
  akm: {caliber:'762x39', interval:.14, capacity:30, reload:1.86, recoil:.02025, horizontalRecoil:.018,
    spread:.011, spreadGrowth:1.133, range:53, automatic:true, adsPrecision:.24},
  aks74u: {caliber:'545x39', interval:.120, capacity:30, reload:1.80, recoil:.0175, horizontalRecoil:.0165,
    spread:.0125, spreadGrowth:1.10, range:43, automatic:true, adsPrecision:.28},
  ak12: {caliber:'545x39', interval:.110, capacity:30, reload:1.73, recoil:.013, horizontalRecoil:.011,
    spread:.0094, spreadGrowth:.95, range:54, automatic:true, adsPrecision:.235},
  nl545gp: {caliber:'545x39', interval:.105, capacity:30, reload:1.67, recoil:.0118, horizontalRecoil:.010,
    spread:.0086, spreadGrowth:.87, range:55, automatic:true, adsPrecision:.225},
  // TidalLine MP5 cadence, capacity and handling coefficients on the local 3D scale.
  mp5: {caliber:'9x19', interval:60/800, capacity:30, reload:1.58, recoil:.006885, horizontalRecoil:.005168,
    spread:.00926, spreadGrowth:.8, range:34, automatic:true, adsPrecision:.336},
  /* 低端连发：射速取真枪 600 发/分，但冲压件 + 自由枪机让散布、后坐和瞄具精度
     全面劣于 MP5；25 发弹匣、短枪管，只在室内贴身距离有优势。 */
  uzi: {caliber:'9x19', interval:60/600, capacity:25, reload:1.72, recoil:.0095, horizontalRecoil:.0075,
    spread:.011, spreadGrowth:1, range:30, automatic:true, adsPrecision:.40},
  p12: {caliber:'12x70', interval:.86, capacity:5, reload:.56, recoil:.062, spread:.061, range:21, automatic:false,
    adsPrecision:.62, singleLoad:true,cycle:{kind:'pump',duration:.77}},
  s12k: {caliber:'12x70', interval:.34, capacity:5, reload:1.94, recoil:.054, horizontalRecoil:.041,
    spread:.062, range:21, automatic:false, adsPrecision:.62, ergonomics:89},
  /* 廉价半自动：口径与 AKM 相同，所以单发伤害一致；代价是 10 发固定弹仓、
     逐发装填（reload 是「压一发」的耗时，不是整次换弹）和更慢的射速。
     长枪管给到比 AKM 更远的射程与更小的横向后坐，但半自动没有火力压制力。 */
  sks: {caliber:'762x39', interval:.24, capacity:10, reload:.46, recoil:.0185,
    horizontalRecoil:.015, spread:.010, spreadGrowth:1.08, range:55,
    automatic:false, adsPrecision:.24, singleLoad:true},
  scar: {caliber:'556x45', interval:60/650, capacity:30, reload:1.75, recoil:.013,
    horizontalRecoil:.012, spread:.0095, spreadGrowth:.95, range:56,
    automatic:true, adsPrecision:.225},
  fal: {caliber:'762x51', interval:.150, capacity:20, reload:2.12, recoil:.032, horizontalRecoil:.026,
    spread:.012, spreadGrowth:1.25, range:61, automatic:true, adsPrecision:.27, ergonomics:78},
  scarh: {caliber:'762x51', interval:.142, capacity:20, reload:1.99, recoil:.027, horizontalRecoil:.021,
    spread:.0105, spreadGrowth:1.12, range:63, automatic:true, adsPrecision:.24, ergonomics:87},
  ak308: {caliber:'762x51', interval:.134, capacity:20, reload:1.92, recoil:.024, horizontalRecoil:.019,
    spread:.0097, spreadGrowth:1.05, range:65, automatic:true, adsPrecision:.23, ergonomics:91},
  mosin: {caliber:'762x54r',interval:1.30,capacity:5,reload:.60,recoil:.048,horizontalRecoil:.027,
    spread:.0075,range:76,automatic:false,adsPrecision:.21,ergonomics:84,singleLoad:true,cycle:{kind:'bolt',duration:1.12}},
  sv98: {caliber:'762x54r',interval:1.10,capacity:10,reload:2.35,recoil:.036,horizontalRecoil:.022,
    spread:.0058,range:91,automatic:false,adsPrecision:.17,ergonomics:91,cycle:{kind:'bolt',duration:.95}},
  svd: {caliber:'762x54r',interval:.42,capacity:10,reload:2.55,recoil:.045,horizontalRecoil:.029,
    spread:.0086,spreadGrowth:1.19,range:82,automatic:false,adsPrecision:.245,ergonomics:86},
  /* 高端 7.62：以 AKM 为基准，机匣与护木换成 AR 平台后后坐、散布、机瞄都更好，
     射速提到 545 发/分；伤害与 AKM 同级，靠操控性换价格。 */
  mk47: {caliber:'762x39', interval:60/545, capacity:30, reload:1.80, recoil:.0165,
    horizontalRecoil:.0145, spread:.0098, spreadGrowth:1, range:54,
    automatic:true, adsPrecision:.235},
};

export const weapons=Object.fromEntries(Object.entries(firearmHandling).map(([id,gun])=>[
  id,{...gun,ammo:defaultAmmo[gun.caliber],damage:ammunition[defaultAmmo[gun.caliber]].damage,pellets:ammunition[defaultAmmo[gun.caliber]].projectileCount},
])) as Record<WeaponId,Weapon>;

export const armor: Record<ArmorId, {protection:number; durability:number}> = {
  vest:{protection:.35, durability:ballisticArmor.vest.max}, plate:{protection:.56, durability:ballisticArmor.plate.max},
};

export const provisionsStamina={loot_bottled_water:22,hideout_ration:38} as const;
export const isProvision=(id:ItemId):id is keyof typeof provisionsStamina=>Object.hasOwn(provisionsStamina,id);

export type MerchantId = 'mara'|'edgar'|'lin'|'viktor'|'elena';
export type MerchantOffer = [id:ItemId,qty:number,unitPrice?:number];
type Vendor = {id:MerchantId;name:string;english:string;call:string;portrait:string;summary:string;quote:string;offers:MerchantOffer[]};
export const merchantOfferUnitPrice=([id,,price]:MerchantOffer)=>price??items[id].price;
export const merchantResalePrices:Partial<Record<ItemId,number>>={medkit_blue:7_650,ammo_556_m856a1:202};

const ammoOffers:[AmmoId,number][]=ammoIds.filter(id=>ammunition[id].tier<=4&&
  ammunition[id].caliber!=='762x51'&&ammunition[id].caliber!=='762x54r').map(id=>{
  const {caliber,tier}=ammunition[id];
  if (tier>=3) return [id,10];
  return [id,caliber==='12x70'?(tier===1?6:4):(tier===1?15:10)];
});
const heavyRifleOffers:[AmmoId,number][]=[
  ['ammo_76251_t2',20],['ammo_76251_t3',10],['ammo_76251_t4',10],['ammo_76251_t5',5],
  ['ammo_76254_t2',10],['ammo_76254_t3',5],['ammo_76254_t4',5],['ammo_76254_t5',2],
];
const limitedArmor=armorIds.filter(id=>ballisticArmor[id].slot==='armor'&&ballisticArmor[id].level===4);
const armorOffers:[BallisticArmorId,number][]=armorIds.filter(id=>ballisticArmor[id].level<=3&&id!=='helmet_highcut'||limitedArmor.includes(id))
  .map(id=>[id,1]);

type RestockConfig={interval:number;limits:Partial<Record<ItemId,number>>};
export const merchantRestock:Partial<Record<MerchantId,RestockConfig>>={
  mara:{interval:20*60,limits:{...Object.fromEntries(limitedArmor.map(id=>[id,1])),medkit_blue:3}},
  edgar:{interval:20*60,limits:{ak12:2,nl545gp:1,fal:2,scarh:1,ak308:1,aug:2,hk416:1,s12k:2,s12k_drum:1,
    shotgun_tactical_muzzle:1,shotgun_suppressor:1,mosin:2,sv98:1,svd:1,
    ammo_76254_t2:60,ammo_76254_t3:30,ammo_76254_t4:10,ammo_76254_t5:4,
    ammo_76251_t2:120,ammo_76251_t3:70,ammo_76251_t4:30,ammo_76251_t5:10,...Object.fromEntries(ammoOffers.flatMap(([id])=>{
    const tier=ammunition[id].tier;
    return tier>=3 ? [[id,tier===3 ? 60 : 30]] : [];
  }))}},
  lin:{interval:20*60,limits:{medkit_blue:1}},
  viktor:{interval:20*60,limits:{ammo_556_m856a1:120}},
  /* 收藏家一次只出手一件异常遗物：饰品约两局报废，二十分钟补一件刚好供得上消耗，
     又不会变成随手可囤的常备货。 */
  elena:{interval:20*60,limits:{charm_thief_hand:1,charm_restless_heart:1,charm_craven_tail:1,charm_borrowed_lung:1,
    charm_burden_stone:1,charm_blood_leech:1,charm_sleepless_eye:1,
    charm_scapegoat:1,charm_molt:1,charm_silent_tongue:1,charm_glut_sac:1}},
};

export const vendors:Vendor[] = [
  {id:'mara',name:'玛拉·维恩',english:'MARA VANE',call:'护甲商人',portrait:'merchant_armor',
    summary:'护甲、随身装备与出击补给。',quote:'我卖的是防护装备，不是活命的保证。想平安回来，光肯花钱可不够。',
    offers:[...armorOffers,['headsetScout',1],['headsetQuiet',1],['rigLight',1],['rigStandard',1],['rigUtility',1],['rigTactical',1],
      ['packSmall',1],['packTactical',1],['packLegacy',1],['packPatrol',1],['packExpedition',1],[secureCaseUpgrade.id,1],
      ['k9',1],['uzi',1],['throwable_flash',1],['throwable_smoke',1],['bandage',1],['medkit',1],['medkit_blue',1,10_200]]},
  {id:'edgar',name:'埃德加·洛克',english:'EDGAR LOCKE',call:'军火商',portrait:'merchant_guns',
    summary:'枪械、弹药、投掷物和枪械配件。',quote:'枪不会背叛你。至于卖枪的人……那得看你出多少钱。',
    offers:[...throwableIds.map((id):[ItemId,number]=>[id,1]),['k9',1],['ar56',1],['g36c',1],['akm',1],['sks',1],['mp5',1],['uzi',1],['scar',1],['mk47',1],['p12',1],
      ['aks74u',1],['ak12',1],['nl545gp',1],['fal',1],['scarh',1],['ak308',1],['aug',1],['hk416',1],['ammoCase',1],
      ...ammoOffers,...heavyRifleOffers,['optic_test_01',1],['optic_test_02',1],
      ['optic_micro',1],['optic_tube',1],['optic_prism',1],['optic_3x',1],['optic_mosin_3x',1],['optic_svd_35x',1],['optic_4x',1],['optic_6x',1],
      ['muzzle_test_01',1],['muzzle_test_02',1],['muzzle_dual_chamber',1],['muzzle_square_compensator',1],['muzzle_trident',1],['muzzle_short_suppressor',1],
      ['muzzle_heavy_brake',1],['muzzle_enclosed_flash_hider',1],['muzzle_hybrid_suppressor',1],
      ['s12k',1],['mosin',1],['sv98',1],['svd',1],['shotgun_choke',1],['shotgun_precision_choke',1],['shotgun_heavy_brake',1],['shotgun_tactical_muzzle',1],
      ['shotgun_suppressor',1],['s12k_extended_magazine',1],['s12k_drum',1],['handguard_s12k_modular',1],
      ['magazine_test_01',1],['magazine_test_02',1],['stock_test_01',1],['stock_test_02',1],['stock_reinforced',1],['stock_compact',1],
      ['stock_heavy',1],['stock_race',1],['stock_hybrid',1],['handguard_ar56_modular',1],['handguard_g36c_modular',1],['handguard_akm_modular',1],
      ['foregrip_test_01',1],['foregrip_test_02',1],['foregrip_skeleton',1],['foregrip_reinforced',1],['foregrip_compact',1],
      ['foregrip_heavy',1],['foregrip_canted',1],['foregrip_ergonomic',1],
      ['reargrip_polymer',1],['reargrip_light',1],['reargrip_textured',1],['reargrip_palm_rest',1],['tool_repair_kit',1]]},
  {id:'lin',name:'林岑',english:'LIN CEN',call:'医生',portrait:'merchant_doctor',
    summary:'急救药品、手术用品与轻型防护。',quote:'我见过太多人死于本可以治好的伤。至于那些治不好的……我还在想办法。',
    offers:[['bandage',1],['medkit',1],['medkit_blue',1],['medkit_purple',1],['med02',1],['loot_bottled_water',1],['armor_civilian',1],
      ...(Object.keys(injuryMedicines) as InjuryMedicineId[]).map((id):[ItemId,number]=>[id,1])]},
  {id:'viktor',name:'维克托·萨伦',english:'VIKTOR SAREN',call:'贸易商',portrait:'merchant_viktor',
    summary:'连锁超商经营者，喜欢亲自招待顾客，供应日用杂货并回收各类仓库物资。',quote:'哈哈！没有卖不出去的东西，只有没找对的买家！来来来，看看今天有什么好货！',
    offers:[['junkCase',1],['documentBag',1],['loot_bottled_water',1],['loot_aa_battery_pair',1],['loot_adhesive_roll',1],['life04',1],['relay',1],['copper',1],
      ['marketStockKey',1],['managerCollectionKey',1],['packSmall',1],['sks',1],['aks74u',1],['bandage',1],['tool_repair_kit',1],['ammo_556_m856a1',10,270]]},
  {id:'elena',name:'伊莲娜·莫罗',english:'ELENA MOREAU',call:'收藏家 · 私人事务所',portrait:'merchant_elena',
    summary:'研究历史、古董与神秘学的私人收藏家，接收收藏品、情报与异常遗物。',
    quote:'每个人都有想找回的东西。若您愿意相信我，我们或许可以帮上一点忙。',
    offers:[['charm_thief_hand',1],['charm_restless_heart',1],['charm_craven_tail',1],['charm_borrowed_lung',1],
      ['charm_burden_stone',1],['charm_blood_leech',1],['charm_sleepless_eye',1],
      ['charm_scapegoat',1],['charm_molt',1],['charm_silent_tongue',1],['charm_glut_sac',1],
      ...seriesSkinVariants.map(({item}):MerchantOffer=>[item,1]),
      ['skin_akm_zero_frequency',1],['skin_scar_violet_protocol',1],['skin_ar56_candy_riot',1]]},
];

export function merchantBuys(id:MerchantId,item:ItemId) {
  if (isSecureCase(item)) return false;
  const {kind,cat}=items[item];
  switch (id) {
    case 'mara':return kind==='armor'||kind==='helmet'||kind==='headset'||kind==='rig'||kind==='backpack';
    case 'edgar':return kind==='weapon'||kind==='ammo'||kind==='attachment'||kind==='throwable'||item==='ammoCase';
    case 'lin':return kind==='medical'||cat==='med';
    case 'elena':return cat==='collect'||cat==='intel'||cat==='occult'||cat==='odd';
    case 'viktor':return true;
  }
}

export type LootKind = 'tool' | 'file' | 'supply' | 'medical' | 'sealed' | 'corpse' | 'anomaly' | 'echo_core' | 'drop'
  | 'trash' | 'duffel' | 'weapon' | 'gear' | 'vault' | 'drawer' | 'storageBox' | 'electronicsCabinet'
  | 'wallFirstAid' | 'ammoBox' | 'smallSafe' | 'workwear' | 'safeElectronic' | 'sealedCrate' | 'vaultPrivate';
/* 容器等级的中文名，交互提示里直接写出来，玩家一眼知道这是哪一档 */
export const lootNames:Record<LootKind,string> = {
  tool:'工具', file:'档案', supply:'补给', medical:'医疗', sealed:'密封', corpse:'遗物', anomaly:'异常', echo_core:'残响核心', drop:'遗落',
  trash:'垃圾', duffel:'行李', weapon:'武器', gear:'装备', vault:'保险',
  drawer:'抽屉', storageBox:'储物箱', electronicsCabinet:'电子设备柜', wallFirstAid:'壁挂急救柜',
  ammoBox:'弹药箱', smallSafe:'小保险箱', workwear:'员工衣服',
  safeElectronic:'电子保', sealedCrate:'机密封', vaultPrivate:'私柜',
};
type Roll = [id:ItemId, weight:number, min?:number, max?:number];
export const armorLootPool:Roll[]=armorIds.map(id=>[id,[0,165,105,50,17,0,0][ballisticArmor[id].level]]);

// Ammunition uses its own tier weights and stack sizes, independent of collectible rarity pools.
export const ammoLootPool:Roll[]=ammoIds.map(id=>{
  const {caliber,tier}=ammunition[id];
  if (caliber==='762x51') return [id,[0,0,34,16,6,1][tier],[0,0,5,4,3,2][tier],[0,0,10,8,6,4][tier]];
  if (caliber==='762x54r') return [id,[0,0,55,18,5,1][tier],[0,0,5,3,2,1][tier],[0,0,10,6,4,2][tier]];
  const weight=[0,100,55,24,10,4][tier];
  const quantities=caliber==='12x70'?[[0,0],[3,6],[2,5],[2,4]]:[[0,0],[8,16],[6,12],[5,10],[4,8],[3,6]];
  const [min,max]=quantities[tier];
  return [id,weight,min,max];
});

/* 掉落按「地点讲故事」排：工具间是电子与机械，档案柜是情报，
   医疗柜是药和片子，密封柜才是值钱货。
   生活类只做低价值填充，保证搜完一屋子不会全是钱。

   权重统一放大到千分制（原值 ×10）：红色物品因此能用个位数权重表达
   0.4%~1.1% 的单抽概率，不必写小数，也方便以后按容器微调。
   红件只出现在「高价值目标」定位的容器里（保险箱 / 密封柜 / 异常样本箱 /
   医疗箱 / 武器箱）；垃圾桶这类容器仍保留极低权重的贵重品，但不进红档。 */
export const lootTables: Record<Exclude<LootKind,'drop'>, {count:[number,number]; pool:Roll[]}> = {
  drawer:{count:[1,2],pool:[
    ['life02',150],['life01',100],['life04',95],['tape',90],['life08',75],
    ['loot_aa_battery_pair',55],['elec03',40],['intel',25],
  ]},
  storageBox:{count:[1,3],pool:[
    ['life06',150],['life01',95],['loot_bottled_water',100],['loot_adhesive_roll',105],
    ['copper',95],['loot_ceramic_fuse',80],['loot_contact_cleaner',70],['ind01',55],['ind03',25],
    ['mat_fasteners',90],['mat_canvas',75],['tool_repair_kit',45],['loot_ration_stock',65],
  ]},
  electronicsCabinet:{count:[2,3],pool:[
    ['board',180],['relay',155],['elec01',120],['elec03',100],['elec05',65],['elec02',55],
    ['loot_ceramic_fuse',65],['datalogger',20],['vcr',15],['signalAnalyzer',2],
    ['mat_motor',70],
  ]},
  wallFirstAid:{count:[1,2],pool:[['bandage',320,1,3],['medkit',105],['med_bandage',170],['med_splint',85],['med_painkillers',75]]},
  ammoBox:{count:[1,2],pool:ammoLootPool},
  smallSafe:{count:[1,2],pool:[
    ['lux02',110],['antiq02',100],['art03',80],['life33',60],['intel',90],['intel06',45],
    ['surveyReport',24],['preLockLog',2],['musicBox',2],
  ]},
  workwear:{count:[1,1],pool:[
    ['life01',160],['life02',145],['life06',110],['loot_aa_battery_pair',75],
    ['knitCap',14],['workCap',18],
  ]},
  tool:{count:[2,3], pool:[
    ['relay',300],['copper',240],['elec01',100],['elec03',120],['ind02',100],
    ['life01',120],['life06',80],['ammo_919_rip',180,8,16],['bandage',80],
    ['ind01',130],['life04',90],['ind03',60],['valveBlock',50],['gyro',12],
    ['loot_ceramic_fuse',75],['loot_adhesive_roll',70],['loot_contact_cleaner',55],
    ['mat_angle_steel',90],['mat_fasteners',110],['tool_repair_kit',100],
  ]},
  file:{count:[1,3], pool:[
    ['tape',260],['intel',110],['board',160],['life02',200],['art03',90],
    ['med03',100],['life08',80],['bandage',70],
    ['life04',100],['antiq02',70],['intel06',50],
    ['vcr',40],['surveyReport',25],['mask',30],['sewHead',20],
  ]},
  supply:{count:[2,4], pool:[
    ['ammo_556_m193',280,12,24],['ammo_76239_hp',240,10,24],['ammo_919_rip',260,12,22],['ammo_1270_00buck',240,5,10],['k9',40],
    ['vest',70],['plate',30],['medkit',80],['med02',100],['life06',80],
    ['mil02',140],['signalLamp',60],
    ['loot_bottled_water',90],
  ]},
  medical:{count:[2,3], pool:[
    ['bandage',400,1,2],['medkit',240],['medkit_blue',80],['medkit_purple',24],['med02',160],['med03',120],['vest',60],['life08',80],
    ['med06',70],['ecg',60],['heartValve',15],['heartSpecimen',5],
    ['med_bandage',155],['med_tourniquet',85],['med_splint',120],['med_polymer_splint',45],['med_surgery_kit',50],
    ['med_trauma_kit',12],['med_painkillers',90],['med_combat_analgesic',20],
    ['mat_medical_supplies',110],
  ]},
  sealed:{count:[2,3], pool:[
    ['intel',300],['board',200],['tape',100],['crystal',130],['core',40],
    ['elec02',80],['mil06',70],['life03',50],['plate',50],['life33',30],
    ['elec05',70],['intel06',80],['occ14',40],['lux02',30],['odd02',10],
    ['vcr',40],['gyro',30],['surveyReport',30],['waxSeal',40],['datalogger',15],
    ['signalAnalyzer',2],['diffEngine',2],['preLockLog',2],
    ['microscope',1],['ballscrew',3],['wireReel',3],
  ]},
  corpse:{count:[2,3], pool:[
    ['ammo_919_rip',220,5,15],['ammo_556_m193',170,6,15],['ammo_1270_00buck',120,3,7],['bandage',200],['vest',80],
    ['k9',50],['ar56',40],['tape',80],['life11',60],['signalLamp',30],
  ]},
  anomaly:{count:[1,2], pool:[
    ['tape',240],['relay',240],['board',200],['crystal',110],['intel',80],['life11',70],
    ['occ14',40],['odd02',10],['waxSeal',80],['scryingMirror',40],
    ['codex',6],['hourglass',4],['odd15',1.2],
  ]},
  echo_core:{count:[1,2], pool:[['waxSeal',260],['crystal',135],['occ14',32],['scryingMirror',16],
    ['core',4],['odd02',3],['codex',.6],['hourglass',.22],['odd15',.3]]},
  /* 垃圾桶：全是别人不要的东西，但翻到底偶尔能捡到被误丢的贵重品。
     高价值项的权重压到个位数，让「翻垃圾」有惊喜、但不足以变成稳定收入。 */
  trash:{count:[1,2], pool:[
    ['life02',160],['life01',140],['life06',140],['life04',120],['bandage',120,1,2],
    ['ammo_919_rip',100,4,12],['elec03',80],['copper',60],['antiq02',50],['life11',30],
    ['elec02',10],['lux02',10],
  ]},
  /* 旅行包：撤离时来不及带走的生活用品与私人物品，软质容器。
     没有大件，靠医疗与收藏品撑住「值得翻」的理由。 */
  duffel:{count:[2,2], pool:[
    ['life01',140],['life06',120],['life02',100],['bandage',180,1,2],['med02',90],['med03',60],
    ['life08',100],['life04',90],['antiq02',80],['elec05',30],['art03',30],['life33',10],
    ['sewHead',10],
    ['loot_bottled_water',85],['loot_aa_battery_pair',75],['mat_canvas',120],
  ]},
  /* 武器箱：完整武器、弹药和少量专用装备，和以消耗品为主的「补给箱」分工。 */
  weapon:{count:[1,2], pool:[
    ['k9',300],['p12',180],['ar56',100],['akm',130],['g36c',95],['sks',240],['ammo_919_rip',120,12,30],['ammo_556_m193',100,12,30],['ammo_76239_hp',100,12,30],['ammo_1270_00buck',80,4,8],
    ['mp5',145],
    ['uzi',250],
    ['scar',14],
    ['aug',38],['hk416',11],['s12k',75],
    ['mk47',18],
    ['aks74u',135],['ak12',45],['nl545gp',12],['ammo_54539_prs',100,12,30],
    ['fal',28],['scarh',14],['ak308',6],['ammo_76251_t2',34,5,10],
    ['mosin',66],['sv98',16],['svd',12],['ammo_76254_t2',55,5,10],['optic_mosin_3x',20],['optic_svd_35x',10],
    ...ammoLootPool.filter(([id])=>ammunition[id as AmmoId].tier>=3),
    ['mil06',60],['mil02',60],['nvg',20],['thermal',6],['cipherMachine',5],
  ]},
  /* 装备箱：局内换装的主要来源，护甲 / 头盔 / 弹挂 / 背包全在这里。
     数量不多但单件价值高，鼓励玩家打完一仗就地升级。 */
  gear:{count:[2,3], pool:[
    ...armorLootPool,['rigLight',140],
    ['rigStandard',90],['rigUtility',40],['packSmall',100],['packTactical',60],['packLegacy',30],
    /* 实验装备：低权重投放，够遇到但不至于挤掉老装备的出货率 */
    ['packPatrol',45],['rigTactical',25],['packExpedition',8],
    ['mil02',90],['nvg',15],['thermal',5],
  ]},
  /* 保险箱：站长室 / 财务室 / 上锁房间的常规高价值目标，
     走收藏与稀有情报路线，和异常样本箱的「异常物」路线分开。
     红件在此的单抽概率约 1.1%，是全图唯一「专门跑一趟就为红件」的点位。 */
  vault:{count:[2,2], pool:[
    ['lux02',120],['antiq02',160],['art03',120],['intel',140],['intel06',100],['occ14',50],
    ['elec02',80],['life33',50],['odd02',20],['core',20],
    ['sewHead',25],['datalogger',20],['heartValve',15],['mask',35],['scryingMirror',30],
    /* 红件在保险箱里权重均分：11 件 × 1，单抽红率仍约 1.1% */
    ['typewriter',1],['microscope',1],['ballscrew',1],['wireReel',1],['diffEngine',1],
    ['signalAnalyzer',1],['cipherMachine',1],['preLockLog',1],['musicBox',1],['codex',1],['hourglass',1],
  ]},
  /* 电子保险柜（T6 秘藏）：技术情报路线。加密硬盘、门禁日志、信号分析仪只在它这里成堆出现，
     和机械保险柜的「收藏 + 现金」分开。三件起开，红件单抽约 1.7%。 */
  safeElectronic:{count:[3,3], pool:[
    ['datalogger',320],['intel',100],['intel06',100],['board',90],['surveyReport',90],
    ['elec02',60],['lux02',60],['life33',50],['vcr',50],['sewHead',35],
    ['documentBag',3],
    ['preLockLog',6],['signalAnalyzer',3],['cipherMachine',2],['microscope',2],
    ['typewriter',1],['ballscrew',1],['wireReel',1],['diffEngine',1],
  ]},
  sealedCrate:{count:[3,3], pool:[
    ['crystal',150],['occ14',130],['waxSeal',120],['core',80],['heartValve',60],
    ['scryingMirror',60],['tape',45],['intel',40],['mask',20],['odd02',18],
    ['heartSpecimen',6],['codex',3],['hourglass',3],['odd15',1],
    ['typewriter',1],['musicBox',1],
  ]},
  /* 私人保险箱（钥匙房专用）：和普通保险箱同一件家具，但装的是「藏家的私货」——
     单抽红率 4.4%，是普通保险箱的 4 倍；代价是底子薄，两抽全出怀表底片也常见。
     期望被刻意压到和 vault 持平（约 5.3 万面值/抽），所以钥匙定价不用跟着变。
     红件内部按价格反加权：越贵越难抽，沙漏 1 / 打字机 7，
     于是红件均价被拉到 61 万（普通保险箱是 97 万），一半的期望押在红货上。 */
  vaultPrivate:{count:[2,2], pool:[
    ['lux02',60],['antiq02',150],['art03',140],['intel',140],['mask',70],['intel06',40],
    ['elec02',30],['sewHead',25],['scryingMirror',20],['occ14',12],['life33',6],
    ['core',5],['heartValve',4],['datalogger',6],['odd02',4],
    ['documentBag',2],
    ['hourglass',1],['codex',1],['signalAnalyzer',1],['diffEngine',2],['cipherMachine',2],
    ['preLockLog',3],['musicBox',3],['microscope',4],['wireReel',4],['ballscrew',5],['typewriter',7],
  ]},
};

export type EnemyKind = 'scav' | 'echo' | 'drifter' | 'salvager';
export type AnomalyKind='echo'|'drifter';
export const isAnomaly=(kind:string):kind is AnomalyKind=>kind==='echo'||kind==='drifter';
export const enemyTypes = {
  scav:{hp:humanHealth, pace:2.35, view:60, hearing:48, range:42, damage:13, radius:.35, height:1.76, flash:1},
  echo:{hp:63, pace:4.85, view:15, hearing:28, range:1.55, damage:20, radius:.34, height:1.43, flash:0},
  drifter:{hp:80,pace:2.4,view:20,hearing:24,range:16,damage:18,radius:.37,height:1.76,flash:0},
  /* 受雇回收员：AI 玩家。比拾荒者硬、看得远、打得准，冲起来也不慢。 */
  salvager:{hp:humanHealth, pace:2.62, view:75, hearing:60, range:50, damage:15, radius:.35, height:1.76, flash:1},
} satisfies Record<EnemyKind, Record<string,number>>;

export const helmets={
  helmetLight:{...ballisticArmor.helmetLight,protection:.30,durability:ballisticArmor.helmetLight.max},
  helmetHeavy:{...ballisticArmor.helmetHeavy,protection:.52,durability:ballisticArmor.helmetHeavy.max},
} as const;
export const headsets={headsetScout:{range:1.28,steps:1.35,ambient:.82,loud:.84},headsetQuiet:{range:1.10,steps:1.12,ambient:.58,loud:.58}} as const;
export const storageTypes={
  junkCase:['junkStorage'],ammoCase:['mediumBag'],documentBag:['box33'],secureAtom:['secure'],secureBrick:['rigWide'],
  rigLight:['rigTall','rigTall','rigTall','rigTall'],
  rigStandard:['rigTall','rigTall','rigTall','rigTall','pocket','pocket','pocket','pocket'],
  rigUtility:['rigTall','rigTall','pocket','pocket','pocket','pocket','rigWide','rigWide'],
  packSmall:['smallBag'],packTactical:['mediumBag'],packLegacy:['largeBag'],
  /* 分区顺序即布局中的分区编号，尺寸必须与 storage-layout.ts 的默认坐标一致。 */
  packPatrol:['pocket','pocket','rigTall','box23','rigTall','wide2'],
  packExpedition:['wide2','pocket','wide2','tall3','box34','tall3','rigTall','rigTall','wide3'],
  rigTactical:['pocket','pocket','rigTall','rigTall','rigTall','rigTall','pocket','pocket','wide2','wide2'],
} as const;
