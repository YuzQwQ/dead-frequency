import type { MapId } from './raid-maps.ts';
import { bounds } from './sector-layout.ts';

export const sectorGroundOverhang=24;

export type EnvironmentConfig = {
  sky:{textureName:string; source?:string; resolution:number; rotation:number; intensity:number; zenith:number; cloud:number; horizon:number};
  fog:{near:number; far:number};
  cameraFar:number;
  light:{sky:number; ground:number; ambient:number; key:number; keyIntensity:number};
  terrain:{inner:number; edge:number; grass:number; soil:number};
  forest:{seed:number; near:number; far:number; dark:number; light:number};
  mountains:readonly {radius:number; height:number; color:number; phase:number}[];
};

export const environments:Partial<Record<MapId,EnvironmentConfig>>={
  sector07:{
    sky:{textureName:'sky_overcast_01',resolution:4096,rotation:0,intensity:1,zenith:0x465762,cloud:0x71838a,horizon:0xa7b4ad},
    fog:{near:105,far:1900},
    cameraFar:2600,
    light:{sky:0xd0dfe6,ground:0x82907b,ambient:1.68,key:0xe3ebed,keyIntensity:.94},
    terrain:{inner:bounds+sectorGroundOverhang,edge:400,grass:0x697b61,soil:0x77786a},
    forest:{seed:702,near:226,far:393,dark:0x354b40,light:0x536b58},
    mountains:[
      {radius:880,height:175,color:0x687d72,phase:.6},
      {radius:1540,height:263,color:0x8c9b95,phase:2.9},
    ],
  },
};
