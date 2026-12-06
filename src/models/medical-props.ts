import type { TreatmentMedicineId } from '../health-medicine.ts';
import type { PropBuild } from '../props.ts';
import { propRod as rod } from './prop-geometry.ts';
import { numberStamp, topStroke } from './prop-markings.ts';

const quarter=Math.PI/2;
const ivory=0xd6d8c7;
const white=0xe2ded0;
const charcoal=0x363d39;
const brass=0xafa17d;
const metal=0x9faaa1;

function topCross(add:PropBuild,color:number,x:number,y:number,z:number,width:number) {
  add('box',color,x,y,z,width,.0015,width*.29);
  add('box',color,x,y+.0004,z,width*.29,.0015,width);
}

function frontCross(add:PropBuild,color:number,x:number,y:number,z:number,width:number) {
  add('box',color,x,y,z,width,width*.29,.0015);
  add('box',color,x,y,z-.0004,width*.29,width,.0015);
}

function grip(add:PropBuild,color:number,y:number,z:number,width:number) {
  for (const x of [-width*.43,width*.43]) add('bevel',color,x,y+.012,z,.014,.030,.021,0,0,x>0 ? -.16 : .16);
  add('bevel',color,0,y+.026,z,width,.013,.023);
}

function sterileBandage(add:PropBuild) {
  const wrap=0xb9cec2,green=0x578778;
  add('bevel',wrap,.012,.006,.003,.133,.012,.082);
  add('bevel',ivory,.025,.013,.003,.102,.013,.076);
  add('barrel',white,-.029,.025,.001,.050,.068,.050,quarter);
  add('barrel',0xb6b4a0,-.029,.025,-.034,.022,.004,.022,quarter);
  add('barrel',0xd2d2b9,-.029,.025,-.036,.013,.002,.013,quarter);
  add('box',green,.006,.022,.003,.023,.005,.076,0,-.08);
  topCross(add,white,.008,.025,.013,.015);
  add('box',0x738b7c,.050,.0205,-.014,.029,.002,.004);
  add('box',0x738b7c,.050,.0205,-.005,.020,.002,.003);
  for (const z of [-.038,.038]) add('box',0xacbeaf,.029,.011,z,.107,.003,.004);
}

function tourniquet(add:PropBuild) {
  const webbing=0x51514a,edge=0x716e60,pull=0xb86b48;
  add('bevel',webbing,-.017,.012,.004,.116,.024,.068);
  add('bevel',edge,-.020,.026,.003,.107,.010,.061);
  for (const x of [-.057,-.043,-.029,-.015,-.001]) add('box',webbing,x,.032,.003,.003,.0015,.051);
  for (const z of [-.027,.028]) add('bevel',charcoal,.037,.016,z,.051,.020,.013);
  for (const x of [.016,.059]) add('bevel',charcoal,x,.016,.001,.010,.020,.054);
  add('bevel',pull,.062,.010,-.003,.048,.007,.033,0,-.12);
  add('box',0xd69061,.082,.015,-.001,.011,.003,.030,0,-.12);
  rod(add,metal,[-.065,.041,-.014],[.023,.042,-.010],.013);
  for (const x of [-.064,.023]) add('barrel',charcoal,x,.041,-.012,.017,.012,.017,0,0,quarter);
  add('box',ivory,-.036,.032,.020,.036,.0015,.009);
  add('box',edge,-.028,.033,.021,.015,.001,.0025);
}

function fieldSplint(add:PropBuild) {
  const frame=0x81948a,pad=0x637368,tape=0xbdb197;
  add('bevel',frame,0,.011,0,.073,.022,.211);
  add('bevel',pad,0,.023,0,.061,.010,.188);
  for (const side of [-1,1]) add('bevel',frame,side*.036,.027,0,.013,.036,.184,0,0,-side*.23);
  for (const z of [-.063,.062]) {
    add('bevel',tape,0,.034,z,.089,.014,.026);
    add('bevel',brass,.039,.040,z,.022,.009,.028);
  }
  for (const z of [-.092,.091]) add('barrel',metal,0,.018,z,.014,.008,.014);
  add('box',0x91a398,0,.029,.004,.035,.003,.043);
  add('box',0x596f62,0,.031,.004,.023,.0017,.005);
}

function polymerSplint(add:PropBuild) {
  const blue=0x547987,rim=0x7e9ca2,pad=0x3b4c53;
  add('bevel',blue,0,.012,0,.103,.024,.193);
  add('bevel',pad,-.001,.026,.004,.071,.010,.165);
  for (const side of [-1,1]) {
    add('bevel',blue,side*.045,.030,.003,.025,.039,.176,0,0,-side*.34);
    add('bevel',rim,side*.052,.043,.003,.013,.015,.166,0,0,-side*.34);
    for (const z of [-.044,-.019,.006,.031,.056]) add('box',pad,side*.040,.049,z,.022,.002,.008,0,-side*.18,-side*.31);
  }
  for (const z of [-.059,.055]) add('bevel',pad,0,.042,z,.109,.011,.024);
  add('bevel',0xbc955b,.045,.048,.056,.017,.007,.025);
  add('box',0xb2c0b9,0,.032,-.015,.035,.0015,.032);
  add('box',blue,0,.033,-.015,.022,.0015,.005);
}

function surgeryRoll(add:PropBuild) {
  const cloth=0x785353,lining=0x9a7165,strap=0x4b4240;
  add('bevel',cloth,0,.017,0,.232,.034,.132);
  add('bevel',strap,0,.031,0,.220,.012,.123);
  add('bevel',lining,0,.039,.011,.209,.010,.097);
  add('bevel',cloth,0,.050,-.050,.220,.025,.065,.36);
  add('box',strap,0,.061,-.053,.199,.004,.004,.36);
  for (const x of [-.078,.078]) {
    add('bevel',strap,x,.027,.065,.021,.029,.012);
    add('box',brass,x,.042,.066,.024,.008,.014);
  }
  for (const [x,color] of [[-.059,metal],[-.028,metal],[.011,brass],[.043,metal],[.071,white]]) {
    rod(add,color,[x,.046,.062],[x,.050,-.014],.007);
    add('bevel',color,x,.050,-.024,.012,.005,.032,0,.13);
  }
  add('box',cloth,0,.051,.050,.205,.019,.048);
  add('box',strap,.064,.063,.056,.048,.004,.031);
  topCross(add,ivory,.064,.066,.056,.023);
}

function traumaCase(add:PropBuild) {
  const shell=0xa85f39,lid=0xbf794f,bumper=0x50473f;
  add('bevel',shell,0,.046,0,.223,.092,.186);
  add('bevel',bumper,0,.088,0,.232,.019,.195);
  add('bevel',lid,0,.107,0,.224,.032,.187);
  add('bevel',shell,0,.123,0,.195,.009,.162);
  for (const x of [-.097,.097]) for (const z of [-.079,.079]) {
    add('bevel',bumper,x,.025,z,.035,.050,.039);
    add('bevel',bumper,x,.111,z,.036,.029,.039);
  }
  for (const x of [-.063,.063]) {
    add('bevel',bumper,x,.082,-.100,.026,.048,.014);
    add('bevel',brass,x,.084,-.109,.017,.023,.006);
  }
  for (const x of [-.028,.028]) add('box',bumper,x,.061,-.107,.014,.027,.027);
  add('bevel',bumper,0,.064,-.124,.069,.016,.013);
  add('bevel',0x604d42,0,.130,.011,.068,.006,.061);
  topCross(add,ivory,0,.134,.011,.042);
  add('box',ivory,.060,.128,.043,.023,.002,.013,0,-.12);
  add('box',bumper,.060,.130,.043,.016,.001,.004,0,-.12);
}

function painkillerBlister(add:PropBuild) {
  const foil=0xa8b8b0,green=0x677f70;
  add('bevel',foil,.026,.004,-.022,.060,.008,.090,0,.15);
  for (const [i,[x,z]] of [[.010,-.050],[.030,-.051],[.049,-.054],[.011,-.026],[.030,-.028],[.050,-.032],[.016,-.004],[.035,-.006],[.054,-.009]].entries()) {
    add('barrel',i===7 ? foil : ivory,x,.009,z,.013,.006,.013);
    add('bevel',0xcee2d0,x,.010,z,.015,.011,.015,0,0,0,'glass');
  }
  add('bevel',0xcacdbb,-.023,.013,.022,.092,.026,.062,0,-.09);
  add('bevel',ivory,-.024,.026,.022,.091,.005,.061,0,-.09);
  add('box',green,-.052,.030,.022,.028,.002,.060,0,-.09);
  topCross(add,white,-.054,.032,.018,.016);
  for (const [z,w] of [[.003,.035],[.013,.025],[.023,.032]]) add('box',0x7b8a79,-.012,.0305,z,w,.002,.003,0,-.09);
}

function combatAnalgesic(add:PropBuild) {
  const grip=0x4c6055,cap=0x35443d,safety=0xc89555;
  add('barrel',grip,0,.020,-.005,.034,.118,.034,quarter);
  add('barrel',ivory,0,.020,-.010,.035,.054,.035,quarter);
  add('barrel',cap,0,.020,.064,.040,.041,.040,quarter);
  add('barrel',safety,0,.020,-.067,.039,.020,.039,quarter);
  add('barrel',cap,0,.020,-.084,.030,.016,.030,quarter);
  for (const z of [.052,.063,.075,.083]) add('barrel',grip,0,.020,z,.042,.004,.042,quarter);
  add('box',0x879589,.004,.037,-.010,.014,.003,.031,0,.14);
  add('box',charcoal,.005,.039,-.015,.009,.001,.013,0,.14);
  add('box',safety,0,.039,.013,.019,.003,.009);
  add('bevel',metal,0,.009,.011,.028,.012,.058);
}

function compressedDressing(add:PropBuild) {
  const wrapper=0xbfc8b4,edge=0x9ba990,red=0xa05b52;
  add('bevel',edge,0,.005,0,.111,.010,.087);
  add('bevel',wrapper,0,.015,0,.105,.018,.080);
  add('bevel',ivory,.003,.024,.002,.094,.007,.071);
  for (const z of [-.037,.037]) {
    add('box',edge,0,.014,z,.103,.008,.009);
    for (const x of [-.037,-.023,-.009,.005,.019,.033]) add('box',wrapper,x,.019,z,.003,.002,.008);
  }
  add('bevel',red,-.025,.029,.005,.042,.006,.039);
  topCross(add,white,-.025,.033,.005,.025);
  for (const [z,w] of [[-.010,.029],[0,.022],[.010,.025]]) add('box',0x7c8a79,.022,.0285,z,w,.002,.0026);
}

function fieldKit(add:PropBuild) {
  const canvas=0x747a5e,edge=0x4d5646,flap=0x858a6a,red=0xa45047;
  add('bevel',edge,0,.012,0,.211,.024,.140);
  add('bevel',canvas,0,.067,0,.207,.113,.137);
  add('bevel',flap,0,.122,-.005,.203,.030,.142);
  add('bevel',0x666e54,0,.066,-.070,.191,.078,.020);
  for (const x of [-.080,.080]) add('bevel',edge,x,.080,-.073,.021,.072,.024);
  add('box',edge,0,.093,-.083,.168,.009,.005);
  add('bevel',brass,.051,.092,-.087,.015,.012,.007);
  add('bevel',ivory,-.025,.059,-.083,.064,.052,.007);
  frontCross(add,red,-.025,.059,-.087,.037);
  for (const y of [.048,.059,.070]) add('box',flap,.065,y,-.083,.024,.004,.003);
  grip(add,edge,.131,.004,.108);
}

function responseKit(add:PropBuild) {
  const fabric=0x567b91,flap=0x7695a7,edge=0x3e5764,webbing=0x37454c;
  add('bevel',edge,0,.012,0,.151,.024,.116);
  add('bevel',fabric,0,.078,0,.151,.124,.112);
  add('bevel',flap,0,.140,-.007,.147,.028,.121);
  add('bevel',flap,0,.114,-.057,.138,.049,.028,-.19);
  add('box',edge,0,.092,-.071,.127,.009,.005);
  for (const x of [-.066,.066]) add('bevel',edge,x,.063,-.050,.025,.077,.027);
  add('bevel',0xc69656,0,.086,-.075,.026,.033,.009);
  add('box',0xe0b978,0,.071,-.080,.021,.004,.003);
  add('bevel',edge,.037,.122,-.073,.040,.034,.005);
  frontCross(add,ivory,.037,.122,-.077,.025);
  for (const x of [-.050,-.037,-.024,-.011]) add('box',flap,x,.059,-.058,.0025,.028,.004);
  grip(add,webbing,.153,.006,.083);
}

function tacticalKit(add:PropBuild) {
  const shell=0x655371,plate=0x84728c,rim=0x493c54;
  add('bevel',rim,0,.015,0,.154,.030,.108);
  add('bevel',shell,0,.098,0,.149,.161,.103);
  add('bevel',rim,0,.176,0,.153,.027,.111);
  add('bevel',plate,0,.101,-.049,.129,.130,.026);
  for (const x of [-.065,.065]) {
    add('bevel',rim,x,.107,-.058,.024,.138,.022);
    add('box',0x928399,x,.103,.054,.017,.086,.011);
  }
  for (const y of [.054,.066,.078]) add('bevel',shell,0,y,-.071,.092,.006,.012);
  add('bevel',rim,0,.123,-.065,.057,.044,.010);
  frontCross(add,ivory,0,.123,-.071,.027);
  add('box',brass,.039,.092,-.074,.013,.015,.004);
  grip(add,rim,.189,-.008,.068);
}

export const medicalProps={
  med_bandage:sterileBandage,med_tourniquet:tourniquet,med_splint:fieldSplint,med_polymer_splint:polymerSplint,
  med_surgery_kit:surgeryRoll,med_trauma_kit:traumaCase,med_painkillers:painkillerBlister,med_combat_analgesic:combatAnalgesic,
  bandage:compressedDressing,medkit:fieldKit,medkit_blue:responseKit,medkit_purple:tacticalKit,
} satisfies Record<TreatmentMedicineId,(add:PropBuild)=>void>;
