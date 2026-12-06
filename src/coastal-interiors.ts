import type { CoastalBuilding } from './coastal-layout.ts';
import type { Solid } from './sector.ts';
import { floorHeight } from './sector-layout.ts';
import { addFloorStructure } from './sector-interiors.ts';
import { studioSize } from './studio-placement.ts';
import type { StudioAssetId } from './studio-placement.ts';

const furnitureTone=0x777564;
const steelTone=0x657977;
type Furniture=(x:number,z:number,w:number,d:number,h?:number,tone?:number)=>void;
type Partition=(axis:'x'|'z',cross:number,from:number,to:number,doors?:readonly number[])=>void;
type Model=(id:StudioAssetId,x:number,z:number,turn?:boolean)=>void;

function rooms(partition:Partition,side:-1|1,depth:number,from:number,cuts:readonly number[],to:number,doors:readonly number[]) {
  const corridor=side*3.6, outside=side*depth;
  partition('x',corridor,from,to,doors);
  for(const x of [from,...cuts,to]) partition('z',x,Math.min(outside,corridor),Math.max(outside,corridor));
}

function hotel(floor:number,partition:Partition,desk:Furniture,model:Model) {
  if(floor===0) {
    partition('x',-7,-32.5,-5,[-11]);
    desk(-13,-3,8,1.4);
    desk(-24,4,5,1);
    desk(-20,9,5,1.6,.55);
    model('market_staff_locker',-27,-10,true);
    return;
  }
  if(floor===1) {
    rooms(partition,-1,17.5,-32.5,[-5],21,[-17,9]);
    rooms(partition,1,17.5,-32.5,[],0,[-18]);
    for(const [x,z] of [[-24,-12],[10,-12],[-27,12]]) model('sector_dorm_bed',x,z);
  } else {
    rooms(partition,-1,17.5,-32.5,[8],21,[-11,15]);
    rooms(partition,1,17.5,-32.5,[-11],9,[-22,0]);
    for(const [x,z] of [[-21,-12],[12,-13],[-26,12],[5,12]]) model('sector_dorm_bed',x,z);
    desk(17,-14,3,1.25);
  }
  for(const [x,z] of [[-16,-9],[5,-9],[-15,9]]) desk(x,z,2.6,.8);
}

function apartment(b:CoastalBuilding,floor:number,partition:Partition,desk:Furniture,model:Model) {
  const a=b.id==='apartments-a';
  const left=a?-3:-b.w/2, right=a?b.w/2:11.2;
  const mid=(left+right)/2, width=right-left;
  const doors=width>24?[left+width*.25,left+width*.76]:[mid];
  rooms(partition,-1,b.d/2,left,width>24?[mid]:[],right,doors);
  rooms(partition,1,b.d/2,left,width>24?[mid]:[],right,doors);
  for(const side of [-1,1]) {
    for(const x of doors) {
      model('sector_dorm_bed',x+2.6,side*(b.d/2-3),floor%2===0);
      desk(x-1.6,side*(b.d/2-2.35),2.6,1.35);
    }
  }
  if (floor===0&&!a) desk(-17,0,3.2,.9);
}

export function coastalInteriors(buildings:readonly CoastalBuilding[]):Solid[] {
  const solids:Solid[]=[];
  for(const b of buildings) {
    if(b.sealed) continue;
    for(let floor=0;floor<(b.floors?.length??1);floor++) {
      const y=floor*floorHeight;
      addFloorStructure(b,floor,solids);
      const desk:Furniture=(x,z,w,d,h=.9,tone=furnitureTone)=>{
        solids.push({x:b.x+x,z:b.z+z,w,d,h,y,surface:'wood',tone,furniture:true});
      };
      const unit:Furniture=(x,z,w,d,h=1.65,tone=steelTone)=>{
        solids.push({x:b.x+x,z:b.z+z,w,d,h,y,surface:'steel',tone});
      };
      const model:Model=(id,x,z,turn=false)=>{
        const [w,h,d]=studioSize(id);
        solids.push({x:b.x+x,z:b.z+z,w:turn?d:w,d:turn?w:d,h,y,surface:'steel',studio:{id,yaw:turn?Math.PI/2:0}});
      };
      const partition:Partition=(axis,cross,from,to,doors=[])=>{
        const h=Math.min(b.h,2.99),horizontal=axis==='x';
        if(Math.abs(cross)===(horizontal?b.d:b.w)/2)return;
        const span=(a:number,c:number,base=0)=>{
          if(c-a<=.01)return;
          const length=c-a, center=(a+c)/2;
          solids.push({x:b.x+(horizontal?center:cross),z:b.z+(horizontal?cross:center),
            w:horizontal?length:.18,d:horizontal?.18:length,h:h-base,y:y+base,surface:'concrete',tone:b.tint});
        };
        let cursor=from;
        for(const door of doors) {
          span(cursor,door-1.35);
          span(door-1.35,door+1.35,2.4);
          cursor=door+1.35;
        }
        span(cursor,to);
      };
      switch(b.theme) {
        case 'gas':
          partition('x',-4,-18.5,-4,[-10]);
          desk(7,-2,7,1.1);
          desk(-1,-7,4,1.1);
          for(const x of [-11,-6,3]) model('market_gondola_bay',x,4);
          break;
        case 'grocery':
          partition('x',-4,-14.5,-4,[-9]);
          desk(-3,6,3.8,1.3,.92);
          for(const x of [4,8,11]) model('market_gondola_bay',x,0,true);
          for(const x of [1,4,7]) model('market_upright_cooler_bay',x,-8);
          break;
        case 'garage':
          partition('z',24,-19,-7,[-13]);
          desk(0,-7,5,1.15,.96);desk(9,7,6,1.4,.92);
          desk(28,-10,5,1.2);unit(-30,-1,1.4,12);unit(18,-15,5,1.2);
          break;
        case 'apartments':
          apartment(b,floor,partition,desk,model);
          break;
        case 'home':
          partition('x',-1,-b.w/2,1,[-4]);
          desk(6,4,4.5,1.6,.76);
          desk(-4,5,3,1.4,.8);
          model('sector_dorm_bed',-4,-4);
          model('market_kitchen_prep_sink',8,0,true);
          break;
        case 'hardware':
          for(const x of [-9,-3,3,9]) for(const z of [-6,0,6]) model('market_gondola_bay',x,z,true);
          desk(6,15,5,1.1);
          break;
        case 'hotel':
          hotel(floor,partition,desk,model);
          break;
        case 'jewelry':
          partition('x',-3,-15,15,[4]);
          for(const x of [-10,-5,5,10]) unit(x,1.6,3.5,1.25,1.03,0x687e7d);
          desk(9,-9.6,5,1.05);unit(-9,-8,5.3,1.5);
          break;
        case 'restaurant':
          partition('x',1,-18.5,18.5,[-4,9]);
          desk(0,-5,5,1.4,.9);
          for(const x of [-13,-8,5,12]) desk(x,6,3,1.8,.74);
          model('market_kitchen_prep_sink',-7,-9);
          model('market_kitchen_prep_sink',2,-9);
          break;
        case 'clinic':
          rooms(partition,-1,21,-25.5,[-7,5],12,[-17,-1,9]);
          rooms(partition,1,21,-25.5,[-3],12,[-13,5]);
          if(floor===0) desk(-5,6,5,1.8,.86);
          for(const [x,z] of [[-20,-9],[-8,11],[3,13]]) model('sector_patient_cot',x,z);
          unit(9,-18,5,1.2,2);
          break;
        case 'police':
          rooms(partition,-1,20.5,-10,[7],22.5,[-2,15]);
          rooms(partition,1,20.5,-10,[7],22.5,[-2,15]);
          desk(4,1,4.5,1.5);
          desk(13,-16,5,1.5);
          for(const x of [14,16,18]) model('market_staff_locker',x,-17);
          unit(-18,10,2.5,5,1.88);
          break;
        case 'admin':
          partition('x',-3,-28.5,28.5,[-12,12]);
          for(const x of [-9,0,9]) desk(x,-7,4.6,1.5);
          for(const x of [-16,-7,7,16]) desk(x,5,3.8,1.1,.55);
          unit(24,-10,5,1.35,1.85);
          break;
        case 'freight':
          // Break the rack rows so the longitudinal aisle has two lateral exits.
          for(const [x,z,span] of [[-25,-6,8],[-18,6,10],[-7,-7,8],[9,8,6],[18,-6,10],[25,7,7]]){
            for(let offset=-span/2;offset<span/2;offset+=2) model('market_gondola_bay',x,z+offset,true);
          }
          unit(-33,8,4,4,2.3);unit(34,-8,5.5,3,2.4);unit(14,10,3,3,1.65);
          break;
        case 'packing':
          desk(0,-2,6,1.45,.88);desk(-14,3,5,1.45);desk(12,2,5,1.45);
          unit(-29,-6,5,2.5,1.9);unit(26,-6,5,2.5,1.9);unit(33,5,6,2.5,1.72);
          break;
        case 'dispatch':
          partition('x',1,-15.5,15.5,[-5,7]);
          desk(-4,-8,4,1.35);desk(5,-8,4,1.35);desk(-10,8,3.5,1.35);
          model('market_staff_locker',12,-10);
          break;
      }
    }
  }
  return solids;
}
