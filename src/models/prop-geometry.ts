import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Path, Shape, Vector2 } from 'three';
import type { PropBuild } from '../props.ts';

const TAU=Math.PI*2;

export function beveledBlock() {
  const outline=new Shape([new Vector2(-.42,-.42),new Vector2(.42,-.42),new Vector2(.42,.42),new Vector2(-.42,.42)]);
  return new ExtrudeGeometry(outline,{depth:.84,bevelEnabled:true,bevelSegments:1,bevelSize:.08,bevelThickness:.08})
    .translate(0,0,-.42);
}

function polygon(sides:number,radius:number,x=0,y=0,phase=0) {
  return Array.from({length:sides},(_,i)=>{
    const angle=i*TAU/sides+phase;
    return new Vector2(x+radius*Math.cos(angle),y+radius*Math.sin(angle));
  });
}

function bore(outline:Vector2[],inner:Vector2[]) {
  const shape=new Shape(outline);
  shape.holes.push(new Path(inner.reverse()));
  return new ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateX(-Math.PI/2);
}

/* Like the stock barrel primitive, both rings use Y as the axis and have unit outer diameter. */
export const openSleeve=()=>bore(polygon(8,.5),polygon(8,.398));
export const hexSocket=()=>bore(polygon(6,.5),polygon(6,.30));
export const gimbalRing=()=>bore(polygon(12,.5),polygon(12,.432));

/* Outer and inner edges share a section so the rim and the base of each vessel are real faces. */
function vessel(profile:[radius:number,y:number][],sides=8) {
  const points=profile.map(([r,y])=>new Vector2(r,y));
  return new LatheGeometry([...points,points[0]],sides);
}

export const enamelCup=()=>vessel([[0,-.5],[.39,-.5],[.43,-.44],[.49,.44],[.5,.49],[.47,.5],
  [.445,.46],[.385,-.37],[0,-.37]]);
export const lampHood=()=>vessel([[.18,-.50],[.24,-.50],[.45,.35],[.50,.47],[.50,.50],
  [.457,.50],[.454,.46],[.410,.35],[.17,-.43]]);
export const candyJar=()=>vessel([[0,-.50],[.42,-.50],[.50,-.42],[.50,.26],[.40,.41],[.40,.50],
  [.35,.50],[.35,.39],[.45,.24],[.45,-.38],[0,-.41]]);
export const bellShell=()=>vessel([[0,.41],[.19,.37],[.23,.14],[.29,-.15],[.38,-.35],[.41,-.50],
  [.47,-.50],[.50,-.47],[.49,-.42],[.42,-.34],[.33,-.11],[.28,.23],[.24,.42],[.18,.50],[0,.50]]);
export const waxGrip=()=>vessel([[0,-.50],[.34,-.50],[.38,-.43],[.31,-.22],[.33,-.04],[.43,.15],
  [.50,.32],[.45,.46],[.31,.50],[0,.50]]);

export const capsuleShell=()=>vessel([[0,-.50],[.24,-.50],[.37,-.43],[.46,-.28],[.50,-.08],
  [.49,.12],[.43,.31],[.32,.45],[.24,.50],[0,.50]],12);
export const bottleShell=()=>vessel([[0,-.50],[.40,-.50],[.48,-.46],[.50,-.39],[.50,.16],
  [.47,.25],[.32,.36],[.21,.40],[.21,.50],[0,.50]],12);
export const canisterShell=()=>vessel([[0,-.50],[.42,-.50],[.50,-.414],[.50,.414],[.42,.50],[0,.50]],12);

export function fracturedGlass() {
  const outline=new Shape([[-.38,-.43],[-.44,-.11],[-.30,.21],[.20,.44],[.36,.32],[.43,.06],
    [.16,-.16],[.32,-.33],[.03,-.44]].map(([x,y])=>new Vector2(x,y)));
  return new ExtrudeGeometry(outline,{depth:.44,bevelEnabled:true,bevelSegments:1,bevelSize:.06,bevelThickness:.28})
    .translate(0,0,-.22);
}

export function hourglassBulb() {
  const profile:[number,number][]=[
    [0,-.5],[.35,-.5],[.47,-.444],[.50,-.360],[.46,-.285],[.29,-.146],[.105,-.043],[.084,-.018],
    [.084,.018],[.105,.043],[.29,.146],[.46,.285],[.50,.360],[.47,.444],[.35,.5],[0,.5],
  ];
  return new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),10);
}

export function waxStampFace() {
  const outline=new Shape([[-.5,-.39],[-.39,-.5],[.39,-.5],[.5,-.39],
    [.5,.39],[.39,.5],[-.39,.5],[-.5,.39]].map(([x,y])=>new Vector2(x,y)));
  const octagon=new Shape(polygon(8,.330,0,0,Math.PI/8));
  const diamond=new Shape(polygon(4,.211,0,0,Math.PI/2));
  const triangle=new Shape(polygon(3,.091,0,.015,Math.PI/2));
  outline.holes.push(new Path(polygon(8,.383,0,0,Math.PI/8).reverse()));
  octagon.holes.push(new Path(polygon(4,.267,0,0,Math.PI/2).reverse()));
  diamond.holes.push(new Path(polygon(3,.137,0,.015,Math.PI/2).reverse()));
  return new ExtrudeGeometry([outline,octagon,diamond,triangle],{depth:1,bevelEnabled:false}).translate(0,0,-.5);
}

export function obsidianDisc() {
  return new LatheGeometry([[0,-.5],[.44,-.5],[.50,-.13],[.50,.08],[.445,.40],[.23,.47],[0,.50]]
    .map(([r,y])=>new Vector2(r,y)),12);
}

export function obsidianGlint() {
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([
    -.34,.458,.20, -.22,.457,.329, .04,.471,.352, -.25,.492,.106,
  ],3));
  geometry.setAttribute('uv',new Float32BufferAttribute([0,0,0,1,1,1,1,0],2));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.computeVertexNormals();
  return geometry;
}

export function tornLeaf() {
  const paper=new Shape([[-.27,-.48],[.49,-.49],[.50,.50],[-.34,.48],[-.24,.38],[-.40,.29],[-.17,.18],
    [-.33,.06],[-.13,-.02],[-.32,-.17],[-.23,-.23],[-.50,-.34]].map(([x,z])=>new Vector2(x,-z)));
  return new ExtrudeGeometry(paper,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateX(-Math.PI/2);
}

export function sewingStand() {
  const outline=new Shape([[-.46,-.50],[-.24,-.50],[-.21,-.31],[-.24,.10],[-.15,.23],
    [.18,.23],[.27,.11],[.28,-.05],[.43,-.05],[.49,.04],[.48,.31],[.34,.43],[.07,.50],
    [-.31,.46],[-.45,.30],[-.49,.05]].map(([x,y])=>new Vector2(x,y)));
  return new ExtrudeGeometry(outline,{depth:.88,bevelEnabled:true,bevelSegments:1,bevelSize:.022,bevelThickness:.06})
    .translate(0,0,-.44);
}

export function foldedPacket() {
  const outline=new Shape([[-.42,-.41],[-.34,-.47],[.36,-.47],[.44,-.34],[.42,.13],[.33,.29],
    [.31,.43],[-.26,.45],[-.37,.24],[-.43,.11]].map(([x,y])=>new Vector2(x,y)));
  return new ExtrudeGeometry(outline,{depth:.76,bevelEnabled:true,bevelSegments:1,bevelSize:.065,bevelThickness:.12})
    .translate(0,0,-.38);
}

export function ingotBlank() {
  const corners=[[-.46,-.50],[.46,-.50],[.50,-.39],[.50,.39],[.46,.50],[-.46,.50],[-.50,.39],[-.50,-.39]];
  const profile=[[-.50,.93],[-.32,1],[.36,.81],[.50,.73]];
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  for (const [row,[y,scale]] of profile.entries()) {
    for (const [i,[x,z]] of corners.entries()) {
      positions.push(x*scale,y,z*scale);
      uvs.push(i/8,row/3);
      if (!row) continue;
      const next=(i+1)%8-i;
      const lo=(row-1)*8+i,hi=row*8+i;
      indices.push(lo,hi,lo+next,lo+next,hi,hi+next);
    }
  }
  for (let i=1;i<7;i++) indices.push(0,i,i+1,24,24+i+1,24+i);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function maskFaceDepth(x:number,y:number) {
  const curve=-.28+1.8*x*x+1.0*y*y;
  const nose=Math.max(0,1-Math.abs(x)/.132-Math.abs(y+.050)/.205);
  const cheek=Math.max(0,1-Math.abs(Math.abs(x)-.285)/.145-Math.abs(y+.10)/.18);
  const mouth=Math.max(0,1-Math.abs(x)/.18-Math.abs(y+.29)/.10);
  return curve-nose*.65-cheek*.27-mouth*.11;
}

/* Place vertices along the cheek, nose and eye edges to keep the relief and eye openings angular. */
export function ceramicMask() {
  const sections:[y:number,left:number,right:number,innerEye?:number,outerEye?:number][]=[
    [-.50,-.095,.080],[-.440,-.248,.213],[-.348,-.338,.306],[-.235,-.405,.371],[-.135,-.453,.423],
    [-.050,-.470,.473],[.018,-.489,.483],[.073,-.490,.484,.177,.305],[.118,-.484,.488,.096,.372],
    [.164,-.466,.487,.141,.329],[.181,-.459,.488,.171,.278],[.242,-.461,.490],[.337,-.423,.432],
    [.425,-.329,.331],[.482,-.202,.224],[.500,-.122,.129],
  ];
  const columns=13;
  const profile=sections.flatMap(([y,left,right,inner,outer])=>{
    const innerL=inner??left*-.29,outerL=outer??left*-.68;
    const innerR=inner??right*.29,outerR=outer??right*.68;
    return [left,left*.86,-outerL,-(outerL+innerL)/2,-innerL,-innerL*.46,0,innerR*.46,innerR,
      (outerR+innerR)/2,outerR,right*.86,right].map(x=>[x,y,maskFaceDepth(x,y)]);
  });
  const front:number[][]=[],outline=new Map<string,[number,number]>();
  for (let row=0;row<sections.length-1;row++) for (let col=0;col<columns-1;col++) {
    if (sections[row][3]!==undefined&&sections[row+1][3]!==undefined&&[2,3,8,9].includes(col)) continue;
    const a=row*columns+col,b=a+1,c=a+columns,d=c+1;
    front.push([a,c,b],[b,c,d]);
  }
  const positions:number[]=[],uvs:number[]=[];
  const emit=(index:number,depth=0)=>{
    const [x,y,z]=profile[index];
    positions.push(x,y,z+depth);
    uvs.push(x+.5,y+.5);
  };
  for (const [a,b,c] of front) {
    [a,b,c].forEach(index=>emit(index));
    [a,c,b].forEach(index=>emit(index,.072));
    for (const [from,to] of [[a,b],[b,c],[c,a]]) {
      const key=`${Math.min(from,to)}:${Math.max(from,to)}`;
      if (outline.has(key)) outline.delete(key);
      else outline.set(key,[from,to]);
    }
  }
  for (const [a,b] of outline.values()) {
    emit(a);emit(a,.072);emit(b);
    emit(b);emit(a,.072);emit(b,.072);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
  geometry.computeVertexNormals();
  return geometry;
}

export function spurGear() {
  const teeth=12, pitch=TAU/teeth;
  const outline=Array.from({length:teeth},(_,i)=>[[-.5,.40],[-.21,.50],[.21,.50],[.5,.40]].map(([offset,radius])=>{
    const angle=(i+offset)*pitch;
    return new Vector2(radius*Math.cos(angle),radius*Math.sin(angle));
  })).flat().filter((_,i)=>i%4!==3);
  return bore(outline,polygon(8,.135));
}

/* Flanges use X for their length and Z for thickness, so the same mesh forms both legs of an angle. */
export function perforatedFlange() {
  const outline=new Shape([[-.5,-.5],[.5,-.5],[.5,.39],[.484,.5],[-.484,.5],[-.5,.39]].map(([x,y])=>new Vector2(x,y)));
  for (const x of [-.36,-.18,0,.18,.36]) {
    const hole=polygon(8,1).map(({x:dx,y})=>new Vector2(x+dx*.028,y*.20));
    outline.holes.push(new Path(hole.reverse()));
  }
  return new ExtrudeGeometry(outline,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
}

export function negativeStrip() {
  const shape=new Shape([[-.50,-.47],[-.43,-.50],[.44,-.50],[.50,-.44],[.50,.50],[-.50,.50]]
    .map(([x,y])=>new Vector2(x,y)));
  for (const side of [-1,1]) for (let i=0;i<9;i++) {
    const x=side*.392,y=-.40+i*.101;
    shape.holes.push(new Path([[-.053,-.021],[-.053,.021],[.053,.021],[.053,-.021]]
      .map(([dx,dy])=>new Vector2(x+dx,y+dy))));
  }
  const film=new ExtrudeGeometry(shape,{depth:.07,bevelEnabled:false}).rotateX(-Math.PI/2);
  const position=film.getAttribute('position');
  for (let i=0;i<position.count;i++) {
    const z=position.getZ(i);
    position.setY(i,position.getY(i)+1.34*Math.max(0,z-.24));
  }
  film.computeVertexNormals();
  return film;
}

/* The three vertices of each section form the two faces of a continuous helical ridge. */
export function screwRidge() {
  const turns=14, steps=turns*8;
  const points:number[]=[],uvs:number[]=[],indices:number[]=[];
  for (let i=0;i<=steps;i++) {
    const a=i*TAU/8, y=-.48+i/steps*.96;
    for (const [radius,offset] of [[.395,-.018],[.50,0],[.395,.018]]) {
      points.push(radius*Math.cos(a),y+offset,radius*Math.sin(a));
      uvs.push(i/steps,offset/.036+.5);
    }
    if (i===steps) continue;
    for (let edge=0;edge<2;edge++) {
      const v=i*3+edge;
      indices.push(v,v+1,v+3,v+1,v+4,v+3);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* A pressed canteen has a flat base and offset neck. The front vertices are pushed in at the dent. */
export function canteenShell() {
  const sections=[[-.49,0,.27,.30],[-.37,-.02,.43,.45],[-.05,-.02,.50,.50],
    [.23,.01,.44,.48],[.41,.06,.31,.36],[.50,.12,.17,.23]];
  const sides=10,points:number[]=[],uvs:number[]=[],indices:number[]=[];
  for (const [row,[y,cx,rx,rz]] of sections.entries()) {
    for (let col=0;col<sides;col++) {
      const a=col*TAU/sides;
      const dent=col===1 ? (row===2 ? .20 : row===3 ? .084 : 0) : 0;
      points.push(cx+rx*Math.sin(a),y+(row===2&&col===1 ? .041 : 0),-rz*Math.cos(a)+dent);
      uvs.push(col/sides,row/(sections.length-1));
      if (!row) continue;
      const lo=(row-1)*sides+col,hi=row*sides+col,next=(col+1)%sides-col;
      indices.push(lo,hi,lo+next,lo+next,hi,hi+next);
    }
  }
  const top=(sections.length-1)*sides;
  for (let i=1;i<sides-1;i++) indices.push(0,i,i+1,top,top+i+1,top+i);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function specimenHeart() {
  const sections:[number,number,number,number,number][]=[[-.50,-.20,-.02,.08,.11],[-.36,-.15,-.015,.263,.24],
    [-.16,-.080,.015,.375,.356],[.11,.009,.005,.480,.445],[.30,.052,.028,.440,.401],[.43,.095,.042,.300,.300],[.50,.082,.059,.17,.19]];
  const sides=10,positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  for (const [row,[y,cx,cz,rx,rz]] of sections.entries()) {
    for (let col=0;col<sides;col++) {
      const angle=(col+.5)*TAU/sides;
      positions.push(cx+Math.sin(angle)*rx,y,cz-Math.cos(angle)*rz);
      uvs.push(col/sides,row/(sections.length-1));
      if (!row) continue;
      const lo=(row-1)*sides+col,hi=row*sides+col,next=(col+1)%sides-col;
      indices.push(lo,hi,lo+next,lo+next,hi,hi+next);
    }
  }
  const end=(sections.length-1)*sides;
  for (let i=1;i<sides-1;i++) indices.push(0,i,i+1,end,end+i+1,end+i);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* The Y axis of the barrel is aligned with the segment after applying the XYZ Euler angles. */
export function propRod(add:PropBuild,color:number,from:[number,number,number],to:[number,number,number],width:number) {
  const [x,y,z]=from, [tx,ty,tz]=to;
  const dx=tx-x,dy=ty-y,dz=tz-z;
  const length=Math.hypot(dx,dy,dz);
  add('barrel',color,(x+tx)/2,(y+ty)/2,(z+tz)/2,width,length,width,
    Math.atan2(dz,dy),0,-Math.asin(dx/length));
}
