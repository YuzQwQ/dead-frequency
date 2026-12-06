import type { ItemId, LootKind, lootTables } from './data.ts';
import type { OutdoorProp } from './outdoor-models.ts';
import { assembleOutdoors } from './outdoor-models.ts';
import { buildingShells, containerSpecs, floorHeight } from './sector.ts';
import type { Building, ContainerKind, ContainerSite, EnemySite, Exit, Point, Solid, Start } from './sector.ts';
import { coastalInteriors } from './coastal-interiors.ts';

export const coastalBounds={minX:-300,maxX:300,minZ:-100,maxZ:100,cell:1.5};
export function coastPoint(x:number,z:number):Point {return {x:x-300,z:z-100};}

type DistrictId='service'|'residential'|'commercial'|'public'|'logistics';
type District=Point & {id:DistrictId;name:string;w:number;d:number;color:number};
const district=(id:DistrictId,name:string,x:number,z:number,w:number,d:number,color:number):District=>
  ({id,name,...coastPoint(x,z),w,d,color});
export const coastalDistricts:District[]=[
  district('service','公路服务区',72.5,98,145,196,0x839481),
  district('residential','居民街区',227.5,49,165,98,0x7895a5),
  district('commercial','商业街区',242.5,151,195,94,0xb78e5e),
  district('public','公共服务区',391,66,142,132,0xa39977),
  district('logistics','物流仓储区',535,98,130,196,0x8c9581),
];

export type CoastalBuilding=Building & {district:DistrictId;theme:string;sealed?:true};
type BuildingOptions={
  floors?:readonly string[]; stair?:Point; height?:number; sealed?:true;
  extraDoor?:'n'|'e'|'w'; entry?:number; theme?:string;
};
const palette:Record<DistrictId,number>={service:0x9e9a85,residential:0xa0a596,commercial:0xb99f7b,public:0x98a6a2,logistics:0x8b9c94};
function building(id:string,name:string,districtId:DistrictId,x:number,z:number,w:number,d:number,options:BuildingOptions={}):CoastalBuilding {
  const point=coastPoint(x,z), entry=point.x+(options.entry??0);
  const doors:Building['doors']=options.sealed ? {} : {s:[[entry,w>65?5.8:3.15]]};
  if (options.extraDoor==='n') doors.n=[[point.x,3.2]];
  else if (options.extraDoor) doors[options.extraDoor]=[[point.z,3.2]];
  const openings=([-.29,.29]).map(offset=>[point.x+offset*w,Math.min(4,w*.12)]);
  const windows=options.sealed ? {} : {n:openings,s:openings.filter(([px,width])=>Math.abs(px-entry)>(width+6)/2)};
  return {id,name,short:name,sign:name,district:districtId,theme:options.theme??id,...point,w,d,
    h:options.floors?.length ? floorHeight*options.floors.length : options.height??3.65,
    doors,windows,tint:palette[districtId],light:districtId==='public'?0xb9d9d9:0xe3d2b0,
    floors:options.floors?.length ? [...options.floors] : undefined,stair:options.stair,sealed:options.sealed};
}
export const coastalBuildings:CoastalBuilding[]=[
  building('gas','加油站营业室','service',41,36,37,22,{extraDoor:'e'}),
  building('grocery','便利店','service',112,29,29,22,{extraDoor:'e'}),
  building('garage','汽修厂','service',57,151,69,38,{height:5.6,extraDoor:'n'}),
  building('apartments-a','老式公寓 A','residential',158,35,25,37,{floors:['值班室与住宅','住宅','住宅'],stair:{x:-7.2,z:1},extraDoor:'e',theme:'apartments'}),
  building('apartments-b','老式公寓 B','residential',221,33,52,33,{floors:['接待与住宅','住宅'],stair:{x:15,z:-1.5},extraDoor:'w',theme:'apartments'}),
  building('home-a','民居一','residential',203,76,24,21,{extraDoor:'w',theme:'home'}),
  building('home-b','民居二','residential',247,76,25,22,{extraDoor:'e',theme:'home'}),
  building('home-c','民居三','residential',280,67,25,24,{extraDoor:'e',theme:'home'}),
  building('property','物业房','residential',266,19,16,14,{sealed:true,theme:'closed'}),
  building('hardware','五金店','commercial',162,152,27,40,{extraDoor:'e'}),
  building('hotel','临海旅馆','commercial',243,133,65,35,{floors:['前台及等候区','三间普通客房','三间普通客房及高资客房'],stair:{x:26,z:0},extraDoor:'n'}),
  building('jewelry','珠宝店','commercial',221,175,30,24,{extraDoor:'w'}),
  building('restaurant','临海餐馆','commercial',270,175,37,24,{extraDoor:'e'}),
  building('closed-clothing','服装店','commercial',185,175,14,21,{sealed:true,theme:'closed'}),
  building('closed-electronics','电器店','commercial',191,143,18,25,{sealed:true,theme:'closed'}),
  building('clinic','社区诊所','public',350,39,51,42,{floors:['候诊与普通门诊','观察病房与药品储藏室'],stair:{x:17,z:3},extraDoor:'e'}),
  building('police','治安所','public',432,39,45,41,{floors:['接待、值班与留置','装备保管室与办公室'],stair:{x:-15,z:0},extraDoor:'w'}),
  building('admin','行政服务厅','public',397,101,57,27,{extraDoor:'n'}),
  building('freight','货运仓库','logistics',540,32,86,29,{height:7.2,extraDoor:'n'}),
  building('packing','物流车间','logistics',540,75,81,24,{height:5.3,extraDoor:'e'}),
  building('dispatch','物流办公楼','logistics',495,144,31,28,{extraDoor:'n'}),
  building('annex','物流附属库','logistics',577,178,15,14,{sealed:true,theme:'closed'}),
];

type Road={id:string;name:string;kind:'main'|'spur'|'walk'|'coast';width:number;points:Point[]};
const road=(id:string,name:string,kind:Road['kind'],width:number,points:readonly [number,number][]):Road=>
  ({id,name,kind,width,points:points.map(([x,z])=>coastPoint(x,z))});
export const coastalRoads:Road[]=[
  road('highway','临海公路','main',11,[[0,102],[130,102],[223,105],[290,105],[314,111],[345,136],[410,137],[433,134],[470,103],[600,103]]),
  road('gas-in','加油站支路','spur',5,[[79,101],[79,56],[90,51],[107,51],[112,44]]),
  road('garage-yard','汽修服务车道','spur',5,[[94,102],[96,117],[101,125],[94,140],[94,177],[87,182],[56,182],[56,171]]),
  road('market-route','丰裕超市市政支路','spur',5.5,[[181,0],[181,60],[175,67],[177,84],[184,102]]),
  road('apartments','公寓院落车道','spur',4.7,[[181,57],[213,57],[250,53],[263,38],[284,38],[306,57],[306,87],[304,109]]),
  road('home-cross','民居步道','walk',2.8,[[179,87],[211,92],[251,92],[270,88],[290,90],[306,86]]),
  road('commercial-entry','商业接驳支路','spur',5,[[312,112],[307,130],[309,151],[315,160]]),
  road('shopping','步行街','walk',3.5,[[148,184],[172,184],[177,166],[202,161],[241,156],[269,156],[293,159],[315,173]]),
  road('north-hill','转播站上山支路','spur',5.5,[[389,0],[389,61],[379,72],[354,73],[349,90],[349,134]]),
  road('civic-yard','公共服务院落道路','spur',5.2,[[379,72],[419,73],[448,76],[462,92],[472,103]]),
  road('logistics','物流装卸道路','spur',5.8,[[474,100],[473,61],[484,55],[528,55],[570,54],[589,64],[590,96],[585,133],[577,151],[540,151],[528,170],[519,176],[483,175],[476,159],[474,103]]),
  road('shore-west','沿海步道西段','coast',3.2,[[102,187],[145,189],[168,190],[191,190],[204,186]]),
  road('shore-central','沿海步道与码头','coast',3.1,[[301,188],[326,184],[347,185],[366,182],[389,185],[390,197],[397,187],[426,184],[451,179]]),
  road('service-alley','服务厅后巷','walk',2.6,[[355,87],[356,118],[372,119],[385,122],[405,119],[427,119],[437,111],[446,96]]),
];
export const coastalShoreline=[
  [0,196],[42,193],[86,194],[134,198],[165,196],[205,196],[238,195],[272,196],[304,194],
  [334,193],[365,188],[381,188],[401,189],[432,190],[465,190],[502,193],[540,195],[574,193],[600,195],
].map(([x,z])=>coastPoint(x,z));
type Quay=Point & {kind:'pier'|'plaza'|'yard'|'parking';w:number;d:number;color:number};
const quay=(kind:Quay['kind'],x:number,z:number,w:number,d:number,color:number):Quay=>
  ({kind,...coastPoint(x,z),w,d,color});
export const coastalQuays:Quay[]=[
  quay('parking',40,85,55,20,0x696f68),quay('parking',114,59,32,16,0x677067),
  quay('plaza',246,57,21,13,0x827f6d),quay('plaza',316,172,30,27,0x8e846c),
  quay('parking',441,98,26,21,0x6f7971),quay('yard',551,159,65,48,0x77786a),
  quay('pier',390,193,12,14,0x827f6e),
];

const start=(id:string,name:string,x:number,z:number,heading:number):Start=>({id,name,...coastPoint(x,z),heading});
export const coastalStarts=[
  start('S01','西北加油站外围',11,9,Math.PI), start('S02','西南汽修厂外围',12,183,0),
  start('S03','居民街区北侧小巷',294,12,Math.PI), start('S04','商业街区南侧外围',342,184,0),
  start('S05','东北物流外围',589,11,Math.PI), start('S06','东南装卸场外围',590,186,0),
];
const exit=(id:string,name:string,x:number,z:number):Exit=>({id,name,...coastPoint(x,z),radius:3.4});
export const coastalExits=[
  exit('EX01','西侧公路',8,102),exit('EX02','东侧货运公路',591.5,103),
  exit('EX03','海岸小码头',390,195),exit('EX04','居民区应急通道',268,7),
];
export function coastalAvailableExitIds(startId:string):readonly string[] {
  return startId==='S01'||startId==='S02'||startId==='S03' ? ['EX02','EX03'] : ['EX01','EX04'];
}
export type CoastalTransfer=Point & {id:string;name:string;radius:number;targetMapId:'supermarket'|'sector07'};
export const coastalTransfers:CoastalTransfer[]=[
  {id:'TR01',name:'丰裕超市路口',targetMapId:'supermarket',...coastPoint(181,10),radius:3.3},
  {id:'TR02',name:'转播站上山道路',targetMapId:'sector07',...coastPoint(389,11),radius:3.3},
];
export const coastalAirdrops=[
  {id:'AD01',...coastPoint(44,86),radius:6},
  {id:'AD02',...coastPoint(316,172),radius:6},
  {id:'AD03',...coastPoint(439,94),radius:6},
  {id:'AD04',...coastPoint(541,174),radius:6},
];

export const coastalProps:OutdoorProp[]=[];
const prop=(kind:OutdoorProp['kind'],x:number,z:number,quarter=0,color?:number,scale=1)=>{
  coastalProps.push({kind,...coastPoint(x,z),quarter,color,scale});
};
for (const [x,z,quarter,color] of [
  [37,69,1,0x7f8f82],[62,73,1,0x7f6863],[116,59,1,0x707c83],[92,171,0,0x788277],
  [158,64,1,0x796e6b],[220,58,1,0x7c938c],[276,89,1,0x9e9181],[255,100,1,0x6e7777],
  [141,108,1,0x846b60],[323,121,0,0x796b59],[405,141,1,0x707771],[449,103,1,0x758f9b],
  [440,163,0,0x888a77],[553,108,1,0x94735f],[571,58,1,0x7e8580],[555,138,1,0x697f81],
] as const) prop('car',x,z,quarter,color);
prop('truck',171,21,0,0x829180);prop('truck',497,55,1,0x829180);prop('truck',574,152,1,0x687478);
for (const [x,z,quarter,color] of [
  [566,161,1,0x627a77],[553,171,0,0xa38a63],
  [563,180,0,0x716d53],[580,137,0,0x8c6558],
] as const) prop('container',x,z,quarter,color);
prop('openContainer',546,150,1,0x8c6558);prop('openContainer',578,167,1,0x687d86);
for (const [x,z] of [[25,104],[76,94],[130,112],[174,99],[218,114],[266,95],[319,128],[373,128],[421,147],[472,110],[517,94],[568,114],[341,179],[455,176]]) prop('lamp',x,z);
for (const [x,z] of [[20,68],[138,76],[207,57],[249,58],[287,47],[303,75],[334,166],[357,176],[449,59],[449,88],[468,166],[517,123],[143,181]]) prop('tree',x,z,0,undefined,x%2===0?1:.84);
for (const [x,z,rot] of [[193,60,1],[252,61,1],[307,162,1],[349,177,0],[421,86,1],[443,181,1],[126,166,0]]) prop('bench',x,z,rot);
for (const [x,z] of [[300,161],[329,176],[432,82],[449,112],[152,57],[270,57]]) prop('planter',x,z);
prop('bikeShed',253,47);prop('bin',284,82);prop('bin',148,172);prop('pallet',535,165);prop('pallet',573,153);
prop('barrier',12,110,1);prop('barrier',587,113,1);prop('barrier',278,9,1);prop('barrier',381,174,1);
export const coastalOutdoors=assembleOutdoors(coastalProps);

type SceneryId='gas_canopy'|'gas_pump'|'wash_bay'|'repair_lift'|'shop_sign'|'pier_boat'|'mooring';
type Scenery=Point & {id:SceneryId;name?:string;w:number;d:number;h:number};
const scenery=(id:SceneryId,x:number,z:number,w:number,d:number,h:number,name?:string):Scenery=>
  ({id,...coastPoint(x,z),name,w,d,h});
export const coastalScenery=[
  scenery('gas_canopy',43,56,24,12,4.5),scenery('gas_pump',38,56,1,1,1.8),scenery('gas_pump',48,56,1,1,1.8),
  scenery('wash_bay',124,145,15,16,4.4),scenery('repair_lift',34,144,4.3,7.8,2.55),
  scenery('shop_sign',161,173,.9,.45,2.9,'五金工具'),scenery('shop_sign',238,153,.9,.45,2.9,'临海旅馆'),
  scenery('shop_sign',183,18,.9,.45,2.9,'丰裕超市方向'),scenery('shop_sign',391,18,.9,.45,2.9,'07 号转播站方向'),
  scenery('pier_boat',399,198,2.1,5.6,.7),scenery('mooring',385.8,194,.45,.45,.58),scenery('mooring',394.2,194,.45,.45,.58),
];

type CoastalLootTable=(typeof lootTables)[Exclude<LootKind,'drop'>];
export type CoastalCache=ContainerSite & {kind:ContainerKind;district:DistrictId;building?:string;lootTable?:CoastalLootTable};
const hotelValue:CoastalLootTable={count:[1,2],pool:[['antiq02',210],['elec02',170],['art03',180],['life33',120],['lux02',20],['microscope',1]]};
const jewelryValue:CoastalLootTable={count:[1,2],pool:[['lux02',70],['life33',45],['antiq02',245],['mask',220],['waxSeal',45]]};
const clinicValue:CoastalLootTable={count:[2,3],pool:[['bandage',120,1,2],['medkit',300],['med06',180],['ecg',65],['heartValve',12],['heartSpecimen',4],['mat_medical_supplies',100]]};
const policeParts:CoastalLootTable={count:[2,3],pool:[['vest',260],['plate',120],['headsetScout',140],['optic_test_01',80],
  ['optic_test_02',60],['muzzle_test_01',70],['muzzle_test_02',55],['rigLight',240]]};
const provisions:CoastalLootTable={count:[1,2],pool:[['loot_bottled_water',260],['life02',140],['life06',180],['life01',120],['bandage',50],['loot_ration_stock',90]]};
const cargoGoods:CoastalLootTable={count:[2,3],pool:[['relay',230],['copper',260],['loot_adhesive_roll',190],['loot_ceramic_fuse',140],
  ['loot_contact_cleaner',130],['ind01',125],['valveBlock',40],['wireReel',3],['mat_angle_steel',100],['mat_motor',55]]};
type CacheRow=[kind:ContainerKind,x:number,z:number,floor?:number,lootTable?:CoastalLootTable,name?:string];
function indoors(id:string,rows:CacheRow[]):CoastalCache[] {
  const b=coastalBuildings.find(b=>b.id===id)!;
  return rows.map(([kind,x,z,floor=0,lootTable,name])=>({kind,name:name??containerSpecs[kind].name,district:b.district,
    x:b.x+x,z:b.z+z,h:containerSpecs[kind].h,y:floor*floorHeight,building:id,...(lootTable&&{lootTable})}));
}
const outside=(districtId:DistrictId,kind:ContainerKind,x:number,z:number):CoastalCache=>
  ({kind,name:containerSpecs[kind].name,district:districtId,...coastPoint(x,z),h:containerSpecs[kind].h});
export const coastalContainers:CoastalCache[]=[
  ...indoors('gas',[['file',9,-6],['supply',-12,-7,0,provisions]]),
  ...indoors('grocery',[['supply',-9,-7,0,provisions],['duffel',9,-7]]),
  ...indoors('garage',[['tool',-23,-12],['tool',14,-13],['file',27,-4]]),
  outside('service','tool',133,154),
  ...indoors('apartments-a',[['duffel',3,10],['file',2,-10,1],['duffel',2,10,2]]),
  ...indoors('apartments-b',[['file',-11,-10],['duffel',-11,9,1]]),
  ...indoors('home-a',[['duffel',-7,-6],['file',7,-4]]),
  ...indoors('home-b',[['duffel',-6,-7]]),...indoors('home-c',[['duffel',-6,-7],['file',7,-4]]),
  outside('residential','trash',231,57),
  ...indoors('hotel',[['file',24,-10],['duffel',-23,10,1],['duffel',-4,-10,1],['duffel',-21,10,2],
    ['file',-4,-10,2],['vault',16,-10,2,hotelValue,'高资客房保险箱']]),
  ...indoors('jewelry',[['file',-11,6],['vault',9,-7,0,jewelryValue,'珠宝保险柜']]),
  ...indoors('restaurant',[['supply',-11,-7,0,provisions],['duffel',11,9]]),
  ...indoors('hardware',[['tool',-7,-12]]),
  ...indoors('clinic',[['medical',-16,-13],['medical',3,-11],['file',-18,12],['medical',11,-13,1,clinicValue,'诊所药品储藏箱']]),
  ...indoors('police',[['file',-5,-13],['weapon',14,-12,1],['gear',11,-12,1,policeParts,'治安所装备柜']]),
  ...indoors('admin',[['file',-17,-7],['file',15,-8],['file',18,6]]),
  outside('public','medical',443,75),
  ...indoors('freight',[['supply',-34,-9,0,cargoGoods],['tool',-15,-9],['tool',11,0],['supply',32,8,0,cargoGoods]]),
  ...indoors('packing',[['tool',-24,-6],['supply',17,6,0,cargoGoods]]),
  ...indoors('dispatch',[['file',-9,-8],['file',9,8]]),
  outside('logistics','tool',528,158),
];
export const coastalLooseLoot:readonly (Point & {id:ItemId;qty:number;y?:number})[]=[
  {id:'loot_bottled_water',qty:1,...coastPoint(109,35),y:.92},
  {id:'loot_contact_cleaner',qty:1,...coastPoint(57,144),y:.96},
  {id:'life06',qty:1,...coastPoint(270,170),y:.9},
  {id:'bandage',qty:1,...coastPoint(345,45),y:.86},
  {id:'loot_adhesive_roll',qty:1,...coastPoint(540,73),y:.88},
  {id:'life01',qty:1,...coastPoint(389,197)},
];
const enemy=(district:DistrictId,kind:EnemySite['kind'],x:number,z:number,heading:number,drifter=false):EnemySite & {district:DistrictId}=>
  ({district,kind,...coastPoint(x,z),heading,...(drifter&&{drifter})});
export const coastalEnemies=[
  enemy('service','scav',52,82,1.5),enemy('service','scav',117,74,Math.PI/2),
  enemy('service','scav',61,157,Math.PI),enemy('service','scav',106,162,-1),
  enemy('residential','scav',173,71,.7),enemy('residential','scav',215,40,Math.PI),
  enemy('residential','scav',222,84,-.6),enemy('residential','scav',275,76,1.6),
  enemy('commercial','scav',160,136,0),enemy('commercial','scav',236,133,-1.6),enemy('commercial','scav',256,154,.8),
  enemy('commercial','scav',291,147,Math.PI/2),enemy('commercial','echo',319,142,0,true),
  enemy('public','scav',358,82,1.57),enemy('public','scav',428,62,Math.PI),
  enemy('public','scav',400,109,0),enemy('public','echo',424,152,1.6,true),
  enemy('logistics','scav',557,27,0),enemy('logistics','scav',529,123,0),enemy('logistics','echo',561,133,2,true),
];

const contains=(rect:Point & {w:number;d:number},x:number,z:number)=>Math.abs(x-rect.x)<rect.w/2&&Math.abs(z-rect.z)<rect.d/2;
export function coastalBuildingAt(x:number,z:number) {
  return coastalBuildings.find(b=>!b.sealed&&contains(b,x,z));
}
export function coastalArea(x:number,z:number,feet=0) {
  const building=coastalBuildingAt(x,z);
  if(building) return building.floors ?
    building.name+' · '+Math.max(1,Math.min(Math.floor((feet+.04)/floorHeight)+1,building.floors.length))+'F' : building.name;
  if(coastalQuays.some(q=>q.kind==='pier'&&contains(q,x,z))) return '海岸小码头';
  return coastalDistricts.find(zone=>contains(zone,x,z))?.name??(z>41?'沿海公共空间':'临海公路');
}
export function coastalShoreZ(x:number) {
  const index=coastalShoreline.findIndex(point=>point.x>=x);
  const last=coastalShoreline.length-1;
  if(index<=0) return coastalShoreline[index<0?last:0].z;
  const a=coastalShoreline[index-1],b=coastalShoreline[index];
  return a.z+(b.z-a.z)*((x-a.x)/(b.x-a.x));
}
export function coastalSolids():Solid[] {
  const solids=[...buildingShells(coastalBuildings),...coastalInteriors(coastalBuildings),...coastalOutdoors.solids];
  const add=(x:number,z:number,w:number,d:number,h:number,y=0,decorated=false):void=>{
    solids.push({x,z,w,d,h,y,surface:'concrete',tone:0x8b8a79,decorated});
  };
  for (const b of coastalBuildings) if (b.sealed) {
    add(b.x,b.z,b.w-.5,b.d-.5,b.h,0,true);
  }
  // The segmented barrier follows the exact shore profile. Only the pier has access south of it.
  for(const [start,end] of [[-300,84],[96,300]]) for(let a=start;a<end;a+=6) {
    const b=Math.min(end,a+6),edge=Math.min(coastalShoreZ(a),coastalShoreZ(b));
    add((a+b)/2,(edge+100)/2,b-a+.08,100-edge,1.65,0,true);
  }
  // The two rail returns retain the 12 m opening at the waterfront.
  add(84,94,.28,12,1.2,0,true);add(96,94,.28,12,1.2,0,true);
  for(const q of coastalScenery) {
    if(q.id==='gas_canopy'||q.id==='wash_bay') {
      for(const sx of [-1,1]) for(const sz of [-1,1]) add(q.x+sx*(q.w/2-.4),q.z+sz*(q.d/2-.35),.42,.42,q.h,0,true);
      add(q.x,q.z,q.w,q.d,.25,q.h-.25,true);
    }
    if(q.id==='gas_pump'||q.id==='mooring') add(q.x,q.z,q.w,q.d,q.h,0,true);
    if(q.id==='repair_lift') for(const side of [-1,1]) add(q.x+side*(q.w/2-.25),q.z-.65,.42,.64,q.h,0,true);
  }
  for(const c of coastalContainers) {
    const spec=containerSpecs[c.kind];
    solids.push({x:c.x,z:c.z,w:spec.w,d:spec.d,h:c.h,y:c.y??0,surface:'steel',decorated:true});
  }
  return solids;
}
