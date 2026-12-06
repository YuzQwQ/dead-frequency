import { BufferGeometry, Float32BufferAttribute } from 'three';

export type BodyRing=readonly [y:number,halfWidth:number,halfDepth:number,z?:number];
export const bodySection=[
  [-.66,-1],[-1,-.61],[-1,.57],[-.67,1],[.67,1],[1,.57],[1,-.61],[.66,-1],
] as const;
export const standardHead:readonly BodyRing[]=[
  [-.033,.063,.081,-.013],[-.014,.088,.098,-.012],[.055,.111,.111,-.002],
  [.134,.124,.120,.003],[.183,.117,.114,.008],[.221,.099,.095,.009],[.237,.066,.068,.010],
];

export const wornHeadOffsetY=-.022;
export const headForms={
  v1:{
    skull:[[-.032,.080,.082,-.014],[-.008,.103,.099,-.015],[.066,.121,.113,-.003],
      [.127,.133,.121,.003],[.188,.116,.107,.008],[.234,.082,.075,.012]] as readonly BodyRing[],
    scale:[1.09,1.09*.96,1.09],earX:.125,
    ear:[[.061,.010,.015],[.080,.015,.019],[.113,.013,.018]] as readonly BodyRing[],
  },
  v2:{
    skull:standardHead,scale:[1.04,1.02,1.035],earX:.119,
    ear:[[.057,.009,.012],[.071,.015,.017],[.108,.016,.019],[.121,.010,.014]] as readonly BodyRing[],
  },
} as const;

// Front hairlines use the two front vertices of the common head cross section.
const hairShapes=[
  {front:[.166,.166],side:.129,back:.088,height:.244,volume:.005,sweep:0},
  {front:[.173,.173],side:.133,back:.095,height:.240,volume:.002,sweep:0},
  {front:[.168,.178],side:.117,back:.078,height:.254,volume:.010,sweep:.012},
  {front:[.180,.154],side:.110,back:.076,height:.258,volume:.013,sweep:.023},
  {front:[.165,.168],side:.121,back:.082,height:.247,volume:.007,sweep:.004},
  {front:[.192,.190],side:.122,back:.088,height:.246,volume:.007,sweep:.006},
  undefined,
  {front:[.178,.167],side:.112,back:.077,height:.253,volume:.009,sweep:.012},
  {front:[.154,.172],side:.104,back:.070,height:.264,volume:.016,sweep:-.023},
] as const;

export function bodyRingAt(rings:readonly BodyRing[],y:number):BodyRing {
  const top=rings.findIndex(ring=>ring[0]>=y);
  if (top===0) return rings[0];
  if (top===-1) return rings.at(-1)!;
  const a=rings[top-1],b=rings[top],t=(y-a[0])/(b[0]-a[0]);
  return [y,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,(a[3]??0)+((b[3]??0)-(a[3]??0))*t];
}
const scalpAt=(y:number)=>bodyRingAt(standardHead,y);

// All three faces share the cranium and the cheek plane down through the mouth.
const upperFace=[scalpAt(.032),...standardHead.slice(2)];
function jawProfile(chinWidth:number,bevelY:number,bevelWidth:number,jawWidth:number):readonly BodyRing[] {
  // Keep the bevel depth on the same curve as the sample when lifting the bevel.
  const t=(bevelY+.021)/.007;
  return [
    [-.027,chinWidth,.081,-.013],
    [bevelY,bevelWidth,.087+t*.006,-.0125+t*.0005],
    [-.014,jawWidth,.098,-.012],
    ...upperFace,
  ];
}

// The array order matches the existing saved head indices.
export const headProfiles=[
  jawProfile(.0441*.875,-.0175,.059,.077*.95), // Standard
  jawProfile(.048,-.020,.066,.080), // Strong
  jawProfile(.033,-.0165,.051,.0685), // Lean
] as const;

export function hairGeometry(index:number) {
  const shape=hairShapes[index];
  if (!shape) return undefined;
  const cap=new BufferGeometry();
  const buzz=index===1;
  const hairline=(i:number)=>i===0?shape.front[0]:i===7?shape.front[1]:bodySection[i][1]>0?shape.back:shape.side;
  function fit(y:number,i:number,margin:number) {
    const [x,z]=bodySection[i];
    const [,w,d,center]=scalpAt(y);
    return [x*(w+margin),y,(center??0)+z*(d+margin)];
  }
  const base=bodySection.map((_,i)=>fit(hairline(i),i,buzz?-.0007:-.002));
  // A buzz cut follows every upper skull band so its short shell stays outside the scalp.
  const rows=buzz?[base,...standardHead.slice(3,-1).map(([height])=>
    bodySection.map((_,i)=>fit(Math.max(hairline(i)+.003,height),i,.003))
  )]:[
    base,
    bodySection.map((_,i)=>fit(Math.max(hairline(i)+.010,.134),i,.008+shape.volume*.35)),
    bodySection.map((_,i)=>fit(Math.max(hairline(i)+.015,.183),i,.010+shape.volume*.45)),
    bodySection.map(([x,z],i)=>{
      const part=(i===0||i===7)?shape.sweep*x*.65:0;
      const y=.211+part;
      const [,w,d,center]=scalpAt(y);
      return [x*(w+shape.volume*.85+.005),y,(center??0)+z*(d+shape.volume*.85+.006)];
    }),
  ];
  const ridge=rows.at(-1)!;
  const crownRing=standardHead.at(-1)!;
  const messy=[-.012,.004,-.006,-.010,.002,-.007,.001,-.016];
  const crown=bodySection.map(([x,z],i)=>buzz?[
    x*(crownRing[1]+.003),shape.height,(crownRing[3]??0)+z*(crownRing[2]+.003),
  ]:[
    x*(.060+shape.volume)+shape.sweep*.28,
    shape.height-(i===0||i===7?.006:0)+shape.sweep*x*.36+(index===8?messy[i]:0),
    .010+z*(.066+shape.volume),
  ]);
  const triangles:number[]=[];
  const tri=(a:number[],b:number[],c:number[])=>{
    triangles.push(...a,...b,...c);
  };
  // Split the accent into a single group and keep the rest of the shell one draw.
  const sidepart:number[][]=[];
  for (let i=0;i<8;i++) {
    const j=(i+1)%8;
    for (let row=1;row<rows.length;row++) {
      const a=rows[row-1],b=rows[row];
      tri(a[i],a[j],b[i]);tri(a[j],b[j],b[i]);
    }
    if ((index===3||index===8)&&(i===7||i===0)) sidepart.push(ridge[i],ridge[j],crown[i],ridge[j],crown[j],crown[i]);
    else {tri(ridge[i],ridge[j],crown[i]);tri(ridge[j],crown[j],crown[i]);}
    tri(crown[i],crown[j],[shape.sweep*.15,shape.height+.003,.013]);
  }
  cap.addGroup(0,triangles.length/3,0);
  if (sidepart.length) cap.addGroup(triangles.length/3,sidepart.length,1);
  for (let i=0;i<sidepart.length;i+=3) {
    tri(sidepart[i],sidepart[i+1],sidepart[i+2]);
  }
  cap.setAttribute('position',new Float32BufferAttribute(triangles,3));
  cap.computeVertexNormals();
  return cap;
}

export function noseGeometry() {
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([
    -.009,.118,-.111, .009,.118,-.111,
    -.016,.060,-.108, .016,.060,-.108,
    -.010,.066,-.137, .010,.066,-.137, 0,.090,-.128,
  ],3));
  geometry.setIndex([0,6,1,0,2,4,0,4,6,6,4,5,6,5,1,1,5,3,2,3,5,2,5,4].reverse());
  geometry.computeVertexNormals();
  return geometry;
}
