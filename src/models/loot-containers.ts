import { ExtrudeGeometry, Shape } from 'three';
import { containerSpecs } from '../sector-layout.ts';

type PartShape='box'|'barrel'|'jacket'|'toolboxLid';
type Stamp=(shape:PartShape,color:number,x:number,y:number,z:number,w:number,h:number,d:number,
  rx?:number,ry?:number,rz?:number)=>void;

export function workJacketGeometry() {
  const outline=new Shape();
  outline.moveTo(-.17,.5);
  outline.lineTo(-.37,.41);
  outline.lineTo(-.5,-.22);
  outline.lineTo(-.37,-.27);
  outline.lineTo(-.27,.06);
  outline.lineTo(-.28,-.46);
  outline.lineTo(.22,-.5);
  outline.lineTo(.28,-.42);
  outline.lineTo(.27,.06);
  outline.lineTo(.37,-.27);
  outline.lineTo(.5,-.22);
  outline.lineTo(.37,.41);
  outline.lineTo(.17,.5);
  outline.lineTo(.09,.37);
  outline.lineTo(-.09,.37);
  outline.closePath();
  return new ExtrudeGeometry(outline,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
}

export function toolboxLidGeometry() {
  const profile=new Shape();
  profile.moveTo(-.5,-.5);
  profile.lineTo(.5,-.5);
  profile.lineTo(.34,.5);
  profile.lineTo(-.34,.5);
  profile.closePath();
  return new ExtrudeGeometry(profile,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(Math.PI/2);
}

// Each model rests at Y=0 and faces +Z. Relative dimensions share the map's collision box.
function build(add:Stamp,x:number,z:number,{w,d,h}:{w:number;d:number;h:number}) {
  const part=(shape:PartShape,color:number,px:number,py:number,pz:number,sx:number,sy:number,sz:number,
    rx=0,rz=0)=>add(shape,color,x+px*w,py*h,z+pz*d,sx*w,sy*h,sz*d,rx,0,rz);
  return {
    box:(color:number,px:number,py:number,pz:number,sx:number,sy:number,sz:number,rz=0)=>
      part('box',color,px,py,pz,sx,sy,sz,0,rz),
    part,
  };
}

type Model=(parts:ReturnType<typeof build>)=>void;
const models={
  tool:({box,part})=>{
    const shell=0xa4312b,lid=0xc3473b,lip=0x76251f,dark=0x2d3031,steel=0xb2aaa0;
    box(shell,0,.315,-.026,.95,.55,.89);
    box(lip,0,.086,-.026,.96,.085,.91);
    for (const x of [-.338,.338]) box(dark,x,.035,-.024,.135,.070,.76);
    box(0x472420,0,.587,-.025,.97,.051,.93);
    part('toolboxLid',lid,0,.690,-.025,.99,.185,.96);

    // The raised handle leaves a clear opening above the lid.
    box(dark,0,.960,-.024,.402,.080,.15);
    for (const side of [-1,1]) {
      const x=side*.176;
      box(0x66332a,x,.788,-.025,.126,.036,.27);
      box(dark,x,.857,-.025,.062,.149,.13,side*.18);

      // Small steel clasps bridge the lid seam on the front face.
      box(0x542722,side*.312,.590,.441,.099,.226,.044);
      box(0x56514d,side*.312,.565,.469,.072,.154,.030);
      box(steel,side*.312,.635,.476,.069,.071,.027);
      box(0x89837b,side*.312,.513,.487,.057,.046,.016);
      box(0xb94035,side*.476,.297,-.025,.008,.070,.57);
      box(lip,side*.477,.367,-.025,.009,.045,.57);
    }
    box(0xbc483b,0,.232,.423,.61,.035,.022);
    box(0x65312a,0,.363,.426,.26,.097,.023);
    box(0xc4b9a5,0,.366,.441,.21,.063,.012);
  },
  drawer:({box})=>{
    box(0x544b3d,0,.47,-.04,.96,.94,.91);
    box(0x393833,0,.48,.422,.92,.81,.045);
    box(0x927c60,0,.48,.45,.85,.70,.05);
    box(0xa89171,0,.80,.478,.85,.06,.025);
    box(0x333b3b,0,.50,.478,.40,.23,.027);
    box(0x999990,0,.53,.491,.24,.085,.018);
  },
  storageBox:({box})=>{
    box(0x666b58,0,.416,0,.90,.83,.92);
    box(0x454b40,0,.10,0,.94,.19,.95);
    box(0x777c66,0,.89,0,1,.20,1);
    for (const side of [-1,1]) {
      box(0x505648,side*.32,.41,.469,.082,.54,.045);
      box(0x343c37,side*.32,.76,.474,.14,.245,.052);
      box(0x9c9f85,side*.32,.74,.497,.068,.088,.006);
    }
    box(0xc3b996,0,.43,.468,.27,.18,.021);
  },
  electronicsCabinet:({box})=>{
    box(0x525e61,0,.52,-.055,1,.96,.89);
    box(0x323b3f,0,.035,0,.90,.07,.90);
    box(0x253235,0,.56,.409,.86,.80,.043);
    box(0x637174,0,.57,.441,.78,.76,.052);
    box(0x324045,0,.77,.477,.68,.24,.030);
    for (const y of [.73,.77,.81]) box(0x1f292d,0,y,.493,.56,.014,.012);
    box(0x3c484a,-.12,.58,.479,.36,.078,.024);
    box(0x688c78,-.20,.58,.495,.12,.033,.008);
    box(0xb48c59,-.04,.58,.495,.047,.029,.008);
    box(0x40494b,.29,.45,.482,.077,.15,.034);
    box(0x4c585b,0,.30,.477,.59,.15,.027);
  },
  wallFirstAid:({box})=>{
    box(0x9baba0,0,.50,-.10,1,1,.80);
    box(0x5d6f64,0,.50,.32,.91,.89,.10);
    box(0xc6cebc,-.025,.50,.397,.83,.81,.12);
    box(0x9e4d45,-.07,.52,.474,.36,.104,.048);
    box(0x9e4d45,-.07,.52,.473,.115,.34,.054);
    box(0x637268,.33,.465,.473,.055,.24,.053);
  },
  ammoBox:({box})=>{
    box(0x505944,0,.44,-.015,.96,.86,.91);
    box(0x363e32,0,.105,0,.98,.12,.95);
    box(0x687051,0,.85,0,1,.13,1);
    box(0x393e36,0,.94,0,.39,.12,.21);
    box(0x303830,0,.65,.460,.17,.32,.078);
    box(0xaaa17c,0,.64,.495,.09,.11,.01);
    box(0xa49f7c,-.24,.52,.448,.24,.14,.018);
    box(0x7c825e,.24,.39,.45,.22,.052,.02);
  },
  smallSafe:({box,part})=>{
    box(0x485052,0,.53,-.068,1,.94,.86);
    for (const x of [-.34,.34]) box(0x272e30,x,.035,0,.18,.07,.72);
    box(0x272e30,0,.52,.382,.92,.83,.070);
    box(0x60686a,0,.52,.426,.83,.72,.072);
    box(0x30383a,.14,.55,.470,.28,.27,.034);
    for (const x of [.075,.145,.215]) for (const y of [.51,.59])
      box(0xa6a89b,x,y,.490,.037,.043,.010);
    part('barrel',0x282e30,-.22,.54,.471,.23,.056,.25,Math.PI/2);
    box(0x99988b,-.22,.54,.490,.22,.062,.018);
  },
  workwear:({box,part})=>{
    box(0x565750,0,.945,-.37,.49,.11,.23);
    box(0x726c5c,0,.923,-.14,.068,.083,.47);
    part('jacket',0x77755e,0,.45,0,1,.9,.40);
    box(0x555247,0,.397,.21,.042,.68,.09);
    box(0x969179,-.099,.731,.238,.093,.18,.15,-.42);
    box(0x969179,.099,.731,.238,.093,.18,.15,.42);
    box(0x68654f,-.132,.535,.238,.173,.145,.18);
    box(0x969176,-.132,.61,.261,.177,.044,.17);
    box(0x64624e,.134,.239,.229,.178,.16,.14);
    box(0x8b7c60,.135,.521,.235,.159,.057,.13);
  },

  safeElectronic:({box,part}:ReturnType<typeof build>)=>{
    box(0x2c363b,0,.505,-.04,1,.94,.92);
    box(0x1d2428,0,.990,0,1.02,.020,.95);
    box(0x1a2124,0,.032,0,.95,.064,.93);
    /* 门框、门板、内凹面板：三层缩进，门才像嵌进去而不是贴上去 */
    box(0x1d2428,0,.53,.44,.96,.82,.045);
    box(0x4a575c,0,.53,.478,.88,.76,.05);
    box(0x2e383c,0,.545,.500,.80,.70,.014);
    /* 控制区：屏幕在上、键盘在下，整体压在门面右侧 */
    box(0x151c20,.10,.775,.512,.36,.105,.012);
    box(0x3fae86,.10,.775,.519,.32,.072,.008);
    for (const cx of [-.02,.10,.22]) for (const cy of [.50,.555,.61,.665])
      box(0x9aa6a0,cx,cy,.519,.050,.036,.010);
    box(0x7fae94,.10,.665,.521,.055,.040,.012);
    /* 竖把：铰链在右、把手在左，别做横条——横条远看就是一条胶带 */
    box(0x2a3438,-.30,.42,.516,.28,.100,.030);
    part('barrel',0xb8c2b8,-.30,.42,.548,.075,.24,.075,0,Math.PI/2);
    for (const hx of [-.41,-.19]) box(0xb8c2b8,hx,.42,.532,.052,.082,.050);
    box(0x2a3438,-.30,.295,.516,.105,.085,.020);
    box(0x0e1416,-.30,.295,.528,.020,.048,.010);
    for (const hy of [.70,.36]) box(0x151c20,.445,hy,.472,.05,.10,.06);
    box(0x6ec79a,-.37,.845,.519,.024,.024,.008);
    box(0x9c4a42,.37,.845,.519,.024,.024,.008);
    box(0x1d2428,0,.905,.508,.46,.024,.012);
    box(0x8f9a93,0,.913,.510,.34,.013,.008);
    for (const side of [-1,1]) for (const vy of [.28,.34,.40])
      box(0x1d2428,side*.5,vy,0,.012,.016,.46);
  },
  /* 机密封存箱：双开门 + 三点锁杆 + 方形黄铜锁板 + 脚轮。
     这是全作最贵的容器，五金件数量刻意压过其它箱子；不靠花哨轮廓，靠「锁得住」。 */
  sealedCrate:({box,part}:ReturnType<typeof build>)=>{
    box(0x3c4741,0,.48,-.03,1,.88,.93);
    box(0x33403a,0,.935,-.01,.96,.06,.90);
    box(0x2a3531,0,.978,0,1.02,.036,.96);
    box(0x1e2622,0,.05,0,.97,.10,.95);
    /* 门框与双开门 */
    box(0x1e2622,0,.55,.44,.98,.70,.05);
    box(0x53615a,-.245,.55,.475,.46,.66,.05);
    box(0x53615a,.245,.55,.475,.46,.66,.05);
    box(0x141a18,0,.55,.487,.018,.66,.03);
    /* 转盘锁：外圈黄铜、内圈深色、中央轴与指针；四周四个锁舌伸向门框，
       金库门的机械语言在「锁舌」上，不在门面画工字钢 */
    part('barrel',0xb09a5e,0,.55,.505,.27,.045,.27,Math.PI/2);
    part('barrel',0x1e2622,0,.55,.528,.21,.030,.21,Math.PI/2);
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      box(0x8f7c48,Math.cos(a)*.078,.55+Math.sin(a)*.078,.540,.020,.020,.008);
    }
    part('barrel',0xb09a5e,0,.55,.542,.07,.022,.07,Math.PI/2);
    box(0xb09a5e,0,.568,.550,.012,.052,.010);
    for (const sy of [-1,1]) box(0x9a8a54,0,.55+sy*.150,.505,.058,.070,.030);
    for (const sx of [-1,1]) box(0x9a8a54,sx*.150,.55,.505,.070,.058,.030);
    /* 门周四角螺栓 */
    for (const bx of [-1,1]) for (const by of [.24,.86])
      box(0x6f7b74,bx*.44,by,.490,.055,.055,.022);
    for (const bx of [-1,1]) box(0x6f7b74,bx*.44,.55,.490,.055,.055,.022);
    /* 顶部提梁与吊环 */
    box(0xb09a5e,0,.978,0,.42,.042,.070);
    for (const hx of [-.15,.15]) box(0x2a3531,hx,.962,0,.045,.055,.060);
    for (const hx of [-.21,.21]) box(0x6f7b74,hx,.976,0,.055,.042,.085);
    box(0x6f7b74,-.28,.988,-.12,.055,.024,.055);
    box(0x6f7b74,.28,.988,-.12,.055,.024,.055);
    /* 警示条：暗黄底 + 三条深色斜纹，别做四条斑马线 */
    box(0x9c7a34,0,.148,.478,.96,.042,.012);
    for (const wx of [-.30,-.10,.10,.30]) box(0x241f16,wx,.148,.486,.050,.058,.008,.55);
    /* 外侧铰链、门面铭牌与右门小把手：补住大片空白 */
    for (const side of [-1,1]) for (const hy of [.72,.38]) {
      box(0x6f7b74,side*.458,hy,.470,.048,.135,.055);
      box(0x2a3531,side*.458,hy,.502,.026,.030,.012);
    }
    part('barrel',0x9aa6a0,.365,.550,.518,.045,.130,.045);
    /* 两侧短把手，不外伸 */
    for (const side of [-1,1]) box(0x2a3531,side*.502,.60,0,.018,.13,.26);
  },
} satisfies Record<string,Model>;

export type NewLootContainer=keyof typeof models;
export const isNewLootContainer=(kind:string):kind is NewLootContainer=>Object.hasOwn(models,kind);

export function buildLootContainer(add:Stamp,kind:NewLootContainer,x:number,z:number) {
  models[kind](build(add,x,z,containerSpecs[kind]));
}
