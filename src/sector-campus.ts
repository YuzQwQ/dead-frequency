import { roads } from './sector-layout.ts';
import { groundArea, groundPatch as patch, groundStrips, groundSurfaceAt } from './sector-ground.ts';
import type { GroundPatch } from './sector-ground.ts';

export type CampusSurface='grass'|'concrete'|'asphalt'|'pavers';
export const campusDistrict=groundArea(19,20,187,187);
export const campusPlaza={x:125,z:121,label:'公共休憩广场'};

const paving:GroundPatch<CampusSurface>[]=[
  // Shared paths and entrance aprons around the four existing buildings.
  patch('concrete',24,34,179,53),patch('concrete',39,50,111,58),
  patch('concrete',128,50,174,65),patch('concrete',68,22,84,36),
  patch('concrete',147,22,159,36),patch('concrete',34,58,46,86),
  patch('concrete',103,59,136,103),patch('concrete',137,85,165,105.5),
  patch('concrete',54,90,98,105.5),patch('concrete',101,103,184,113),
  patch('concrete',22,101,53,115),patch('concrete',28,113,54,132),
  patch('concrete',22,149,54,155),patch('concrete',37,130,63,161),
  patch('concrete',53,126,90,132.5),patch('concrete',90,132.5,102,161),
  patch('concrete',62,159.5,77,184),patch('concrete',128,129,167,135.5),
  patch('concrete',122,135.5,135,159),patch('concrete',167,132,179,161),
  patch('concrete',151,156.5,162,184),patch('concrete',22,174,176,177.5),
  patch('concrete',175,49,181,177.5),
  // Plaza, planting walks and paved edges around the reserved south recreation lawn.
  patch('pavers',47,94,103,102.5),patch('pavers',92,112,171,132),
  patch('pavers',106,89,132,105.5),patch('pavers',96,130,102,170),
  patch('pavers',97,165,133,173),patch('pavers',128,129,135,167),
  patch('pavers',128,157,172,169),patch('pavers',34,134,54,141),
  patch('pavers',38,156,59,164),patch('pavers',137,60,166,65),
  // Plain access surfaces in phase one. The existing two road footprints stay exact.
  patch('asphalt',29,38,173,45),patch('asphalt',70,23,81,38),
  patch('asphalt',170,43,176,65),patch('asphalt',165,99,184,113),
  ...roads.filter(road=>road.kind==='spur'&&road.x>0&&road.z>0).map(road=>
    patch('asphalt',road.x-road.w/2,road.z-road.d/2,road.x+road.w/2,road.z+road.d/2)),
];

export const campusSurfaceAt=(x:number,z:number)=>groundSurfaceAt(paving,'grass',x,z);
export const campusGround=groundStrips(campusDistrict,paving,'grass');
