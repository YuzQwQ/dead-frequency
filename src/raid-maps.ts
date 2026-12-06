import { EXTRACT_SECONDS, RAID_SECONDS } from './data.ts';
import { areaAt, bounds, buildingAt, enemySites, exits, starts } from './sector.ts';
import { stationContainers } from './sector-authored.ts';
import { marketArea, marketBounds, marketContainers, marketEnemies, marketExits, marketStarts } from './supermarket.ts';
import { coastalArea, coastalBounds, coastalBuildingAt, coastalContainers, coastalEnemies, coastalExits, coastalStarts } from './coastal-layout.ts';

export const raidMaps={
  sector07:{id:'sector07',name:'07 号转播站',seconds:RAID_SECONDS,extractSeconds:EXTRACT_SECONDS,
    nav:{minX:-bounds,maxX:bounds,minZ:-bounds,maxZ:bounds,cell:2},
    starts,enemySites,containers:stationContainers,exits,area:areaAt,indoors:(x:number,z:number)=>Boolean(buildingAt(x,z))},
  supermarket:{id:'supermarket',name:'丰裕超市',seconds:600,extractSeconds:5,nav:marketBounds,
    starts:marketStarts,enemySites:marketEnemies,containers:marketContainers,exits:marketExits,area:marketArea,indoors:()=>true},
  coastal_highway:{id:'coastal_highway',name:'临海公路街区',seconds:1800,extractSeconds:EXTRACT_SECONDS,nav:coastalBounds,
    starts:coastalStarts,enemySites:coastalEnemies,containers:coastalContainers,exits:coastalExits,
    area:coastalArea,indoors:(x:number,z:number)=>Boolean(coastalBuildingAt(x,z))},
} as const;
export type MapId=keyof typeof raidMaps;
export type RaidMap=(typeof raidMaps)[MapId];
