import { buildings, floorHeight, isSectorEditableSolid, sectorSolids } from './sector.ts';
import type { Building, Solid } from './sector.ts';

export type SectorEditable = {
  id:string; name:string; position:[number,number,number]; solids:Solid[]; building?:Building;
};

export const sectorBaseSolids=sectorSolids();
const assets=sectorBaseSolids.filter(isSectorEditableSolid);
const buildingsById=buildings.map((building):SectorEditable=>({
  id:'station-building-'+building.id,name:building.name,position:[building.x,0,building.z],building,
  solids:assets.filter(solid=>solid.building===building&&!solid.interiorFixture),
}));
const fixtureNames:Record<string,string>={
  sector_lab_bench:'实验工作台', sector_dorm_bed:'宿舍床', sector_patient_cot:'医疗床',
  sector_broadcast_console:'广播控制台', sector_broadcast_rack:'广播机柜',
  sector_breaker_cabinet:'配电柜', sector_pump_unit:'水泵机组',
};
const objects=assets.filter(solid=>!solid.building||solid.interiorFixture)
  .map((solid,index):SectorEditable=>{
    const building=solid.building;
    const label=solid.studio ? fixtureNames[solid.studio.id]??'设备' :
      solid.furniture?'桌台':solid.fence?'围栏':building?'设备柜':'掩体';
    const name=building ? `${building.short} ${Math.floor(solid.y/floorHeight)+1}F · ${label}` : label;
    return {id:'station-object-'+(index+1),name,position:[solid.x,solid.y,solid.z],solids:[solid]};
  });
export const sectorEditables=[...buildingsById,...objects];
