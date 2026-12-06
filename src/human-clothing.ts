import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';

/* 人类单位的通用制服贴图。
 *
 * 人物是八边形截面放样出来的：UV 的 u 轴正好是「一圈 8 个面」，v 轴是部件高度。
 * 一张 512×128 的图集里，每个面占 64px 宽，从正面开始按放样顺序排开：
 *
 *   320–384 正面(7→0) │ 384–448 左前 │ 448–512 左侧 │ 0–64 左后
 *   64–128  背面(3→4) │ 128–192 右后 │ 192–256 右侧 │ 256–320 右前
 *
 * 所以同一套绘制代码只要换一组色板和几笔标记，就能得到同一支部队里
 * 「玩家 / 受雇回收员」这两种只差细节的外观，模型本身完全共用。
 */
export type HumanPart='jacket'|'sleeve'|'trousers'|'boots'|'gloves';
export type HumanLook='player'|'salvager'|'director';

type Point=[number,number];
type Brush=ReturnType<typeof brushFor>;
type Palette={
  base:string; dark:string; light:string; seam:string; stitch:string;
  accent:string|null; accentDark:string; ink:string;
};

const FACE=64,FRONT=320,BACK=64,RIGHT=192,LEFT=448;
const ATLAS={width:512,height:128};

const palettes:Record<HumanLook,Palette>={
  /* 玩家：制式野战制服，橄榄绿主色，缝线偏浅，没有额外标记。 */
  player:{
    base:'#616c56',dark:'#48523f',light:'#6d7860',seam:'rgba(30,36,28,.55)',stitch:'rgba(24,30,22,.34)',ink:'rgba(226,232,206,.58)',
    accent:null,accentDark:'#000000',
  },
  /* 受雇回收员：同一套制服穿旧了 —— 主色偏冷偏深，橙色臂章与肩章是他们的标识。 */
  salvager:{
    base:'#4d5749',dark:'#39433a',light:'#586351',seam:'rgba(22,28,22,.6)',stitch:'rgba(18,24,18,.38)',ink:'rgba(222,228,202,.55)',
    accent:'#c0772a',accentDark:'#7d4a16',
  },
  director:{
    base:'#594334',dark:'#403027',light:'#715849',seam:'rgba(35,25,23,.65)',stitch:'rgba(194,161,129,.24)',
    ink:'#a18b57',accent:null,accentDark:'#403027',
  },
};

const fabricDark='rgba(26,32,25,.12)',fabricLight='rgba(214,222,196,.07)';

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
    line(color:string,points:Point[],width=1,dash:number[]=[]) {
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
      points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.stroke();ctx.setLineDash([]);
    },
    dot(color:string,x:number,y:number,r=1) {
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    },
    text(color:string,value:string,x:number,y:number,size=15,weight=700) {
      ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='middle';
      ctx.font=`${weight} ${size}px ui-monospace,SFMono-Regular,Menlo,monospace`;
      ctx.fillText(value,x,y);
    },
  };
}

function seeded(seed:number) {
  let state=(seed>>>0)||1;
  return ()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
}

/* 布料底：整面铺底色，再撒一层很淡的经纬噪点，避免大色块在平直着色下发死。 */
function fabric(p:Brush,base:string,seed:number,count=210) {
  p.rect(base,0,0,ATLAS.width,ATLAS.height);
  const random=seeded(seed);
  for (let i=0;i<count;i++) {
    const x=random()*ATLAS.width,y=random()*ATLAS.height;
    p.rect(random()>.45 ? fabricDark : fabricLight,x,y,.7+random()*1.6,1+random()*4.5);
  }
}

/* 八个面之间的接缝：平直着色下这条线就是棱，画淡一点只是让转折更清楚。 */
function panels(p:Brush) {
  for (let i=0;i<=8;i++) p.rect('rgba(22,28,22,.30)',i*FACE,0,1,ATLAS.height);
}

function patch(p:Brush,color:string,edge:string,x:number,y:number,w:number,h:number) {
  const shape:Point[]=[[x+2,y],[x+w-3,y+1],[x+w,y+4],[x+w-1,y+h-2],[x+2,y+h],[x,y+3],[x+2,y]];
  p.poly(color,shape);
  p.line(edge,shape,1,[3,3]);
}

function jacket(p:Brush,c:Palette,variant:number) {
  fabric(p,c.base,101+variant*37);
  panels(p);

  /* 育克与下摆：横向的两道结构线，让 128px 的高度有上下层次。 */
  p.line(c.seam,[[0,20],[512,20]],1.2);
  p.rect(c.dark,0,116,512,12);
  p.line(c.stitch,[[0,112],[512,112]],1,[7,5]);

  /* 前襟：一条深色门襟，右侧一道虚线压边，别画成两道白线。 */
  p.rect(c.dark,FRONT+30,0,4,116);
  p.line(c.stitch,[[FRONT+38,8],[FRONT+38,110]],1,[6,5]);

  /* 领口开成 V 形，和脖子/衣领的立体件对齐。 */
  p.line(c.seam,[[FRONT+7,2],[FRONT+25,24]],1.6);
  p.line(c.seam,[[FRONT+57,2],[FRONT+39,24]],1.6);

  /* 胸口名牌：夹在两只立体胸袋之间，宽 26px，不会压到门襟。
     回收员的名牌上多一道橙色识别条。 */
  const tag=FRONT+19;
  p.rect('rgba(28,34,27,.62)',tag,32,26,11);
  if (c.accent) p.rect(c.accent,tag,32,7,11);
  p.rect(c.ink,tag+5,37,8,2);
  p.rect(c.ink,tag+15,37,6,2);

  /* 胸袋直接画在布面上：立体件在平直着色下会露出「⌐」形暗块，
     贴图口袋反而更像缝上去的。 */
  for (const x of [FRONT+5,FRONT+40]) {
    p.rect('rgba(0,0,0,.10)',x,46,19,26);
    p.rect('rgba(0,0,0,.16)',x,46,19,6);
    p.line(c.stitch,[[x,46],[x+18,46],[x+18,71],[x,71],[x,46]],1,[4,3]);
    p.rect(c.stitch,x+8,55,2,2);
  }

  /* 腰部抽绳与后背补丁。 */
  p.line('rgba(0,0,0,.16)',[[0,95],[512,95]],1.2);
  patch(p,'rgba(0,0,0,.14)',c.stitch,BACK+17,56,27,19);

  /* 变量微差：第二、三个回收员的后背编号与磨白位置不同。 */
  if (c.accent) {
    p.text('rgba(232,236,214,.72)',`R-${variant+1}`,BACK+19,44,13);
    /* 污渍与磨白：不规则色块，别用带缝线的方补丁（会像贴纸浮在衣服上）。 */
    const random=seeded(311+variant*53);
    for (let i=0;i<4;i++) {
      const x=FRONT+2+random()*46,y=56+random()*48;
      p.poly('rgba(56,62,48,.16)',[[x,y],[x+5,y-2],[x+11,y+1],[x+9,y+7],[x+3,y+8]]);
    }
  }
}

function sleeve(p:Brush,c:Palette,variant:number) {
  fabric(p,c.base,151+variant*41);
  panels(p);

  /* 袖山缝与袖口。 */
  p.line(c.seam,[[0,15],[512,15]],1.2);
  p.rect(c.dark,0,110,512,18);
  p.line(c.stitch,[[0,107],[512,107]],1,[5,4]);
  p.dot(c.stitch,FRONT+8,118,1.4);

  /* 肘部补强：两块外侧面板各一块。袖子的肘弯落在画布 y≈72，
     回收员的臂章已经占了上臂，这套就不再加补丁，免得挤在一起。 */
  if (!c.accent) for (const x of [RIGHT,LEFT]) {
    p.poly('rgba(0,0,0,.13)',[[x+6,42],[x+58,44],[x+57,78],[x+7,74]]);
    p.line(c.stitch,[[x+8,45],[x+55,47],[x+54,75],[x+9,72],[x+8,45]],1,[4,3]);
  }

  if (!c.accent) return;

  /* 回收员标识：整圈橙色臂章 + 反光条 + 外侧肩章。
     位置略低于肩缝：持枪时上臂贴住枪身，臂章再高就被肩带挡住了。 */
  p.rect(c.accent,0,46,512,16);
  p.rect(c.accentDark,0,46,512,2);
  p.rect(c.accentDark,0,62,512,2);
  p.rect('rgba(240,244,226,.55)',0,52,512,3);
  const badge=[RIGHT,LEFT];
  for (const x of badge) {
    p.poly(c.accent,[[x+10,26],[x+54,28],[x+53,44],[x+11,42]]);
    p.line(c.accentDark,[[x+10,26],[x+54,28],[x+53,44],[x+11,42],[x+10,26]],1.2);
    p.rect('rgba(24,26,18,.55)',x+27,33,6,6);
  }
  /* 只保留上臂一道臂章：袖子弯起来时前臂那圈会和它挤在肘弯处，
     两个橙块叠成一片，反而看不出是一道臂章。 */
}

function trousers(p:Brush,c:Palette,variant:number) {
  fabric(p,c.base,201+variant*31);
  panels(p);

  /* 侧袋：左右两块侧面板各一个带盖口袋。只压暗袋盖、勾一圈缝线，
     整块填深会在压缩后的 UV 上变成一块死黑的补丁。 */
  for (const x of [RIGHT,LEFT]) {
    p.rect('rgba(0,0,0,.13)',x+7,30,50,11);
    p.line(c.stitch,[[x+7,30],[x+57,30],[x+57,78],[x+7,78],[x+7,30]],1,[4,3]);
    p.rect(c.stitch,x+29,44,2,9);
    p.line(c.stitch,[[x+9,72],[x+55,72]],1,[3,3]);
  }

  /* 膝部补强与裤脚。 */
  p.poly('rgba(0,0,0,.11)',[[FRONT+4,42],[FRONT+60,44],[FRONT+59,84],[FRONT+5,80]]);
  p.line(c.stitch,[[FRONT+7,46],[FRONT+57,48]],1,[5,3]);
  p.line(c.stitch,[[FRONT+7,78],[FRONT+57,80]],1,[5,3]);
  p.rect(c.dark,0,110,512,18);
  p.line(c.stitch,[[0,107],[512,107]],1,[6,4]);
  p.rect(c.seam,0,0,512,4);

  if (!c.accent) return;
  /* 泥点：越靠下越密，第三个回收员最脏。 */
  const random=seeded(613+variant*71);
  for (let i=0;i<26+variant*10;i++) {
    const x=random()*512,y=86+random()*42;
    p.poly('rgba(92,74,50,.34)',[[x,y],[x+2+random()*5,y-2],[x+4+random()*6,y+2],[x+1,y+4]]);
  }
}

function boots(p:Brush,c:Palette,variant:number) {
  fabric(p,c.base,251+variant*23,150);
  panels(p);

  /* 鞋底与鞋口。 */
  p.rect(c.dark,0,104,512,24);
  p.line(c.stitch,[[0,101],[512,101]],1,[5,4]);
  p.rect(c.dark,0,0,512,8);

  /* 鞋带面：正面四道交叉绑带。 */
  p.rect(c.dark,FRONT+12,24,40,58);
  for (let i=0;i<4;i++) {
    const y=30+i*13;
    p.line('rgba(206,208,182,.58)',[[FRONT+15,y],[FRONT+49,y+5]],2);
    p.line('rgba(206,208,182,.40)',[[FRONT+15,y+5],[FRONT+49,y]],1.2);
    p.dot(c.dark,FRONT+13,y,1.6);p.dot(c.dark,FRONT+51,y+3,1.6);
  }

  /* 磨损：随机浅色擦痕，回收员的更明显。 */
  const random=seeded(409+variant*17);
  for (let i=0;i<10+variant*8;i++) {
    const x=random()*512,y=10+random()*90;
    p.line('rgba(226,228,206,.16)',[[x,y],[x+3+random()*7,y+1+random()*2]],1);
  }
  if (c.accent) for (let i=0;i<14;i++) {
    const x=random()*512,y=92+random()*32;
    p.poly('rgba(86,68,46,.42)',[[x,y],[x+3+random()*5,y-2],[x+5+random()*6,y+3],[x+2,y+5]]);
  }
}

function gloves(p:Brush,c:Palette,variant:number) {
  fabric(p,c.base,301+variant*19,120);
  panels(p);

  /* 手背护片与腕口。 */
  p.rect(c.dark,FRONT+10,26,44,42);
  p.line(c.stitch,[[FRONT+13,30],[FRONT+51,30],[FRONT+51,64],[FRONT+13,64],[FRONT+13,30]],1,[4,3]);
  p.rect(c.dark,0,100,512,28);
  p.line(c.stitch,[[0,97],[512,97]],1,[4,3]);

  if (!c.accent) return;
  /* 回收员的手套缠了两道胶带，位置随编号变。 */
  const random=seeded(733+variant*13);
  for (const offset of [0,1]) {
    const y=44+offset*12+random()*3;
    p.rect('rgba(198,200,178,.40)',0,y,512,4);
    p.line('rgba(150,152,132,.35)',[[0,y+4],[512,y+4]],1,[3,3]);
  }
}

const painters:Record<HumanPart,(p:Brush,c:Palette,variant:number)=>void>={
  jacket,sleeve,trousers,boots,gloves,
};

function paint(ctx:CanvasRenderingContext2D,part:HumanPart,look:HumanLook,variant:number) {
  const p=brushFor(ctx),palette=palettes[look];
  const color=look==='director' ? directorFabric[part] : undefined;
  painters[part](p,color ? {...palette,base:color,dark:'#302b28'} : palette,variant);
  if (look==='director'&&part==='jacket') {
    p.poly('#343638',[[FRONT+11,0],[FRONT+53,0],[FRONT+35,41],[FRONT+29,41]]);
    p.line('#a18b57',[[FRONT+48,28],[FRONT+51,40]],1);
    p.rect('#a18b57',FRONT+45,39,12,17);
    p.rect('#c9bea5',FRONT+46,40,10,14);
    p.rect('#595b52',FRONT+48,42,6,6);
    p.rect('#777b6a',FRONT+48,50,6,1);
  }
}

const directorFabric:Partial<Record<HumanPart,string>>={trousers:'#56584e',boots:'#39312b',gloves:'#343638'};

export class HumanClothing {
  private materials=new Map<string,MeshStandardMaterial>();

  /** 取一件制服的贴图材质；没有 canvas（测试环境）时退回同色纯色材质。 */
  material(look:HumanLook,part:HumanPart,variant=0) {
    const key=`${look}:${part}:${variant}`;
    const cached=this.materials.get(key);
    if (cached) return cached;
    const base=(look==='director'&&directorFabric[part])||palettes[look].base;
    const material=new MeshStandardMaterial({color:base,roughness:.96,flatShading:true});
    const canvas=typeof document==='undefined' ? undefined : document.createElement('canvas');
    const ctx=canvas ? (canvas.width=ATLAS.width,canvas.height=ATLAS.height,canvas.getContext('2d')) : null;
    if (canvas && ctx) {
      paint(ctx,part,look,variant);
      material.map=new CanvasTexture(canvas);
      material.map.colorSpace=SRGBColorSpace;
      material.map.anisotropy=4;
      material.color.set(0xffffff);
    }
    this.materials.set(key,material);
    return material;
  }

  /** 色板只读副本：测试用它检查两套制服确实不同，渲染用它取回落色。 */
  palette(look:HumanLook) {
    return palettes[look];
  }

  dispose() {
    for (const material of this.materials.values()) {
      material.map?.dispose();
      material.dispose();
    }
    this.materials.clear();
  }
}
