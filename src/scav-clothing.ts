import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';

type Part='jacket'|'sleeve'|'band'|'trousers'|'knee'|'cuff'|'boots'|'gloves';
type Point=[number,number];
type Brush=ReturnType<typeof brushFor>;

// The jacket's octagonal sections put the front and back on these atlas panels.
const front=320,back=64,sidePanels=[192,448];
const colors:Record<Part,string>={
  jacket:'#68705b',sleeve:'#68705b',band:'#68705b',trousers:'#514a40',
  knee:'#514a40',cuff:'#514a40',boots:'#45392f',gloves:'#424646',
};

function brushFor(ctx:CanvasRenderingContext2D) {
  return {
    rect(color:string,x:number,y:number,w:number,h:number) {
      ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
    },
    poly(color:string,points:Point[]) {
      ctx.fillStyle=color;ctx.beginPath();
      points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.closePath();ctx.fill();
    },
    line(color:string,points:Point[],width=1,dash:number[]=[]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
      points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.stroke();
    },
  };
}

function patch(p:Brush,x:number,y:number,w:number,h:number) {
  const edge:Point[]=[[x+3,y],[x+w-4,y+1],[x+w,y+5],[x+w-1,y+h-2],[x+2,y+h],[x,y+4],[x+3,y]];
  p.poly('#8a7b5e',edge);
  p.line('#4d483a',edge,1.4,[3,3]);
  p.line('#a09272',[[x+5,y+4],[x+w-5,y+5]],1.5);
}

function pocket(p:Brush,x:number,y:number,w:number,h:number,color:string) {
  p.poly('#35392f',[[x,y],[x+w,y],[x+w,y+h-1],[x+w-3,y+h],[x+2,y+h],[x,y+h-3]]);
  p.rect(color,x+1,y+2,w-2,h-5);
  p.poly('#5d5d50',[[x,y],[x+w,y],[x+w-2,y+7],[x+2,y+8]]);
  p.rect('#99907a',x+w/2-1,y+4,2,2);
  p.line('#aaa28a',[[x+2,y+h-2],[x+w-2,y+h-2]],.8,[2,2]);
}

function jacket(p:Brush) {
  const x=front;
  p.poly('#353935',[[x+18,0],[x+46,0],[x+41,20],[x+40,125],[x+23,125],[x+23,25]]);
  p.poly('#78806a',[[x+3,9],[x+18,0],[x+27,19],[x+9,32],[x+14,20],[x+6,22]]);
  p.poly('#717962',[[x+46,0],[x+60,8],[x+56,22],[x+50,20],[x+56,32],[x+38,20]]);
  p.line('#3e473a',[[x+8,32],[x+22,22],[x+23,123]],1.6);
  p.line('#949680',[[x+43,23],[x+41,56],[x+42,122]],1,[3,2]);
  pocket(p,x+44,43,17,26,'#4a5242');
  p.line('#3e473a',[[x+5,53],[x+19,51]],2.2,[4,2]);
  patch(p,x+4,77,16,29);
  p.line('#3e473a',[[x+46,93],[x+60,86]],2,[5,2]);
  p.line('#495342',[[0,122],[512,122]],2);
  p.line('#a4a68d',[[0,119],[512,119]],1,[4,3]);
  p.line('#4e5948',[[back-10,29],[back+10,34],[back+53,34],[back+74,27]],2);
  p.poly('#646c57',[[back+3,66],[back+12,63],[back+15,79],[back+2,83]]);
  patch(p,back+25,91,31,16);
  p.line('#41483a',[[back+10,50],[back+16,46],[back+22,52]],2,[3,2]);
}

function paint(p:Brush,part:Part) {
  p.rect(colors[part],0,0,512,128);
  if (part==='jacket') jacket(p);
  else if (part==='sleeve'||part==='band') {
    p.rect('#57624f',0,114,512,14);
    p.line('#989580',[[0,117],[512,117]],1.3,[4,3]);
    p.poly('#59624f',[[257,78],[281,75],[285,89],[261,95]]);
    p.line('#434c40',[[261,80],[283,77],[284,89]],1,[3,2]);
    if (part==='band') {
      p.poly('#754b44',[[0,35],[128,32],[256,38],[384,34],[512,35],[512,53],[384,53],[256,57],[128,50],[0,53]]);
      p.line('#a27163',[[0,38],[128,35],[256,41],[384,37],[512,38]],1.8);
      p.line('#533630',[[0,50],[128,47],[256,54],[384,50],[512,50]],1.5,[5,2]);
    }
  } else if (part==='trousers'||part==='knee'||part==='cuff') {
    for (const x of sidePanels) p.line('#79705d',[[x+31,0],[x+32,128]],1.3,[5,3]);
    if (part==='trousers') for (const x of sidePanels) pocket(p,x+8,36,42,51,'#5f594c');
    if (part==='knee') patch(p,front+6,27,49,37);
    if (part==='cuff') p.poly('#62594a',[[front+12,28],[front+46,33],[front+51,47],[front+15,45]]);
    if (part==='cuff'||part==='knee') {
      p.rect('#494236',0,112,512,16);
      p.line('#6b6456',[[0,115],[512,115]],1,[5,3]);
    }
  } else if (part==='boots') {
    p.rect('#594938',0,38,512,27);
    p.line('#7b6850',[[0,72],[512,72]],1.3,[5,3]);
    for (const y of [49,57,65]) p.line('#998268',[[front+19,y],[front+45,y+2]],2);
  } else {
    p.rect('#333737',0,5,512,18);
    p.poly('#525652',[[front+3,32],[front+61,36],[front+60,57],[front+7,55]]);
    p.line('#777970',[[front+4,58],[front+59,61]],1.4,[5,3]);
  }
}

export class ScavClothing {
  private materials=new Map<Part,MeshStandardMaterial>();

  material(part:Part) {
    let material=this.materials.get(part);
    if (material) return material;
    material=new MeshStandardMaterial({color:colors[part],roughness:.96,flatShading:true});
    const canvas=typeof document==='undefined' ? undefined : document.createElement('canvas');
    if (canvas) {
      canvas.width=512;canvas.height=128;
      const ctx=canvas.getContext('2d');
      if (ctx) {
        paint(brushFor(ctx),part);
        material.map=new CanvasTexture(canvas);
        material.map.colorSpace=SRGBColorSpace;
        material.color.set(0xffffff);
      }
    }
    this.materials.set(part,material);
    return material;
  }

  dispose() {
    for (const material of this.materials.values()) {
      material.map?.dispose();
      material.dispose();
    }
    this.materials.clear();
  }
}
