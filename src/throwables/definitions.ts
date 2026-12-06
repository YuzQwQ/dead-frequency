type Smoke = {kind:'smoke'; radius:number; height:number; lifetime:number; occlusionStart:number; fadeStart:number; occlusionEnd:number};
export type ThrowableEffect = Smoke
  | {kind:'blast'; radius:number; damage:number}
  | {kind:'fire'; radius:number; height:number; lifetime:number; interval:number; damage:number}
  | {kind:'flash'; radius:number; duration:number};

type Definition = {
  item:{name:string;short:string;mark:string;kind:'throwable';cat:'mil';r:2|3|4;w:number;price:number;stack:1;description:string};
  size:readonly [number,number];
  trigger:'fuse'|'surface'|'landing';
  timeout:number;
  effects:readonly ThrowableEffect[];
};

export const throwables = {
  throwable_frag:{
    item:{name:'轻型破片手雷',short:'轻破片',mark:'FRG',kind:'throwable',cat:'mil',r:2,w:.25,price:4500,stack:1,description:'延时触发。爆炸伤害随距离衰减，可被实体掩体挡住。'},
    size:[1,1],trigger:'fuse',timeout:2.4,effects:[{kind:'blast',radius:5.2,damage:96}],
  },
  throwable_fire:{
    item:{name:'燃烧瓶',short:'燃烧瓶',mark:'FIR',kind:'throwable',cat:'mil',r:2,w:.7,price:3500,stack:1,description:'碰到实体表面后破碎，在落点附近形成持续伤害区域。'},
    size:[1,2],trigger:'surface',timeout:8,effects:[{kind:'fire',radius:2.7,height:1.65,lifetime:7,interval:1,damage:12}],
  },
  throwable_flash:{
    item:{name:'闪光弹',short:'闪光弹',mark:'FLS',kind:'throwable',cat:'mil',r:2,w:.3,price:4500,stack:1,description:'延时触发。距离、面向和实体遮挡影响致盲强度。'},
    size:[1,1],trigger:'fuse',timeout:1.6,effects:[{kind:'flash',radius:9,duration:3.4}],
  },
  throwable_smoke:{
    item:{name:'烟雾弹',short:'烟雾弹',mark:'SMK',kind:'throwable',cat:'mil',r:2,w:.5,price:5000,stack:1,description:'落地生成烟雾，遮挡视线 26 秒。'},
    size:[1,1],trigger:'landing',timeout:8,effects:[{kind:'smoke',radius:4.5,height:3,lifetime:30,occlusionStart:2,fadeStart:26,occlusionEnd:28}],
  },
  throwable_frag_standard:{
    item:{name:'标准破片手雷',short:'标破片',mark:'STD',kind:'throwable',cat:'mil',r:3,w:.42,price:8000,stack:1,description:'通用型破片手雷。出手后 2.7 秒爆炸，基础伤害 140，爆炸半径 6.4 米。'},
    size:[1,1],trigger:'fuse',timeout:2.7,effects:[{kind:'blast',radius:6.4,damage:140}],
  },
  throwable_impact:{
    item:{name:'触发式手雷',short:'触发雷',mark:'IMP',kind:'throwable',cat:'mil',r:4,w:.35,price:11000,stack:1,description:'首次撞到实体表面时立即爆炸，基础伤害 105，爆炸半径 4.8 米。'},
    size:[1,1],trigger:'surface',timeout:8,effects:[{kind:'blast',radius:4.8,damage:105}],
  },
  throwable_frag_heavy:{
    item:{name:'重型破片手雷',short:'重破片',mark:'HVY',kind:'throwable',cat:'mil',r:4,w:1.15,price:18000,stack:1,description:'重型范围杀伤投掷物。出手后 3.4 秒爆炸，基础伤害 205，爆炸半径 8 米。'},
    size:[1,1],trigger:'fuse',timeout:3.4,effects:[{kind:'blast',radius:8,damage:205}],
  },
} as const satisfies Record<string,Definition>;

export type ThrowableId=keyof typeof throwables;
export const throwableIds=Object.keys(throwables) as ThrowableId[];
export const isThrowable=(id:string):id is ThrowableId=>Object.hasOwn(throwables,id);
