import type { Point } from './sector.ts';
import type { OutdoorProp } from './outdoor-models.ts';
import { centralPlaza } from './sector-layout.ts';

type Surface='asphalt'|'concrete'|'pavers'|'grass'|'gravel'|'walk'|'dirt';
type Patch=Point & {w:number;d:number;surface:Surface;marks?:'parking'|'plaza'|'checkpoint';long?:boolean};
const prop=(kind:OutdoorProp['kind'],x:number,z:number,quarter=0,color?:number,scale=1):OutdoorProp=>({kind,x,z,quarter,color,scale});

export const connectorPaving:Patch[]=[
  {...centralPlaza,surface:'pavers',marks:'plaza'},
];
export const connectorProps:OutdoorProp[]=[
  prop('car',-72,-52,1,0x696d5f),prop('car',-61,-52,1,0x64757a),prop('car',-51,-52,1,0x89746a),
  prop('pallet',-71,79),prop('pallet',-73,94),prop('spool',-82,104),
  prop('bench',24,18),prop('bench',-23,-17),prop('lamp',-16,13),prop('lamp',16,-13),
  prop('planter',27,-16,1),prop('planter',-27,15,1),prop('stationWall',16,19),
  prop('lamp',-11,-79),prop('lamp',11,109),prop('lamp',115,114),
];
export const connectorSigns=[
  {x:16,z:19.30,y:1.40,text:'07 号转播站'},
];
export const perimeterProps:OutdoorProp[]=[
  ...[-143,-127,-78,-52,-25,27,53,75,105,150].map((z,i)=>prop('tree',-180,z,i%4)),
  ...[-145,-130,-105,-72,-34,26,48,71,140,153].map((z,i)=>prop('tree',178,z,i%4)),
  ...[-143,-111,-79,-47,47,80,113,142].map((x,i)=>prop('tree',x,180,i%4)),
  ...[-143,-111,-78,-47,48,78,110,143].map((x,i)=>prop('tree',x,-181,i%4)),
  prop('berm',-181,-43,1),prop('berm',179,132,1),prop('berm',-112,184),
];

export const primaryRoadPaths=[
  {from:{x:-185,z:4},to:{x:185,z:4}},
  {from:{x:4,z:-181},to:{x:4,z:181}},
] as const;
