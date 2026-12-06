import type { PropBuild } from '../props.ts';
import { propRod as rod } from './prop-geometry.ts';

const quarter=Math.PI/2;
const black=0x292f2b;
const graphite=0x3e4640;
const iron=0x56635b;
const wear=0x8c998b;
const brass=0xb59c65;
const canvas=0x726b50;
const paper=0xbdb28b;

function compass(add:PropBuild) {
  const olive=0x646f53,dial=0xb4b58d,lume=0xc2c59b;
  add('barrel',graphite,0,.011,0,.098,.022,.098);
  add('barrel',olive,0,.020,0,.099,.016,.099);
  add('sleeve',iron,0,.030,0,.099,.007,.099);
  add('barrel',dial,0,.028,0,.084,.004,.084);
  for (let i=0;i<16;i++) {
    const a=i*Math.PI/8,r=i%4===0 ? .032 : .035;
    add('box',i%4===0 ? graphite : 0x777b61,r*Math.sin(a),.031,r*Math.cos(a),.0023,.0019,i%4===0 ? .012 : .005,0,a);
  }
  add('wedge',0x9e5543,0,.033,-.009,.010,.003,.029,0,Math.PI);
  add('wedge',lume,0,.033,.009,.010,.003,.029);
  add('barrel',brass,0,.034,0,.009,.004,.009);
  const lidAngle=1.11;
  const lid=(offset:number)=>[.029+.045*Math.sin(lidAngle)+offset*Math.cos(lidAngle),.045+.045*Math.cos(lidAngle)-offset*Math.sin(lidAngle)] as const;
  const [lidY,lidZ]=lid(0),[glassY,glassZ]=lid(.006);
  add('barrel',olive,0,lidY,lidZ,.097,.011,.097,-lidAngle);
  add('barrel',graphite,0,glassY,glassZ,.081,.004,.081,-lidAngle);
  add('barrel',0x99aca0,0,glassY+.0014,glassZ-.003,.072,.003,.072,-lidAngle);
  add('box',0xc6cec0,-.013,glassY+.006,glassZ-.004,.024,.0013,.003,-lidAngle,0,-.11);
  add('barrel',wear,0,.032,.045,.010,.061,.011,0,0,quarter);
  for (const x of [-.021,.021]) add('box',graphite,x,.028,.045,.015,.016,.016);
  // The folded-up sight has an open slot and sits on its own hinge at the front of the compass.
  add('barrel',iron,0,.019,-.047,.010,.024,.010,0,0,quarter);
  for (const x of [-.009,.009]) add('bevel',olive,x,.030,-.050,.007,.023,.007,-.32);
  add('box',iron,0,.041,-.054,.023,.005,.006,-.32);
  add('box',wear,.031,.014,-.033,.017,.004,.003,0,-.58);
}

function canteen(add:PropBuild) {
  const olive=0x6a754f,cap=0x4a543c;
  add('canteen',olive,0,.084,0,.151,.168,.076);
  add('bevel',0x5c674a,-.008,.006,.002,.077,.012,.037);
  add('barrel',iron,.018,.168,0,.037,.015,.039);
  add('sleeve',wear,.018,.176,0,.041,.012,.041);
  add('barrel',cap,.018,.191,-.001,.055,.026,.055);
  add('barrel',olive,.018,.205,-.001,.050,.006,.050);
  for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    add('box',0x67724d,.018+.027*Math.sin(angle),.192,-.001+.027*Math.cos(angle),.006,.018,.003,0,angle);
  }
  const cord=0x837759;
  rod(add,cord,[.039,.196,-.006],[.065,.170,-.012],.0055);
  rod(add,cord,[.065,.170,-.012],[.069,.145,-.019],.0055);
  rod(add,cord,[.069,.145,-.019],[.052,.130,-.023],.0055);
  add('bevel',iron,.052,.130,-.023,.016,.011,.010,0,.31,-.47);
  // The aluminum flecks sit on the dented front rather than lifting the silhouette.
  add('shard',0x9a9e83,.017,.094,-.032,.027,.014,.004,0,-.26,-.46);
  add('shard',wear,.028,.085,-.029,.013,.007,.004,0,-.36,-.36);
  add('box',0x8c9275,-.032,.061,-.030,.017,.003,.003,0,.38,.11);
  add('box',0xa3a481,-.028,.054,-.030,.011,.0025,.003,0,.38,.11);
}

function signalLamp(add:PropBuild) {
  const enamel=0x5c6a51,lens=0x9d554b;
  add('bevel',graphite,0,.011,.004,.093,.022,.073);
  add('bevel',enamel,0,.078,.004,.089,.123,.068);
  add('bevel',iron,0,.133,.002,.096,.026,.074);
  add('bevel',graphite,0,.101,-.033,.074,.067,.019);
  add('barrel',0x5d3a34,0,.101,-.046,.054,.008,.054,quarter);
  add('barrel',lens,0,.103,-.051,.045,.006,.045,quarter);
  add('sleeve',black,0,.102,-.056,.062,.017,.062,quarter);
  for (const y of [.092,.101,.110]) add('box',0xb67760,-.004,y,-.055,.031,.002,.0015,0,0,.08);
  add('bevel',iron,0,.139,-.049,.077,.011,.055,.18);
  for (const x of [-.032,.032]) add('bevel',graphite,x,.126,-.055,.011,.022,.042,0,0,x>0 ? -.13 : .13);
  for (const x of [.023,.012,.001]) add('box',paper,x,.045,-.031,.005,.0035,.002);
  add('box',paper,-.017,.045,-.031,.017,.0035,.002);
  add('box',wear,-.039,.021,-.035,.012,.003,.002,0,0,.15);
  add('box',wear,.038,.064,-.032,.003,.017,.002,0,0,-.14);
  for (const y of [.046,.115]) add('bevel',iron,.057,y,.016,.039,.013,.025);
  add('bevel',graphite,.077,.080,.016,.014,.081,.028,0,0,.13);
  add('sleeve',brass,-.011,.156,.008,.027,.008,.027,quarter,0,.15);
  add('barrel',graphite,.024,.147,.004,.018,.016,.018);
}

function monocular(add:PropBuild) {
  const body=0x46564e,rubber=0x303a35;
  add('barrel',body,0,.045,-.001,.068,.134,.068,quarter);
  add('bevel',graphite,0,.016,-.005,.055,.029,.117);
  add('barrel',iron,0,.045,-.044,.074,.033,.074,quarter);
  add('barrel',graphite,0,.045,-.071,.075,.037,.075,quarter);
  for (let i=0;i<8;i++) {
    const a=(i+.5)*Math.PI/4;
    add('box',rubber,.036*Math.sin(a),.045+.036*Math.cos(a),-.067,.014,.008,.027,0,0,-a);
  }
  add('sleeve',wear,0,.045,-.088,.069,.009,.069,quarter);
  add('barrel',0x3a4547,0,.045,-.090,.055,.004,.055,quarter);
  add('barrel',0x52685f,0,.045,-.093,.045,.005,.045,quarter);
  add('box',0x93aaa0,-.008,.057,-.097,.020,.003,.0025,0,0,-.18);
  add('barrel',rubber,0,.045,.071,.052,.035,.052,quarter);
  add('barrel',rubber,0,.045,.093,.065,.016,.064,quarter);
  add('sleeve',wear,0,.045,.103,.060,.009,.061,quarter);
  add('barrel',0x54734e,0,.045,.099,.039,.004,.039,quarter);
  add('bevel',body,.037,.037,.017,.028,.038,.089);
  add('barrel',iron,.043,.038,.063,.027,.014,.027,quarter);
  add('box',rubber,.044,.038,.071,.013,.003,.002);
  add('barrel',rubber,.031,.073,-.022,.023,.020,.023,0,0,-.34);
  add('box',wear,.035,.083,-.022,.003,.005,.010,0,.25,-.34);
  add('bevel',iron,-.015,.080,.010,.025,.014,.055);
  add('box',graphite,-.014,.086,.010,.032,.009,.020);
  rod(add,canvas,[.046,.031,.053],[.062,.014,.066],.004);
  rod(add,canvas,[.062,.014,.066],[.073,.008,.041],.004);
  rod(add,canvas,[.073,.008,.041],[.045,.016,.031],.004);
}

function thermalViewer(add:PropBuild) {
  const body=0x626d5d, guard=0x404b43,lens=0x4f5052;
  add('bevel',body,0,.071,.015,.135,.117,.172);
  add('bevel',guard,0,.074,-.059,.141,.120,.037);
  add('bevel',iron,.016,.067,.050,.128,.089,.098);
  add('barrel',graphite,-.014,.086,-.085,.115,.046,.115,quarter);
  add('sleeve',guard,-.014,.086,-.112,.119,.017,.119,quarter);
  add('barrel',lens,-.014,.086,-.113,.090,.007,.090,quarter);
  add('sleeve',iron,-.014,.086,-.123,.106,.008,.106,quarter);
  add('barrel',0x6d6964,-.014,.086,-.119,.073,.006,.073,quarter);
  add('box',0x989486,-.028,.104,-.124,.033,.006,.002,0,0,-.22);
  for (const x of [-.046,.046]) {
    add('bevel',guard,x,.009,.018,.026,.018,.112);
    add('bevel',guard,x,.143,.020,.014,.025,.027,0,0,x>0 ? .16 : -.16);
  }
  add('bevel',guard,0,.157,.020,.108,.017,.023);
  for (const z of [.007,.016,.025,.034,.043]) add('box',guard,-.046,.127,z,.028,.004,.004);
  add('bevel',graphite,.069,.079,.033,.016,.066,.084);
  add('box',0x443c34,.079,.081,.031,.003,.051,.063);
  add('box',0x876340,.082,.077,.036,.002,.023,.038);
  add('box',0xb9814b,.083,.083,.041,.002,.018,.028);
  add('box',0xd1a16c,.084,.087,.037,.002,.013,.018);
  add('box',0x9c744f,.082,.098,.014,.002,.010,.008);
  add('box',0xb29e6c,.080,.064,.054,.002,.004,.008);
  add('barrel',black,.026,.079,.112,.043,.026,.043,quarter);
  add('sleeve',graphite,.026,.079,.128,.048,.009,.048,quarter);
  for (const x of [-.043,-.024,-.005]) add('bevel',wear,x,.047,.103,.012,.010,.010);
  add('box',paper,-.012,.128,.057,.033,.003,.021,0,-.08);
  add('box',0x796b56,-.012,.130,.057,.023,.0015,.005,0,-.08);
}

function cipherMachine(add:PropBuild) {
  const enamel=0x555d4f,trim=0x414840,wood=0x79684e,keycap=0xa8a58c;
  add('bevel',trim,0,.029,0,.267,.057,.208);
  add('bevel',enamel,0,.052,0,.259,.034,.200);
  add('bevel',wood,0,.063,.001,.231,.015,.174);
  add('bevel',graphite,0,.076,-.032,.214,.023,.093);
  add('bevel',iron,0,.083,.044,.175,.032,.066);
  for (const x of [-.052,0,.052]) {
    add('barrel',brass,x,.100,.045,.062,.033,.062,0,0,quarter);
    add('gear',keycap,x+.014,.100,.045,.063,.008,.063,0,0,quarter);
    add('barrel',graphite,x+.021,.100,.045,.042,.008,.042,0,0,quarter);
    add('box',paper,x,.131,.043,.024,.004,.015);
    add('box',graphite,x,.134,.043,.014,.003,.003);
  }
  for (let row=0;row<3;row++) for (let col=0;col<7-row%2;col++) {
    const x=-.079+col*.026+row%2*.013,z=-.060+row*.024;
    add('barrel',keycap,x,.092,z,.014,.009,.014);
    add('barrel',black,x,.097,z,.009,.003,.009);
  }
  for (const x of [-.111,.111]) {
    add('bevel',iron,x,.035,-.103,.028,.042,.013);
    add('box',brass,x,.041,-.111,.016,.017,.004);
    add('barrel',brass,x,.071,.092,.012,.038,.012,0,0,quarter);
  }
  for (const x of [-.024,.024]) add('box',brass,x,.031,-.109,.008,.012,.025);
  add('bevel',trim,0,.025,-.122,.057,.011,.012);

  const angle=1.15,sin=Math.sin(angle),cos=Math.cos(angle);
  const lid=(x:number,along:number,inset:number):[number,number,number]=>[x,.068+along*sin+inset*cos,.088+along*cos-inset*sin];
  add('bevel',trim,...lid(0,.080,0),.267,.024,.169,-angle);
  add('bevel',enamel,...lid(0,.080,.013),.237,.009,.145,-angle);
  for (const x of [-.112,.112]) add('box',brass,...lid(x,.141,.012),.021,.009,.018,-angle);
  add('box',paper,...lid(.018,.096,.019),.104,.005,.083,-angle,0,.05);
  for (const [x,y,w] of [[.003,.120,.053],[.026,.105,.050],[.014,.089,.067],[-.004,.074,.026]])
    add('box',0x817354,...lid(x,y,.023),w,.002,.0035,-angle,0,.05);
}

export const militaryProps:Record<string,(add:PropBuild)=>void>={
  mil06:compass,mil02:canteen,signalLamp,nvg:monocular,thermal:thermalViewer,cipherMachine,
};

export const militaryViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  mil06:[47,19],mil02:[15,21],signalLamp:[23,27],nvg:[25,53],thermal:[24,55],cipherMachine:[33,27],
};
