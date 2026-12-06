import { BoxGeometry, BufferGeometry, Color, Euler, Float32BufferAttribute, LatheGeometry, Quaternion, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point, Solid, Surface } from './sector.ts';

type Shape='box'|'barrel'|'wedge'|'shard'|'cone'|'sandbag'|'hollowTube'|'campusGrid';
export type OutdoorPart=[shape:Shape,color:number,x:number,y:number,z:number,w:number,h:number,d:number,rx?:number,ry?:number,rz?:number];
export type OutdoorProp=Point & {kind:keyof typeof models;quarter:number;color?:number;scale:number};
type Piece=(...part:OutdoorPart)=>void;
type SolidPiece=(x:number,y:number,z:number,w:number,h:number,d:number,surface?:Surface,rayPassable?:boolean)=>void;
type Model=(part:Piece,solid:SolidPiece,color:number)=>void;
const steel=0x596761,trim=0x343f3c,glass=0x3c575a,concrete=0x85867a,wood=0x8a765a,warn=0xb69658;
const angle=Math.PI/2;

export function sandbagGeometry() {
  const outline=[[-.5,-.28],[-.38,-.5],[.38,-.5],[.5,-.28],[.5,.28],[.38,.5],[-.38,.5],[-.5,.28]];
  const layers=[[-.5,.85,.76],[-.18,1,1],[.18,1,.96],[.5,.86,.73]];
  const vertices=layers.flatMap(([y,width,depth])=>outline.flatMap(([x,z])=>[x*width,y,z*depth]));
  const faces:number[]=[];
  const count=outline.length;
  const top=(layers.length-1)*count;
  for (let layer=0;layer<layers.length-1;layer++) for (let i=0;i<count;i++) {
    const a=layer*count+i,b=a+count,d=layer*count+(i+1)%count,c=d+count;
    faces.push(a,b,c,a,c,d);
  }
  for (let i=1;i<count-1;i++) faces.push(0,i,i+1,top,top+i+1,top+i);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export const hollowTubeGeometry=()=>new LatheGeometry(
  [[.37,-.46],[.42,-.5],[.47,-.5],[.5,-.37],[.5,.37],[.47,.5],[.42,.5],[.37,.46],[.37,-.46]]
    .map(([radius,y])=>new Vector2(radius,y)),8);

export function campusGridGeometry() {
  const boxes:BoxGeometry[]=[];
  const bar=(x:number,y:number,w:number,h:number,depth:number)=>
    boxes.push(new BoxGeometry(w,h,depth).translate(x,y,0));
  for (const side of [-1,1]) {
    bar(side*.491,0,.018,.95,1);
    bar(0,side*.488,1,.024,1);
  }
  for (let i=-7;i<=7;i++) bar(i*.061,0,.0046,.95,.31);
  for (let i=-3;i<=3;i++) bar(0,i*.136,.965,.008,.27);
  const mesh=mergeGeometries(boxes);
  boxes.forEach(box=>box.dispose());
  return mesh;
}

const fenceHeight=2.18;
const fencePanel=(w:number):Model=>(add,hit,color)=>{
  add('campusGrid',color,0,1.16,0,w,2.04,.103);
  hit(0,.08,0,w,fenceHeight-.08,.103,'steel',true);
};
const fencePost=(add:Piece,hit:SolidPiece,color:number,x=0,z=0)=>{
  add('box',concrete,x,.115,z,.43,.23,.43);
  add('box',color,x,1.23,z,.138,2.17,.138);
  add('box',trim,x,2.295,z,.168,.075,.168);
  hit(x,0,z,.43,.23,.43);
  hit(x,.23,z,.14,2.10,.14,'steel');
};
const openFenceGate=(width:number,leaf:number,single=false):Model=>(add,hit,color)=>{
  for (const side of [-1,1]) {
    const x=side*width/2;
    fencePost(add,hit,color,x);
    if (single&&side===1) continue;
    add('campusGrid',color,x,1.16,leaf/2,leaf,2.04,.11,0,angle);
    hit(x,.08,leaf/2,.11,fenceHeight-.08,leaf,'steel',true);
    add('box',trim,x,1.04,leaf-.19,.16,.16,.09);
  }
};

const lightConcrete=0xaeb0a4, concreteRim=0xc4c2b3, soil=0x53483b;
const concretePlanter=(w:number,d:number,height:number):Model=>(add,hit,color)=>{
  const wall=.15;
  const rim=.06;
  add('box',concrete,0,.06,0,w-.08,.12,d-.08);
  for (const side of [-1,1]) {
    add('box',color,0,height/2,side*(d/2-wall/2),w,height,wall);
    add('box',color,side*(w/2-wall/2),height/2,0,wall,height,d-wall*2);
    add('box',concreteRim,0,height-.055,side*(d/2-wall/2),w+rim*2,.11,wall+rim*2);
    add('box',concreteRim,side*(w/2-wall/2),height-.054,0,wall+rim*2,.11,d-wall*2-rim*2);
  }
  add('box',soil,0,height-.11,0,w-wall*2+.01,.075,d-wall*2+.01);
  hit(0,0,0,w+rim*2,height,d+rim*2);
};
const lampLensHeight=5,lampLensOffset=1.05;

export function outdoorLampLight(x:number,y:number,z:number,yaw:number,heightScale:number,depthScale:number) {
  const reach=lampLensOffset*depthScale;
  return {x:x-Math.sin(yaw)*reach,y:y+(lampLensHeight-.15)*heightScale,z:z-Math.cos(yaw)*reach};
}

const models={
  car(add,hit,color) {
    hit(0,.18,0,1.79,1.18,4.15,'steel');
    add('box',trim,0,.32,0,1.76,.24,4.08);
    add('box',color,0,.61,0,1.81,.44,4.12);
    add('box',color,0,.78,-1.17,1.59,.10,1.24,-.045);
    add('box',glass,0,1.04,.14,1.39,.52,1.89,-.045);
    add('box',color,0,1.31,.16,1.44,.12,1.65);
    for(const x of [-.81,.81]) for(const z of [-1.30,1.30]) add('barrel',trim,x,.31,z,.59,.23,.59,0,0,angle);
    for(const x of [-.58,.58]) {
      add('box',0xd8cba5,x,.68,-2.068,.31,.13,.035);
      add('box',0x9f5447,x,.70,2.068,.30,.13,.033);
    }
  },
  truck(add,hit,color) {
    hit(0,.30,0,2.58,2.97,7.0,'steel');
    add('box',trim,0,.64,0,2.48,.32,7);
    add('box',color,0,1.41,-2.35,2.55,1.57,2.1);
    add('box',glass,0,2.23,-2.48,2.41,.66,1.59);
    add('box',color,0,2.60,-2.47,2.55,.16,1.72);
    add('box',0x838474,0,1.88,1.20,2.62,2.67,4.34);
    for(const x of [-1.13,1.13]) for(const z of [-2.5,.58,2.58])
      add('barrel',trim,x,.49,z,.95,.34,.95,0,0,angle);
    for(const y of [.95,2.87]) add('box',steel,0,y,3.40,2.52,.11,.07);
  },
  container(add,hit,color) {
    hit(0,0,0,2.53,2.57,6,'steel');
    add('box',color,0,1.285,0,2.53,2.57,6);
    for(let i=-5;i<=5;i++) add('box',color,0,1.29,i*.48,2.59,2.35,.095);
    add('box',trim,0,1.29,3.013,.071,2.28,.038);
    for(const x of [-1.12,1.12]) for(const z of [-2.97,2.97]) add('box',trim,x,1.285,z,.16,2.58,.16);
    for (const x of [-.84,-.36,.36,.84]) {
      add('box',trim,x,1.28,3.025,.047,2.32,.064);
      add('box',steel,x+.09,.76,3.056,.23,.054,.035);
    }
    add('box',trim,0,1.30,3.019,.031,2.29,.035);
  },
  openContainer(add,hit,color) {
    for(const y of [0,2.43]){
      add('box',y===0?0x776955:color,0,y+.07,0,2.53,.14,6);
      hit(0,y,0,2.53,.14,6,'steel');
    }
    add('box',color,0,1.285,-2.925,2.53,2.57,.15);
    hit(0,0,-2.925,2.53,2.57,.15,'steel');
    for(const side of [-1,1]) {
      const x=side*1.2;
      add('box',color,x,1.285,0,.13,2.57,6);
      hit(x,0,0,.13,2.57,6,'steel');
      for(let i=-5;i<=5;i++) add('box',color,side*1.26,1.29,i*.48,.08,2.35,.11);
      add('box',trim,x,1.285,2.97,.17,2.57,.17);
      add('box',color,x,1.31,3.54,.085,2.27,1.1);
      hit(x,.17,3.54,.10,2.27,1.1,'steel');
    }
  },
  cabinet(add,hit,color) {
    hit(0,0,0,1.45,2.14,.72,'steel');
    add('box',concrete,0,.12,0,1.61,.24,.91);
    add('box',color,0,1.24,0,1.45,1.82,.72);
    add('box',trim,0,1.24,-.368,.035,1.67,.034);
    add('box',warn,.39,1.59,-.376,.29,.21,.022);
    for(let i=0;i<5;i++) add('box',trim,-.36,.5+i*.065,-.367,.39,.025,.017);
  },
  sandbagWall(add,hit,color) {
    const tone=new Color();
    const rows=[
      {widths:[.93,.94,.93],depth:.60},
      {widths:[.47,.93,.93,.47],depth:.58},
      {widths:[.92,.94,.92],depth:.55},
      {widths:[.46,.93,.93,.46],depth:.52},
    ];
    const height=.285;
    for (const [row,{widths,depth}] of rows.entries()) {
      const width=widths.reduce((sum,value)=>sum+value,0);
      let edge=-width/2;
      for (const [index,w] of widths.entries()) {
        const variation=((row*3+index*2)%5-2)*.015;
        const dyed=tone.setHex(color).offsetHSL(0,0,variation).getHex();
        add('sandbag',dyed,edge+w/2,(row+.5)*height,0,w+.025,height+.012,depth);
        edge+=w;
      }
    }
    hit(0,0,0,2.825,rows.length*height,.60,'sand');
  },
  oilDrum(add,hit,color) {
    const painted=new Color(color);
    const edge=painted.clone().offsetHSL(0,-.06,-.075).getHex();
    const rim=painted.clone().offsetHSL(0,-.09,.022).getHex();
    add('barrel',color,0,.58,0,.734,1.09,.734);
    for (const y of [.34,.80]) add('barrel',edge,0,y,0,.758,.054,.758);
    for (const y of [.045,1.12]) add('barrel',rim,0,y,0,.78,.085,.78);
    add('barrel',edge,0,1.164,0,.68,.012,.68);
    add('barrel',trim,-.154,1.181,.065,.149,.033,.149);
    add('barrel',steel,.124,1.178,-.117,.084,.026,.084);
    hit(0,0,0,.78,1.16,.78,'steel');
  },
  forklift(add,hit,color) {
    hit(0,0,.25,1.54,1.34,2.52,'steel');
    hit(0,0,-1.03,1.22,2.18,.24,'steel');
    for (const x of [-.35,.35]) hit(x,0,-1.80,.14,.15,1.35,'steel');
    add('box',trim,0,.36,.29,1.38,.44,2.30);
    add('box',color,0,.77,.76,1.38,.59,1.24);
    add('box',color,0,.88,-.48,1.38,.33,.73);
    add('box',trim,0,1.04,.24,.48,.14,.49);
    add('box',trim,0,1.24,.45,.48,.38,.10,-.14);
    add('box',steel,0,1.22,-.42,.74,.25,.14);
    add('barrel',trim,-.24,1.40,-.31,.28,.035,.28,-.38);
    for (const x of [-.53,.53]) {
      for (const z of [-.76,.97]) {
        const diameter=z<0?.68:.51;
        add('barrel',trim,x*1.25,diameter/2,z,diameter,.25,diameter,0,0,angle);
        add('barrel',steel,x*1.49,diameter/2,z,diameter*.55,.03,diameter*.55,0,0,angle);
      }
      for (const z of [-.59,.57]) add('box',trim,x,1.52,z,.076,1.25,.081);
      add('box',trim,x*.86,1.15,-1.01,.094,2.13,.17);
    }
    add('box',trim,0,2.17,-.015,1.19,.095,1.33);
    for (const x of [-.34,0,.34]) add('box',steel,x,2.23,-.03,.073,.032,1.20);
    add('box',steel,0,.42,-1.17,1.13,.48,.13);
    for (const x of [-.35,.35]) {
      add('box',steel,x,.08,-1.77,.125,.084,1.32);
      add('box',steel,x,.27,-1.12,.125,.43,.10);
    }
    add('box',warn,.37,2.29,.45,.13,.10,.13);
  },
  boxTransformer(add,hit,color) {
    hit(0,0,0,4.35,2.78,2.66,'steel');
    add('box',concrete,0,.115,0,4.35,.23,2.66);
    add('box',color,0,1.51,0,4.04,2.58,2.30);
    add('box',steel,0,2.78,0,4.18,.14,2.46);
    add('box',trim,0,.33,0,4.12,.18,2.42);
    for (const x of [-1.26,0,1.26]) {
      add('box',steel,x,1.57,1.16,1.16,2.17,.065);
      add('box',color,x,1.58,1.204,1.04,2.04,.040);
      add('box',trim,x+.38,1.18,1.247,.053,.25,.056);
      for (let i=0;i<5;i++) add('box',trim,x,1.99+i*.087,1.234,.68,.023,.025);
    }
    for (const side of [-1,1]) {
      add('box',trim,side*2.032,1.49,-.18,.040,1.26,1.79);
      for (let i=0;i<8;i++) add('box',color,side*2.065,1.49,-.84+i*.18,.056,1.19,.077);
    }
    add('box',warn,-1.42,1.38,1.233,.21,.24,.026);
    add('box',trim,-1.42,1.383,1.251,.03,.128,.018,0,0,-.24);
  },
  tireStack(add,hit,color) {
    hit(0,0,0,1.02,1.04,1.02,'wood');
    for (const [i,y] of [.13,.39,.65,.91].entries()) {
      const x=i===1?.055:i===3?-.047:0;
      add('hollowTube',i===1?trim:color,x,y,0,.98,.25,.98,0,i*.16);
      add('hollowTube',trim,x,y,0,1.02,.10,1.02,0,i*.16);
    }
  },
  pipeBundle(add,hit,color) {
    hit(0,0,0,2.02,.75,5.8,'steel');
    hit(0,.69,0,1.37,.66,5.8,'steel');
    for (const [x,y] of [[-.67,.41],[0,.41],[.67,.41],[-.34,1.01],[.34,1.01]]) {
      add('hollowTube',color,x,y,0,.65,5.8,.65,angle);
      for (const z of [-2.81,2.81]) add('hollowTube',trim,x,y,z,.68,.16,.68,angle);
    }
    for (const z of [-1.83,1.83]) add('box',wood,0,.06,z,2.03,.12,.23);
  },
  timberStack(add,hit,color) {
    hit(0,0,0,2.32,1.10,5.3,'wood');
    for (const z of [-1.85,1.85]) add('box',wood,0,.08,z,2.29,.16,.34);
    for (let row=0;row<4;row++) for (let i=0;i<5;i++) {
      const x=(i-2)*.43;
      add('box',(row+i)%4===2?wood:color,x,.26+row*.233,(i%3-1)*.10,.405,.196,5.07+((row+i)%3)*.09);
    }
    for (const z of [-1.73,1.73]) add('box',trim,0,1.08,z,2.20,.042,.115);
  },
  stackedCrates(add,hit,color) {
    hit(0,0,0,2.77,1.17,1.53,'wood');
    hit(-.49,1.17,0,1.41,.91,1.38,'wood');
    const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
      add('box',color,x,y+h/2,z,w,h,d);
      for (const side of [-1,1]) {
        add('box',wood,x+side*w*.38,y+h/2,z,.11,h+.025,d+.045);
        add('box',trim,x,y+h*.79,z+side*d/2,w+.023,.063,.045);
      }
    };
    add('box',wood,0,.073,0,2.77,.145,1.53);
    box(-.73,.145,0,1.22,1.02,1.44);box(.66,.145,0,1.35,.93,1.44);
    box(-.49,1.17,0,1.40,.88,1.36);
  },
  floorJack(add,hit,color) {
    hit(0,0,.1,.57,.23,1.44,'steel');
    add('box',color,0,.16,.14,.50,.19,1.38);
    add('box',trim,0,.22,-.06,.28,.105,.94,.14);
    add('barrel',steel,0,.29,-.43,.27,.093,.27);
    for(const x of [-.24,.24]) for (const z of [-.31,.60])
      add('barrel',trim,x,.092,z,.18,.12,.18,0,0,angle);
    add('barrel',steel,0,.61,.95,.054,.87,.054,.48);
    add('box',trim,0,.992,1.16,.30,.058,.064);
  },
  partsRack(add,hit,color) {
    hit(0,0,0,2.46,2.05,.94,'steel');
    for (const x of [-1.19,1.19]) for (const z of [-.42,.42])
      add('box',steel,x,1.02,z,.08,2.04,.075);
    for (const y of [.27,1.02,1.79]) {
      add('box',color,0,y,0,2.46,.085,.94);
      add('box',steel,0,y-.068,.455,2.46,.095,.047);
    }
    add('box',wood,-.75,.45,0,.66,.28,.73);
    add('box',trim,.45,.50,0,.90,.37,.69);
    for (const x of [-.66,.02,.73]) add('box',color,x,1.22,0,.55,.31,.65);
    add('barrel',steel,.55,1.87,0,.58,.095,.58);
  },
  warningSign(add,hit,color) {
    hit(0,0,0,.20,2.06,.19,'steel');
    for (const x of [-.28,.28]) add('box',steel,x,.91,0,.071,1.82,.077);
    add('box',trim,0,1.66,0,1.02,.61,.104);
    for (const side of [-1,1]) {
      add('box',color,0,1.66,side*.06,.92,.51,.022);
      add('box',trim,-.044,1.735,side*.074,.074,.225,.012,0,0,-.36);
      add('box',trim,.013,1.655,side*.074,.16,.048,.012);
      add('box',trim,.048,1.578,side*.074,.051,.169,.012,0,0,-.36);
    }
  },
  curb(add,hit,color) {
    hit(0,0,0,4.8,.16,.26);
    add('box',color,0,.072,0,4.8,.144,.26);
    add('box',concrete,0,.15,.015,4.78,.032,.217);
  },
  grayboxBlock(add,hit,color) {
    add('box',color,0,.5,0,1,1,1);
    hit(0,0,0,1,1,1);
  },
  campusFence:fencePanel(4.8),
  campusFenceShort:fencePanel(2.4),
  campusFencePost(add,hit,color) {fencePost(add,hit,color);},
  campusFenceCorner(add,hit,color) {
    fencePost(add,hit,color);
    add('box',color,.14,2.03,0,.30,.11,.10);
    add('box',color,0,2.03,.14,.10,.11,.30);
  },
  campusVehicleGate:openFenceGate(12,4.85),
  campusPedestrianGate:openFenceGate(4.8,2.18,true),
  campusFenceBase(add,hit,color) {
    add('box',color,0,.11,0,4.8,.22,.33);
    add('box',concreteRim,0,.224,0,4.8,.046,.37);
    hit(0,0,0,4.8,.247,.37);
  },
  planterSquare:concretePlanter(1.5,1.5,.49),
  planterShort:concretePlanter(3,1.2,.65),
  planterLong:concretePlanter(5,1.5,.74),
  planterLarge:concretePlanter(5,3,.83),
  planterTree:concretePlanter(2,2,.62),
  planterHigh:concretePlanter(4.2,1.6,1.24),
  campusGardenWall(add,hit,color) {
    add('box',concrete,0,.085,0,4.28,.17,.43);
    add('box',color,0,.45,0,4.2,.72,.30);
    add('box',concreteRim,0,.815,0,4.3,.105,.43);
    hit(0,0,0,4.3,.87,.43);
  },
  broadleafTree(add,hit,color) {
    const foliage=new Color(color);
    const shade=(value:number)=>foliage.setHex(color).offsetHSL(0,0,value).getHex();
    add('barrel',0x685842,0,1.38,0,.32,2.76,.31);
    add('barrel',0x665840,.29,2.10,-.07,.16,1.35,.16,.18,0,-.40);
    add('barrel',0x6d5c47,-.24,1.98,.10,.14,1.16,.14,-.15,0,.34);
    add('shard',shade(.02),.24,3.46,-.12,3.25,2.92,2.90,0,.42);
    add('shard',shade(-.032),-1.03,2.97,.11,2.27,2.04,2.36,0,.24);
    add('shard',shade(.048),.96,3.02,.44,2.32,2.09,1.98,0,.57);
    add('shard',shade(.065),-.22,3.85,-.58,2.35,2.27,2.30,0,-.17);
    hit(0,0,0,.33,2.75,.33,'wood');
  },
  gardenShrub(add,_hit,color) {
    const leaf=new Color(color);
    add('shard',leaf.offsetHSL(0,0,-.022).getHex(),-.31,.27,.01,.86,.69,.83,0,-.32);
    add('shard',color,.13,.355,-.15,1.00,.83,.89,0,.29);
    add('shard',leaf.setHex(color).offsetHSL(0,0,.035).getHex(),.40,.255,.19,.77,.64,.73,0,.21);
  },
  conduit(add,hit) {
    for (const z of [-.39,0,.39]) add('barrel',steel,0,.145,z,.19,8.2,.19,0,0,angle);
    for(const x of [-3.8,0,3.8]) add('box',concrete,x,.06,0,.35,.12,1.22);
    hit(0,0,0,8.2,.18,1.05);
  },
  bridge(add,hit) {
    for(const x of [-5.8,5.8]) for(const z of [-.75,.75]) {
      add('box',steel,x,2.15,z,.21,4.3,.22);hit(x,0,z,.28,4.3,.28,'steel');
      add('box',concrete,x,.085,z,.59,.17,.60);
    }
    for(const z of [-.72,.72]) add('box',steel,0,4.27,z,12.3,.36,.12);
    for(let i=-7;i<=7;i++) add('box',0x777c6e,i*.80,4.16,0,.16,.10,1.52);
    for(const z of [-.28,.28]) add('barrel',trim,0,4.37,z,.19,12.05,.19,0,0,angle);
    hit(0,4.02,0,12.4,.46,1.55,'steel');
  },
  spool(add,hit,color) {
    hit(0,0,0,1.70,1.67,1.19,'wood');
    add('barrel',trim,0,.83,0,1.14,1.10,1.14,angle);
    for(const z of [-.54,.54]) add('barrel',color,0,.83,z,1.69,.17,1.69,angle);
    for(const z of [-.64,.64]) add('barrel',trim,0,.83,z,.32,.045,.32,angle);
  },
  shed(add,hit,color) {
    for(const x of [-3.2,3.2]) for(const z of [-1.94,1.94]) {
      add('box',steel,x,1.48,z,.15,2.96,.15);hit(x,0,z,.20,3,.20,'steel');
    }
    add('box',color,0,3.05,0,7.3,.16,4.6,-.13);
    add('box',concrete,0,.08,0,6.67,.16,4.03);
    hit(0,2.78,0,7.05,.33,4.3,'steel');
  },
  bikeShed(add,hit) {
    for(const x of [-2.7,2.7]) for(const z of [-1.21,1.21]) {
      add('box',steel,x,1.18,z,.11,2.36,.11);hit(x,0,z,.15,2.36,.15,'steel');
    }
    add('box',0x717c70,0,2.45,0,6.15,.13,3.08,-.12);
    for(const x of [-2,-1,0,1,2]) {
      add('box',steel,x,.40,.72,.09,.80,.09);
      add('box',steel,x,.82,.27,.09,.075,.93);
    }
    hit(0,2.20,0,6.1,.27,2.8,'steel');
    hit(0,0,.55,4.14,.83,1.02,'steel');
  },
  platform(add,hit) {
    hit(0,0,0,6.8,.45,3.0);
    add('box',concrete,0,.22,0,6.8,.44,3);
    add('box',warn,0,.37,-1.51,6.8,.075,.024);
    for(let i=0;i<3;i++) {
      const h=(i+1)*.15;
      add('box',concrete,-2,h/2,-2.70+i*.48,1.6,h,.5);
      hit(-2,0,-2.70+i*.48,1.6,h,.5);
    }
  },
  crate(add,hit,color) {
    hit(0,0,0,1.87,1.30,1.36,'wood');
    add('box',color,0,.65,0,1.87,1.30,1.36);
    for(const x of [-.65,.65]) add('box',wood,x,.65,0,.16,1.35,1.43);
    for(const z of [-.69,.69]) add('box',trim,0,1.01,z,1.86,.083,.044);
  },
  pallet(add,hit,color) {
    hit(0,0,0,1.75,.15,1.34,'wood');
    for(const x of [-.65,0,.65]) add('box',wood,x,.039,0,.15,.078,1.34);
    for(let i=-3;i<=3;i++) add('box',color,0,.123,i*.19,1.75,.054,.15);
  },
  tent(add,hit,color) {
    for(const x of [-3,3]) for(const z of [-2.1,2.1]) {
      add('box',steel,x,1.29,z,.12,2.58,.12);hit(x,0,z,.16,2.58,.16,'steel');
    }
    for(const side of [-1,1]) add('box',color,0,2.91,side*1.06,6.38,.085,2.29,side*.36);
    add('box',color,0,1.29,2.11,6.05,2.58,.075);
    hit(0,0,2.11,6.05,2.58,.12,'wood');
    hit(0,2.55,0,6.15,.51,4.42,'wood');
  },
  foldTable(add,hit) {
    hit(0,0,0,2.20,.80,.90,'steel');
    add('box',0x9b9a83,0,.78,0,2.2,.074,.9);
    for(const x of [-.92,.92]) for(const z of [-.35,.35]) add('box',steel,x,.38,z,.068,.76,.072,0,0,x*.095);
    add('box',trim,.45,.83,-.11,.35,.026,.26);
  },
  chair(add,hit) {
    hit(0,0,0,.43,.76,.46,'steel');
    add('box',0x83816d,0,.41,0,.43,.067,.40);
    add('box',0x777867,0,.72,.20,.42,.13,.046);
    for (const x of [-.16,.16]) {
      add('box',steel,x,.23,0,.036,.49,.036,-.43);
      add('box',steel,x,.24,0,.036,.50,.036,.39);
      add('box',steel,x,.57,.19,.036,.31,.034);
    }
  },
  moveFence(add,hit) {
    hit(0,0,0,3.2,1.15,.19,'steel');
    for(const x of [-1.46,1.46]) {
      add('box',steel,x,.59,0,.075,1.16,.075);
      add('box',trim,x,.073,0,.51,.145,.56);
    }
    for(const y of [.16,1.11]) add('box',steel,0,y,0,3.16,.060,.060);
    for(let i=-6;i<=6;i++) add('box',0x7a8275,i*.215,.632,0,.031,.947,.051);
  },
  barrier(add,hit) {
    hit(0,0,0,2.45,.87,.75);
    add('box',concrete,0,.18,0,2.45,.36,.75);
    add('box',0x747b72,0,.57,0,2.45,.52,.49);
    for(const x of [-.77,0,.77]) add('box',warn,x,.60,-.251,.29,.17,.022,0,0,.50);
  },
  booth(add,hit) {
    for(const x of [-1.34,1.34]) {
      hit(x,0,0,.20,2.63,2.53);
      add('box',concrete,x,1.23,0,.20,2.46,2.53);
    }
    hit(0,0,1.16,2.60,2.46,.20);
    add('box',concrete,0,1.23,1.16,2.60,2.46,.20);
    hit(0,2.46,0,3.05,.20,2.81,'steel');
    add('box',steel,0,2.56,0,3.05,.20,2.81);
  },
  gate(add,hit) {
    hit(0,0,0,.62,1.05,.57,'steel');
    add('box',steel,0,.525,0,.62,1.05,.57);
    add('box',warn,0,1.025,0,.45,.18,.46);
    add('box',0xcec7a5,.50,2.28,0,.16,2.93,.12,0,0,-.34);
    for(const y of [1.40,2.07,2.77,3.36]) add('box',0xa5634b,.50+(y-2.28)*.35,y,-.069,.16,.27,.020,0,0,-.34);
    hit(.45,1.07,0,.31,2.56,.18,'steel');
  },
  bump(add) {
    add('box',trim,0,.05,0,7.6,.10,.39);
    for(let i=-6;i<=6;i++) add('box',warn,i*.58,.105,0,.32,.013,.38,0,.22);
  },
  stationWall(add,hit) {
    hit(0,0,0,10,2.35,.58);
    add('box',concrete,0,1.13,0,10,2.26,.58);
    add('box',steel,0,2.29,0,10.1,.11,.64);
    add('box',trim,0,1.41,.302,6.70,.87,.055);
    add('box',0xa29b7c,0,.71,.311,6.53,.12,.030);
  },
  flag(add,hit) {
    hit(0,0,0,.62,.33,.62);
    add('barrel',concrete,0,.16,0,.62,.32,.62);
    add('barrel',steel,0,3.72,0,.105,7.12,.105);
    add('box',0x7f5950,.77,6.28,0,1.55,.92,.038,0,-.2,.09);
  },
  planter(add,hit) {
    hit(0,0,0,7.20,.51,2.32);
    add('box',concrete,0,.25,0,7.19,.50,2.30);
    add('box',0x66644f,0,.515,0,6.76,.057,1.92);
    for(const x of [-2,0,2]) add('shard',0x606e52,x,.66,0,1.42,.59,1.35,0,x);
  },
  bench(add,hit) {
    hit(0,0,0,2.25,.88,.53,'wood');
    add('box',wood,0,.466,0,2.18,.11,.465);
    add('box',wood,0,.735,.219,2.18,.25,.083);
    for(const x of [-.82,.82]) {
      add('box',steel,x,.23,0,.12,.46,.47);
      add('box',steel,x,.53,.224,.10,.67,.09);
    }
  },
  bin(add,hit) {
    hit(0,0,0,.46,.78,.46,'steel');
    add('barrel',steel,0,.375,0,.45,.75,.45);
    add('barrel',trim,0,.76,0,.46,.072,.46);
    add('barrel',0x2d3732,0,.805,0,.313,.018,.313);
  },
  lamp(add,hit) {
    hit(0,0,0,.46,.28,.46);
    hit(0,.28,0,.16,4.95,.16,'steel');
    add('box',concrete,0,.14,0,.46,.28,.46);
    add('box',steel,0,2.65,0,.145,5.05,.145);
    add('box',steel,0,5.07,-.55,.13,.12,1.13);
    add('box',0xbfb18d,0,lampLensHeight,-lampLensOffset,.37,.13,.39);
  },
  sign(add,hit) {
    for(const x of [-.91,.91]) {
      add('box',steel,x,.97,0,.09,1.94,.10);hit(x,0,0,.12,1.95,.12,'steel');
    }
    add('box',trim,0,1.89,0,2.55,.58,.16);
  },
  drain(add) {
    add('box',0x505a55,0,.031,0,4.12,.024,.67);
    add('box',0x323e38,0,.045,0,3.92,.019,.52);
    for(let i=-7;i<=7;i++) add('box',0x758079,i*.258,.059,0,.065,.023,.50);
  },
  tree(add,hit,color) {
    hit(0,0,0,.48,2.30,.48,'wood');
    add('barrel',0x625948,0,1.27,0,.37,2.54,.37);
    add('cone',color,0,2.77,0,2.47,2.50,2.31,0,.22);
    add('cone',color+0x050504,.18,3.65,.06,1.93,2.42,1.83,0,.56);
  },
  shrub(add,hit,color) {
    hit(0,0,0,.87,.27,.61,'wood');
    for(const [x,y,z] of [[-.34,.29,0],[.1,.46,.21],[.53,.25,0]]) add('shard',color,x,y,z,.92,.87,.79,0,x);
  },
  berm(add,hit,color) {
    // Traversable contour with the same shallow profile in render and collision.
    for(let i=0;i<7;i++) {
      const w=17-i*1.15,d=7.4-i*.79,y=.16*i;
      add('box',i%2===0?color:color+0x030302,0,y+.079,0,w,.16,d);
      hit(0,y,0,w,.16,d);
    }
  },
} satisfies Record<string,Model>;

export const outdoorDefaults:Record<OutdoorProp['kind'],number>={
  car:0x737969,truck:0x687363,container:0x64776b,openContainer:0x64776b,cabinet:0x68796f,conduit:steel,bridge:steel,
  sandbagWall:0xa79a71,oilDrum:0x924f3c,
  forklift:0xb08345,boxTransformer:0x778777,tireStack:0x302f2b,pipeBundle:0x777f7b,timberStack:0x9b8059,
  stackedCrates:0x8b7150,floorJack:0x874738,partsRack:0x7e735d,warningSign:0xc2a14d,curb:0x8b8c7f,grayboxBlock:0x8b8c83,
  campusFence:0x5e6b61,campusFenceShort:0x5e6b61,campusFencePost:0x4d5750,campusFenceCorner:0x4d5750,
  campusVehicleGate:0x536159,campusPedestrianGate:0x536159,campusFenceBase:0x989c8f,
  planterSquare:lightConcrete,planterShort:lightConcrete,planterLong:lightConcrete,planterLarge:lightConcrete,
  planterTree:lightConcrete,planterHigh:lightConcrete,campusGardenWall:0xa7ab9e,broadleafTree:0x687b48,gardenShrub:0x758354,
  spool:wood,shed:0x737f75,bikeShed:steel,platform:concrete,crate:0x706451,pallet:wood,
  tent:0x797e6b,foldTable:steel,chair:steel,moveFence:steel,barrier:concrete,booth:concrete,gate:steel,
  bump:trim,stationWall:concrete,flag:steel,planter:concrete,bench:wood,bin:steel,
  lamp:steel,sign:trim,drain:steel,tree:0x5a6b54,shrub:0x68775c,berm:0x62684f,
};

export function assembleOutdoors(props:OutdoorProp[]) {
  const parts:OutdoorPart[]=[],solids:Solid[]=[];
  const local=new Euler(),rotation=new Euler(),yaw=new Quaternion(),orientation=new Quaternion(),up=new Vector3(0,1,0);
  for(const {kind,x,z,quarter,scale,color=outdoorDefaults[kind]} of props) {
    const q=quarter%4,cos=[1,0,-1,0][q],sin=[0,1,0,-1][q];
    const world=(u:number,v:number)=>[x+(u*cos+v*sin)*scale,z+(v*cos-u*sin)*scale] as const;
    yaw.setFromAxisAngle(up,q*angle);
    models[kind]((shape,tint,u,y,v,w,h,d,rx=0,ry=0,rz=0)=>{
      const [wx,wz]=world(u,v);
      orientation.setFromEuler(local.set(rx,ry,rz)).premultiply(yaw);
      rotation.setFromQuaternion(orientation);
      parts.push([shape,tint,wx,y*scale,wz,w*scale,h*scale,d*scale,rotation.x,rotation.y,rotation.z]);
    },(u,y,v,w,h,d,surface='concrete',rayPassable=false)=>{
      const [wx,wz]=world(u,v);
      solids.push({x:wx,z:wz,y:y*scale,w:(q%2?d:w)*scale,d:(q%2?w:d)*scale,h:h*scale,surface,decorated:true,
        ...(rayPassable?{hitParts:[]}:{})});
    },color);
  }
  return {parts,solids};
}
