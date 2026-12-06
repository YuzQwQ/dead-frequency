
import { buildings, floorHeight } from './sector-layout.ts';
import type { Building, Point, Solid } from './sector.ts';
import { studioSize } from './studio-placement.ts';
import type { StudioAssetId } from './studio-placement.ts';

type Row = [x:number,z:number,w:number,d:number,h?:number];
type Partition = [axis:'x'|'z',fixed:number,start:number,end:number,door?:number];
type Level={partitions?:Partition[];units?:Row[];desks?:Row[]};

const interiors:Record<string,Level[]> = {
  broadcast:[
    {partitions:[['x',-7,-35,15,-1],['z',-15,-18,-7,-13],['z',5,-18,-7,-13],['x',10,-35,-8,-23]],
      units:[[-23,-12,7,3,2.2],[-7,-12,7,3,2.4],[13,-11,6,3,2.3],[-27,2,4,2,2.2],[-13,8,5,2.3,1.8],[30,5,3,2,2.1]],
      desks:[[-23,13,6,1.3],[5,-2,6,1.55],[-10,12,4,1.3]]},
    {partitions:[['x',-7,-35,17,-2],['z',-14,-18,-7,-12],['z',6,-18,-7,-12],['x',10,-35,17,1],['z',-15,10,18,14]],
      units:[[-26,-12,6,2,2.2],[-4,-13,6,2,2.1],[13,-12,4,2,2.2],[-26,13,5,2,1.9]],
      desks:[[-17,4,5,1.3],[4,1,5,1.5],[9,13,5,1.5]]},
    {partitions:[['x',-8,-35,17,-12],['z',-5,-18,-8,-13],['x',10,-35,17,1],['z',-13,10,18,14]],
      units:[[-24,-14,10,2,1.75],[5,-15,6,2,1.6]],
      desks:[[-21,-2,10,1.6],[-4,2,8,1.6],[8,13,6,1.5],[-25,13,5,1.5]]},
  ],
  research:[
    {partitions:[['x',-7,-27.5,12,-3],['z',-9,-17,-7,-11],['z',7,-17,-7,-12],['x',8,-27.5,12,-1],['z',-8,8,17,13]],
      units:[[-19,-11,4,2,1.9],[10,-12,3,2,2.3],[-22,14,4,1.5,2.1],[21,-8,3,1.5,1.8]],
      desks:[[-16,-11,4,1.3],[-16,5,4,1.4],[7,2,4.5,1.4],[4,12,4.5,1.4]]},
    {partitions:[['x',-5,-27.5,12,-1],['z',-12,-17,-5,-10],['z',4,-17,-5,-10],['x',10,-27.5,12,-5]],
      units:[[-22,-11,4,2,2.2],[10,-13,3,2,2],[-18,13,4,1.5,1.9],[-5,14,4,1.1,2.1],[4,14,4,1.1,2.1]],
      desks:[[-17,0,4.5,1.4],[-2,-13,4,1.4],[6,6,3.5,1.3]]},
  ],
  security:[
    {partitions:[['x',-7,-29,12,-4],['z',-10,-16,-7,-11],['x',8,-29,12,-2],['z',6,8,16,12]],
      units:[[-18,-11,5,1.6,2.05],[2,-12,6,1.5,2.1],[17,13,5,2,2.2],[-22,13,4,2,1.8]],
      desks:[[-16,1,5,1.65],[7,4,4,1.3],[-15,12,5,1.3]]},
    {partitions:[['x',-6,-29,12,-4],['z',-11,-16,-6,-11],['x',9,-29,12,-1],['z',-11,9,16,12]],
      units:[[-23,13,4.5,1.18,1.85],[6,-12,4,1.4,1.75]],
      desks:[[-18,-6.8,5,1.1],[8,13,6,2.3],[-18,5,4,1.3],[1,2,4,1.6]]},
  ],
  warehouse:[{units:[[-15,0,2.4,21,3.5],[-6,-5,2.4,17,3.4],[4,1,2.4,20,3.6],[16,-5,2.4,11,2.7],[-17,11,5,2,1.9]]}],
  workshop:[{partitions:[['x',-8,-22.5,-5,-13]],desks:[[-13,-2,6,1.7],[0,-2,6,1.7],[10,-2,5,1.7]],
    units:[[-18,-9,3,2.2,2],[-14,5,3,2,1.95],[6,-11,6,3.2,2.3],[15,8,3.5,2,1.7]]}],
  dorm:[
    {partitions:[['x',-4,-18,6,-3],['z',-10,-13.5,-4,-8],['x',8,-18,5,-5],['z',13,6,13.5,9.5]],
      units:[[15,11,1.1,3,1.1]],
      desks:[[-13,-9,4,2,.64],[-4,-10,4,2,.64],[-12,10,4,2,.64],[-3,10,4,2,.64],[-8,1,3,1.3]]},
    {partitions:[['x',-4,-18,6,-3],['z',-10,-13.5,-4,-8],['x',9,-18,5,-5]],
      desks:[[-13,-9,4,2,.64],[-4,-10,4,2,.64],[-12,11,4,2,.64],[-3,11,4,2,.64],[-8,1,3,1.3]]},
  ],
  medical:[{partitions:[['z',1,-10,10,-1]],desks:[[-10,-5,4,1.5,.68],[-10,2,4,1.5,.68],[8,1,4,1.5,.68]],units:[[10,-7,3.5,1,1.8]]}],
  canteen:[{partitions:[['x',3,-16,16,-2]],desks:[[-10,-3,5,1.8],[2,-3,5,1.8],[10,-3,4,1.8],[-10,7,5,1.5],[3,7,3,1.4]],units:[[10,7,6,2,1.9]]}],
  transmitter:[{units:[[-7,1,2.4,10,2.4],[0,-1,2.4,8,2.5],[7,2,2.4,8,2.4]]}],
  power:[{partitions:[['z',6,-9.5,9.5,5]],units:[[-10,0,6,5,2.7],[0,-5,5,2.2,2.4],[10,1,5,4,2.8]]}],
  pump:[{units:[[-4,2,4,3,2.1],[3,-3,3,3,1.9]]}],
};

const stepCount=18;
const tread=.49;
const halfFlight=stepCount*tread/2;
const laneWidth=2.15;
const halfShaft=laneWidth+0.2;
const slab=.23;

const equipment:Record<string,StudioAssetId> = {
  broadcast:'sector_broadcast_rack',transmitter:'sector_broadcast_rack',
  power:'sector_breaker_cabinet',pump:'sector_pump_unit',
};
const furnishings:Record<string,StudioAssetId> = {
  research:'sector_lab_bench',
};

export function flightFor(building:Building,level:number) {
  const stair=building.stair!;
  const direction=level%2===0 ? -1 : 1;
  const x=building.x+stair.x+(level%2===0 ? -1 : 1)*(laneWidth/2+.10);
  const z=building.z+stair.z;
  return {x,z,direction,low:z-direction*halfFlight,high:z+direction*halfFlight,y:level*floorHeight};
}

function deck(building:Building,level:number,solids:Solid[]) {
  const b=building;
  const {x:sx,z:sz}=b.stair!;
  const north=sz-halfFlight,south=sz+halfFlight;
  const left=sx-halfShaft,right=sx+halfShaft;
  const y=level*floorHeight;
  const part=(x1:number,z1:number,x2:number,z2:number)=>{
    solids.push({x:b.x+(x1+x2)/2,z:b.z+(z1+z2)/2,w:x2-x1,d:z2-z1,h:slab,y:y-slab,surface:'concrete',tone:0x687469,
      architecture:{building:b,kind:'deck',level}});
  };
  part(-b.w/2,-b.d/2,b.w/2,north);
  part(-b.w/2,south,b.w/2,b.d/2);
  part(-b.w/2,north,left,south);
  part(right,north,b.w/2,south);
  for (const x of [left,right,sx]) {
    solids.push({x:b.x+x,z:b.z+sz,w:.095,d:halfFlight*2,h:1.0,y,surface:'steel',tone:0x6a7064,rail:true});
  }
  // Guard the openings on the landings, keeping the incoming and outgoing lanes open.
  for (const side of [-1,1]) for (const lane of [-1,1]) {
    const incoming=flightFor(b,level-1);
    const outgoing=level<(b.floors?.length??1)-1 ? flightFor(b,level) : undefined;
    const z=b.z+sz+side*halfFlight;
    const x=b.x+sx+lane*(laneWidth/2+.10);
    if ((Math.abs(incoming.high-z)<.01 && incoming.x===x) || (outgoing && Math.abs(outgoing.low-z)<.01 && outgoing.x===x)) continue;
    solids.push({x,z,w:laneWidth,d:.10,h:1,y,surface:'steel',tone:0x6a7064,rail:true});
  }
}

export function addFloorStructure(b:Building,level:number,solids:Solid[]) {
  if (level>0) deck(b,level,solids);
  if (level>=(b.floors?.length??1)-1) return;
  const route=flightFor(b,level);
  const y=level*floorHeight;
  for (let i=0;i<stepCount;i++) {
    const top=y+(i+1)*floorHeight/stepCount;
    const bottom=level===0 ? y : top-.19;
    solids.push({x:route.x,z:route.low+route.direction*(i+.5)*tread,w:laneWidth,d:tread+.012,
      h:top-bottom,y:bottom,surface:'steel',tone:0x798279});
  }
}

export function indoorSolids() {
  const solids:Solid[]=[];
  for (const b of buildings) {
    const first=solids.length;
    const levels=b.floors?.length??1;
    for (let level=0;level<levels;level++) {
      const y=level*floorHeight;
      addFloorStructure(b,level,solids);
      const layout=interiors[b.id]?.[level];
      const add=(x:number,z:number,w:number,d:number,h:number,surface:Solid['surface'],tone:number,extra?:Partial<Solid>) =>
        solids.push({x:b.x+x,z:b.z+z,w,d,y,h,surface,tone,interiorFixture:!extra?.architecture,...extra});
      for (const [axis,fixed,start,end,door] of layout?.partitions??[]) {
        const span=(from:number,to:number,height=Math.min(2.98,b.h),offset=0)=>{
          if (to-from<.02) return;
          const center=(from+to)/2,len=to-from;
          add(axis==='x'?center:fixed,axis==='x'?fixed:center,axis==='x'?len:.19,axis==='x'?.19:len,height,'concrete',b.tint,
            {y:y+offset,architecture:{building:b,kind:'partition',level}});
        };
        if (door===undefined) span(start,end);
        else {span(start,door-1.55);span(door+1.55,end);span(door-1.55,door+1.55,.56,2.42);}
      }
      const placeRow=(id:StudioAssetId,[x,z,w,d]:Row)=>{
        const [modelW,modelH,modelD]=studioSize(id);
        const alongX=w>=d;
        const rotate=id==='sector_patient_cot'||!alongX;
        const width=rotate?modelD:modelW, depth=rotate?modelW:modelD;
        const span=alongX?w:d, natural=alongX?width:depth;
        const count=Math.max(1,Math.floor(span/natural));
        const fittedW=Math.min(width,alongX?w/count:w);
        const fittedD=Math.min(depth,alongX?d:d/count);
        const pitch=Math.min(span/count,natural+.06);
        for (let i=0;i<count;i++) {
          const offset=(i-(count-1)/2)*pitch;
          add(x+(alongX?offset:0),z+(alongX?0:offset),fittedW,fittedD,modelH,'steel',0x647169,
            {studio:{id,yaw:rotate?Math.PI/2:0,scale:[(rotate?fittedD:fittedW)/modelW,1,(rotate?fittedW:fittedD)/modelD]}});
        }
      };
      for (const row of layout?.units??[]) {
        const id=equipment[b.id];
        const [x,z,w,d,h=1.65]=row;
        if (id) placeRow(id,row);
        else add(x,z,w,d,h,'steel',0x647169);
      }
      for (const row of layout?.desks??[]) {
        const [x,z,w,d,h=.94]=row;
        let id:StudioAssetId|undefined=furnishings[b.id];
        if ((b.id==='broadcast'&&level===2)||(b.id==='security'&&level===0&&x===-16))
          id='sector_broadcast_console';
        if (b.id==='dorm'&&h===.64) id='sector_dorm_bed';
        if (b.id==='medical'&&h===.68) id='sector_patient_cot';
        if (id) placeRow(id,row);
        else add(x,z,w,d,h,'wood',0x726759,{furniture:true});
      }
    }
    for (let i=first;i<solids.length;i++) solids[i].building=b;
  }
  return solids;
}

export function levelAt(point:Point,feet:number) {
  const b=buildings.find(b=>b.floors&&Math.abs(point.x-b.x)<b.w/2&&Math.abs(point.z-b.z)<b.d/2);
  if (!b?.floors) return 0;
  return Math.min(b.floors.length-1,Math.floor((feet+.04)/floorHeight));
}
