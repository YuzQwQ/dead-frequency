
import type { Building, ContainerSite, EnemySite, Exit, Solid, Start } from './sector.ts';

export const bounds=200;
export const floorHeight=3.24;

export const starts:Start[]=[
  {id:'S01',name:'西南后勤入口',x:-182,z:179,heading:0},
  {id:'S02',name:'东南生活区入口',x:181,z:177,heading:0},
  {id:'S03',name:'东北维护入口',x:181,z:-178,heading:Math.PI},
  {id:'S04',name:'西北研究区入口',x:-182,z:-177,heading:Math.PI},
];
export const exits:Exit[]=[
  {id:'A',name:'西北维护出口',x:-190,z:-100,radius:2.8},
  {id:'B',name:'东侧应急出口',x:190,z:108,radius:2.8},
];
export const reservedExits=[
  {id:'C',name:'西侧货运出口',x:-190,z:130},
  {id:'D',name:'南侧主入口',x:0,z:190},
];

export const centralPlaza={x:0,z:0,w:30,d:30};
export const highValueBuildings=['research','broadcast','security'] as const;
export const zones=[
  {name:'技术研究区',x:-102,z:-102,w:165,d:165,color:0x607e72},
  {name:'核心转播区',x:102,z:-102,w:165,d:165,color:0x9a8655},
  {name:'工业后勤区',x:-102,z:102,w:165,d:165,color:0x808568},
  {name:'行政生活区',x:102,z:102,w:165,d:165,color:0x6a8790},
];

export const buildings:Building[]=[
  {id:'broadcast',name:'中央转播大楼',short:'转播大楼',sign:'01 / BROADCAST',x:105,z:-59,w:70,d:36,h:floorHeight*3,
    doors:{s:[[95,5],[123,5]],n:[[102,4.5]],w:[[-55,4]],e:[[-56,4.5]]},
    windows:{s:[[79,5],[109,4],[133,4]],n:[[80,5],[122,5]]},tint:0x928d78,light:0xf1bb79,
    floors:['接待大厅与演播室','信号处理与设备维护','广播控制与总值班室'],stair:{x:22,z:3}},
  {id:'research',name:'信号研究中心',short:'研究中心',sign:'02 / SIGNAL LAB',x:-102,z:-118,w:55,d:34,h:floorHeight*2,
    doors:{s:[[-104,4.4]],n:[[-99,4]],w:[[-115,4]],e:[[-115,4]]},
    windows:{s:[[-121,4],[-86,4]],n:[[-115,4],[-86,4]]},tint:0x819489,light:0x91d6bc,
    floors:['实验室与封闭测试室','研究办公室与资料档案室'],stair:{x:17,z:4}},
  {id:'security',name:'安保与行政中心',short:'安保中心',sign:'03 / DISPATCH',x:75,z:74,w:58,d:32,h:floorHeight*2,
    doors:{s:[[69,4.6],[89,4]],n:[[73,4]],e:[[75,4]],w:[[73,4.5]]},
    windows:{s:[[53,4],[80,4],[98,3]],n:[[53,4],[93,4]]},tint:0x91867a,light:0xf0be93,
    floors:['安保接待与监控','行政调度与会议'],stair:{x:17,z:4}},
  {id:'warehouse',name:'货运仓库',short:'货运仓库',sign:'FREIGHT',x:-126,z:84,w:53,d:31,h:6.5,
    doors:{e:[[80,7],[93,4]],s:[[-119,5]],n:[[-129,6]]},windows:{s:[[-139,5]]},tint:0x869189,light:0xe0bc85},
  {id:'workshop',name:'维修车间',short:'维修车间',sign:'SERVICE',x:-133,z:151,w:45,d:29,h:4.8,
    doors:{e:[[149,5]],n:[[-133,6]],s:[[-143,4]]},windows:{n:[[-147,4],[-118,4]]},tint:0x899288,light:0xf5ba70},
  {id:'dorm',name:'职工宿舍',short:'职工宿舍',sign:'DORMITORY',x:72,z:146,w:36,d:27,h:floorHeight*2,
    doors:{n:[[73,4]],s:[[70,4.5]],e:[[146,3.6]]},windows:{n:[[59,3],[83,3]],s:[[59,3],[83,3]]},
    tint:0x879aa0,light:0xe4cc9c,floors:['值班宿舍与公共浴室','职工房间与公共走廊'],stair:{x:9,z:3}},
  {id:'medical',name:'临时医疗站',short:'医疗站',sign:'MEDICAL',x:151,z:75,w:31,d:20,h:3.7,
    doors:{w:[[74,4]],s:[[151,4.5]],n:[[155,3.8]]},windows:{s:[[143,3],[160,3]]},tint:0x98aaa0,light:0xc8e3c8},
  {id:'canteen',name:'食堂',short:'食堂',sign:'CANTEEN',x:151,z:146,w:32,d:21,h:4.2,
    doors:{w:[[145,4]],n:[[149,4]],s:[[158,4]]},windows:{s:[[142,4]]},tint:0x95a2a1,light:0xe8cf9c},
  {id:'transmitter',name:'发射设备机房',short:'发射机房',sign:'TRANSMITTER',x:60,z:-143,w:25,d:19,h:5.1,
    doors:{s:[[61,4.5]],w:[[-143,4]]},tint:0x878c7c,light:0xe8c18b},
  {id:'power',name:'主配电站',short:'配电站',sign:'SUBSTATION',x:-54,z:151,w:36,d:19,h:4.6,
    doors:{e:[[151,4]],n:[[-51,4]]},tint:0x78857c,light:0xe3bd87},
  {id:'pump',name:'水泵房',short:'水泵房',sign:'PUMP',x:-147,z:-58,w:19,d:15,h:3.9,
    doors:{e:[[-58,3.8]],s:[[-147,4]]},tint:0x758b85,light:0xa2c9c0},
];

export const roads=[
  {x:0,z:0,w:16,d:390,kind:'main'},
  {x:0,z:0,w:390,d:16,kind:'main'},
  {x:0,z:-190,w:380,d:6,kind:'edge'},
  {x:0,z:190,w:380,d:6,kind:'edge'},
  {x:-190,z:0,w:6,d:380,kind:'edge'},
  {x:190,z:0,w:6,d:380,kind:'edge'},
  {x:-59,z:-82,w:102,d:5,kind:'spur'},
  {x:-104,z:-90,w:5,d:21,kind:'spur'},
  {x:51,z:-110,w:86,d:5,kind:'spur'},
  {x:101,z:-82,w:5,d:55,kind:'spur'},
  {x:101,z:-24,w:5,d:34,kind:'spur'},
  {x:-57,z:117,w:105,d:5,kind:'spur'},
  {x:-71,z:72,w:5,d:90,kind:'spur'},
  {x:99,z:108,w:183,d:5,kind:'spur'},
  {x:74,z:108,w:5,d:55,kind:'spur'},
] as const;

export const pads=[
  {x:-71,z:86,w:38,d:58,kind:'loading'},
  {x:-61,z:-56,w:45,d:29,kind:'parking'},
  {x:100,z:-141,w:123,d:54,kind:'loading'},
  {x:104,z:-32,w:66,d:17,kind:'walk'},
] as const;

const cover=(x:number,z:number,w:number,d:number,h:number,surface:Solid['surface']='concrete',tone?:number):Solid=>({x,z,w,d,h,y:0,surface,tone});
export const obstacles:Solid[]=[
  cover(0,0,7,7,1.05,'concrete',0x747f62),
  cover(-29,-12,8,1.2,1.2),cover(31,12,8,1.2,1.2),
  cover(-40,31,8,2,1.25),cover(30,-34,4,1.7,1.2),
  cover(-63,66,6,2.7,2.45,'steel',0x855848),cover(-58,88,6,2.7,2.45,'steel',0x657875),
  cover(-67,104,5.6,2.6,2.4,'steel'),cover(-104,64,5,2,1.25,'wood'),
  cover(134,-132,6,2.8,2.45,'steel'),cover(73,-151,5,2.6,2.3,'steel'),
  cover(44,93,5,1,1.15),cover(109,119,6,1,1.15),
  cover(-174,166,12,2.3,2.5,'steel'),cover(174,164,12,2.3,2.5,'steel'),
  cover(-174,-164,12,2.3,2.5,'steel'),cover(174,-164,12,2.3,2.5,'steel'),
  cover(0,-177.5,5,2,2.4),cover(0,178,5,2,2.4),
  cover(-182,0,2,5,2.4),cover(181,0,2,5,2.4),
  cover(-195,130,.45,9,2.6,'steel',0x737467),cover(0,196,9,.45,2.6,'steel',0x737467),
];

export const fences:Solid[]=[
  cover(102,-167,122,.28,2.3,'steel'),cover(163,-140,.28,54,2.3,'steel'),
  cover(41,-139,.28,53,2.3,'steel'),cover(64,-112,46,.28,2.3,'steel'),
  cover(137,-112,52,.28,2.3,'steel'),
];

export const towers=[{x:100,z:-140,scale:2.25}];

/* 容器只保留代表作：名称与外形固定，同类点位全部复用。
   尺寸同时驱动建模（assets.caseParts）、碰撞（sectorSolids）与描边（containerOutline），
   避免再出现「医疗箱 / 医疗柜」「工具箱 / 检修箱」这种同类不同名、不同高矮的分叉。
   前六种是功能性储物设施，后五种补日常生活痕迹与高价值目标：
   垃圾桶（低价值填充）、旅行包（软质行李）、武器箱（完整枪械）、
   装备箱（局内换装）、保险箱（常规高价值搜刮）。 */
export const containerSpecs = {
  tool:    { name:'工具箱',     w:1.13, d:.58, h:.72 },
  file:    { name:'档案柜',     w:.78,  d:.58, h:1.28 },
  supply:  { name:'补给箱',     w:1.13, d:.58, h:.88 },
  medical: { name:'医疗箱',     w:1.13, d:.58, h:.70 },
  sealed:  { name:'密封柜',     w:.78,  d:.58, h:1.22 },
  safeElectronic: { name:'电子保险柜', w:.62, d:.58, h:1.05 },
  sealedCrate: { name:'机密封存箱', w:.86, d:.66, h:1.10 },
  anomaly: { name:'异常样本箱', w:.52,  d:.50, h:.45 },
  trash:   { name:'垃圾桶',     w:.56,  d:.56, h:.86 },
  duffel:  { name:'旅行包',     w:.78,  d:.46, h:.42 },
  weapon:  { name:'武器箱',     w:1.30, d:.42, h:.36 },
  gear:    { name:'装备箱',     w:.98,  d:.74, h:.56 },
  vault:   { name:'保险箱',     w:.68,  d:.64, h:.98 },
  /* 私人保险箱：钥匙房专用的高波动版本，外形是同一台柜子刷了另一套漆 */
  vaultPrivate: { name:'私人保险箱', w:.68, d:.64, h:.98 },
  drawer:  { name:'抽屉',       w:.56,  d:.49, h:.24 },
  storageBox: { name:'储物箱',  w:.82,  d:.54, h:.46 },
  electronicsCabinet: { name:'电子设备柜', w:.72, d:.51, h:1.62 },
  wallFirstAid: { name:'壁挂急救柜', w:.46, d:.22, h:.49 },
  ammoBox: { name:'弹药箱',     w:.48,  d:.27, h:.32 },
  smallSafe: { name:'小保险箱', w:.52,  d:.44, h:.43 },
  workwear: { name:'员工衣服',  w:.67,  d:.18, h:.87 },
} as const;
export type ContainerKind = keyof typeof containerSpecs;

/* 点位只写「哪一种、在哪」，名称与高度一律从规格取，避免手写漂移 */
const site=(kind:ContainerKind,x:number,z:number,y?:number):ContainerSite=>({
  name:containerSpecs[kind].name,kind,x,z,h:containerSpecs[kind].h,...(y===undefined ? {} : {y}),
});

export const containerSites:ContainerSite[]=[
  site('tool',-147,158.2),
  site('file',-145,141.7),
  site('medical',-121,159),
  site('medical',143,80),
  site('medical',157,70),
  site('medical',81,141),
  site('tool',160,151),
  site('supply',-115,91),
  site('supply',-137,76),
  site('file',-127,95),
  site('file',64,65),
  site('sealed',60,69,floorHeight),
  site('supply',86,83),
  site('file',54,79),
  site('sealed',-113,-128),
  site('sealed',-96,-126,floorHeight),
  site('anomaly',-112,-111),
  site('tool',80,-64),
  site('supply',110,-50),
  site('file',98,-50,floorHeight),
  site('sealed',93,-64,floorHeight*2),
  site('anomaly',114,-62,floorHeight*2),
  site('tool',55,-148),
  site('tool',-48,155),
  site('tool',-148,-61),
  site('trash',78,-42.5),
  site('duffel',59,139.4,floorHeight),
  site('duffel',141,155.4),
  site('duffel',84.5,-57),
  site('duffel',144,78),
  site('weapon',93,61),
  site('weapon',43,-136),
  site('weapon',-114,74),
  site('gear',-148,74),
  site('gear',51,61),
  site('gear',-115,142),
  site('vault',119,-47,floorHeight*2),
  site('vault',97,65,floorHeight),
  site('sealed',78,-68,floorHeight),
  site('sealed',107,-68,floorHeight),
  site('vault',76,-66,floorHeight*2),
  site('sealed',107,-66,floorHeight*2),
  site('anomaly',91,-54,floorHeight*2),
  site('sealed',-124,-128),
  site('anomaly',-87,-128),
  site('vault',-107,-129,floorHeight),
  site('sealed',-83,-129,floorHeight),
  site('weapon',57,85),
  site('gear',81,64),
  site('weapon',95,81),
  site('vault',53,84,floorHeight),
  site('sealed',72,65,floorHeight),
  site('weapon',-145,89),
  site('gear',-119,72),
  site('weapon',-105,93),
  site('gear',-146,160),
  site('duffel',65,144),
  site('duffel',83,155,floorHeight),
  site('medical',162,81),
  site('tool',-60,157),
  site('tool',-142,-56),
  site('file',-44,155),
  site('supply',-146,-62),
  site('tool',56,-137),
  site('trash',-34,20),site('tool',-190,33),site('trash',190,-35),site('tool',-56,112),site('duffel',117,110),
  site('tool',-89,-51),site('trash',-71,-47),site('tool',108,-149),site('tool',94,-151),
  site('tool',-178,172),site('duffel',-174,178),
  site('tool',177,173),site('duffel',173,180),
  site('tool',177,-173),site('duffel',174,-177),
  site('tool',-178,-174),site('duffel',-174,-178),
  site('tool',-183,-96),site('trash',-181,-104),
  site('tool',-183,126),site('trash',-179,132),
  site('medical',183,104),site('duffel',182,111),
  site('trash',-3,183),site('duffel',3,188),
];

export const enemySites:EnemySite[]=[
  {kind:'scav',x:-119,z:97,heading:0}, {kind:'scav',x:67,z:77,heading:Math.PI},
  {kind:'scav',x:88,z:-53,heading:0}, {kind:'scav',x:125,z:-101,heading:1.4},
  {kind:'echo',x:-97,z:-121,heading:0}, {kind:'drifter',x:-78,z:-87,heading:2.5},
  {kind:'scav',x:-78,z:56,heading:3.1}, {kind:'echo',x:118,z:-63,heading:.5},
  {kind:'echo',x:-107,z:-83,heading:1.4}, {kind:'scav',x:123,z:105,heading:3.1},
  {kind:'scav',x:89,z:92,heading:1.4}, {kind:'drifter',x:45,z:-108,heading:0},
  {kind:'scav',x:-135,z:-97,heading:1.4}, {kind:'scav',x:-130,z:-136,heading:2.5},
  // 路口四个方向都有步枪巡逻点，建筑内的守点和拾荒者总数照原配置。
  {kind:'scav',x:-32,z:-7,heading:-1.75,weapon:'sks'}, {kind:'scav',x:-8,z:-39,heading:-2.93,weapon:'sks'},
  {kind:'scav',x:30,z:6,heading:1.37,weapon:'sks'}, {kind:'scav',x:-132,z:132,heading:2.1},
  {kind:'scav',x:-88,z:116,heading:-.6}, {kind:'scav',x:9,z:39,heading:.23,weapon:'sks'},
];
