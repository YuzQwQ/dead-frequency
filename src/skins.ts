import type { WeaponId } from './data.ts';
import type { Zone } from './skin-zones.ts';
import type { ActiveModSlot, AttachmentId } from './weapon-stats.ts';
import { seriesSkinVariants, skinSeriesInfo } from './skin-series.ts';
import type { SeriesSkinId, SeriesWeaponId, SkinSeries } from './skin-series.ts';

/* 武器涂装：一张平铺迷彩贴图 + 一张按分区的处理表。
   UV 由 model-parts 按米制烘焙，所以 repeat 就是「每米重复几次」，
   各把枪、各部件共用同一套尺度，斑块大小自动一致。
   tint 是把部件原色往 tintColor 提的比例：0 表示完全按原色乘算（木托会吃掉迷彩），
   1 表示所有部件一律 tintColor（彻底盖住材质差异）。
   tintColor 取偏冷的白，用来抵消枪械视图那盏暖主光，不然中性灰迷彩在局内会泛黄。
   shade 是把整张涂装压暗的系数，用来贴游戏的低饱和基调，免得白得发亮。
   贴图 URL 由浏览器入口 skin-art.ts 注册，为同系列的枪型共用。 */
export type SkinId=SeriesSkinId|'zero-frequency'|'violet-protocol'|'candy-riot';
export type SkinArtwork=SkinSeries|'violet-protocol'|'candy-riot';
export const skinTiers={
  standard:{name:'普通款',detail:'兼容配件使用主题纯色。'},
  premium:{name:'优质款',detail:'重点配件有专门设计，其余兼容配件使用主题纯色。'},
  refined:{name:'精良款',detail:'逐件适配兼容配件，按各自轮廓安排色块和细节。'},
} as const;
export type SkinTier=keyof typeof skinTiers;

/* paint   = 贴迷彩，并按 tintColor 提色
   solid   = 不贴图，只压成一层纯色（冷暖深浅由 tintColor 决定）
   factory = 完全原厂，涂装不碰
   keep 里的材料槽即使在 paint / solid 区也保持原厂——枪托尾垫这类深色件靠它留住。 */
export type ZoneStyle={
  mode:'paint'|'solid'|'factory';
  tint?:number; tintColor?:number; shade?:number;
  keep?:readonly string[];
};

/* previewWeapon 同时定义货单的预览和购买后可以应用的枪型。 */
export type Skin={
  name:string;previewWeapon:WeaponId;artwork?:SkinArtwork;repeat:number;
  tint:number;tintColor:number;shade:number;roughness:number;
  zones:Partial<Record<Zone,ZoneStyle>>;
} & (
  | {tier:'standard';series:SkinSeries;attachmentColors:Record<ActiveModSlot,number>}
  | {tier:'premium';attachmentColors:Record<ActiveModSlot,number>;tailoredAttachments:readonly AttachmentId[]}
  | {tier:'refined';attachmentArtwork:'violet-protocol'|'candy-riot'}
);

export const zeroFrequencyPalette={
  ice:0x9bcfdf,blueGray:0x465463,graphite:0x2a333f,cyan:0x72f1f1,highlight:0xc6e8f0,
};
export const violetProtocolPalette={
  graphite:0x29282d,ivory:0xb8b3ab,violet:0x7041ad,metal:0x52535a,
};

const seriesPresets={
  city:{
    name:skinSeriesInfo.city.name,tier:'standard',series:'city',artwork:'city',repeat:.9,tint:.9,tintColor:0xd8e4f2,shade:.8,roughness:.84,
    attachmentColors:{stock:0x9aa2ac,handguard:0x646e79,foregrip:0x343a42,reargrip:0x30343b,
      optic:0x505963,muzzle:0x464d55,magazine:0x242a30},
    zones:{
      /* 抛壳口和里面的枪机不上漆：喷漆盖不住开口，露出金属才像真的上了漆。 */
      body:{mode:'paint',keep:['recess','boltTint']},
      stock:{mode:'solid',tint:.88,tintColor:0xb0bac4,shade:.78,keep:['dark','recess']},
      handguard:{mode:'solid',tint:.9,tintColor:0x74808b,shade:.72},
      grip:{mode:'solid',tint:.95,tintColor:0x22262a,shade:1},
      magazine:{mode:'solid',tint:.95,tintColor:0x1f2428,shade:.95},
      barrel:{mode:'factory'},
      hardware:{mode:'factory'},
    },
  },
  'red-tiger':{
    name:skinSeriesInfo['red-tiger'].name,tier:'standard',series:'red-tiger',artwork:'red-tiger',repeat:1.02,tint:.97,tintColor:0xede3e6,shade:.86,roughness:.84,
    attachmentColors:{stock:0x44363c,handguard:0x55303a,foregrip:0x39282e,reargrip:0x39282e,
      optic:0x51464e,muzzle:0x4d3c43,magazine:0x373036},
    zones:{
      body:{mode:'paint',keep:['recess','boltTint','bore']},
      stock:{mode:'solid',tint:.96,tintColor:0x4e3d45,shade:.87,keep:['dark','rubber','recess']},
      handguard:{mode:'solid',tint:.95,tintColor:0x58323d,shade:.84,keep:['slot','bore','rubber']},
      grip:{mode:'solid',tint:.97,tintColor:0x30272d,shade:.95},
      magazine:{mode:'solid',tint:.96,tintColor:0x312a30,shade:.93},
      barrel:{mode:'factory'},
      hardware:{mode:'factory'},
    },
  },
  desert:{
    name:skinSeriesInfo.desert.name,tier:'standard',series:'desert',artwork:'desert',repeat:1.30,tint:.98,tintColor:0xece5d9,shade:.80,roughness:.88,
    attachmentColors:{stock:0xb19b76,handguard:0x9b7b52,foregrip:0x756145,reargrip:0x695740,
      optic:0x756953,muzzle:0x665b49,magazine:0x74634d},
    zones:{
      body:{mode:'paint',keep:['recess','boltTint','bore']},
      stock:{mode:'solid',tint:.93,tintColor:0xb09b7a,shade:.88,keep:['dark','rubber','recess']},
      handguard:{mode:'solid',tint:.94,tintColor:0x9a8059,shade:.83,keep:['slot','bore','rubber']},
      grip:{mode:'solid',tint:.90,tintColor:0x695b47,shade:.88},
      magazine:{mode:'solid',tint:.91,tintColor:0x70624d,shade:.88},
      barrel:{mode:'factory'},
      hardware:{mode:'factory'},
    },
  },
  woodland:{
    name:skinSeriesInfo.woodland.name,tier:'standard',series:'woodland',artwork:'woodland',
    repeat:1.22,tint:.98,tintColor:0xe2e7dc,shade:.86,roughness:.88,
    attachmentColors:{stock:0x596149,handguard:0x4b5b43,foregrip:0x444c3c,reargrip:0x404839,
      optic:0x50584a,muzzle:0x505049,magazine:0x4b5145},
    zones:{
      body:{mode:'paint',keep:['recess','boltTint','bore']},
      stock:{mode:'solid',tint:.95,tintColor:0x596149,shade:.90,keep:['dark','rubber','recess']},
      handguard:{mode:'solid',tint:.95,tintColor:0x4b5b43,shade:.91,keep:['slot','bore','rubber']},
      grip:{mode:'solid',tint:.96,tintColor:0x3d4637,shade:.91},
      magazine:{mode:'solid',tint:.93,tintColor:0x474d40,shade:.90},
      barrel:{mode:'factory'},
      hardware:{mode:'factory'},
    },
  },
  'ice-shards':{
    name:skinSeriesInfo['ice-shards'].name,tier:'standard',series:'ice-shards',artwork:'ice-shards',
    repeat:1.34,tint:.98,tintColor:0xe2eaf0,shade:.86,roughness:.86,
    attachmentColors:{stock:0x758391,handguard:0x627587,foregrip:0x505f70,reargrip:0x4d5b6b,
      optic:0x525e6d,muzzle:0x4c5967,magazine:0x505e70},
    zones:{
      body:{mode:'paint',keep:['recess','boltTint','bore']},
      stock:{mode:'solid',tint:.95,tintColor:0x758391,shade:.93,keep:['dark','rubber','recess']},
      handguard:{mode:'solid',tint:.95,tintColor:0x627587,shade:.88,keep:['slot','bore','rubber']},
      grip:{mode:'solid',tint:.97,tintColor:0x49576a,shade:.92},
      magazine:{mode:'solid',tint:.96,tintColor:0x4e5e72,shade:.91},
      barrel:{mode:'factory'},
      hardware:{mode:'factory'},
    },
  },
} satisfies Record<SkinSeries,Omit<Extract<Skin,{tier:'standard'}>,'previewWeapon'>>;

const standardSkins=Object.fromEntries<Skin>(seriesSkinVariants.map(({weapon,series,skin})=>
  [skin,{...seriesPresets[series],previewWeapon:weapon}])) as Record<SeriesSkinId,Skin>;

export const skins:Record<SkinId,Skin>={
  ...standardSkins,
  'candy-riot':{
    name:'糖果暴动',previewWeapon:'ar56',tier:'refined',attachmentArtwork:'candy-riot',
    artwork:'candy-riot',repeat:1,tint:1,tintColor:0x24242c,shade:1,roughness:.73,zones:{},
  },
  'zero-frequency':{
    name:'零度频率',previewWeapon:'akm',tier:'premium',repeat:1,tint:1,tintColor:zeroFrequencyPalette.graphite,shade:1,roughness:.74,
    attachmentColors:{stock:zeroFrequencyPalette.ice,handguard:zeroFrequencyPalette.blueGray,foregrip:0x56828f,
      reargrip:0x638e9a,optic:0x546979,muzzle:0x4a5863,magazine:0x78b3ca},
    tailoredAttachments:['handguard_akm_modular','stock_test_01','stock_test_02'],
    zones:{
      stock:{mode:'solid',tintColor:zeroFrequencyPalette.ice,keep:['dark','recess']},
      handguard:{mode:'solid',tintColor:zeroFrequencyPalette.ice},
      grip:{mode:'solid',tintColor:0x78b3ca},
      magazine:{mode:'solid',tintColor:0x78b3ca,keep:['dark','recess']},
      body:{mode:'solid',tintColor:zeroFrequencyPalette.blueGray,keep:['recess','boltTint']},
      barrel:{mode:'solid'},
      hardware:{mode:'solid'},
    },
  },
  'violet-protocol':{
    name:'紫相协议',previewWeapon:'scar',tier:'refined',attachmentArtwork:'violet-protocol',
    artwork:'violet-protocol',repeat:1,tint:1,tintColor:violetProtocolPalette.graphite,
    shade:.88,roughness:.83,
    zones:{
      body:{mode:'paint',keep:['bore','steel','steel-dark']},
      handguard:{mode:'solid',keep:['bore','polymer']},
      stock:{mode:'paint',keep:['polymer','steel','steel-dark']},
      magazine:{mode:'paint',keep:['steel']},
      grip:{mode:'paint'},
      barrel:{mode:'factory'},
      hardware:{mode:'factory'},
    },
  },
};

type SeriesLayout={pattern:readonly string[];solidBody?:readonly string[];stockColor?:number};
const cityLayouts:Record<SeriesWeaponId,SeriesLayout|null>={
  akm:null, // 原有配方兼容程序化模型和 GLB。
  k9:{pattern:['slide'],solidBody:['receiver','slide-facet']},
  ar56:{pattern:['receiver','handguard'],solidBody:['receiver-lower','receiver-left-panel','receiver-magwell-face'],stockColor:0x8e99a4},
  g36c:{pattern:['receiver'],solidBody:['receiver-front-seat','receiver-lower-contour'],stockColor:0x7d8893},
  sks:{pattern:['receiver-cover','upper-handguard'],solidBody:['receiver'],stockColor:0x9b9c98},
  scar:{pattern:['receiver'],solidBody:['receiver-lower'],stockColor:0xb0bac4},
  mk47:{pattern:['upper-receiver','handguard'],solidBody:['lower-receiver','magwell'],stockColor:0x7d8893},
  p12:{pattern:['receiver'],stockColor:0x88919b},
  mp5:{pattern:['receiver','upper-shell'],solidBody:['receiver-side-panel','side-stamping'],stockColor:0x818c97},
  uzi:{pattern:['receiver'],solidBody:['top-cover','rear-cap','hinge-plate'],stockColor:0x9aa3ad},
};
const tigerLayouts:Record<SeriesWeaponId,SeriesLayout|null>={
  akm:null,
  k9:{pattern:['slide'],solidBody:['receiver','slide-facet']},
  ar56:{pattern:['receiver','handguard'],solidBody:['receiver-lower','receiver-left-panel','receiver-magwell-face'],stockColor:0x43323a},
  g36c:{pattern:['receiver','handguard-shell'],solidBody:['receiver-front-seat','receiver-lower-contour'],stockColor:0x43363e},
  sks:{pattern:['receiver-cover','upper-handguard'],solidBody:['receiver'],stockColor:0x534047},
  scar:{pattern:['receiver'],solidBody:['receiver-lower'],stockColor:0x534249},
  mk47:{pattern:['upper-receiver','lower-receiver'],solidBody:['magwell'],stockColor:0x403239},
  p12:{pattern:['receiver','pump-wood'],stockColor:0x4b3940},
  mp5:{pattern:['receiver','upper-shell'],solidBody:['receiver-side-panel','side-stamping'],stockColor:0x41363c},
  uzi:{pattern:['receiver','top-cover'],solidBody:['rear-cap','hinge-plate'],stockColor:0x594b52},
};
const desertLayouts:Record<SeriesWeaponId,SeriesLayout|null>={
  akm:null,
  k9:{pattern:['slide'],solidBody:['receiver','slide-facet']},
  ar56:{pattern:['receiver','handguard'],solidBody:['receiver-lower','receiver-left-panel','receiver-magwell-face'],stockColor:0xa09070},
  g36c:{pattern:['receiver','handguard-shell'],solidBody:['receiver-front-seat','receiver-lower-contour'],stockColor:0x948365},
  sks:{pattern:['receiver-cover','upper-handguard'],solidBody:['receiver'],stockColor:0xad916b},
  scar:{pattern:['receiver'],solidBody:['receiver-lower'],stockColor:0xb6a382},
  mk47:{pattern:['upper-receiver','handguard'],solidBody:['lower-receiver','magwell'],stockColor:0xa39270},
  p12:{pattern:['receiver','pump-wood'],stockColor:0x9e896b},
  mp5:{pattern:['receiver','upper-shell','tapered-handguard'],solidBody:['receiver-side-panel','side-stamping'],stockColor:0x9b8a6f},
  uzi:{pattern:['receiver'],solidBody:['top-cover','rear-cap','hinge-plate'],stockColor:0x9d8b6f},
};
const woodlandLayouts:Record<SeriesWeaponId,SeriesLayout|null>={
  akm:null,
  k9:{pattern:['slide'],solidBody:['receiver','slide-facet']},
  ar56:{pattern:['receiver','handguard'],solidBody:['receiver-lower','receiver-left-panel','receiver-magwell-face'],stockColor:0x58614b},
  g36c:{pattern:['receiver','handguard-shell'],solidBody:['receiver-front-seat','receiver-lower-contour'],stockColor:0x555c45},
  sks:{pattern:['receiver-cover','upper-handguard'],solidBody:['receiver'],stockColor:0x635e47},
  scar:{pattern:['receiver'],solidBody:['receiver-lower'],stockColor:0x62674e},
  mk47:{pattern:['upper-receiver','handguard'],solidBody:['lower-receiver','magwell'],stockColor:0x515a46},
  p12:{pattern:['receiver','pump-wood'],stockColor:0x565d46},
  mp5:{pattern:['receiver','upper-shell','tapered-handguard'],solidBody:['receiver-side-panel','side-stamping'],stockColor:0x515948},
  uzi:{pattern:['receiver'],solidBody:['top-cover','rear-cap','hinge-plate'],stockColor:0x5e6451},
};
const iceLayouts:Record<SeriesWeaponId,SeriesLayout|null>={
  akm:null,
  k9:{pattern:['slide'],solidBody:['receiver','slide-facet']},
  ar56:{pattern:['receiver','handguard'],solidBody:['receiver-lower','receiver-left-panel','receiver-magwell-face'],stockColor:0x718195},
  g36c:{pattern:['receiver','handguard-shell'],solidBody:['receiver-front-seat','receiver-lower-contour'],stockColor:0x657386},
  sks:{pattern:['receiver-cover','upper-handguard'],solidBody:['receiver'],stockColor:0x7a858e},
  scar:{pattern:['receiver'],solidBody:['receiver-lower'],stockColor:0x82909f},
  mk47:{pattern:['upper-receiver','handguard'],solidBody:['lower-receiver','magwell'],stockColor:0x647286},
  p12:{pattern:['receiver','pump-wood'],stockColor:0x6e7b8a},
  mp5:{pattern:['receiver','upper-shell'],solidBody:['receiver-side-panel','side-stamping'],stockColor:0x697787},
  uzi:{pattern:['receiver','top-cover'],solidBody:['rear-cap','hinge-plate'],stockColor:0x75818e},
};
const factory:ZoneStyle={mode:'factory'};
const paint:ZoneStyle={mode:'paint'};
const seriesPaint:Record<SkinSeries,{layouts:Partial<Record<WeaponId,SeriesLayout|null>>;pattern:ZoneStyle;solid:ZoneStyle}>={
  city:{layouts:cityLayouts,pattern:{mode:'paint',tint:.94,shade:.77},solid:{mode:'solid',tintColor:0x47515d,tint:.86,shade:.79}},
  'red-tiger':{layouts:tigerLayouts,pattern:paint,solid:{mode:'solid',tintColor:0x413139,tint:.94,shade:.90}},
  desert:{layouts:desertLayouts,pattern:paint,solid:{mode:'solid',tintColor:0x7b6950,tint:.92,shade:.86}},
  woodland:{layouts:woodlandLayouts,pattern:paint,solid:{mode:'solid',tintColor:0x4c5646,tint:.94,shade:.89}},
  'ice-shards':{layouts:iceLayouts,pattern:paint,solid:{mode:'solid',tintColor:0x53657c,tint:.94,shade:.91}},
};
const preservedSlots=new Set(['recess','boltTint','bore','slot','rubber','coated-edge']);

export function supportsSkin(skin:SkinId,weapon:string|undefined) {
  return skins[skin].previewWeapon===weapon;
}

export const hasWeaponSkins=(weapon:string)=>Object.values(skins).some(skin=>skin.previewWeapon===weapon);

export function skinZoneStyle(skin:SkinId,weapon:WeaponId,zone:Zone,slot:string,part:string):ZoneStyle|undefined {
  const spec=skins[skin],style=spec.zones[zone];
  if (spec.tier!=='standard' || style?.mode==='factory') return style;
  const series=seriesPaint[spec.series],layout=series.layouts[weapon];
  if (!layout) return style;
  if (preservedSlots.has(slot) || (part==='slide' && slot==='slideEdge')) return factory;
  if (layout.pattern.includes(part)) return series.pattern;
  if (zone==='body') return layout.solidBody?.includes(part) ? series.solid : factory;
  if (zone==='stock' && style && layout.stockColor!==undefined) return {...style,tintColor:layout.stockColor};
  return style;
}

export const isSkin=(value:unknown):value is SkinId=>
  typeof value==='string' && Object.hasOwn(skins,value);

export const skinArtSources:Partial<Record<SkinArtwork,string>>={};
