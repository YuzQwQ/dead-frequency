import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { appearanceKey, defaultAppearance, hairColors, skinColors } from './appearance.ts';
import type { Appearance } from './appearance.ts';

export const FACE_LOOKS={player:0xa69a7f,salvager:0xb1a184} as const;
export type FaceLook=keyof typeof FACE_LOOKS;
export type EyeTreatment='current'|'minimal'|'cartoon'|'natural';

type Point=readonly [number,number];
type FaceStyle={
  name:string;
  eye:readonly [spacing:number,width:number,height:number,shape:'dot'|'dash'];
  brow:readonly [length:number,thickness:number,inwardDrop:number];
  mouth:readonly [width:number,y:number,curve:number];
  hair:string;
  hairline?:readonly Point[];
  sweep?:'part'|'slick';
  beard?:'mustache'|'goatee'|'chin';
  nose?:boolean;
  grayBrows?:boolean;
  eyeLift?:number;
};

export const cartoonFaceConcepts=[
  {name:'中性 · 平头',eye:[33,15,14,'dash'],brow:[24,6,0],mouth:[26,181,0],hair:'#484334',
    hairline:[[-64,68],[-43,62],[-37,57],[40,57],[47,63],[64,67]],nose:true},
  {name:'严肃 · 短寸',eye:[32,18,11,'dash'],brow:[25,7,3],mouth:[24,178,-2],hair:'#3c392e',
    hairline:[[-64,53],[-49,49],[-41,44],[47,44],[64,55]]},
  {name:'锐利 · 后梳短发',eye:[35,19,10,'dash'],brow:[30,8,10],mouth:[28,180,-3],hair:'#373831',sweep:'slick',
    hairline:[[-64,77],[-50,68],[-37,51],[-18,46],[14,47],[39,55],[64,68]]},
  {name:'温和 · 偏分',eye:[37,14,16,'dot'],brow:[21,5,-4],mouth:[31,174,6],hair:'#64503d',sweep:'part',
    hairline:[[-64,85],[-52,81],[-35,68],[-18,53],[2,57],[24,69],[42,79],[64,74]],nose:true},
  {name:'小胡子 · 短平头',eye:[33,15,13,'dash'],brow:[26,6,1],mouth:[23,186,3],hair:'#594b3a',
    hairline:[[-64,70],[-42,66],[-33,56],[28,56],[40,62],[64,67]],beard:'mustache'},
  {name:'山羊胡 · 高发际线',eye:[34,15,14,'dash'],brow:[23,7,-2],mouth:[21,185,0],hair:'#423c31',
    hairline:[[-64,78],[-54,65],[-39,41],[-20,47],[19,47],[40,43],[55,65],[64,78]],beard:'goatee'},
  {name:'光头 · 宽眉眼',eye:[39,15,15,'dot'],brow:[23,7,-1],mouth:[24,178,2],hair:'#544b3c',nose:true,eyeLift:9},
  {name:'稍年长 · 灰发短胡',eye:[33,17,11,'dash'],brow:[27,7,-5],mouth:[29,179,-3],hair:'#716b60',
    hairline:[[-64,83],[-51,70],[-43,47],[-27,38],[26,38],[43,49],[51,70],[64,83]],beard:'chin',grayBrows:true},
] satisfies FaceStyle[];

const beards=[undefined,'mustache','goatee','chin'] as const;
export function facePreset(index:number):Appearance {
  const slot=cartoonFaceConcepts[index] ? index : 0;
  const preset:FaceStyle=cartoonFaceConcepts[slot];
  return {...defaultAppearance,hair:slot,hairColor:slot===7?5:defaultAppearance.hairColor,
    brows:slot,eyes:slot,mouth:slot,beard:beards.indexOf(preset.beard)};
}

function combinedFace(appearance:Appearance):FaceStyle {
  const base:FaceStyle=cartoonFaceConcepts[0];
  const hair:FaceStyle=cartoonFaceConcepts[appearance.hair]??base;
  const brow:FaceStyle=cartoonFaceConcepts[appearance.brows]??base;
  const eyes:FaceStyle=cartoonFaceConcepts[appearance.eyes]??base;
  const mouth:FaceStyle=cartoonFaceConcepts[appearance.mouth]??base;
  return {...hair,brow:brow.brow,grayBrows:brow.grayBrows,eye:eyes.eye,eyeLift:eyes.eyeLift,
    nose:eyes.nose,beard:beards[appearance.beard],mouth:mouth.mouth};
}

// The current octagonal head exposes its forward panel at atlas x=640–768.
const center=704,eyeInk='#27251f',mouthInk='#55463a';

function polygon(ctx:CanvasRenderingContext2D,points:readonly Point[],color:string,offset=0) {
  ctx.beginPath();
  points.forEach(([x,y],i)=>i ? ctx.lineTo(x+offset,y) : ctx.moveTo(x+offset,y));
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}

function stroke(ctx:CanvasRenderingContext2D,points:readonly Point[],width:number,color:string,cap:CanvasLineCap='round') {
  ctx.beginPath();
  points.forEach(([x,y],i)=>i ? ctx.lineTo(x+center,y) : ctx.moveTo(x+center,y));
  ctx.lineWidth=width;ctx.lineCap=cap;ctx.lineJoin='round';ctx.strokeStyle=color;ctx.stroke();
}

// Dimensions follow the same indices as the selectable eye shapes.
const eyeShapes=[
  {width:19,height:19,radius:3.6},
  {width:18,height:14,radius:3,lid:2.8,slope:1.25},
  {width:19,height:12,radius:2.4,lid:3.4,slope:2.5},
  {width:19,height:21,radius:5.5},
  {width:21,height:20,radius:4.7},
  {width:16,height:16,radius:3.4},
  {width:18,height:21,radius:5},
  {width:20,height:14,radius:3,lid:1.9,slope:0},
];

function paintEyeComponent(ctx:CanvasRenderingContext2D,x:number,y:number,side:number,shapeIndex:number,highlight:boolean) {
  const {width,height,radius,lid,slope=0}=eyeShapes[shapeIndex];
  const left=center+x-width/2,top=y-height/2;
  ctx.fillStyle=eyeInk;
  ctx.beginPath();
  ctx.roundRect(left,top,width,height,radius);
  ctx.fill();
  if (lid) {
    stroke(ctx,[[x+side*(width/2+2),top-slope*.3],[x-side*(width/2+.9),top+slope*.7]],lid,eyeInk,'butt');
  }
  if (highlight) {
    ctx.fillStyle='#c9bca3';
    ctx.fillRect(left+width-6.3,top+(lid?3.5:2.8),3.1,lid?2.1:3.1);
  }
}

function paintEyeStudy(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,round:boolean,treatment:EyeTreatment) {
  if (treatment==='minimal'||treatment==='cartoon') {
    const cartoon=treatment==='cartoon';
    const width=w*(cartoon?1.03:.86),height=h*(cartoon?1.22:1.08);
    const left=center+x-width/2,top=y-height/2;
    ctx.fillStyle=eyeInk;
    ctx.beginPath();
    ctx.roundRect(left,top,width,height,cartoon?3.4:2.5);
    ctx.fill();
    if (cartoon) {
      ctx.fillStyle='#ddd1b6';
      ctx.fillRect(left+width-5.7,top+2.7,3.4,3.7);
    }
    return;
  }
  const natural=treatment==='natural';
  const width=w*.69+2+(natural?1.3:0);
  const height=h*(round?.56:.51)*(natural?1.24:1);
  polygon(ctx,[[x-width,y],[x-width*.62,y-height],[x+width*.64,y-height*.88],
    [x+width,y+.3],[x+width*.52,y+height*.72],[x-width*.58,y+height*.70]],'#ddd1b6',center);
  ctx.fillStyle=natural?eyeInk:'#3a3026';
  ctx.beginPath();
  ctx.ellipse(center+x,natural?y-.8:y-.6,natural?width*.63:4.4,height*.82,0,0,Math.PI*2);
  ctx.fill();
  if (!natural) {
    ctx.fillStyle=eyeInk;
    ctx.fillRect(center+x-1.6,y-2.2,3.2,4.2);
  }
  stroke(ctx,[[x-width,y],[x-width*.62,y-height],[x+width*.64,y-height*.88],[x+width,y+.3]],2.35,eyeInk);
}

function cartoonFaceMaterial(style:FaceStyle,skin:number,appearance:Appearance,legacy:boolean,treatment?:EyeTreatment) {
  const canvas=typeof document==='undefined' ? undefined : document.createElement('canvas');
  if (canvas) {canvas.width=1024;canvas.height=256;}
  const ctx=canvas?.getContext('2d');
  if (!canvas || !ctx) return new MeshStandardMaterial({color:skin,flatShading:true,roughness:1});
  ctx.fillStyle=`#${skin.toString(16).padStart(6,'0')}`;ctx.fillRect(0,0,1024,256);
  if (legacy && style.hairline) {
    const start=style.hairline[0][1],end=style.hairline.at(-1)![1];
    polygon(ctx,[[0,0],[1024,0],[1024,133],[900,140],[852,126],[804,96],
      ...style.hairline.map(([x,y])=>[center+x,y] as const).reverse(),
      [605,97],[555,124],[505,140],[380,138],[259,154],[127,141],[0,133]],style.hair);
    // A broad, flat sweep makes the side part readable at character distance.
    if (style.sweep==='part') polygon(ctx,[[-63,49],[-30,36],[-18,53],[-34,65],[-53,75],[-63,start-7]],'#755e49',center);
    if (style.sweep==='slick') polygon(ctx,[[-44,52],[-16,22],[50,23],[64,end-9],[35,50],[11,40]],'#494a3f',center);
  }

  const [spacing,w,h,shape]=style.eye;
  const [length,thickness,tilt]=style.brow;
  const playable=!legacy&&!treatment;
  const lift=style.eyeLift??0,browY=101-(playable?0:lift),eyeY=124-lift;
  const browWidth=legacy?thickness:thickness+(playable?3.2:1.6);
  const sharpBrow=playable&&(appearance.brows===2||appearance.brows===7);
  const browTilt=sharpBrow?tilt*.82:tilt;
  for (const side of [-1,1]) {
    const x=side*spacing;
    const browX=playable?side*33:x;
    stroke(ctx,[[browX+side*length/2,browY-browTilt*.35],[browX-side*length/2,browY+browTilt*.65]],
      browWidth,legacy?(style.grayBrows?'#655d4e':'#40372d'):style.hair,sharpBrow?'butt':'round');
    if (playable) {
      paintEyeComponent(ctx,x,eyeY,side,appearance.eyes,appearance.eyeStyle===0);
    } else if (!legacy&&treatment) {
      paintEyeStudy(ctx,x,eyeY,w,h,shape==='dot',treatment);
    } else if (shape==='dot') {
      ctx.fillStyle=eyeInk;ctx.beginPath();ctx.ellipse(center+x,eyeY,w/2,h/2,0,0,Math.PI*2);ctx.fill();
    } else {
      polygon(ctx,[[x-w/2+2,eyeY-h/2],[x+w/2-2,eyeY-h/2],[x+w/2,eyeY-h/2+2],
        [x+w/2-1,eyeY+h/2],[x-w/2+1,eyeY+h/2],[x-w/2,eyeY-h/2+2]],eyeInk,center);
    }
  }

  if (legacy && style.nose) stroke(ctx,[[-3,154-lift*.5],[3,154-lift*.5]],3,'#89765f');
  if (style.beard==='mustache'||style.beard==='goatee') {
    for (const side of [-1,1]) polygon(ctx,[[2*side,164],[13*side,161],[23*side,167],
      [20*side,173],[6*side,171],[2*side,169]],style.hair,center);
  }
  if (style.beard==='goatee') polygon(ctx,[[-15,200],[-8,203],[8,203],[15,200],[11,220],[0,227],[-11,220]],style.hair,center);
  if (style.beard==='chin') polygon(ctx,[[-25,207],[-10,211],[10,211],[25,207],[20,223],[8,229],[-8,229],[-20,223]],style.hair,center);
  const [width,mouthY,curve]=style.mouth;
  const y=(style.beard==='mustache'||style.beard==='goatee' ? Math.max(182,mouthY) : mouthY)+(legacy?0:4);
  const half=width*(legacy?.5:.67);
  stroke(ctx,[[-half,y],[-half*.53,y+curve*.7],[0,y+curve],[half*.53,y+curve*.7],[half,y]],legacy?4:3.4,mouthInk);

  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return new MeshStandardMaterial({map,flatShading:true,roughness:1});
}

export class CartoonFaces {
  private cache=new Map<string,{material:MeshStandardMaterial;users:number}>();

  acquire(look:FaceLook,appearance:Appearance,legacy=true,treatment?:EyeTreatment) {
    const {brows,eyes,eyeStyle,beard,mouth,skin,hairColor}=appearance;
    const key=legacy ? `${look}:${appearanceKey(appearance)}` : [brows,eyes,beard,mouth,skin,hairColor,treatment??eyeStyle].join(':');
    let entry=this.cache.get(key);
    if (!entry) {
      const style=combinedFace(appearance);
      if (!legacy) style.hair='#'+hairColors[hairColor].toString(16).padStart(6,'0');
      entry={material:cartoonFaceMaterial(style,legacy?FACE_LOOKS[look]:skinColors[skin],appearance,legacy,treatment),users:0};
      this.cache.set(key,entry);
    }
    entry.users++;
    const material=entry.material;
    let released=false;
    return {material,dispose:()=>{
      if (released) return;
      released=true;
      const active=this.cache.get(key);
      if (!active || active.material!==material || --active.users>0) return;
      this.cache.delete(key);material.map?.dispose();material.dispose();
    }};
  }

  dispose() {
    for (const {material} of this.cache.values()) {material.map?.dispose();material.dispose();}
    this.cache.clear();
  }
}
