import type { Group } from 'three';
import { defaultStorageLayout, layoutExtent } from '../storage-layout.ts';
import type { ShoulderProfile } from '../human-outfits.ts';
import { fitVest } from './vest-fitting.ts';
import { torsoLayerProbe } from './torso-layer.ts';

export const rigDesigns={
  rigLight:{base:0x6d674b,edge:0x4b4d3c,fabric:0x81775a,flap:0x908463,pull:0xb1a17b,
    unitWidth:.071,unitHeight:.066,pocketTop:.172,strap:.027,belt:.029,style:'canvas'},
  rigStandard:{base:0x58614e,edge:0x3c4538,fabric:0x687560,flap:0x79846b,pull:0x9c9c79,
    unitWidth:.076,unitHeight:.058,pocketTop:.184,strap:.035,belt:.035,style:'flap'},
  rigUtility:{base:0x4b5c54,edge:0x33463e,fabric:0x61776d,flap:0x6c8072,pull:0xa7986f,
    unitWidth:.089,unitHeight:.050,pocketTop:.178,strap:.041,belt:.042,style:'zip'},
  rigTactical:{base:0x465242,edge:0x2f3d32,fabric:0x5d6d58,flap:0x6c7e60,pull:0xb9a479,
    unitWidth:.065,unitHeight:.065,pocketTop:.191,strap:.036,belt:.035,style:'elastic'},
} as const;
export type RigModelId=keyof typeof rigDesigns;
export const isChestRig=(id:string):id is RigModelId=>Object.hasOwn(rigDesigns,id);

export function fitChestRig(id:RigModelId,revision:'v1'|'v2',profile?:ShoulderProfile,armor?:Group) {
  const design=rigDesigns[id];
  const parts=defaultStorageLayout(id);
  const {columns,rows}=layoutExtent(parts);
  const halfWidth=columns*design.unitWidth/2+.011;
  const overFlap=Boolean(armor?.getObjectByName('armor front flap'));
  const pocketTop=design.pocketTop+(overFlap&&id==='rigUtility'?.024:0);
  const top=pocketTop+.022;
  const bottom=pocketTop-rows*design.unitHeight-.012;
  const beltY=bottom+.035;
  const body=fitVest(revision,profile);
  const probe=torsoLayerProbe(armor?[armor]:[]);
  function outermost(side:-1|1,heights:readonly number[],xs:readonly number[]) {
    let offset=0;
    if (armor) for (const y of heights) for (const x of xs) {
      const surface=probe(side,x,y);
      if (surface!==undefined) offset=Math.max(offset,side*(surface-body.bodyZ(side,x,y)));
    }
    return offset;
  }
  const samples=armor?Array.from({length:10},(_,i)=>{
    const y=bottom+(top-bottom)*i/9;
    return {y,out:outermost(-1,[y-.007,y,y+.007],[-.115,0,.115])};
  }):[];
  // Ease the fabric over changes in plate thickness while retaining clearance at each sample.
  const frontSpace=(y:number)=>.008+Math.max(0,...samples.map(sample=>sample.out-Math.abs(y-sample.y)*.42));
  const backSpace=.006+outermost(1,[beltY,beltY+.075],[-.105,0,.105]);
  const bibRows=[
    [bottom,halfWidth-.018],[bottom+.024,halfWidth],[top-.041,halfWidth],[top,halfWidth*.79],
  ] as const;
  const bib=body.panel(bibRows,-1,frontSpace,.014);
  const pockets=parts.map((part,index)=>{
    const {x,y,columns:width,rows:height}=part;
    const centerX=(x+width/2-columns/2)*design.unitWidth;
    const centerY=pocketTop-(y+height/2)*design.unitHeight;
    const kind=width===2?(height===2?'wide utility pouch':'general pouch'):height===2?'magazine pouch':'utility pocket';
    const w=width*design.unitWidth-.009,h=height*design.unitHeight-.010;
    return {index,kind,x:centerX,y:centerY,w,h,columns:width,rows:height};
  });
  return {design,body,bib,pockets,halfWidth,top,beltY,frontSpace,backSpace};
}
