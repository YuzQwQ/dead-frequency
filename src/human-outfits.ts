import type { BodyRing } from './human-head.ts';
import { skinColors } from './appearance.ts';
import type { Appearance } from './appearance.ts';

export type Piece={name:string;color:number|'fabric'|'trim'|'badge'|'pocket';rings:readonly BodyRing[];
  x?:number;z?:number;open?:'top'|'bottom';uv?:readonly [bottom:number,top:number]};
type UpperWear={body:readonly Piece[];abdomen:Piece;details:readonly Piece[];sleeve:'uniform'|'work';color?:number;trim?:number};
type LowerWear={leg:readonly BodyRing[];thigh:readonly Piece[];calf:readonly Piece[];color?:number;scavColor?:number};
type Footwear={parts:readonly Piece[];color?:number};

// 胸腹使用同一截面作为接缝，肩和腰之间保留几段连续的折面。
const waistToChest:BodyRing=[.113,.198,.133,.009];
const abdomen:readonly BodyRing[]=[
  [-.142,.177,.114,.014],[-.088,.185,.121,.013],[-.008,.180,.122,.011],[.058,.189,.127,.009],waistToChest,
];
const chest:readonly BodyRing[]=[
  waistToChest,[.174,.208,.139,.009],[.236,.227,.145,.011],[.305,.252,.137,.012],
];
const jacket:readonly BodyRing[]=[
  ...chest,[.340,.233,.119,.012],[.383,.164,.099,.012],[.438,.095,.081,.012],
];
export const legacyJacket:readonly BodyRing[]=[
  [-.138,.190,.120,.014],[-.053,.194,.130,.005],[.165,.220,.150,.010],[.300,.254,.137,.006],
  [.340,.263,.123,.010],[.384,.221,.101,.012],[.438,.094,.077,.012],
];

export const shoulderProfiles={a:.055,b:.135,c:.218} as const;
export type ShoulderProfile=keyof typeof shoulderProfiles;

export function shoulderHeight(profile:ShoulderProfile,x:number) {
  return .433-(Math.abs(x)-.096)*shoulderProfiles[profile];
}

function chestPiece(shell:readonly BodyRing[],name:string,color:Piece['color'],x:number,rings:readonly BodyRing[],lift=0):Piece {
  return {name,color,x,rings:rings.map(([y,w,d])=>{
    const upper=shell.findIndex(([height])=>height>=y);
    const [ay,,ad,az=0]=shell[upper-1], [by,,bd,bz=0]=shell[upper];
    const front=az-ad+(y-ay)/(by-ay)*(bz-bd-az+ad);
    return [y,w,d,front-lift-d*.45];
  })};
}

function jacketShell(profile?:ShoulderProfile):readonly BodyRing[] {
  return profile?[
    ...chest,[shoulderHeight(profile,.250),.250,.113,.012],[.433,.096,.080,.012],
  ]:jacket;
}

export function torsoForArmor(revision:'v1'|'v2',profile?:ShoulderProfile):readonly BodyRing[] {
  if (revision==='v1') return legacyJacket;
  const lower=abdomen.slice(0,-1).map(([y,w,d,z]):BodyRing=>[y,y<0?w+.007:w,d,z]);
  return [...lower,...jacketShell(profile)];
}

function upperOutfits(profile?:ShoulderProfile):readonly UpperWear[] {
  const shell=jacketShell(profile);
  const collar:readonly BodyRing[]=profile?[[.426,.098,.083],[.448,.086,.075],[.462,.082,.072]]
    :[[.428,.101,.084],[.456,.088,.076],[.485,.082,.071]];
  const workCollar:readonly BodyRing[]=profile?[[.424,.103,.086],[.449,.084,.075]]
    :[[.422,.105,.089],[.464,.084,.075]];
  const placket:Piece={name:'jacket placket',color:'trim',
    rings:[...abdomen,...shell.slice(1)].map(([y,,depth,z=0])=>[y,.0045,.003,z-depth-.001])};
  const fabricUV=[abdomen[0][0],shell.at(-1)![0]] as const;
  const abdomenPiece:Piece={name:'abdomen',color:'fabric',rings:abdomen,open:'top',uv:fabricUV};
  return [
    {
      sleeve:'uniform',abdomen:abdomenPiece,
      body:[
        {name:'jacket',color:'fabric',rings:shell,open:'bottom',uv:fabricUV},
        {name:'collar',color:'trim',z:.011,rings:collar},
      ],
      details:[placket,...[-1,1].flatMap<Piece>(side=>[
        chestPiece(shell,'chest pocket','pocket',side*.094,[[.140,.047,.010],[.224,.051,.011],[.248,.046,.009]]),
        chestPiece(shell,'chest flap','trim',side*.094,[[.222,.050,.007],[.250,.051,.007]],.010),
      ]),chestPiece(shell,'uniform badge','badge',0,[[.278,.043,.005],[.301,.043,.005]])],
    },
    {
      sleeve:'work',color:0x454d50,trim:0x353e42,
      abdomen:{...abdomenPiece,rings:abdomen.map(([y,w,d,z])=>[y,y<0?w+.007:w,d,z])},
      body:[
        {name:'jacket',color:'fabric',rings:shell,open:'bottom',uv:fabricUV},
        {name:'collar',color:'trim',z:.011,rings:workCollar},
      ],
      details:[placket,chestPiece(shell,'work jacket patch',0x6e7977,.087,[[.21,.034,.005],[.239,.035,.005]])],
    },
  ];
}

export const upperWear=upperOutfits();
export const trialUpperWear={a:upperOutfits('a'),b:upperOutfits('b'),c:upperOutfits('c')};

export const waist:readonly Piece[]=[
  {name:'trouser seat',color:'fabric',rings:[
    [.746,.054,.065,.008],[.778,.141,.092,.011],[.813,.174,.108,.013],[.861,.188,.119,.016],[.910,.174,.111,.012],
  ]},
  {name:'belt',color:0x353c30,rings:[[.812,.184,.124,.013],[.839,.191,.129,.012]]},
  {name:'buckle',color:0x92978a,z:-.117,rings:[[.816,.022,.010],[.835,.022,.010]]},
];

const cuff:Piece={name:'trouser cuff',color:0x3e4842,rings:[[-.323,.055,.065,.011],[-.296,.060,.069,.012]]};
const calf:readonly BodyRing[]=[
  [-.324,.052,.059,.011],[-.265,.057,.063,.015],[-.175,.066,.074,.019],[-.095,.072,.082,.016],
  [-.044,.068,.077,.008],[0,.067,.077,0],
].map(([y,w,d,z]):BodyRing=>[y-.388,w,d,z+.007]);
export const kneeRing=calf.length-1;
const tacticalLeg:readonly BodyRing[]=[
  ...calf,[-.330,.073,.084,.001],[-.250,.086,.098,.003],[-.137,.098,.107,.010],
  [-.042,.099,.108,.011],[.014,.089,.094,.013],[.047,.055,.071,.013],
];
export const lowerWear:readonly LowerWear[]=[
  {
    leg:tacticalLeg,
    thigh:[{name:'cargo pocket',color:0x68745d,x:.083,z:-.019,rings:[[-.268,.022,.037],[-.185,.026,.046],[-.166,.022,.040]]}],
    calf:[
      {name:'knee guard',color:0x4b5747,z:-.073,rings:[[-.083,.046,.011],[-.059,.054,.014],[-.006,.050,.013],[.017,.041,.008]]},
      cuff,
    ],
  },
  {
    color:0x535b5b,scavColor:0x656057,
    leg:tacticalLeg.map(([y,w,d,z])=>[y,w+(y<-.49?.003:-.004),d,z]),
    thigh:[],calf:[cuff],
  },
];

const sole:Piece={name:'boot sole',color:0x30362d,
  rings:[[-.482,.082,.119,-.050],[-.467,.089,.125,-.051],[-.450,.087,.119,-.048]]};
function laces(color:number,heights:number[]):Piece[] {
  return heights.map((y,index)=>({name:'boot lace',color,z:-.143+index*.025,rings:[[y,.035,.005],[y+.006,.035,.005]]}));
}
export const footwear:readonly Footwear[]=[
  {parts:[
    {name:'boot ankle',color:'fabric',rings:[[-.450,.076,.094,-.018],[-.358,.062,.072,.003],[-.304,.055,.065,.010]]},
    {name:'boot upper',color:'fabric',rings:[[-.464,.087,.122,-.050],[-.429,.079,.111,-.045],[-.394,.065,.087,-.019]]},
    sole,...laces(0x747d67,[-.422,-.401,-.383]),
  ]},
  {color:0x504a40,parts:[
    {name:'boot ankle',color:'fabric',rings:[[-.450,.078,.095,-.017],[-.359,.066,.073,.005],[-.304,.058,.066,.010]]},
    {name:'boot upper',color:'fabric',rings:[[-.464,.087,.120,-.050],[-.430,.082,.108,-.044],[-.395,.067,.087,-.019]]},
    sole,...laces(0x686152,[-.419,-.395]),
  ]},
];

export const gloves:readonly {color?:number;parts:readonly Piece[]}[]=[
  {color:0x41483b,parts:[{name:'knuckle plate',color:0x56604b,z:-.052,rings:[[-.315,.031,.008],[-.289,.035,.009],[-.269,.033,.008]]}]},
  {parts:[]},
];

export function playerArmPalette({upper,gloves:handStyle,skin}:Appearance) {
  const jacket=upperWear[upper];
  const hand=gloves[handStyle].color??skinColors[skin];
  return {sleeve:jacket.color??0x68745a,cuff:jacket.trim??0x525e46,glove:hand,palm:hand};
}

export type PlayerArmPalette=ReturnType<typeof playerArmPalette>;
