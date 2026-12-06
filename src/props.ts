import type * as T from 'three';
import { isWearable } from './wearables.ts';
import { isStudioItem } from './studio-placement.ts';
import { isGlbItem } from './item-glb-ids.ts';
import { ammunition, isAmmo } from './ballistics-data.ts';
import { medicalProps } from './models/medical-props.ts';
import { medicalSalvageProps, medicalViews } from './models/medical-salvage.ts';
import { charmViews, isCharmModel } from './models/charm-props.ts';
import { electronicProps, electronicViews } from './models/electronic-props.ts';
import { industrialProps, industrialViews } from './models/industrial-props.ts';
import { militaryProps, militaryViews } from './models/military-props.ts';
import { intelProps, intelViews } from './models/intel-props.ts';
import { lifeProps, lifeViews } from './models/life-props.ts';
import { collectibleProps, collectibleViews } from './models/collectible-props.ts';
import { occultProps, occultViews } from './models/occult-props.ts';
import { anomalySalvageProps, anomalySalvageViews } from './models/anomaly-salvage.ts';
import { secureCaseProps, secureCaseViews } from './models/secure-case-props.ts';
import { throwableProps, throwableViews } from './models/throwable-props.ts';

/* 收集品的程序化建模使用硬边基元，图标与实物共用平面着色和高粗糙度材质。 */

export type PropShape = 'box' | 'barrel' | 'wedge' | 'shard' | 'plane' | 'cone' | 'bevel' |
  'sleeve' | 'hex' | 'nut' | 'gear' | 'thread' | 'perforated' | 'canteen' | 'negative' |
  'enamelCup' | 'lampHood' | 'candyJar' | 'sewingStand' | 'packet' | 'ingot' | 'ceramicMask' | 'specimenHeart' |
  'bellShell' | 'waxStamp' | 'waxGrip' | 'obsidianDisc' | 'obsidianGlint' | 'tornLeaf' |
  'fracturedGlass' | 'gimbalRing' | 'hourglassBulb' | 'capsuleShell' | 'bottleShell' | 'canisterShell';
export type PropFinish = 'glass';
export type PropBuild = (shape:PropShape, color:number, x:number, y:number, z:number,
  w:number, h:number, d:number, rx?:number, ry?:number, rz?:number, finish?:PropFinish) => void;

const PI = Math.PI;


/* 弹药：平放一排，28° 轻俯视能同时看到弹壳与弹头。
   各口径用轮廓、排列和颜色区分。 */
function cartridge(add:PropBuild, x:number, z:number, length:number, dia:number, caseColor:number, tip:number) {
  /* 弹壳占后 70%，弹头是前端一小段锥体：锥体太长会把弹壳整个盖住，看着像一排球 */
  add('barrel',caseColor,x,dia/2,z+length*.18,dia,length*.64,dia,PI/2,0,0);   // 弹壳
  add('barrel',0xc9a566,x,dia/2,z+length*.47,dia*1.06,length*.10,dia*1.06,PI/2,0,0); // 底缘
  add('barrel',0xb98a54,x,dia/2,z+length*.02,dia*1.04,length*.06,dia*1.04,PI/2,0,0); // 收口
  add('cone',tip,x,dia/2,z-length*.26,dia*.92,length*.30,dia*.92,-PI/2,0,0);   // 弹头
}

function ammo9(add:PropBuild,color:number) {
  for (let i=0;i<4;i++) cartridge(add,-.024+i*.016,0,.030,.010,0x9c6a3c,color);
}
function ammo556(add:PropBuild,color:number) {
  for (let i=0;i<4;i++) cartridge(add,-.026+i*.017,0,.057,.0095,0x9c6a3c,color);
}
function ammo545(add:PropBuild,color:number) {
  for (let i=0;i<3;i++) cartridge(add,-.018+i*.018,i*.006,.054,.0095,0x657053,color);
}
function ammo762(add:PropBuild,color:number) {
  for (let i=0;i<3;i++) cartridge(add,-.021+i*.021,i%2*.008,.055,.014,0x807452,color);
}
function ammo76251(add:PropBuild,color:number) {
  for (let i=0;i<3;i++) cartridge(add,-.022+i*.022,i*.010,.075,.015,0x967749,color);
}
function ammo12(add:PropBuild,color:number) {
  for (let i=0;i<3;i++) cartridge(add,-.022+i*.022,0,.068,.016,color,0x7d7461);
}
function ammo76254(add:PropBuild,color:number) {
  for (let i=0;i<3;i++) cartridge(add,-.021+i*.021,i*.010,.080,.016,color,0xa8946d);
}
const caliberModels={'9x19':ammo9,'545x39':ammo545,'556x45':ammo556,'762x39':ammo762,'762x51':ammo76251,'762x54r':ammo76254,'12x70':ammo12};
const ammoPaint=[0,0xa79e83,0x67a782,0x5d9acb,0xa281bb,0xcfa456];

function junkCase(add:PropBuild) {
  const shell=0x424f56,frame=0x283239,trim=0x586872,catchMetal=0xb68b4f;
  add('box',shell,0,.216,0,.80,.352,.492);
  add('box',frame,0,.054,0,.824,.074,.518);
  add('box',frame,0,.397,0,.850,.037,.548);
  add('box',trim,0,.446,0,.846,.062,.542);
  add('box',shell,0,.486,0,.804,.020,.496);
  add('box',0x34434b,0,.218,-.247,.666,.256,.022);
  add('box',trim,0,.227,-.259,.563,.215,.018);
  for (const x of [-.317,.317]) {
    add('box',frame,x,.222,-.262,.079,.298,.050);
    add('box',trim,x,.227,-.286,.038,.224,.015);
    add('box',frame,x,.406,-.279,.088,.114,.043);
    add('box',catchMetal,x,.403,-.306,.052,.079,.026);
    add('box',0x6c5135,x,.425,-.321,.035,.017,.008);
    add('box',frame,x,.418,.275,.080,.075,.030);
    add('box',frame,x,.027,0,.092,.054,.476);
  }
  add('box',frame,0,.312,-.271,.219,.053,.030);
  add('box',0x10171a,0,.314,-.288,.175,.022,.011);
  add('box',0x9fa995,0,.184,-.270,.147,.054,.012);
  add('box',0x737c6d,0,.184,-.278,.102,.008,.006);
}

function ammoCase(add:PropBuild) {
  const shell=0x555a3c,trim=0x6a704c,shadow=0x343a2b,mark=0xb7a771;
  add('box',shell,0,.117,0,.394,.205,.252);
  add('box',shadow,0,.024,0,.412,.038,.271);
  add('box',trim,0,.229,0,.425,.050,.281);
  add('box',shell,0,.260,0,.398,.017,.258);
  add('box',shadow,0,.130,-.131,.330,.151,.020);
  add('box',trim,0,.132,-.142,.296,.127,.012);
  for (const x of [-.140,.140]) {
    add('box',shadow,x,.279,0,.039,.031,.054);
    add('box',shadow,x,.228,.140,.048,.049,.023);
  }
  add('box',shadow,0,.298,0,.281,.022,.037);
  add('box',0x829084,0,.228,-.151,.078,.069,.027);
  add('box',0x435048,0,.206,-.166,.057,.026,.013);
  for (const x of [-.047,0,.047]) {
    add('box',mark,x,.111,-.151,.026,.049,.008);
    add('cone',mark,x,.143,-.151,.023,.017,.008);
    add('box',0x191f19,x,.093,-.156,.023,.004,.003);
  }
}

function documentBag(add:PropBuild) {
  const canvas=0x626448,seam=0x393e2e,zip=0x292d28,tag=0xc6af7b;
  add('box',seam,0,.020,0,.328,.040,.216);
  add('box',canvas,0,.029,.002,.312,.031,.202);
  add('box',0x777953,0,.047,.004,.296,.008,.179);
  for (const x of [-.148,.148]) add('box',seam,x,.049,.004,.007,.004,.176);
  add('box',zip,0,.048,-.075,.296,.008,.017);
  add('box',0xa39774,.084,.055,-.074,.031,.008,.012);
  add('box',seam,.109,.055,-.075,.024,.004,.010);
  add('box',tag,-.065,.052,.028,.075,.004,.043);
  for (const z of [.019,.030,.040]) add('box',0x797352,-.066,.055,z,.056,.002,.003);
}

/* ---------- 基建补充材料 ----------
   全部走「方盒 + 八边柱 + 碎片」的同一套基元，和场景资产保持同一画风。
   这六件是消耗品，造型目标是「一眼认出是什么、又不显得精致」。 */

const batchedProps={...electronicProps,...industrialProps,...militaryProps,...intelProps,...lifeProps,...collectibleProps,
  ...medicalProps,...medicalSalvageProps,...occultProps,...anomalySalvageProps,...secureCaseProps,...throwableProps};
export const isBatchedProp=(id:string)=>Object.hasOwn(batchedProps,id);

const props:Record<string, (add:PropBuild) => void> = {
  junkCase, ammoCase, documentBag,
  ...batchedProps,
};

export function hasProp(id:string) {
  return isGlbItem(id)||isAmmo(id)||isWearable(id)||isStudioItem(id)||isCharmModel(id)||Object.hasOwn(props,id);
}

export function buildProp(add:PropBuild, id:string) {
  if (isAmmo(id)) {
    const {caliber,tier}=ammunition[id];
    caliberModels[caliber](add,ammoPaint[tier]);
    return;
  }
  const build=props[id];
  if (!build) throw new Error(`No prop model for ${id}`);
  build(add);
}

export const propViews:Partial<Record<string,readonly [number,number]>>={...charmViews,...electronicViews,...industrialViews,...militaryViews,...intelViews,...lifeViews,
  ...collectibleViews,...medicalViews,...occultViews,...anomalySalvageViews,...secureCaseViews,...throwableViews};

/* 图标渲染要按物品高度做一点点差异：平铺的文件类不该占满整张图，
   给相机一个「视觉尺寸」，让 40cm 的 X 光片和 6cm 的继电器在图标里比例接近。 */
export const propScale:Record<string,number> = {
  mask:1.3,
};
