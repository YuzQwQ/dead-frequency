import type { ContainerKind, ContainerSite, EnemySite, Exit, Point, Solid, Start } from './sector.ts';
import { containerSpecs } from './sector-layout.ts';
import { studioFootprintCenter, studioSize } from './studio-placement.ts';
import type { StudioAssetId, StudioPlacement } from './studio-placement.ts';
import { moduleById } from './map-modules.ts';
import type { MapLayout, MapPlacement } from './map-layout.ts';
import type { DoorMode, DoorSite } from './room-doors.ts';
import { assembleOutdoors } from './outdoor-models.ts';
import authoredLayout from '../assets/maps/supermarket-layout.json' with {type:'json'};

type Rect={x1:number;z1:number;x2:number;z2:number};
type Area=Rect & {name:string;color:number};
export const marketScale=1.5;
export const marketDistance=(value:number)=>value*marketScale;
const marketPosition=<T extends Point>(point:T):T=>({...point,x:marketDistance(point.x),z:marketDistance(point.z)});
const area=(name:string,color:number,x1:number,z1:number,x2:number,z2:number):Area=>({name,color,
  x1:marketDistance(x1),z1:marketDistance(z1),x2:marketDistance(x2),z2:marketDistance(z2)});
export const marketBounds={minX:marketDistance(-30),maxX:marketDistance(30),minZ:marketDistance(-40),maxZ:marketDistance(20),cell:.75};
export const warehouse=area('仓储大厅',0x817d65,-30,-40,30,-20);
export const warehouseZones=[
  area('收货区',0x938869,-29,-39,-18,-32.7),
  area('分拣打包区',0x938869,-29,-30.2,-18,-21.1),
  area('物流办公室',0x777d70,18,-39,29,-32.7),
  area('临时堆货区',0x938869,18,-30.2,29,-21.1),
];
const warehouseDoorPlan={z:-20,width:4.4,height:3.35};
export const warehouseDoor={...warehouseDoorPlan,z:marketDistance(warehouseDoorPlan.z),width:marketDistance(warehouseDoorPlan.width)};
export const rooms=[
  area('后勤仓库',0x777f68,-30,-20,-13,-11.5),area('贵重商品库',0x9c8154,-13,-20,-2.9,-11.5),
  area('食品加工厨房',0x877c69,2.9,-20,30,-11.5),
  area('设备维护室',0x677b70,-30,-11.5,-20.5,0),area('员工休息区',0x778879,-30,0,-20.5,20),
  area('安保监控室',0x827666,19.5,-11.5,30,0),area('顾客服务室',0x728a82,19.5,0,30,10),
  /* 收藏室排在办公室前面：marketArea 取第一个命中的矩形，重叠时小的必须先匹配 */
  area('经理收藏室',0x8f7a52,27,16.4,30,20),
  area('经理办公室',0x9c8154,19.5,10,30,20),
];
export const departments=[
  area('粮油副食区',0x6d795b,-16.5,-7.8,-1,-.2),area('日用百货区',0x797483,-.5,-7.8,15.6,-.2),
  area('蔬果区',0x77885e,-16.5,2,-6,10.5),area('零食饮料区',0x9b8766,-4.5,2,7,10.5),
  area('冷藏熟食区',0x68898b,8.3,2,15.6,10.5),area('收银区',0x817d67,-17.5,11,16.5,16),
  area('入口大厅',0x596a64,-17.5,16,16.5,20),
];
export const corridors=[
  area('南北连接通道',0x75816d,-2.9,-20,2.9,-11.5),
  area('北侧补货连廊',0x63705d,-20.5,-11.5,19.5,-8.5),
  area('西侧员工连廊',0x63705d,-20.5,-8.5,-17.5,20),
  area('东侧员工连廊',0x63705d,16.5,-8.5,19.5,20),
];
const marketAreas=[...warehouseZones,warehouse,...rooms,...corridors,...departments];
export function marketArea(x:number,z:number) {
  return marketAreas.find(a=>x>a.x1 && x<a.x2 && z>a.z1 && z<a.z2)?.name ?? '中央销售大厅';
}

export type MarketExitId='A'|'B';
export type MarketExit=Exit & {id:MarketExitId; control:Point & {room:string}; gate:Solid; delay:number};
const exitPlan:MarketExit[]=[
  {id:'A',name:'货运出口',x:0,z:-38.55,radius:1.45,control:{x:-28.5,z:-5.6,room:'设备维护室'},
    gate:{x:0,z:-39.8,y:0,w:3.8,h:2.55,d:.22,surface:'steel'},delay:15},
  {id:'B',name:'超市正门',x:-.5,z:18.55,radius:1.45,control:{x:28.5,z:-6.8,room:'安保监控室'},
    gate:{x:-.5,z:19.8,y:0,w:3.8,h:2.55,d:.22,surface:'glass'},delay:0},
];
export const marketExits=exitPlan.map(site=>({...marketPosition(site),control:marketPosition(site.control),
  gate:{...marketPosition(site.gate),w:marketDistance(site.gate.w),d:marketDistance(site.gate.d)}}));

const wallColor=0x777e70;
function wall(alongX:boolean,fixed:number,from:number,to:number,height:number,openings:[number,number,number?][]=[],doorHeight=2.55) {
  const segments:Solid[]=[];
  const add=(a:number,b:number,y:number,h:number)=>{
    if (b<=a || h<=0) return;
    segments.push({x:marketDistance(alongX ? (a+b)/2 : fixed),z:marketDistance(alongX ? fixed : (a+b)/2),
      w:marketDistance(alongX ? b-a : .24),d:marketDistance(alongX ? .24 : b-a),y,h,surface:'concrete',tone:wallColor});
  };
  let cursor=from;
  for (const [a,b,top=doorHeight] of openings) {add(cursor,a,0,height);add(a,b,top,height-top);cursor=b;}
  add(cursor,to,0,height);
  return segments;
}
const doorHalf=warehouseDoorPlan.width/2;
const serviceWindow={x:19.5,z1:1.1,z2:4.4};
export const marketRoomDoors:DoorSite[]=[];
function roomWall(alongX:boolean,fixed:number,from:number,to:number,
  openings:[number,number,string,string,{hinge?:1|-1;mode?:DoorMode}?][]) {
  return wall(alongX,fixed,from,to,5,openings.map(([a,b,id,name,options])=>{
    const center=(a+b)/2;
    const hinge=options?.hinge;
    const width=hinge===undefined?marketDistance(b-a):1.84;
    const height=hinge===undefined?2.55:2.18;
    marketRoomDoors.push({...marketPosition({x:alongX?center:fixed,z:alongX?fixed:center}),
      id,name,alongX,width,height,hinge,mode:options?.mode??{kind:'normal'}});
    const half=width/(2*marketScale);
    return [center-half,center+half,height];
  }));
}
export const marketWalls=[
  ...wall(true,-39.88,-30,30,5.2,[[-1.9,1.9]]),...wall(true,19.88,-30,30,5.2,[[-2.4,1.4]]),
  ...wall(false,-29.88,-40,20,5.2),...wall(false,29.88,-40,20,5.2),
  ...wall(true,warehouseDoorPlan.z,-30,30,5,[[-doorHalf,doorHalf]],warehouseDoorPlan.height),
  ...roomWall(true,-11.5,-30,-2.9,[[-18,-15.8,'stockroom','后勤仓库门']]),
  ...roomWall(true,-11.5,2.9,30,[[8.9,11.3,'kitchen','厨房门']]),
  ...roomWall(false,-13,-20,-11.5,[[-18.7,-16.5,'valuables','贵重商品库门',
    {hinge:1,mode:{kind:'locked',key:'marketStockKey',hint:'钥匙由维克托出售'}}]]),
  ...wall(false,-2.9,-20,-11.5,5),
  ...wall(false,2.9,-20,-11.5,5),
  ...roomWall(false,-20.5,-11.5,20,[[-6.6,-4.4,'maintenance','设备维护室门',{hinge:-1}],
    [1.4,3.6,'staff-north','员工休息区北门',{hinge:-1}],[8.6,10.8,'staff-south','员工休息区南门',{hinge:1}]]),
  ...roomWall(false,serviceWindow.x,-11.5,0,[[-4.7,-2.5,'security','安保监控室门',{hinge:1}]]),
  ...wall(false,serviceWindow.x,0,5.5,5,[[serviceWindow.z1,serviceWindow.z2]]),
  ...roomWall(false,serviceWindow.x,5.5,20,[[7,9.2,'service','顾客服务室门',{hinge:-1}]]),
  ...wall(true,0,-30,-20.5,5),...wall(true,0,19.5,30,5),
  ...roomWall(true,10,19.5,30,[[23.8,26,'manager','经理办公室门',{hinge:1,mode:{kind:'jammed',side:-1}}]]),
  /* 收藏室：西侧隔墙（带锁门） + 北侧隔墙，与东、南两面外墙围成一个 4.3×5.2 米的小房间 */
  ...roomWall(false,27,16.4,19.88,[[17.34,18.56,'collection','经理收藏室门',
    {hinge:-1,mode:{kind:'locked',key:'managerCollectionKey',hint:'钥匙由维克托出售'}}]]),
  ...wall(true,16.4,27,29.88,5),
  ...wall(true,-8.5,-17.5,16.5,5,[[-10,-7.4],[6,8.6]]),
  ...wall(false,-17.5,-8.5,20,5,[[-5,-2.4],[2,4.6]]),
  ...wall(false,16.5,-8.5,20,5,[[-4.8,-2.2],[1.8,4.4]]),
];

type Fixture=Solid & {style:string; placement?:StudioPlacement; outdoor?:MapPlacement};
const fixture=(style:string,x:number,z:number,w:number,d:number,h:number,tone:number,y=0):Fixture=>
  marketPosition({style,x,z,w,d,h,tone,y,surface:style==='glass' ? 'glass':'steel'});
const windowSection=(style:string,h:number,tone:number,y=0)=>{
  const {x,z1,z2}=serviceWindow;
  return fixture(style,x,(z1+z2)/2,marketDistance(.24),marketDistance(z2-z1),h,tone,y);
};
export const checkoutRegisterOffset=1.04;
const row=<T>(n:number,make:(i:number)=>T)=>Array.from({length:n},(_,i)=>make(i));
const fixedFixtures:Fixture[]=[
  ...row(3,i=>fixture('crate',-27.2+i*3.25,-36,2.45,1.9,1.25,0x977e5c)),
  ...row(3,i=>fixture('crate',-27.2+i*3.25,-22.65,2.05,1.55,.95,0x977e5c)),
  ...row(5,i=>fixture('crate',20.5+i%3*3.05,-26.9+Math.floor(i/3)*3.1,2.25,1.75,i%2===0?1.52:.96,0x9c8663)),
  fixture('cabinet',-27.9,-8,1.5,1.2,2,0x707c65),
  fixture('counter',-26.4,4.4,3.6,1.5,.8,0x8c7c5f),fixture('bench',-28.3,7,1.1,2,.55,0x726353),
  fixture('cabinet',28.3,-2,1.25,1.2,1.8,0x7c806e),
  windowSection('counter',1,0x7f8e82),windowSection('glass',1.55,0x819d9e,1),
  ...([[9,-18.3,7.5,1.3],[19,-18.3,10,1.3],[24.5,-13.4,4.4,1.1]] as const).flatMap(([x,z,w,d])=>{
    const [sinkWidth]=studioSize('market_kitchen_prep_sink');
    const wing=(w-sinkWidth)/2;
    return [-1,1].map(side=>fixture('prepWing',x+side*(sinkWidth+wing)/2/marketScale,z,wing,d,1,0x9ca5a0));
  }),
];

const fixtureStyle:Partial<Record<StudioAssetId,string>>={market_checkout_lane:'checkout',
  market_gondola_bay:'retail',market_pallet_rack:'rack',market_shopping_cart:'cart'};
export type MarketContainer=ContainerSite & {register?:true; yaw:number; scale:MapPlacement['scale']; w:number; d:number};
export const marketAuthoredLayout=authoredLayout as MapLayout;
export const marketFixtures=[...fixedFixtures];
export const marketContainers:MarketContainer[]=[];

function footprint(w:number,d:number,yaw:number) {
  const cos=Math.abs(Math.cos(yaw)),sin=Math.abs(Math.sin(yaw));
  return {w:w*cos+d*sin,d:w*sin+d*cos};
}

// The pallet rack uses one navigation footprint and separate ray surfaces for its open bays.
function rackSurfaces(placement:StudioPlacement):Solid[] {
  const [sx,sy,sz]=placement.scale??[1,1,1],yaw=placement.yaw??0;
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  const part=(x:number,y:number,z:number,w:number,h:number,d:number):Solid=>({
    x:placement.x+x*sx*cos+z*sz*sin,z:placement.z-x*sx*sin+z*sz*cos,
    y:placement.y+(y-h/2)*sy,h:h*sy,...footprint(w*sx,d*sz,yaw),surface:'steel',
  });
  return [
    ...[-.87,.87].flatMap(x=>[-.447,.447].map(z=>part(x,1.319,z,.085,2.602,.075))),
    ...[0,1.03].flatMap(y=>[
      part(0,.695+y,0,1.67,.045,.73),
      ...[-.395,.395].map(z=>part(0,.63+y,z,1.72,.095,.08)),
    ]),
  ];
}

for (const row of marketAuthoredLayout.placements) {
  const module=moduleById.get(row.module);
  if (!module||module.source==='sector') throw Error('超市布局中的模块无效 · '+row.module);
  const yaw=row.yaw*Math.PI/180,cos=Math.cos(yaw),sin=Math.sin(yaw);
  const [sx,sy,sz]=row.scale;
  const isRegister=row.module==='container-register';
  const studio=module.source==='studio' ? module.asset : undefined;
  const kind=module.source==='container' ? module.asset : isRegister?'file':undefined;
  const outdoor=module.source==='outdoor' ? assembleOutdoors([{kind:module.asset,x:0,z:0,quarter:0,scale:1}]).solids[0] : undefined;
  const spec=kind&&!isRegister?containerSpecs[kind]:undefined;
  const [width,height,depth]=spec?[spec.w,spec.h,spec.d]:studio?studioSize(studio):outdoor?[outdoor.w,outdoor.h,outdoor.d]:[0,0,0];
  const [cx,cz]=studio?studioFootprintCenter(studio):[outdoor?.x??0,outdoor?.z??0];
  const offsetX=cx*sx*cos+cz*sz*sin,offsetZ=-cx*sx*sin+cz*sz*cos;
  const alongX=row.extension.axis==='x';
  const step=(alongX?width*sx:depth*sz)+row.extension.gap;
  for (let i=0;i<row.extension.count;i++) {
    const x=row.position[0]+i*step*(alongX?cos:sin),y=row.position[1],z=row.position[2]+i*step*(alongX?-sin:cos);
    const size=footprint(width*sx,depth*sz,yaw);
    if (kind) {
      marketContainers.push({kind,name:row.label??module.name,x,z,y,h:height*sy,yaw,scale:row.scale,...size,
        ...(isRegister?{register:true as const}:{}),
        ...(row.id==='reference-container-supermarket-5'||row.id==='reference-container-supermarket-6'?
          {lootTable:{count:[1,2],pool:[['loot_bottled_water',150],['life02',100],['life06',85],['life01',70],['loot_ration_stock',80]]}}:{})});
    } else {
      const placement=studio?{id:studio,x,y,z,yaw,scale:row.scale}:undefined;
      marketFixtures.push({...size,x:x+offsetX,z:z+offsetZ,y:y+(outdoor?.y??0)*sy,h:height*sy,surface:'steel',
        style:studio?fixtureStyle[studio]??'studio':'outdoor',
        ...(placement?{placement,...(studio==='market_pallet_rack'?{hitParts:rackSurfaces(placement)}:{})}:
          {outdoor:{...row,position:[x,y,z],extension:{...row.extension,count:1}}})});
    }
  }
}
const startPlan:Start[]=[
  {id:'S01',name:'仓储大厅西侧收货区',x:-27.7,z:-31.4,heading:-Math.PI/2},
  {id:'S02',name:'仓储大厅东侧物流区',x:27.7,z:-31.4,heading:Math.PI/2},
  {id:'S03',name:'员工休息区西南',x:-28,z:12,heading:-Math.PI/2},
  {id:'S04',name:'东侧连廊南端',x:18,z:18.7,heading:0},
];
export const marketStarts=startPlan.map(marketPosition);
const enemyPlan:EnemySite[]=[
  {x:-13.2,z:-6,kind:'scav',heading:Math.PI},{x:-2,z:0.9,kind:'scav',heading:0},
  {x:8,z:10.5,kind:'scav',heading:0},{x:12,z:-10,kind:'scav',heading:-Math.PI/2},
  {x:-16,z:-14,kind:'scav',heading:Math.PI/2},{x:-12.2,z:6,kind:'echo',heading:0,drifter:true},
  {x:22,z:4,kind:'echo',heading:0},
];
export const marketEnemies=enemyPlan.map(marketPosition);

/** The navigation overlay and both physical gate instances use these bounds. */
export function marketSolids():Solid[] {
  const ceilings:Solid[]=rooms.map(r=>({x:(r.x1+r.x2)/2,z:(r.z1+r.z2)/2,w:r.x2-r.x1,d:r.z2-r.z1,y:3,h:.18,surface:'concrete',tone:0x919286}));
  const {minX,maxX,minZ,maxZ}=marketBounds;
  return [...marketWalls,...marketFixtures,...ceilings,
    {x:(minX+maxX)/2,z:(minZ+maxZ)/2,w:maxX-minX,d:maxZ-minZ,y:5,h:.25,surface:'concrete',tone:0x878b80}];
}
