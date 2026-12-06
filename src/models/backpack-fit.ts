import type { Group } from 'three';
import { bodySection } from '../human-head.ts';
import type { ShoulderProfile } from '../human-outfits.ts';
import { defaultStorageLayout, layoutExtent } from '../storage-layout.ts';
import { fitVest } from './vest-fitting.ts';
import { torsoLayerProbe } from './torso-layer.ts';

type XYZ=readonly [number,number,number];
type PackRing=readonly [height:number,width:number,depth:number];

export const packDesigns={
  packSmall:{cloth:0x6e7655,panel:0x86916c,binding:0x49533e,pull:0xb1a781,width:.275,height:.313,
    depth:.139,bottom:-.048,strap:.030,shape:'soft'},
  packTactical:{cloth:0x435b53,panel:0x61786e,binding:0x334840,pull:0xa3a389,width:.324,height:.406,
    depth:.176,bottom:-.074,strap:.038,shape:'tactical'},
  packLegacy:{cloth:0x78654c,panel:0x957d59,binding:0x504836,pull:0xb4a07d,width:.402,height:.397,
    depth:.222,bottom:-.112,strap:.041,shape:'legacy'},
  packPatrol:{cloth:0x616e50,panel:0x83916b,binding:0x45563e,pull:0xc2ab7d,width:.267,height:.353,
    depth:.146,bottom:-.065,strap:.034,shape:'patrol'},
  packExpedition:{cloth:0x68624f,panel:0x8b8065,binding:0x47463b,pull:0xc0a472,width:.344,height:.480,
    depth:.208,bottom:-.105,strap:.046,shape:'expedition'},
} as const;
export type PackModelId=keyof typeof packDesigns;
export const isPackModel=(id:string):id is PackModelId=>Object.hasOwn(packDesigns,id);

const contours:Record<(typeof packDesigns)[PackModelId]['shape'],readonly PackRing[]>={
  soft:[[0,.72,.72],[.09,.96,.94],[.32,1,1],[.65,.95,.96],[.87,.81,.76],[1,.61,.53]],
  tactical:[[0,.81,.81],[.08,.98,.94],[.45,1,1],[.76,.96,.97],[.92,.78,.86],[1,.70,.71]],
  legacy:[[0,.88,.92],[.10,1,1],[.58,1,1],[.85,.97,.99],[1,.91,.89]],
  patrol:[[0,.71,.77],[.11,.92,.95],[.46,1,1],[.79,.98,.91],[1,.73,.70]],
  expedition:[[0,.80,.84],[.10,.95,.93],[.41,1,1],[.79,.98,.99],[.95,.88,.92],[1,.81,.85]],
};

export function fitBackpack(id:PackModelId,revision:'v1'|'v2',profile?:ShoulderProfile,layers:Group[]=[]) {
  const design=packDesigns[id];
  const {width,height,depth,bottom,shape}=design;
  const top=bottom+height;
  const layout=defaultStorageLayout(id);
  const mainIndex=layout.reduce((largest,part,i)=>part.columns*part.rows>
    layout[largest].columns*layout[largest].rows ? i : largest,0);
  const bounds=layoutExtent(layout);
  const body=fitVest(revision,profile);
  const probe=torsoLayerProbe(layers);
  const outer=(side:-1|1,x:number,y:number)=>{
    const fabric=body.bodyZ(side,x,y),layer=probe(side,x,y)??fabric;
    return side>0?Math.max(layer,fabric):Math.min(layer,fabric);
  };
  const contact=[.17,.39,.53,.63,.83].flatMap(t=>[-.24,0,.24].map(x=>outer(1,x*width,bottom+t*height)));
  const back=Math.max(...contact)+.014;
  const rings=contours[shape],pointCount=bodySection.length;
  const points:XYZ[]=[],indices:number[]=[];
  for (const [row,[t,w,d]] of rings.entries()) {
    for (const [col,[x,z]] of bodySection.entries()) {
      points.push([x*w*width/2,bottom+t*height,back+(z+1)*depth*d/2]);
      if (row===0) continue;
      const a=(row-1)*pointCount+col,b=(row-1)*pointCount+(col+1)%pointCount;
      indices.push(a,b,a+pointCount,b,b+pointCount,a+pointCount);
    }
  }
  const end=points.length-pointCount;
  for (let i=1;i<pointCount-1;i++) indices.push(0,i+1,i,end,end+i,end+i+1);
  const envelope=(y:number,axis:1|2)=>{
    const t=Math.max(0,Math.min(1,(y-bottom)/height));
    const upper=Math.max(1,rings.findIndex(ring=>ring[0]>=t));
    const a=rings[upper-1],b=rings[upper];
    return a[axis]+(b[axis]-a[axis])*(t-a[0])/(b[0]-a[0]);
  };
  const front=(y:number)=>back+depth*envelope(y,2);
  const halfWidth=(y:number)=>width*envelope(y,1)/2;
  return {design,body,layout,mainIndex,bounds,top,back,front,halfWidth,outer,points,indices};
}
