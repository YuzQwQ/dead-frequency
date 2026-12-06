import type { WeaponId } from './data.ts';

// The original AKM ID is retained for purchased offers and equipped finishes.
export const cityFinishByWeapon={
  akm:'city',ar56:'city-ar56',g36c:'city-g36c',sks:'city-sks',scar:'city-scar',
  mk47:'city-mk47',p12:'city-p12',mp5:'city-mp5',uzi:'city-uzi',k9:'city-k9',
} as const satisfies Partial<Record<WeaponId,string>>;

export const skinSeriesInfo={
  city:{name:'城市数码',mark:'数码',pattern:'灰白黑三色数码迷彩'},
  'red-tiger':{name:'赤色虎纹',mark:'虎纹',pattern:'黑红斜向虎纹，夹有深炭灰色块'},
  desert:{name:'荒漠迷彩',mark:'荒漠',pattern:'浅沙、土黄、赭棕和深褐交错成片的荒漠迷彩'},
  woodland:{name:'林地迷彩',mark:'林地',pattern:'暗绿、橄榄灰、树皮棕与炭黑交错的林地迷彩'},
  'ice-shards':{name:'冰原碎片',mark:'冰原',pattern:'冰蓝灰与深靛蓝碎片交错，窄雪白裂缝穿过色块'},
} as const;
export type SkinSeries=keyof typeof skinSeriesInfo;
export type SeriesWeaponId=keyof typeof cityFinishByWeapon;
export type CitySkinId=typeof cityFinishByWeapon[SeriesWeaponId];
export type SeriesSkinId=CitySkinId|`${Exclude<SkinSeries,'city'>}-${SeriesWeaponId}`;
export type SeriesSkinItemId=`skin_${SeriesWeaponId}_${'city'|'red_tiger'|'desert'|'woodland'|'ice_shards'}`;

export const isSkinSeries=(value:string):value is SkinSeries=>Object.hasOwn(skinSeriesInfo,value);

const guns=Object.keys(cityFinishByWeapon) as SeriesWeaponId[];
export const seriesSkinVariants=[
  ...guns.map(weapon=>({weapon,series:'city',skin:cityFinishByWeapon[weapon],item:`skin_${weapon}_city`} as const)),
  ...guns.map(weapon=>({weapon,series:'red-tiger',skin:`red-tiger-${weapon}`,item:`skin_${weapon}_red_tiger`} as const)),
  ...guns.map(weapon=>({weapon,series:'desert',skin:`desert-${weapon}`,item:`skin_${weapon}_desert`} as const)),
  ...guns.map(weapon=>({weapon,series:'woodland',skin:`woodland-${weapon}`,item:`skin_${weapon}_woodland`} as const)),
  ...guns.map(weapon=>({weapon,series:'ice-shards',skin:`ice-shards-${weapon}`,item:`skin_${weapon}_ice_shards`} as const)),
];
