import type { PropBuild } from '../props.ts';
import { propRod as rod } from './prop-geometry.ts';
import { numberStamp, topStroke } from './prop-markings.ts';

const quarter=Math.PI/2;
const charcoal=0x353d37;
const zinc=0x9ca99e;
const brass=0xb99c65;
const iron=0x59635b;
const paper=0xcfc2a3;
const ink=0x655e4d;

function enamelMug(add:PropBuild) {
  const enamel=0xd2ceaf,blue=0x53706e;
  add('enamelCup',enamel,0,.048,0,.101,.096,.101);
  add('sleeve',blue,0,.094,0,.100,.006,.100);
  add('barrel',0xc0bda6,0,.003,0,.081,.006,.081);
  add('bevel',enamel,.048,.071,-.003,.032,.015,.017,0,0,.19);
  rod(add,enamel,[.061,.071,-.003],[.077,.058,-.003],.014);
  rod(add,enamel,[.077,.058,-.003],[.076,.032,-.003],.014);
  rod(add,enamel,[.076,.032,-.003],[.061,.022,-.003],.014);
  rod(add,enamel,[.061,.022,-.003],[.045,.026,-.003],.014);
  add('shard',0x636758,.022,.050,-.041,.029,.018,.004,0,-.38,.31);
  add('shard',0x8a7960,.019,.046,-.042,.015,.009,.004,0,-.38,.30);
  add('shard',0x8a7960,-.018,.093,-.046,.015,.008,.005,0,.36,-.22);
}

function lunchBox(add:PropBuild) {
  const aluminum=0x9ca8a4,edge=0x7d8a83;
  add('bevel',edge,0,.024,0,.200,.048,.135);
  add('bevel',aluminum,0,.040,0,.202,.030,.137);
  add('bevel',0x748078,0,.053,0,.208,.007,.146);
  add('bevel',0xb2bcb0,0,.061,0,.209,.015,.145);
  for (const z of [-.048,.048]) add('bevel',aluminum,0,.068,z,.181,.005,.013);
  for (const x of [-.064,.064]) {
    add('bevel',iron,x,.035,-.072,.017,.035,.014);
    add('box',zinc,x,.056,-.079,.019,.021,.007);
    add('box',charcoal,x,.024,-.077,.014,.005,.005);
  }
  for (const x of [-.047,.047]) {
    add('box',edge,x,.071,.023,.016,.010,.018);
    add('bevel',iron,x,.078,.032,.010,.012,.030);
  }
  add('bevel',0x696e55,0,.081,.043,.101,.013,.015);
  add('bevel',0xa3ada7,0,.069,-.018,.096,.003,.031);
  numberStamp(add,charcoal,.029,.071,-.010,.017,'0217',-1);
  add('box',0x858b80,.059,.071,.008,.036,.001,.002,0,.33);
}

function deskLamp(add:PropBuild) {
  const base=0x68766b,shade=0x9f9b77,ash=0x474941;
  add('barrel',charcoal,0,.008,.023,.144,.016,.145);
  add('barrel',base,0,.021,.023,.146,.012,.147);
  add('barrel',iron,0,.030,.023,.116,.009,.116);
  add('barrel',brass,0,.042,.015,.043,.021,.040);
  rod(add,0x9e8c64,[0,.046,.015],[.012,.179,.021],.013);
  add('hex',iron,.012,.180,.021,.027,.020,.027);
  rod(add,brass,[.012,.185,.021],[.012,.228,-.040],.013);
  add('barrel',iron,.012,.230,-.040,.030,.034,.030,0,0,quarter);
  const angle=-2.36;
  const shapeAt=(along:number):[number,number,number]=>[.012,.223+along*Math.cos(angle),-.055+along*Math.sin(angle)];
  add('lampHood',shade,...shapeAt(.019),.144,.091,.144,angle);
  add('sleeve',ash,...shapeAt(.064),.142,.010,.142,angle);
  add('barrel',0x7c7054,...shapeAt(-.032),.050,.029,.050,angle);
  add('barrel',0xd0c5a4,...shapeAt(.041),.051,.039,.051,angle);
  add('bevel',charcoal,.026,.035,.066,.017,.009,.019);
  add('bevel',0xa37355,.026,.041,.066,.011,.010,.010,.22);
  rod(add,charcoal,[-.039,.024,.081],[-.066,.010,.101],.005);
  rod(add,charcoal,[-.066,.010,.101],[-.087,.008,.077],.005);
  rod(add,charcoal,[-.087,.008,.077],[-.111,.006,.101],.005);
  add('bevel',charcoal,-.121,.008,.104,.021,.015,.021,0,.32);
  for (const z of [.099,.108]) add('box',brass,-.133,.008,z,.014,.003,.003);
}

function sugarJar(add:PropBuild) {
  const glass=0xa2c3ab,lip=0x9eb4a7,lid=0x63796d;
  add('candyJar',glass,0,.063,0,.108,.126,.108,0,0,0,'glass');
  add('sleeve',lip,0,.010,0,.103,.006,.103);
  add('barrel',0x8d6748,0,.020,0,.091,.026,.091);
  add('barrel',0xa47348,0,.035,0,.087,.012,.087);
  for (const [x,y,z,w,color] of [[-.026,.044,-.017,.029,0xa06c48],[.006,.043,-.023,.029,0xb68854],
    [.024,.040,-.008,.030,0x965c42],[-.028,.046,.020,.027,0xb38a56],[.003,.052,.016,.032,0xb17a4b],[.018,.060,.012,.024,0xc29562]]) {
    add('bevel',color,x,y,z,w,w*.66,w*.78,.18,.34,.21);
  }
  add('barrel',lid,0,.126,0,.097,.017,.097);
  add('barrel',0x738b7d,0,.136,0,.090,.007,.090);
  add('bevel',lid,0,.145,0,.035,.017,.030);
  add('box',paper,.019,.075,-.046,.036,.025,.002,0,-.38,-.09);
  for (const x of [.012,.023]) add('barrel',0x8f5750,x,.076,-.048,.009,.0015,.009,quarter);
  add('box',0x778065,.021,.082,-.049,.016,.002,.002,0,-.38,-.15);
  rod(add,0xb1c3b2,[-.030,.030,-.045],[-.030,.087,-.045],.0023);
}

function alarmClock(add:PropBuild) {
  const red=0x965950,trim=0x704941,dial=0xd3c8a6;
  const y=.072,z=-.036;
  add('barrel',trim,0,y,.004,.110,.061,.110,quarter);
  add('barrel',red,0,y,-.011,.119,.047,.119,quarter);
  add('barrel',dial,0,y,z,.102,.006,.102,quarter);
  add('sleeve',zinc,0,y,-.033,.120,.013,.120,quarter);
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    add('box',charcoal,.043*Math.sin(a),y+.043*Math.cos(a),-.040,.0025,i%3===0?.009:.005,.0018,0,0,-a);
  }
  for (const [angle,length,color,width,depth] of [[(5+47/60)*Math.PI/6,.034,charcoal,.005,-.043],
    [47*Math.PI/30,.046,red,.0035,-.045]]) {
    rod(add,color,[0,y,depth],[-Math.sin(angle)*length,y+Math.cos(angle)*length,depth],width);
  }
  add('barrel',brass,0,y,-.047,.011,.005,.011,quarter);
  for (const side of [-1,1]) {
    rod(add,iron,[side*.037,.035,.008],[side*.051,.008,-.002],.009);
    add('bevel',charcoal,side*.050,.006,-.002,.015,.012,.027);
    const x=side*.044;
    add('barrel',trim,x,.119,.004,.022,.033,.022,0,0,-side*.41);
    add('barrel',brass,x,.143,.003,.055,.011,.048,0,0,-side*.41);
    add('cone',0xad925e,x+side*.004,.153,.003,.051,.019,.045,0,0,-side*.41);
    add('barrel',iron,x+side*.008,.165,.003,.014,.013,.014,0,0,-side*.41);
  }
  rod(add,iron,[0,.121,.001],[0,.153,.002],.005);
  add('barrel',zinc,0,.155,.002,.014,.016,.014,0,0,quarter);
  add('box',paper,.012,.078,.036,.049,.028,.004,0,0,.12);
  for (const y of [.072,.080,.087]) add('box',ink,.012,y,.039,.034,.002,.0016,0,0,.12);
  add('barrel',iron,-.029,.053,.039,.016,.011,.016,quarter);
}

function eyeglasses(add:PropBuild) {
  const gold=0xc2a36b,glass=0xb5c9b8,pads=0xaca18c;
  for (const side of [-1,1]) {
    const x=side*.034;
    add('sleeve',gold,x,.023,-.027,.055,.004,.044,quarter,0,side*.08);
    add('barrel',glass,x,.023,-.026,.048,side<0?.006:.003,.039,quarter,0,side*.08,'glass');
    add('bevel',gold,side*.060,.028,-.025,.012,.007,.009);
    rod(add,gold,[side*.060,.028,-.024],[side*.067,.025,.026],.0035);
    rod(add,gold,[side*.067,.025,.026],[side*.064,.018,.057],.0034);
    rod(add,0x655945,[side*.064,.019,.055],[side*.059,.006,.078],.0047);
    add('bevel',pads,side*.012,.018,-.020,.006,.010,.004,0,0,-side*.21);
    rod(add,0xd5cfb9,[x-.015,.031,-.031],[x-.002,.035,-.032],.0016);
  }
  rod(add,gold,[-.011,.025,-.025],[0,.032,-.028],.0035);
  rod(add,gold,[0,.032,-.028],[.011,.025,-.025],.0035);
  add('box',brass,-.065,.024,.035,.002,.002,.008);
}

function biscuitTin(add:PropBuild) {
  const red=0x906052,edge=0xa88062,lining=0x9b9680;
  add('barrel',edge,0,.007,0,.189,.014,.186);
  add('barrel',lining,0,.017,0,.173,.012,.169);
  add('sleeve',red,0,.031,0,.190,.051,.188);
  add('sleeve',edge,0,.055,0,.194,.008,.191);
  add('barrel',red,0,.096,.082,.191,.015,.189,-1.01);
  add('barrel',edge,0,.102,.073,.170,.008,.168,-1.01);
  add('barrel',0xae9b74,0,.103,.068,.119,.006,.114,-1.01);
  for (const x of [-.026,.025]) {
    add('barrel',0xc0ac7d,x,.107,.065,.040,.004,.039,-1.01);
    add('barrel',0x977d5e,x,.108,.062,.018,.003,.016,-1.01);
  }
  for (const [x,y,z,r,h,color,tilt] of [[-.035,.042,-.015,.023,.043,0x757e76,.15],[.025,.036,-.033,.022,.039,0xa56e57,quarter],
    [.036,.038,.016,.018,.035,0xab8b56,-.15]]) {
    add('barrel',color,x,y,z,r*1.55,h,r*1.55,tilt,0,.1);
    for (const side of [-1,1]) add('barrel',paper,x,y+side*Math.cos(tilt)*h*.5,z+side*Math.sin(tilt)*h*.5,r*1.81,.005,r*1.81,tilt,0,.1);
  }
  rod(add,zinc,[-.014,.025,-.065],[.035,.027,-.056],.0022);
  rod(add,0x9f856c,[.001,.025,.045],[.049,.027,.040],.0024);
  rod(add,0x91624e,[-.038,.034,-.017],[-.051,.024,-.032],.003);
  rod(add,0x91624e,[-.051,.024,-.032],[-.052,.023,-.064],.003);
}

function sewingMachine(add:PropBuild) {
  const body=0x394741,edge=0x526054;
  add('bevel',0x735846,0,.014,0,.286,.028,.154);
  add('bevel',charcoal,0,.030,0,.269,.014,.133);
  add('sewingStand',body,0,.123,.008,.216,.176,.073);
  add('bevel',edge,.083,.124,-.014,.039,.055,.039);
  add('bevel',zinc,.071,.039,-.018,.065,.009,.054);
  rod(add,zinc,[.092,.122,-.018],[.092,.046,-.018],.0055);
  add('bevel',iron,.093,.050,-.016,.023,.008,.029);
  rod(add,0xa6795e,[.095,.047,-.015],[.070,.044,-.031],.0025);
  rod(add,0xa6795e,[.070,.044,-.031],[.048,.044,-.021],.0025);
  add('barrel',brass,-.103,.145,.008,.027,.053,.027,0,0,quarter);
  add('sleeve',charcoal,-.128,.145,.008,.113,.019,.113,0,0,quarter);
  add('sleeve',edge,-.139,.145,.008,.103,.007,.103,0,0,quarter);
  add('barrel',zinc,-.142,.145,.008,.029,.015,.029,0,0,quarter);
  for (let i=0;i<3;i++) {
    const a=i*Math.PI*2/3;
    rod(add,iron,[-.140,.145,.008],[-.140,.145+.046*Math.sin(a),.008+.046*Math.cos(a)],.010);
  }
  add('barrel',paper,.014,.214,.003,.027,.031,.027);
  for (const y of [.202,.225]) add('barrel',0xa78c64,.014,y,.003,.033,.004,.033);
  rod(add,zinc,[.014,.200,.003],[.014,.236,.003],.004);
  add('box',brass,-.033,.170,-.030,.048,.006,.003,0,0,.01);
  add('box',brass,-.035,.160,-.030,.037,.003,.003);
}

function typewriter(add:PropBuild) {
  const enamel=0x697875,trim=0x4a5751,key=0xc8bea1;
  add('bevel',trim,0,.019,.002,.292,.038,.234);
  add('bevel',enamel,0,.041,.002,.282,.040,.224);
  add('bevel',trim,0,.061,-.018,.242,.019,.159,.14);
  add('bevel',enamel,0,.084,.067,.260,.043,.067);
  add('barrel',charcoal,0,.108,.069,.034,.252,.034,0,0,quarter);
  for (const x of [-.137,.137]) add('barrel',trim,x,.108,.069,.044,.027,.044,0,0,quarter);
  for (let row=0;row<4;row++) {
    const keyY=.070+row*.006;
    for (let col=0;col<8;col++) {
      const x=-.093+col*.026+row%2*.006,z=-.077+row*.028;
      add('bevel',key,x,keyY,z,.018,.010,.017);
      add('box',ink,x,keyY+.006,z,.006,.001,.0027,0,-.15);
    }
  }
  add('bevel',0x9a977e,0,.071,-.104,.119,.008,.013);
  add('bevel',paper,.009,.158,.065,.147,.109,.005,-.22);
  const paperFace=(y:number)=>.0615-.224*(y-.158);
  for (const [y,w] of [[.184,.099],[.171,.109],[.159,.080]])
    add('box',ink,.005,y,paperFace(y),w,.0026,.0018,-.22);
  // Three characters at the end of the line. The rest of the sheet stays blank.
  const lastLine=.147;
  for (const [x,bars] of [[.042,[.003,0,-.003]],[.033,[.003,-.003]],[.024,[0]]] as const) {
    add('box',ink,x+.0024,lastLine,paperFace(lastLine),.0012,.007,.002,-.22);
    for (const dy of bars) add('box',ink,x,lastLine+dy,paperFace(lastLine+dy),.005,.0012,.002,-.22);
  }
  add('box',ink,.0215,lastLine,paperFace(lastLine),.0012,.007,.002,-.22);
  rod(add,zinc,[-.126,.107,.076],[-.160,.109,.058],.008);
  rod(add,zinc,[-.160,.109,.058],[-.166,.116,.022],.008);
  add('bevel',trim,-.165,.117,.018,.017,.010,.023);
  for (const x of [-.083,.083]) add('box',brass,x,.030,-.116,.022,.020,.008);
}

function canvasRoll(add:PropBuild) {
  const cloth=0xaa9a70,cut=0xb9a983,belt=0x615745;
  add('barrel',cloth,0,.077,0,.148,.300,.148,0,0,quarter);
  for (const side of [-1,1]) {
    add('barrel',cut,side*.149,.077,0,.141,.009,.141,0,0,quarter);
    for (const [i,d] of [.126,.104,.081,.055].entries()) {
      add('sleeve',i%2?cut:0x95865f,side*(.155+i*.0008),.077-i*.0015,.001*i,d,.0035,d,0,0,quarter);
    }
    const x=side*.071;
    add('sleeve',belt,x,.077,0,.154,.023,.154,0,0,quarter);
    add('bevel',iron,x,.154,-.007,.028,.008,.026,0,.10);
    add('box',brass,x,.159,-.009,.018,.004,.004,0,.10);
  }
  add('bevel',cut,0,.025,-.066,.289,.008,.046,-.39);
  for (let i=0;i<10;i++) {
    const x=-.128+i*.028,z=-.089-Math.sin(i*2.3)*.006;
    rod(add,cut,[x,.020,-.081],[x+.004,.013,z-.010],.0022);
  }
}

function rationStock(add:PropBuild) {
  const kraft=0xa38a61,fold=0x816d4e;
  add('packet',kraft,0,.0675,0,.147,.126,.079);
  add('bevel',fold,.002,.007,0,.139,.014,.073);
  add('bevel',fold,0,.1285,0,.103,.013,.029,0,-.09);
  for (const x of [-.040,-.027,-.014,0,.014,.028,.041]) add('box',paper,x,.1355,-.004,.006,.0016,.005,0,-.09);
  add('bevel',paper,.003,.068,-.041,.081,.051,.004,0,0,-.10);
  add('box',ink,.003,.074,-.044,.052,.009,.002,0,0,-.10);
  for (const y of [.057,.062]) add('box',ink,.006,y,-.043,.046,.0028,.0018,0,0,-.10);
  add('box',0x927457,-.063,.071,-.021,.011,.055,.002,0,.26,.13);
}

function compressedRation(add:PropBuild) {
  const wrap=0x657769,edge=0x455950,foil=0x82978a;
  add('bevel',wrap,0,.023,.002,.145,.046,.096);
  add('bevel',foil,0,.041,.014,.130,.012,.063);
  for (const x of [-.071,.071]) {
    add('bevel',edge,x,.014,0,.028,.027,.097);
    for (const z of [-.037,-.024,-.011,.003,.017,.031]) add('box',foil,x,.027,z,.020,.003,.003);
  }
  add('bevel',0xbaa470,0,.048,0,.083,.004,.056,0,.05);
  add('box',edge,0,.051,-.015,.059,.0015,.007,0,.05);
  for (const z of [-.002,.007,.015]) add('box',ink,.002,.051,z,.047,.0015,.002,0,.05);
  topStroke(add,0x9ba99b,.046,[[.041,.036],[.060,.028],[.065,.020]],.0018);
}

export const lifeProps:Record<string,(add:PropBuild)=>void>={
  life01:enamelMug,life06:lunchBox,life03:deskLamp,life08:sugarJar,life11:alarmClock,life33:eyeglasses,
  life04:biscuitTin,sewHead:sewingMachine,typewriter,mat_canvas:canvasRoll,loot_ration_stock:rationStock,
  hideout_ration:compressedRation,
};

export const lifeViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  life01:[29,34],life06:[37,26],life03:[19,52],life08:[21,22],life11:[16,17],life33:[27,15],
  life04:[37,20],sewHead:[19,323],typewriter:[33,23],mat_canvas:[29,62],
  loot_bottled_water:[12,25],loot_ration_stock:[15,20],hideout_ration:[55,158],
};
