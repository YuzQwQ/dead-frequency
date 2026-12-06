import { bodyRingAt, bodySection } from '../human-head.ts';
import { torsoForArmor } from '../human-outfits.ts';
import type { ShoulderProfile } from '../human-outfits.ts';

type XYZ=readonly [number,number,number];
type Side=-1|1;
export type VestRow=readonly [y:number,halfWidth:number,notch?:number];

export type VestDesign={
  cloth:number; edge:number; accent:number; width:number; hem:number; top:number; wall:number;
  strap:number; belt:number; style:'civilian'|'patrol'|'light'|'quilt'|'carrier'|'steel'|'ceramic'|'assault';
};

export const vestDesigns:Readonly<Partial<Record<string,VestDesign>>>={
  armor_civilian:{cloth:0x485661,edge:0x34434e,accent:0x768595,width:.169,hem:.039,top:.322,wall:.012,strap:.038,belt:.036,style:'civilian'},
  armor_legacy_patrol:{cloth:0x575641,edge:0x3e4436,accent:0x777b59,width:.208,hem:-.074,top:.335,wall:.022,strap:.052,belt:.068,style:'patrol'},
  armor_light_aramid:{cloth:0x767354,edge:0x514d3b,accent:0x8f8a63,width:.180,hem:.007,top:.330,wall:.014,strap:.042,belt:.045,style:'light'},
  vest:{cloth:0x636856,edge:0x454c3c,accent:0x84866d,width:.202,hem:-.091,top:.346,wall:.021,strap:.054,belt:.063,style:'quilt'},
  armor_light_tactical:{cloth:0x435551,edge:0x303c38,accent:0x687d73,width:.167,hem:.021,top:.304,wall:.017,strap:.043,belt:.047,style:'carrier'},
  armor_steel_plate:{cloth:0x51493c,edge:0x3a3832,accent:0x786d58,width:.209,hem:-.091,top:.335,wall:.027,strap:.057,belt:.070,style:'steel'},
  plate:{cloth:0x516059,edge:0x383f37,accent:0x738276,width:.191,hem:-.072,top:.330,wall:.023,strap:.053,belt:.065,style:'ceramic'},
  armor_heavy_assault:{cloth:0x384341,edge:0x272f2e,accent:0x5d6966,width:.221,hem:-.082,top:.356,wall:.031,strap:.063,belt:.078,style:'assault'},
};

function solidGrid(outer:XYZ[],inner:XYZ[],columns:number,reverse:boolean) {
  const indices:number[]=[],count=outer.length;
  const lastRow=count/columns-1;
  const edge=(a:number,b:number)=>indices.push(a,a+count,b,b,a+count,b+count);
  for (let row=0;row<lastRow;row++) for (let column=0;column<columns-1;column++) {
    const a=row*columns+column,b=a+1,c=a+columns,d=c+1;
    indices.push(a,b,c,b,d,c);
    indices.push(a+count,c+count,b+count,b+count,c+count,d+count);
    if (row===0) edge(a,b);
    if (column===columns-2) edge(b,d);
    if (row===lastRow-1) edge(d,c);
    if (column===0) edge(c,a);
  }
  return {points:[...outer,...inner],indices:reverse?indices.reverse():indices};
}

export function fitVest(revision:'v1'|'v2',profile?:ShoulderProfile) {
  const torso=torsoForArmor(revision,profile);
  const front=bodySection[0],back=bodySection[3];
  const panelColumns=[-1,-.83,-.58,0,.58,.83,1];
  const bodyZ=(sign:Side,x:number,y:number)=>{
    const [,w,d,z=0]=bodyRingAt(torso,y);
    const [shoulderX,breakZ]=sign<0?front:back;
    const corner=Math.abs(shoulderX);
    const slope=Math.min(1,Math.max(0,(Math.abs(x)/w-corner)/(1-corner)));
    const taper=sign<0?.39:.43;
    return z+breakZ*d*(1-slope*taper);
  };
  const panel=(rows:readonly VestRow[],side:Side,space:number|((y:number)=>number),thickness:number,rigid=false)=>{
    const inner:XYZ[]=[],outer:XYZ[]=[];
    const refined:VestRow[]=[];
    // Include the uniform's changes of slope, particularly around the chest and waist.
    for (const [index,a] of rows.entries()) {
      if (index>0) {
        const b=rows[index-1];
        for (const [height] of torso) if (height>b[0]+.005&&height<a[0]-.005) {
          const t=(height-b[0])/(a[0]-b[0]);
          refined.push([height,b[1]+(a[1]-b[1])*t,(b[2]??0)*(1-t)+(a[2]??0)*t]);
        }
      }
      refined.push(a);
    }
    for (const [row,[y,w,notch=0]] of refined.entries()) for (const u of panelColumns) {
      const height=y-notch*Math.max(0,1-Math.abs(u)*2);
      const x=u*w;
      const waistRoom=Math.min(.034,Math.max(0,-height-.019)*(side<0?.43:.28));
      const edgeRoom=Math.max(0,Math.abs(u)-.58)*.016;
      const offset=typeof space==='number'?space:space(height);
      const z=bodyZ(side,x,height)+side*(offset+waistRoom+edgeRoom);
      const rim=row===0||row===refined.length-1||Math.abs(u)===1;
      const flattened=rigid?(bodyZ(side,0,height)-bodyZ(side,x,height))*.82:0;
      inner.push([x,height,z]);
      outer.push([x,height,z+side*thickness*(rim?.59:1)+flattened]);
    }
    return solidGrid(outer,inner,panelColumns.length,side<0);
  };

  const topAt=(x:number,z:number)=>{
    let low=.269,high=.442;
    for (let i=0;i<16;i++) {
      const y=(low+high)/2;
      const [,w]=bodyRingAt(torso,y);
      if (Math.abs(x)<=w&&z>=bodyZ(-1,x,y)&&z<=bodyZ(1,x,y)) low=y;
      else high=y;
    }
    return low;
  };
  const shoulder=(side:Side,x:number,width:number,pad:number,frontY:number)=>{
    const start=bodyZ(-1,x,frontY)-.024,end=bodyZ(1,x,frontY)+.024;
    const outer:XYZ[]=[],inner:XYZ[]=[];
    for (const t of [0,.10,.20,.30,.40,.50,.60,.70,.80,.90,1]) for (const across of [-1,-.75,.75,1]) {
      const z=start+(end-start)*t,px=side*x+across*width/2;
      const y=Math.max(frontY-.043,topAt(px,z))+.011;
      const rise=pad*(Math.abs(across)===1?.66:1)*(t===0||t===1?.7:1);
      inner.push([px,y,z]);
      outer.push([px,y+rise,z]);
    }
    return solidGrid(outer,inner,4,true);
  };

  const waist=(side:Side,y:number,width:number,height:number,thickness:number,reach={front:0,back:0,side:0})=>{
    const inner:XYZ[]=[],outer:XYZ[]=[];
    for (const h of [y-height/2,y-height*.34,y+height*.34,y+height/2]) {
      const [,w,d,z=0]=bodyRingAt(torso,h);
      const x=Math.min(width*.91,w*.96);
      const line:readonly XYZ[]=[
        [side*x,h,bodyZ(-1,x,h)-.020-reach.front],[side*(w*.93+.010+reach.side),h,z-d*.84-reach.front*.27],
        [side*(w+.010+reach.side),h,z-d*.48],[side*(w+.010+reach.side),h,z+d*.48],
        [side*(w*.93+.010+reach.side),h,z+d*.84+reach.back*.27],[side*x,h,bodyZ(1,x,h)+.020+reach.back],
      ];
      for (const [i,[px,py,pz]] of line.entries()) {
        const t=i===0||i===5?.55:1;
        inner.push([px,py,pz]);
        outer.push([px+side*thickness*t,py,pz+(i<3?-1:1)*thickness*(1-t)]);
      }
    }
    return solidGrid(outer,inner,6,side>0);
  };
  return {bodyZ,panel,shoulder,waist};
}
