import { bodyRingAt, bodySection, headForms, wornHeadOffsetY } from '../human-head.ts';

type XYZ=readonly [number,number,number];
type Section=readonly [number,number];
export type HeadRevision=keyof typeof headForms;

export type HelmetDesign={
  color:number; trim:number; front:number; sides:number; rear:number; wall:number; crown:number;
  parts:'cloth'|'rim'|'light'|'tabs'|'rails'|'heavy'|'shroud'|'guards';
};

export const helmetDesigns:Readonly<Partial<Record<string,HelmetDesign>>>={
  helmet_soft:{color:0x45484a,trim:0x373c40,front:.127,sides:.154,rear:.101,wall:.007,crown:.009,parts:'cloth'},
  helmet_legacy_steel:{color:0x656a46,trim:0x4d503a,front:.123,sides:.151,rear:.089,wall:.013,crown:.012,parts:'rim'},
  helmetLight:{color:0x6d795f,trim:0x525e4b,front:.129,sides:.155,rear:.097,wall:.009,crown:.011,parts:'light'},
  helmet_patrol:{color:0x465644,trim:0x364238,front:.122,sides:.152,rear:.071,wall:.012,crown:.014,parts:'tabs'},
  helmet_highcut:{color:0x777460,trim:0x48493f,front:.133,sides:.168,rear:.101,wall:.009,crown:.010,parts:'rails'},
  helmetHeavy:{color:0x505e55,trim:0x414a3f,front:.122,sides:.064,rear:.059,wall:.014,crown:.017,parts:'heavy'},
  helmet_composite:{color:0x535d62,trim:0x333d42,front:.130,sides:.165,rear:.084,wall:.012,crown:.014,parts:'shroud'},
  helmet_heavy_assault:{color:0x363e3e,trim:0x22292c,front:.118,sides:.054,rear:.050,wall:.016,crown:.022,parts:'guards'},
};

const corners=[...bodySection].reverse();
const section=corners.flatMap<Section>(([x,z],i)=>{
  const [nextX,nextZ]=corners[(i+1)%corners.length];
  return [[x,z],[(x+nextX)/2,(z+nextZ)/2]];
});
const count=section.length;
const frontIndex=section.findIndex(([x,z])=>x===0&&z===-1);
const backIndex=section.findIndex(([x,z])=>x===0&&z===1);
const sides=([-1,1] as const).map(side=>section.findIndex(([x,z])=>x===side&&Math.abs(z)<.1));
const clamp01=(value:number)=>Math.min(1,Math.max(0,value));

export function fitHelmet(design:HelmetDesign,revision:HeadRevision) {
  const head=headForms[revision];
  const [sx,sy,sz]=head.scale;
  const skullTop=head.skull.at(-1)![0]*sy+wornHeadOffsetY;
  const earTop=head.ear.at(-1)![0]*sy+wornHeadOffsetY;
  const earWidth=(head.earX+Math.max(...head.ear.map(ring=>ring[1])))*sx;
  const coversEars=design.parts==='heavy'||design.parts==='guards';
  const liner:XYZ[]=[],shell:XYZ[]=[];
  const top=skullTop+.005;
  const bands=7;
  for (let band=0;band<bands;band++) {
    for (const [x,z] of section) {
      const towardEnds=clamp01((Math.abs(z)-.61)/.39);
      const end=z<0?design.front:design.rear;
      const brim=design.sides+(end-design.sides)*towardEnds;
      const y=[brim,brim+.006,Math.max(brim+.013,.113),Math.max(brim+.024,.155),
        Math.max(brim+.034,.176),.208,top][band];
      const [,headWidth,headDepth,center=0]=bodyRingAt(head.skull,(y-wornHeadOffsetY)/sy);
      const width=headWidth*sx+.007;
      const earSpace=coversEars ? Math.max(0,earWidth+.005-width)*clamp01((earTop+.026-y)/.026)*
        clamp01((.91-Math.abs(z))/.27) : 0;
      const depth=headDepth*sz+.008;
      const originZ=center*sz;
      liner.push([x*(width+earSpace),y,originZ+z*depth]);
      const rise=band<2?0:design.crown*(y-brim)/(top-brim);
      const visor=band<2? .005*Math.max(0,-z) : 0;
      shell.push([x*(width+earSpace+design.wall),y+rise,originZ+z*(depth+design.wall+visor)]);
    }
  }
  const crownStart=shell.length-count;
  const crown=shell.length;
  const centerZ=(head.skull.at(-1)![3]??0)*sz;
  shell.push([0,top+design.crown+.006,centerZ]);
  liner.push([0,top+.003,centerZ]);

  const capIndices:number[]=[],rimIndices:number[]=[],lipIndices:number[]=[];
  for (let band=0;band<bands-1;band++) for (let i=0;i<count;i++) {
    const a=band*count+i,b=band*count+(i+1)%count;
    (band===0?rimIndices:capIndices).push(a,a+count,b,b,a+count,b+count);
  }
  for (let i=0;i<count;i++) {
    const next=(i+1)%count;
    capIndices.push(crownStart+i,crown,crownStart+next);
    lipIndices.push(i,next,i+count,next,next+count,i+count);
  }
  const anchor=(index:number,y:number):XYZ=>{
    let band=1;
    while (band<bands-1 && shell[band*count+index][1]<y) band++;
    const a=shell[(band-1)*count+index],b=shell[band*count+index];
    const mix=clamp01((y-a[1])/(b[1]-a[1]));
    return [a[0]+(b[0]-a[0])*mix,a[1]+(b[1]-a[1])*mix,a[2]+(b[2]-a[2])*mix];
  };
  return {
    shell,liner,rimIndices,capIndices,
    linerIndices:[...rimIndices,...capIndices].reverse(),
    lip:[...shell.slice(0,count),...liner.slice(0,count)],lipIndices,
    brow:(y:number)=>anchor(frontIndex,y),back:(y:number)=>anchor(backIndex,y),
    side:(side:number,y:number)=>anchor(sides[side<0?0:1],y),
  };
}
