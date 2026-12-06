
import type { EnemyKind, ItemId, WeaponId, lootTables } from './data.ts';
import { bounds, buildings, centralPlaza, containerSites, containerSpecs, fences, floorHeight, obstacles, starts, zones } from './sector-layout.ts';
import type { ContainerKind } from './sector-layout.ts';
import type { StudioPlacement } from './studio-placement.ts';
import { indoorSolids, levelAt } from './sector-interiors.ts';
import { connectorProps, perimeterProps } from './sector-connectors.ts';
import { assembleOutdoors } from './outdoor-models.ts';

export { bounds, buildings, centralPlaza, containerSites, containerSpecs, enemySites, exits, fences, floorHeight, highValueBuildings, obstacles, pads, reservedExits, roads, starts, towers, zones } from './sector-layout.ts';
export type { ContainerKind } from './sector-layout.ts';
export { flightFor, levelAt } from './sector-interiors.ts';

export type Surface = 'concrete' | 'steel' | 'wood' | 'glass' | 'sand';
export type Point = {x:number; z:number};
export type Solid = Point & {w:number; d:number; h:number; y:number; surface:Surface; tone?:number; rail?:boolean; furniture?:boolean; fence?:boolean; decorated?:boolean; studio?:Omit<StudioPlacement,'x'|'y'|'z'>;
  building?:Building; interiorFixture?:boolean; hitParts?:Solid[];
  architecture?:{building:Building;kind:'shell'|'partition'|'deck';level:number;outside?:'n'|'s'|'w'|'e'}};
export type Building = Point & {
  id:string; name:string; short:string; sign:string; w:number; d:number; h:number;
  doors:Partial<Record<'n'|'s'|'e'|'w',number[][]>>; tint:number; light:number;
  windows?:Partial<Record<'n'|'s'|'e'|'w',number[][]>>;
  floors?:string[]; stair?:Point;
};
export type ContainerSite = Point & {name:string; kind:ContainerKind; h:number; y?:number; lootTable?:(typeof lootTables)[ContainerKind];
  guaranteed?:readonly ItemId[]};
export type Exit = Point & {id:string; name:string; radius:number};
export type Start = Point & {id:string; name:string; heading:number};
export type EnemySite = Point & {kind:EnemyKind; heading:number;drifter?:boolean;weapon?:WeaponId};

export const outdoors=assembleOutdoors([...connectorProps,...perimeterProps]);

export function buildingShells(layout:readonly Building[]):Solid[] {
  const solids:Solid[]=[];
  const add=(x:number,z:number,w:number,d:number,h:number,y=0,surface:Surface='concrete',tone?:number)=>
    solids.push({x,z,w,d,h,y,surface,tone});
  const wall=(center:number,fixed:number,length:number,horizontal:boolean,height:number,base:number,doors:number[][],windows:number[][],building:Building,level:number,side:'n'|'s'|'w'|'e')=>{
    let cursor=center-length/2;
    const segment=(a:number,b:number,h:number,y=0,surface:Surface='concrete')=>{
      if (b-a<.02 || h<=0) return;
      const mid=(a+b)/2, thickness=surface==='glass'?.10:.32;
      add(horizontal?mid:fixed,horizontal?fixed:mid,horizontal?b-a:thickness,horizontal?thickness:b-a,
        h,base+y,surface,surface==='glass'?undefined:building.tint);
      if (surface!=='glass') solids.at(-1)!.architecture={building,kind:'shell',level,outside:side};
    };
    const cuts=[...doors.map(([p,w])=>({p,w,window:false})),...windows.map(([p,w])=>({p,w,window:true}))];
    for (const {p,w,window} of cuts.sort((a,b)=>a.p-b.p)) {
      const left=p-w/2,right=p+w/2;
      segment(cursor,left,height);
      if (window) {
        segment(left,right,1.24);
        segment(left,right,height-2.39,2.39);
        segment(left,right,1.15,1.24,'glass');
      } else segment(left,right,height-2.85,2.85);
      cursor=right;
    }
    segment(cursor,center+length/2,height);
  };
  for (const b of layout) {
    const first=solids.length;
    const levels=b.floors?.length??1;
    for (let level=0;level<levels;level++) {
      const y=level*floorHeight,height=levels===1?b.h:floorHeight;
      for (const side of ['n','s','w','e'] as const) {
        const horizontal=side==='n'||side==='s';
        const center=horizontal?b.x:b.z,length=horizontal?b.w:b.d;
        const fixed=(horizontal?b.z:b.x)+(horizontal?b.d:b.w)*(side==='s'||side==='e'?.5:-.5);
        const windows=level===0 ? b.windows?.[side]??[]
          : [-.32,-.12,.12,.32].map(fraction=>[center+length*fraction,Math.min(4.4,length*.13)]);
        wall(center,fixed,length,horizontal,height,y,level===0?b.doors[side]??[]:[],windows,b,level,side);
      }
    }
    add(b.x,b.z,b.w+.55,b.d+.55,.29,b.h,'steel',0x424f49);
    for (let i=first;i<solids.length;i++) solids[i].building=b;
  }
  return solids;
}

export function sectorSolids() {
  const solids=[...obstacles,...fences.map(fence=>({...fence,fence:true})),...outdoors.solids,...indoorSolids(),...buildingShells(buildings)];
  const add=(x:number,z:number,w:number,d:number,h:number,y=0,surface:Surface='concrete')=>
    solids.push({x,z,w,d,h,y,surface,tone:undefined});
  for (const sign of [-1,1]) {
    add(0,sign*bounds,bounds*2+.4,.52,3.45);
    add(sign*bounds,0,.52,bounds*2,3.45);
  }
  // Keep these last so the renderer can use the decorated container models.
  for (const c of containerSites) {
    const spec=containerSpecs[c.kind];
    add(c.x,c.z,spec.w,spec.d,spec.h,c.y??0,'steel');
  }
  return solids;
}

export function isSectorEditableSolid(solid:Solid) {
  return Boolean(solid.building || obstacles.includes(solid) || (solid.fence && !outdoors.solids.includes(solid)));
}

export function buildingAt(x:number,z:number) {
  return buildings.find(b=>Math.abs(x-b.x)<b.w/2 && Math.abs(z-b.z)<b.d/2);
}

export function areaAt(x:number,z:number,feet=0) {
  const building=buildingAt(x,z);
  if (building) {
    const level=levelAt({x,z},feet);
    return building.floors ? building.name+' · '+(level+1)+'F' : building.name;
  }
  const entry=starts.find(start=>Math.hypot(x-start.x,z-start.z)<12);
  if (entry) return entry.name;
  const contains=(zone:{x:number;z:number;w:number;d:number})=>Math.abs(x-zone.x)<zone.w/2 && Math.abs(z-zone.z)<zone.d/2;
  if (contains(centralPlaza)) return '中央广场';
  return zones.find(contains)?.name ?? (Math.abs(x)<8||Math.abs(z)<8?'十字主路':'外围维护道路');
}
