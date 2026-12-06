import type { PropBuild } from '../props.ts';
import { propRod as rod } from './prop-geometry.ts';
import { numberStamp as stamp, topStroke as stroke } from './prop-markings.ts';

const quarter=Math.PI/2;
const ink=0x514f43;
const faint=0x8e866d;
const paper=0xc9bea1;
const ivory=0xd5cbb0;
const red=0x9c5448;
const metal=0xa0a59b;

function tape(add:PropBuild) {
  const caseColor=0x515754,trim=0x333d39,spool=0xb8ae8d;
  add('bevel',trim,0,.006,0,.102,.012,.070);
  add('bevel',caseColor,0,.013,0,.102,.009,.070);
  add('bevel',0x2d3731,0,.0185,-.001,.077,.005,.032);
  add('box',0x6a5645,0,.0212,.003,.056,.002,.007);
  for (const x of [-.021,.021]) {
    add('sleeve',spool,x,.022,-.001,.023,.006,.023);
    add('barrel',trim,x,.020,-.001,.014,.003,.014);
    add('box',spool,x,.022,-.001,.004,.003,.014,0,.38);
  }
  add('box',paper,0,.018,-.026,.080,.002,.011);
  add('box',red,-.027,.0195,-.026,.019,.001,.008);
  stroke(add,ink,.020,[[.002,-.026],[.013,-.027],[.029,-.026],[.035,-.028]],.0016);
  add('bevel',trim,0,.012,.029,.059,.014,.018);
  add('box',metal,0,.011,.038,.030,.004,.004);
  for (const x of [-.044,.044]) for (const z of [-.026,.026])
    add('barrel',0x888b7b,x,.018,z,.004,.002,.004);
}

function dossier(add:PropBuild) {
  const kraft=0xa3885f,inner=0x8a724e,flap=0xb69d70,seal=0x954d3f;
  add('bevel',inner,0,.008,0,.200,.016,.270);
  add('bevel',kraft,0,.017,0,.200,.010,.270);
  add('bevel',flap,0,.024,-.073,.193,.005,.113);
  add('box',0x93794f,0,.027,-.018,.185,.001,.004);
  add('box',0x855e4a,-.053,.025,.003,.023,.004,.266,0,-.045);
  add('box',red,-.052,.028,.026,.023,.002,.110,0,-.045);
  add('barrel',seal,-.050,.030,-.014,.031,.007,.031);
  add('sleeve',0xa96050,-.050,.0335,-.014,.024,.002,.024);
  add('box',paper,.033,.024,.010,.084,.004,.077,0,.075,0);
  stamp(add,ink,.009,.027,-.015,.031,'07');
  stroke(add,faint,.027,[[.002,.026],[.064,.022]],.0024);
  add('box',inner,0,.019,.126,.184,.009,.017);
  for (const z of [.090,.104,.118]) stroke(add,0x9b7a56,.023,[[.002,z],[.073,z]],.0024);
  add('box',0x8e5f49,.080,.020,-.132,.026,.006,.007);
}

function dutyRecord(add:PropBuild) {
  const cloth=0x62777a,spine=0x486368;
  add('bevel',spine,0,.005,0,.129,.010,.190);
  add('bevel',cloth,.001,.011,-.002,.133,.009,.193);
  add('bevel',paper,.008,.017,.002,.113,.009,.174);
  add('box',ivory,.007,.022,.001,.111,.003,.172);
  add('box',spine,-.056,.020,.008,.011,.015,.174);
  for (const z of [-.054,.051]) add('sleeve',metal,-.055,.029,z,.016,.009,.016,0,0,quarter);
  add('box',0x688282,.009,.024,-.070,.091,.001,.015);
  for (const x of [-.024,.009,.038]) add('box',faint,x,.024,-.013,.0016,.001,.086);
  for (const z of [-.052,-.036,-.021,-.006,.009,.024]) add('box',faint,.010,.024,z,.092,.001,.0016);
  for (const [x,z,w] of [[-.030,-.042,.024],[.012,-.029,.018],[-.033,-.014,.017],[.021,.001,.022],[-.010,.015,.029]])
    stroke(add,ink,.025,[[x,z],[x+w*.45,z+.0015],[x+w,z-.001]],.0018);
  add('box',0xbca164,.012,.024,.054,.086,.002,.031);
  stroke(add,ink,.026,[[-.019,.052],[.005,.050],[.037,.052]],.002);
  stroke(add,ink,.026,[[-.019,.061],[.001,.062],[.022,.059]],.0018);
  add('box',0x8b5e49,.051,.010,.085,.018,.003,.018,0,-.12,0);
}

function newspaper(add:PropBuild) {
  const stock=0xbab298,fold=0xa59d83;
  add('bevel',fold,-.010,.005,.009,.229,.010,.180,0,-.04,0);
  add('bevel',paper,.004,.011,.003,.237,.007,.189,0,.02,0);
  add('bevel',stock,0,.015,0,.234,.005,.187);
  add('box',0x7c7765,0,.018,-.067,.204,.002,.031);
  for (const [x,w] of [[-.071,.045],[-.015,.054],[.059,.065]])
    add('box',0xc4b79a,x,.020,-.068,w,.001,.009);
  add('box',ink,0,.018,-.043,.203,.001,.0027);
  add('box',0x98927d,-.060,.018,-.002,.076,.002,.063);
  add('box',0x777567,-.060,.020,.010,.058,.001,.023);
  for (const x of [-.080,-.059,-.039]) add('box',0xbbb298,x,.021,.011,.010,.001,.014);
  add('wedge',0x807b68,-.060,.020,-.008,.067,.003,.031,0,Math.PI);
  for (const [x,start,count] of [[-.060,.039,3],[.011,-.029,10],[.073,-.029,10]]) {
    for (let i=0;i<count;i++) add('box',faint,x-(i%3===2?.006:0),.018,start+i*.009,i%3===2?.037:.050,.001,.0024);
  }
  add('box',paper,.090,.022,.076,.042,.003,.026,.18,0,-.11);
  add('box',fold,-.002,.018,.027,.220,.001,.0016,0,.02);
  add('box',0x736b59,.060,.019,-.090,.049,.001,.003);
}

function filmStrip(add:PropBuild) {
  const base=0x504842,frame=0x85684d,film=0x6f5747;
  add('bevel',0xa68f68,.015,.003,.035,.086,.006,.115,0,-.32);
  add('bevel',paper,.015,.007,.035,.079,.006,.105,0,-.32);
  add('negative',base,-.015,.012,-.017,.052,.022,.186);
  for (const [i,z] of [-.087,-.052,-.017,.018].entries()) {
    add('box',i%2===0 ? frame : film,-.015,.0141,z,.033,.0015,.030);
    add('box',0x54463b,-.020,.0152,z+.005,.015,.001,.016);
    add('box',0x90745a,-.007,.0153,z-.006,.011,.001,.009);
  }
  add('box',0x7f6544,.039,.010,.048,.022,.002,.004,0,-.32);
  add('box',0x7f6544,.040,.010,.058,.018,.002,.003,0,-.32);
}

function tideLog(add:PropBuild) {
  const cloth=0x617a77,margin=0x9e9878,chart=0x607d7a;
  add('bevel',0x4a6666,-.055,.007,.001,.151,.014,.208,0,-.045,.02);
  add('bevel',cloth,.061,.008,-.001,.148,.014,.208,0,.055,-.023);
  add('bevel',paper,-.060,.017,.002,.137,.013,.194,0,-.03,.04);
  add('bevel',paper,.065,.018,.004,.130,.013,.193,0,.033,-.034);
  add('box',ivory,-.058,.024,0,.131,.003,.186,0,-.03,.036);
  add('box',ivory,.064,.024,.005,.121,.004,.186,0,.027,-.032);
  add('box',0x788275,.003,.025,0,.007,.004,.184);
  add('box',0x829993,-.060,.027,-.073,.099,.002,.012);
  for (const z of [-.051,-.038,-.025,-.012,.001,.014,.027,.040,.053,.066])
    add('box',margin,-.058,.027,z,.100,.001,.0015);
  for (const z of [-.035,-.012,.011,.034,.057]) add('box',margin,.062,.028,z,.090,.001,.0015);
  for (const x of [.025,.045,.065,.085,.105]) add('box',margin,x,.028,.012,.0015,.001,.093);
  stroke(add,chart,.029,[[.022,.051],[.035,.041],[.049,.045],[.065,.029],[.079,.036],[.092,.015],[.108,.025]],.003);
  stroke(add,red,.030,[[.021,.019],[.046,.028],[.060,.013],[.077,.018],[.096,-.002],[.111,.008]],.0024);
  add('box',0xd4c5a3,.084,.026,-.081,.048,.003,.073,0,-.15,-.09);
  add('box',0xe2d3b1,.090,.030,-.113,.049,.003,.019,-.45,-.15,-.10);
  stroke(add,chart,.030,[[.072,-.072],[.087,-.065],[.101,-.077]],.002);
  add('box',0x8a5e4a,-.023,.011,.107,.008,.003,.031,0,-.10);
}

function surveyReport(add:PropBuild) {
  const folder=0x546a70,binding=0x414e55,graph=0x8b967d;
  add('bevel',binding,0,.005,0,.181,.010,.240);
  add('bevel',paper,.002,.015,.002,.174,.016,.229);
  add('bevel',folder,0,.026,0,.180,.010,.239);
  add('box',binding,-.079,.027,0,.018,.010,.235);
  for (const z of [-.063,.040]) add('sleeve',metal,-.078,.031,z,.018,.011,.018,0,0,quarter);
  add('box',0xbfb59a,.007,.032,-.009,.132,.003,.142);
  add('box',0x718879,.007,.034,-.059,.108,.002,.016);
  for (const z of [-.035,-.018,-.001,.016,.033,.050]) add('box',graph,.010,.034,z,.099,.001,.0013);
  for (const x of [-.035,-.018,-.001,.016,.033,.050]) add('box',graph,x,.034,.008,.0013,.001,.087);
  stroke(add,0x5e776b,.035,[[-.034,-.012],[-.020,-.023],[.010,-.020],[.030,-.002],[.050,.012],[.037,.035],[.011,.041],[-.008,.030],[-.030,.022],[-.034,-.012]],.0023);
  stroke(add,red,.036,[[-.022,.027],[-.006,.012],[.010,.013],[.031,-.009],[.043,-.017]],.003);
  add('box',0x3c403c,.060,.016,.090,.095,.006,.082,0,-.12,0);
  add('box',0x302f2e,.075,.020,.104,.062,.002,.040,0,-.12,0);
  add('bevel',red,.046,.031,.086,.051,.006,.013,0,-.07,0);
}

function preLockLog(add:PropBuild) {
  const cloth=0x735953,edge=0x5d4944,chart=0x606f63;
  add('bevel',edge,-.035,.006,0,.154,.012,.221,0,.045,0);
  add('bevel',paper,-.034,.017,.003,.147,.014,.208,0,.045,0);
  add('bevel',cloth,-.035,.028,0,.155,.012,.221,0,.045,0);
  add('box',0x574540,-.104,.026,0,.018,.025,.217,0,.045,0);
  add('box',paper,-.055,.035,-.061,.075,.003,.039,0,.045,0);
  stroke(add,ink,.037,[[-.082,-.063],[-.052,-.064],[-.028,-.061]],.0022);
  stroke(add,ink,.037,[[-.082,-.053],[-.059,-.053],[-.043,-.055]],.0022);
  add('bevel',ivory,.008,.036,.012,.155,.004,.111,0,-.08,0);
  for (const z of [-.025,-.011,.003,.017,.031,.045]) add('box',faint,.010,.039,z,.133,.001,.0015,0,-.08);
  for (const x of [-.048,-.028,-.008,.012,.032,.052,.072]) add('box',faint,x,.039,.010,.0015,.001,.074,0,-.08);
  stroke(add,chart,.040,[[-.057,.021],[-.039,.014],[-.022,.022],[-.004,-.006],[.011,.009],[.026,-.021],[.045,-.010],[.062,-.026]],.0028);
  stroke(add,red,.041,[[-.057,.023],[-.033,.019],[-.019,.017],[-.005,.013],[.011,.009],[.023,.019],[.040,.024],[.063,.021]],.0028);
  add('barrel',ivory,.084,.052,.016,.036,.110,.036,quarter,0,0);
  for (const z of [-.041,.073]) add('sleeve',0xc9b895,.084,.052,z,.035,.006,.035,quarter);
  add('box',red,-.080,.035,.089,.033,.003,.012,0,.05,0);
}

function wireReel(add:PropBuild) {
  const flange=0x6c8080,wire=0x4f5a5b,glint=0x8e9f9b;
  add('barrel',wire,0,.047,0,.121,.077,.121);
  for (let i=0;i<9;i++) add('barrel',i%3===0 ? glint : 0x657270,0,.016+i*.008,0,.124,.003,.124);
  for (const y of [.006,.089]) {
    add('sleeve',flange,0,y,0,.173,.012,.173);
    add('sleeve',metal,0,y+.005,0,.166,.005,.166);
    add('sleeve',metal,0,y+.001,0,.059,.013,.059);
    for (let i=0;i<3;i++) {
      const angle=i*Math.PI*2/3;
      add('bevel',flange,.049*Math.sin(angle),y,.049*Math.cos(angle),.021,.010,.066,0,angle);
      add('barrel',glint,.068*Math.sin(angle),y+.006,.068*Math.cos(angle),.009,.004,.009);
    }
  }
  add('sleeve',0x4d5e5c,0,.047,0,.055,.071,.055);
  add('box',paper,-.024,.098,.045,.084,.004,.029);
  stamp(add,ink,-.058,.101,.040,.0079,'02:10–02:47');
  rod(add,wire,[.047,.031,-.039],[.073,.007,-.058],.0028);
  rod(add,wire,[.073,.007,-.058],[.093,.003,-.049],.0028);
  rod(add,wire,[.093,.003,-.049],[.094,.003,-.029],.0028);
}

function roomKey(add:PropBuild,collection:boolean) {
  const brass=collection ? 0xb89256 : 0xbba875,edge=0x8b794d;
  const tag=collection ? 0x98574f : 0x697b5c;
  if (collection) {
    add('bevel',edge,-.013,.006,.002,.022,.010,.066,0,.16);
    add('box',brass,-.013,.011,.002,.019,.002,.062,0,.16);
    for (const [x,z] of [[-.007,-.028],[-.005,-.018],[-.002,-.006]])
      add('bevel',brass,x,.007,z,.013,.008,.008,0,.16);
    add('sleeve',brass,-.008,.008,.045,.042,.010,.037);
    add('sleeve',metal,.008,.015,.053,.024,.004,.024,.36,0,.21);
    add('bevel',tag,.035,.009,.057,.053,.009,.032,0,-.43);
    add('box',paper,.036,.015,.057,.037,.002,.019,0,-.43);
    stroke(add,red,.017,[[.022,.063],[.030,.062],[.045,.054]],.0026);
  } else {
    add('bevel',edge,-.015,.005,.005,.017,.008,.094,0,.20);
    add('box',brass,-.015,.009,.005,.013,.002,.090,0,.20);
    for (const [x,z,w] of [[-.018,-.039,.006],[-.012,-.028,.012],[-.010,-.017,.009]])
      add('box',brass,x,.006,z,w,.005,.008,0,.20);
    add('bevel',brass,-.008,.007,.049,.025,.009,.022,0,-.16);
    add('sleeve',brass,-.006,.007,.060,.024,.008,.024);
    add('sleeve',metal,.004,.014,.065,.023,.004,.023,.36,0,.21);
    add('bevel',tag,.031,.008,.045,.034,.008,.053,0,-.57);
    add('box',paper,.031,.013,.045,.021,.002,.032,0,-.57);
    stroke(add,ink,.015,[[.024,.039],[.034,.045],[.041,.045]],.0026);
  }
}

export const intelProps:Record<string,(add:PropBuild)=>void>={
  tape,intel:dossier,station_duty_record:dutyRecord,life02:newspaper,art03:filmStrip,intel06:tideLog,
  surveyReport,preLockLog,wireReel,marketStockKey:add=>roomKey(add,false),managerCollectionKey:add=>roomKey(add,true),
};

export const intelViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  tape:[58,162],intel:[58,165],station_duty_record:[61,157],life02:[57,168],art03:[56,150],intel06:[60,164],
  surveyReport:[58,162],preLockLog:[57,169],wireReel:[52,153],marketStockKey:[59,161],managerCollectionKey:[59,161],
};
