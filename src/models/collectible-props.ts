import type { PropBuild } from '../props.ts';
import { maskFaceDepth, propRod as rod } from './prop-geometry.ts';
import { numberStamp, topStroke } from './prop-markings.ts';

const quarter=Math.PI/2;
const brass=0xb59659;
const darkBrass=0x8a7046;
const patina=0x6a6c50;
const paper=0xcac1a0;
const ink=0x565345;
const iron=0x606b5d;

function directorBadge(add:PropBuild) {
  const plastic=0x70827a,chip=0x42574e,sepia=0x8f826c;
  add('bevel',chip,0,.006,0,.076,.007,.108);
  add('bevel',plastic,0,.010,0,.074,.006,.105);
  add('bevel',paper,-.001,.014,0,.067,.00365,.098);
  add('box',0x6e857b,-.001,.0165,-.033,.066,.0016,.020);
  numberStamp(add,paper,-.025,.018,-.039,.011,'07');
  add('box',0xb6af91,.010,.018,-.032,.022,.001,.003);
  add('bevel',sepia,-.016,.017,-.001,.024,.002,.032);
  add('barrel',0x726455,-.015,.019,-.005,.010,.0018,.011);
  add('bevel',0x6c6353,-.015,.019,.006,.018,.002,.011);
  for (const [z,w] of [[-.012,.020],[-.005,.023],[.003,.018],[.010,.024]])
    add('box',0x807964,.013,.0175,z,w,.001,.002);
  add('box',0x8d5447,.012,.018,.032,.026,.0017,.011,0,.12);
  add('box',paper,.012,.020,.032,.014,.001,.0025,0,.12);
  add('sleeve',0x8c9a8e,0,.007,-.055,.018,.006,.023);
  rod(add,0x666b54,[.004,.009,-.063],[.019,.009,-.074],.004);
  rod(add,0x666b54,[.019,.009,-.074],[.038,.004,-.068],.004);
  add('shard',0xb9b299,.029,.016,.024,.010,.003,.017,0,0,.25);
  add('box',0xb2a98b,0,.002,.009,.056,.002,.044,0,-.13);
  topStroke(add,ink,.0007,[[-.021,-.004],[-.009,-.006],[-.004,-.001],[.011,-.004],[.018,-.001]],.0016);
  topStroke(add,ink,.0007,[[-.025,.008],[-.013,.006],[-.006,.011],[.007,.007],[.020,.010]],.0016);
  topStroke(add,ink,.0007,[[-.017,.018],[-.006,.016],[.003,.021],[.017,.017]],.0016);
}

function pocketWatch(add:PropBuild) {
  const dial=0xd4c9a8;
  add('barrel',darkBrass,0,.009,0,.105,.018,.105);
  add('barrel',brass,0,.018,0,.109,.015,.109);
  add('barrel',dial,0,.026,0,.094,.006,.094);
  add('sleeve',darkBrass,0,.027,0,.108,.009,.108);
  add('sleeve',brass,0,.034,0,.106,.004,.106);
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    add('box',ink,.036*Math.sin(a),.030,.036*Math.cos(a),.0022,.0016,i%3===0?.009:.005,0,a);
  }
  add('barrel',0xb9aa8b,0,.029,.020,.026,.003,.026);
  rod(add,ink,[-.002,.033,.001],[.023,.033,-.023],.0028);
  rod(add,0x72584a,[.003,.034,-.004],[-.022,.034,-.007],.0036);
  add('barrel',brass,0,.035,0,.009,.004,.009);
  add('barrel',darkBrass,0,.023,.053,.010,.038,.010,0,0,quarter);
  add('barrel',brass,0,.018,-.056,.018,.012,.018,quarter);
  add('hex',darkBrass,0,.018,-.065,.018,.009,.018,quarter);
  add('sleeve',brass,.004,.018,-.078,.023,.005,.023);
  add('sleeve',patina,.020,.011,-.086,.021,.004,.021,.28,0,.13);
  add('sleeve',brass,.033,.008,-.082,.018,.004,.018,-.22,0,-.18);

  const angle=1.10,sin=Math.sin(angle),cos=Math.cos(angle);
  const lid=(x:number,along:number,inset:number):[number,number,number]=>[x,.024+along*sin+inset*cos,.050+along*cos-inset*sin];
  add('barrel',brass,...lid(0,.048,0),.103,.010,.103,-angle);
  add('barrel',0xaa8e5b,...lid(0,.048,.006),.090,.006,.090,-angle);
  add('sleeve',darkBrass,...lid(0,.048,.010),.093,.003,.093,-angle);
  const engrave=(color:number,points:[number,number][])=>{
    for (let i=1;i<points.length;i++) rod(add,color,lid(...points[i-1],.0108),lid(...points[i],.0108),.00155);
  };
  engrave(0x735b3c,[[-.023,.032],[-.021,.064],[-.011,.046],[-.001,.064],[.001,.032]]);
  engrave(0xb6a078,[[.012,.032],[.014,.061],[.029,.061],[.032,.054],[.027,.050],[.015,.049],[.031,.035]]);
  engrave(0xbda374,[[-.016,.073],[.001,.076],[.019,.071]]);
}

function goldBar(add:PropBuild) {
  const gold=0xc49d54,dark=0x947241;
  add('ingot',gold,0,.014,0,.118,.028,.057);
  numberStamp(add,dark,-.035,.029,-.014,.014,'999.9');
  numberStamp(add,dark,.011,.029,.004,.010,'1KG');
  topStroke(add,dark,.029,[[-.034,.010],[-.029,.004],[-.022,.004],[-.018,.010],[-.023,.015],[-.030,.015],[-.034,.010]],.0012);
  topStroke(add,0xdfbc73,.0285,[[.028,-.011],[.037,-.013],[.040,-.016]],.0013);
  topStroke(add,0xe0ba6a,.0285,[[-.013,.017],[-.004,.015]],.0014);
}

function paintedMask(add:PropBuild) {
  const w=.166,h=.215,d=.054,center=h/2;
  add('ceramicMask',0xcac0a2,0,center,0,w,h,d);
  const face=(x:number,y:number):[number,number,number]=>[x*w,center+y*h,maskFaceDepth(x,y)*d-.0021];
  const stroke=(color:number,width:number,points:[number,number][])=>{
    for (let i=1;i<points.length;i++) {
      const [x,y]=points[i-1],[tx,ty]=points[i];
      const dx=(tx-x)*w,dy=(ty-y)*h,length=Math.hypot(dx,dy);
      const steps=Math.ceil(length/.012);
      for (let s=0;s<steps;s++) {
        const t=(s+.5)/steps;
        add('box',color,...face(x+(tx-x)*t,y+(ty-y)*t),length/steps+width*.2,width,.0009,0,0,Math.atan2(dy,dx));
      }
    }
  };
  const teal=0x577870,terra=0x9e5546,ochre=0xa68055;
  stroke(teal,.0068,[[-.36,.33],[-.23,.378],[-.08,.40],[.07,.399],[.22,.382],[.36,.335]]);
  stroke(ochre,.003,[[-.29,.285],[-.16,.309],[0,.318],[.16,.309],[.29,.285]]);
  for (const side of [-1,1]) {
    const mirror=(points:[number,number][]):[number,number][]=>points.map(([x,y])=>[side*x,y]);
    stroke(teal,.005,mirror([[.090,.203],[.178,.225],[.267,.219],[.365,.161]]));
    stroke(terra,.006,mirror([[.397,.022],[.354,-.048],[.282,-.110],[.200,-.131]]));
    stroke(ochre,.0037,mirror([[.364,-.135],[.303,-.192],[.238,-.222]]));
    for (const [x,y] of [[.128,-.26],[.208,-.245],[.285,-.214]]) {
      stroke(teal,.0024,mirror([[x,y],[x+.003,y+.062]]));
      stroke(teal,.0022,mirror([[x-.020,y+.040],[x+.003,y+.048],[x+.019,y+.039]]));
      stroke(teal,.002,mirror([[x-.012,y-.017],[x+.003,y+.008],[x+.016,y-.014]]));
    }
  }
  stroke(terra,.0038,[[-.105,-.300],[-.047,-.290],[.014,-.298],[.078,-.293],[.130,-.303]]);
  stroke(0x867963,.0014,[[-.385,.297],[-.326,.271],[-.304,.229],[-.272,.213]]);
  stroke(0x867963,.0013,[[-.326,.271],[-.273,.277],[-.255,.297]]);
  stroke(0x8e785e,.0013,[[.373,-.172],[.332,-.200],[.313,-.255],[.276,-.271]]);
  for (const side of [-1,1]) {
    rod(add,0x827158,[side*.076,.140,.008],[side*.089,.127,.034],.0031);
    rod(add,0x827158,[side*.089,.127,.034],[side*.078,.102,.053],.0031);
  }
}

function musicBox(add:PropBuild) {
  const navy=0x415e78,edge=0x926f43,gold=0xc1a16a,azure=0x77939c,cream=0xc6b48c;
  add('bevel',edge,0,.013,0,.213,.026,.167);
  add('bevel',navy,0,.033,0,.210,.034,.165);
  add('bevel',0x736149,0,.048,0,.179,.012,.137);
  for (const x of [-.100,.100]) add('bevel',navy,x,.060,0,.014,.031,.163);
  for (const z of [-.078,.078]) add('bevel',navy,0,.059,z,.205,.032,.013);
  for (const x of [-.100,.100]) {
    add('box',gold,x,.076,0,.014,.006,.163);
    for (const z of [-.067,.067]) add('bevel',edge,x,.010,z,.019,.020,.026);
  }
  for (const z of [-.078,.078]) add('box',gold,0,.076,z,.207,.006,.012);
  add('bevel',darkBrass,-.021,.056,.012,.130,.014,.081);
  add('barrel',brass,-.028,.078,.030,.035,.105,.035,0,0,quarter);
  for (const x of [-.084,.027]) add('barrel',gold,x,.078,.030,.043,.009,.043,0,0,quarter);
  for (const [i,x] of [-.074,-.060,-.046,-.032,-.018,-.004,.010,.024].entries()) {
    const phase=.81*i;
    add('barrel',gold,x,.078+.017*Math.cos(phase),.030+.017*Math.sin(phase),.0035,.007,.0035,phase);
    add('box',i%2===0 ? 0x9d9f90 : 0xb7b7a0,x,.072,-.016,.006,.004,.037-i*.0016);
  }
  add('bevel',edge,-.023,.071,-.030,.121,.010,.012);
  add('gear',brass,.037,.077,.034,.040,.012,.040,0,0,quarter);
  add('gear',edge,.053,.070,.005,.028,.006,.028,0,0,quarter);
  add('barrel',edge,.084,.072,.034,.016,.050,.016,0,0,quarter);
  add('sleeve',gold,.116,.072,.035,.026,.006,.022,0,0,quarter);
  add('box',gold,0,.067,-.087,.025,.018,.006);
  for (const center of [-.060,.060]) {
    for (const [x,y,a] of [[0,.059,0],[-.010,.049,.72],[.010,.049,-.72],[-.016,.041,.42],[.016,.041,-.42]])
      add('shard',y>.05 ? cream : azure,center+x,y,-.084,.011,.018,.0035,0,0,a);
    rod(add,gold,[center-.018,.032,-.084],[center+.015,.044,-.084],.0019);
  }

  const angle=1.16,sin=Math.sin(angle),cos=Math.cos(angle);
  const lid=(x:number,along:number,offset:number):[number,number,number]=>[x,.077+along*sin+offset*cos,.075+along*cos-offset*sin];
  for (const x of [-.066,.066]) add('barrel',edge,x,.078,.075,.011,.031,.011,0,0,quarter);
  add('bevel',navy,...lid(0,.076,0),.212,.025,.160,-angle);
  add('bevel',gold,...lid(0,.076,.012),.201,.007,.149,-angle);
  add('bevel',0x506780,...lid(0,.076,.017),.182,.007,.126,-angle);
  add('bevel',gold,...lid(0,.076,-.012),.201,.005,.150,-angle);
  add('bevel',navy,...lid(0,.076,-.016),.186,.005,.133,-angle);
  for (const face of [-1,1]) {
    const offset=face*.021;
    for (const [x,y,a] of [[0,.111,quarter],[-.020,.092,.62],[.020,.092,-.62],[-.018,.070,-.58],[.018,.070,.58]]) {
      add('shard',gold,...lid(x,y,offset),.021,.005,.028,-angle,a);
      add('shard',cream,...lid(x,y,offset+face*.0020),.012,.004,.017,-angle,a);
    }
    add('barrel',azure,...lid(0,.085,offset+face*.003),.012,.006,.012,-angle);
    for (const side of [-1,1]) {
      rod(add,gold,lid(0,.057,offset),lid(side*.040,.041,offset),.0021);
      rod(add,gold,lid(side*.040,.041,offset),lid(side*.068,.057,offset),.0021);
      add('shard',azure,...lid(side*.042,.052,offset+face*.002),.019,.004,.009,-angle,side*.45);
      add('shard',azure,...lid(side*.060,.047,offset+face*.002),.017,.004,.010,-angle,-side*.45);
    }
  }
}

function microscope(add:PropBuild) {
  const base=0x45554d,tube=0xb89a5d,stage=0x525b4f;
  for (const x of [-.053,.053]) {
    add('bevel',base,x,.010,-.012,.042,.020,.124,0,x>0 ? -.11 : .11);
    add('bevel',0x626f5f,x,.021,-.009,.037,.011,.110,0,x>0 ? -.11 : .11);
  }
  add('bevel',base,0,.012,.044,.143,.024,.059);
  add('bevel',0x667563,0,.025,.043,.073,.017,.045);
  add('bevel',base,0,.076,.048,.033,.105,.033,0,0,.06);
  rod(add,base,[0,.126,.045],[.003,.172,.033],.031);
  rod(add,base,[.003,.172,.033],[.008,.186,-.008],.028);
  add('bevel',darkBrass,.008,.181,.014,.039,.027,.047);
  add('barrel',tube,.009,.181,-.016,.038,.092,.038,-.18);
  add('barrel',brass,.009,.223,-.024,.045,.013,.045,-.18);
  add('sleeve',patina,.009,.241,-.028,.037,.014,.037,-.18);
  add('barrel',0x4f5b4e,.009,.244,-.029,.029,.004,.029,-.18);
  add('barrel',darkBrass,.009,.138,-.010,.052,.019,.047,-.18);
  for (const [x,z,y] of [[-.005,-.025,.113],[.025,-.018,.120],[.013,.007,.117]]) {
    add('barrel',tube,x,y,z,.019,.027,.019,-.12);
    add('barrel',iron,x,y-.012,z+.001,.016,.008,.016,-.12);
  }
  add('bevel',stage,.002,.078,-.010,.104,.013,.075);
  add('sleeve',darkBrass,.004,.067,-.014,.031,.012,.031);
  add('barrel',brass,.003,.045,-.016,.039,.017,.039,.45);
  add('sleeve',patina,.003,.046,-.019,.041,.013,.041,.45);
  add('barrel',0x8fa99a,.003,.047,-.020,.035,.009,.035,.45,0,0,'glass');
  add('bevel',0xa1bcad,-.002,.087,-.013,.056,.003,.028,0,.08,0,'glass');
  add('sleeve',0xa76451,-.008,.089,-.015,.016,.0015,.014);
  add('box',paper,.019,.086,-.027,.018,.002,.013);
  numberStamp(add,ink,.024,.089,-.024,.007,'4',-1);
  for (const x of [-.038,.040]) add('bevel',brass,x,.087,.005,.009,.004,.043,0,Math.sign(x)*.26);
  for (const x of [-.027,.028]) {
    add('gear',darkBrass,x,.127,.037,.039,.015,.039,0,0,quarter);
    add('barrel',tube,x*1.38,.127,.037,.027,.014,.027,0,0,quarter);
  }
  for (const y of [.109,.117,.125,.133,.141,.149]) add('box',brass,.012,y,.019,.016,.003,.0045);
}

export const collectibleProps:Record<string,(add:PropBuild)=>void>={
  director_badge:directorBadge,antiq02:pocketWatch,lux02:goldBar,mask:paintedMask,musicBox,microscope,
};

export const collectibleViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  director_badge:[58,160],antiq02:[34,22],lux02:[47,156],mask:[12,19],musicBox:[29,23],microscope:[17,48],
};
