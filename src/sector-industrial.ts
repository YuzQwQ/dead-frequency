import { groundArea as area, groundPatch as patch, groundStrips, groundSurfaceAt } from './sector-ground.ts';
import type { GroundPatch } from './sector-ground.ts';

export type IndustrialSurface='grass'|'concrete'|'asphalt'|'gravel';

export const industrialDistrict=area(-184,20,-20,184);
export const industrialAreas=[
  {id:'containers',label:'集装箱堆放区',labelX:-134,labelZ:36,...area(-165,36,-99,65)},
  {id:'loading',label:'货运装卸场',labelX:-72,labelZ:57,...area(-98,55,-45,111)},
  {id:'stockpile',label:'露天堆料区',labelX:-146,labelZ:128,...area(-172,102,-116,133)},
  {id:'repair',label:'车辆维修场',labelX:-92,labelZ:174,...area(-106,126,-77,175)},
  {id:'power',label:'室外电力设备区',labelX:-35,labelZ:74,...area(-48,72,-23,113)},
] as const;

const [yard,loading,stockpile,repair,power]=industrialAreas;
const paving:GroundPatch<IndustrialSurface>[]=[
  {...stockpile,surface:'gravel'},
  patch('gravel',-173,30,-165,134),patch('gravel',-172,133,-157,168),
  patch('gravel',-46,52,-24,72),patch('gravel',-72,159,-53,177),
  patch('gravel',-164,32,-100,36),patch('gravel',-105,168,-77,173),
  {...yard,surface:'concrete'}, {...loading,surface:'concrete'}, {...power,surface:'concrete'},
  patch('concrete',-156,65,-96,68.6),patch('concrete',-151,99,-99,108),
  patch('concrete',-104,73,-97,98),patch('concrete',-151,129,-111,137),
  patch('concrete',-149,165,-137,172),
  patch('concrete',-111,139,-101,160),patch('concrete',-65,133,-42,142),
  patch('concrete',-37,144,-28,158),patch('concrete',-105,141,-80,155),
  patch('asphalt',-184,25,-175,179),patch('asphalt',-147,114,-20,121),
  patch('asphalt',-98,25,-92,114),patch('asphalt',-178,25,-98,32),
  patch('asphalt',-177,169,-135,174),
  patch('asphalt',-55,121,-47,134),patch('asphalt',repair.x1,repair.z1,repair.x2,141),
  patch('asphalt',repair.x1,155,repair.x2,168),patch('asphalt',-161,106,-154,113),
  patch('asphalt',-134,121,-128,130),patch('asphalt',-92,119,-83,127),
  patch('asphalt',-109,167,-102,174),
];

export const industrialSurfaceAt=(x:number,z:number)=>groundSurfaceAt(paving,'grass',x,z);
export const industrialGround=groundStrips(industrialDistrict,paving,'grass');

type Mark=readonly [x:number,z:number,width:number,depth:number,angle?:number,color?:number];
const outline=(left:number,near:number,right:number,far:number):Mark[]=>[
  [(left+right)/2,near,right-left,.13],[(left+right)/2,far,right-left,.13],
  [left,(near+far)/2,.13,far-near],[right,(near+far)/2,.13,far-near],
];
const bayLines=(n:number,make:(index:number)=>Mark):Mark[]=>Array.from({length:n},(_,i)=>make(i));
const white=0xcac7b2;
export const industrialMarkings:readonly Mark[]=[
  ...outline(-161,38,-145,59),...outline(-141,38,-125,59),...outline(-121,38,-103,59),
  ...outline(-86,62,-69,78),...outline(-86,81,-69,97),...outline(-62,66,-49,101),
  ...outline(-46,78,-27,107),...outline(-102,129,-81,140),
  ...bayLines(8,i=>[-81+i*1.58,102,1.38,.19,Math.PI*.23]),
  ...bayLines(6,i=>[-95,78+i*3.8,.16,1.75]),
  ...bayLines(5,i=>[-104+i*4.9,163,.14,8,0,white]),
  ...bayLines(17,i=>[-143+i*7.5,117,4.2,.15,0,white]),
  ...bayLines(10,i=>[-94.5,30+i*8,.14,3.5,0,white]),
  ...bayLines(13,i=>[-179,32+i*10.8,.13,4,0,white]),
];
