import { Box3, Matrix4, Vector3 } from 'three';
import { moduleById } from './map-modules.ts';
import type { MapModule } from './map-modules.ts';
import { newLayout, repeatedPositions, stationLayout, withEditableSector } from './map-layout.ts';
import type { Coordinates, MapPlacement } from './map-layout.ts';
import { assembleOutdoors, outdoorLampLight } from './outdoor-models.ts';
import { connectorProps, perimeterProps } from './sector-connectors.ts';
import { sectorBaseSolids } from './sector-editables.ts';
import { containerSites, containerSpecs, obstacles, outdoors } from './sector.ts';
import type { ContainerSite, Solid } from './sector.ts';
import { studioFootprintCenter, studioSize } from './studio-placement.ts';

const layout=stationLayout();
const original=withEditableSector({...newLayout(),reference:'sector07'});
const rows=new Map(layout.placements.map(row=>[row.id,row]));
const base=new Map(original.placements.map(row=>[row.id,row]));
const sameTransform=(stock:MapPlacement,row:MapPlacement)=>stock.module===row.module&&
  stock.yaw===row.yaw&&stock.tint===row.tint&&row.extension.count===1&&
  stock.position.every((value,index)=>value===row.position[index])&&stock.scale.every((value,index)=>value===row.scale[index]);
const unchanged=(stock:MapPlacement)=>{
  const row=rows.get(stock.id);
  return row&&sameTransform(stock,row);
};

const hidden=new Set(outdoors.solids);
for (const item of original.placements) {
  const module=moduleById.get(item.module);
  if (module?.source==='sector'&&!unchanged(item))
    for (const solid of module.asset.solids) hidden.add(solid);
}
export const stationTerrain=sectorBaseSolids.slice(0,-containerSites.length).filter(solid=>!hidden.has(solid));
const stationOutdoorProps=[...connectorProps,...perimeterProps].filter((_,index)=>
  unchanged(base.get('sector-'+(index+1))!));
export const stationOutdoors=assembleOutdoors(stationOutdoorProps);

const originalLoot=new Map(containerSites.map((site,index)=>['reference-container-sector07-'+(index+1),site]));
export type StationContainer=ContainerSite & {yaw:number;scale:Coordinates; placementId:string};
export const stationContainers:StationContainer[]=[];
const containerCollision:Solid[]=[];
const sceneryCollision:Solid[]=[];
export type StationProp={item:MapPlacement;position:Coordinates;module:Exclude<MapModule,{source:'container'}>};
export const stationScenery:StationProp[]=[];

const box=new Box3(),matrix=new Matrix4(),scale=new Matrix4(),center=new Vector3(),size=new Vector3();
function placedSolid(solid:Solid,anchor:Coordinates,position:Coordinates,yaw:number,stretch:Coordinates):Solid {
  const [x,y,z]=anchor;
  box.min.set(solid.x-x-solid.w/2,solid.y-y,solid.z-z-solid.d/2);
  box.max.set(solid.x-x+solid.w/2,solid.y-y+solid.h,solid.z-z+solid.d/2);
  matrix.makeRotationY(yaw).multiply(scale.makeScale(...stretch)).setPosition(...position);
  box.applyMatrix4(matrix).getCenter(center);
  box.getSize(size);
  return {...solid,x:center.x,z:center.z,y:box.min.y,w:size.x,d:size.z,h:size.y};
}

for (const item of layout.placements) {
  const module=moduleById.get(item.module)!;
  const stock=base.get(item.id);
  const yaw=item.yaw*Math.PI/180;
  if (module.source==='container') {
    const kind=module.asset,spec=containerSpecs[kind];
    const local:Solid={x:0,z:0,y:0,w:spec.w,d:spec.d,h:spec.h,surface:'steel'};
    for (const [index,position] of repeatedPositions(item,[spec.w,spec.h,spec.d]).entries()) {
      const shape=placedSolid(local,[0,0,0],position,yaw,item.scale);
      const former=originalLoot.get(item.id);
      stationContainers.push({...(former?.kind===kind&&index===0?former:{}),kind,placementId:item.id,
        name:item.label??module.name,x:position[0],y:position[1],z:position[2],h:shape.h,yaw,scale:item.scale});
      containerCollision.push(shape);
    }
    continue;
  }
  if (stock&&sameTransform(stock,item)) continue;
  const anchor:Coordinates=module.source==='sector'?module.asset.position:[0,0,0];
  let solids:Solid[];
  if (module.source==='sector') solids=module.asset.solids;
  else if (module.source==='outdoor') solids=assembleOutdoors([
    {kind:module.asset,x:0,z:0,quarter:0,scale:1,color:item.tint},
  ]).solids;
  else {
    const [w,h,d]=studioSize(module.asset),[x,z]=studioFootprintCenter(module.asset);
    solids=[{x,z,y:0,w,h,d,surface:'steel'}];
  }
  const w=solids.length?Math.max(...solids.map(s=>s.x+s.w/2))-Math.min(...solids.map(s=>s.x-s.w/2)):0;
  const d=solids.length?Math.max(...solids.map(s=>s.z+s.d/2))-Math.min(...solids.map(s=>s.z-s.d/2)):0;
  for (const position of repeatedPositions(item,[w,0,d])) {
    stationScenery.push({item,position,module});
    sceneryCollision.push(...solids.map(solid=>placedSolid(solid,anchor,position,yaw,item.scale)));
  }
}

export const stationCollision=[...stationTerrain,...stationOutdoors.solids,...sceneryCollision,...containerCollision];
export const stationStreetLights=[
  ...stationOutdoorProps.filter(prop=>prop.kind==='lamp').map(({x,z,quarter,scale})=>outdoorLampLight(x,0,z,quarter*Math.PI/2,scale,scale)),
  ...stationScenery.flatMap(({item,position,module})=>module.source==='outdoor'&&module.asset==='lamp' ?
    [outdoorLampLight(...position,item.yaw*Math.PI/180,item.scale[1],item.scale[2])] : []),
];
export const stationMeshFences=sceneryCollision.filter(solid=>solid.hitParts?.length===0);
export const stationCover=[
  ...obstacles.filter(solid=>!hidden.has(solid)),
  ...[...stationOutdoors.solids,...sceneryCollision].filter(solid=>
    solid.y<.5&&solid.h>.4&&Math.max(solid.w,solid.d)>2&&!solid.building&&!solid.fence&&solid.hitParts?.length!==0),
];
