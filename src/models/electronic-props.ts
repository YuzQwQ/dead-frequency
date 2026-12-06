import type { PropBuild } from '../props.ts';
import { propRod as rod } from './prop-geometry.ts';

const halfTurn=Math.PI/2;
const black=0x29312f;
const socket=0x222b2b;
const metal=0x8a958e;
const zinc=0xaeb2a2;
const paper=0xbdb08a;
const copper=0xa6734c;
const amber=0xc18c4e;
const green=0x8fb59a;

function frontSocket(add:PropBuild,x:number,y:number,z:number,size:number,rim=metal) {
  add('barrel',rim,x,y,z,size,.005,size,halfTurn);
  add('barrel',socket,x,y,z-.0028,size*.58,.002,size*.58,halfTurn);
}

function handle(add:PropBuild,color:number,x:number,y:number,z:number,width:number,height:number) {
  for (const side of [-1,1]) add('bevel',color,x+side*width*.42,y+height*.44,z,.014,height,.017,0,0,side*.12);
  add('bevel',color,x,y+height*.90,z,width,.012,.018);
}

function topTrace(add:PropBuild,color:number,points:[number,number][],y:number,width:number) {
  for (let i=1;i<points.length;i++) {
    const [x,z]=points[i-1],[tx,tz]=points[i];
    add('box',color,(x+tx)/2,y,(z+tz)/2,width,.0012,Math.hypot(tx-x,tz-z)+width*.55,0,Math.atan2(tx-x,tz-z));
  }
}

function relay(add:PropBuild) {
  const frame=0x647b70,bakelite=0x413c33,steel=0x7e8f84;
  add('bevel',bakelite,0,.009,0,.081,.016,.062);
  add('box',frame,0,.018,0,.076,.006,.055);
  for (const x of [-.031,.031]) {
    add('bevel',frame,x,.036,.013,.012,.034,.027);
    add('box',steel,x,.057,.010,.012,.010,.032);
    add('barrel',zinc,x,.062,-.001,.010,.003,.010);
  }
  add('barrel',copper,0,.037,-.003,.033,.047,.033,0,0,halfTurn);
  for (const x of [-.014,-.007,0,.007,.014])
    add('barrel',0xb48055,x,.037,-.003,.034,.003,.034,0,0,halfTurn);
  for (const x of [-.024,.024]) add('barrel',bakelite,x,.037,-.003,.041,.008,.041,0,0,halfTurn);
  add('box',steel,0,.062,.010,.065,.006,.012);
  add('box',zinc,.006,.066,-.015,.034,.004,.039,0,.11,.07);
  for (const x of [-.017,.016]) {
    add('box',metal,x,.014,-.031,.006,.005,.022);
    add('box',amber,x,.018,-.026,.010,.004,.012);
    add('box',steel,x,.004,.020,.004,.008,.005);
  }
  add('box',paper,.015,.0145,-.034,.023,.008,.001);
}

function radio(add:PropBuild) {
  const caseColor=0x62584a,face=0xaf9b75,grille=0x4a4539;
  add('bevel',caseColor,0,.052,.003,.253,.096,.126);
  add('bevel',0x827057,0,.054,-.057,.246,.089,.019);
  add('bevel',face,-.024,.053,-.067,.193,.074,.008);
  add('bevel',black,.032,.052,-.071,.076,.060,.006);
  for (const y of [.030,.041,.052,.063,.074]) add('box',grille,.032,y,-.075,.067,.005,.003);
  add('box',grille,-.066,.064,-.071,.086,.033,.006);
  add('box',0xbeac80,-.066,.064,-.075,.076,.024,.003);
  for (let i=0;i<7;i++) add('box',0x665b4c,-.096+i*.010,.061,-.077,.002,.010,.001);
  add('box',0xa6563d,-.064,.064,-.078,.003,.018,.001);
  add('box',0x836c54,-.072,.039,-.072,.063,.006,.001);
  for (const [y,diameter] of [[.067,.026],[.035,.020]]) {
    add('barrel',grille,.101,y,-.063,diameter,.018,diameter,halfTurn);
    add('box',zinc,.101,y+.002,-.073,.003,.008,.001);
  }
  handle(add,grille,-.044,.097,.016,.088,.024);
  add('barrel',metal,.093,.098,.029,.018,.018,.018);
  rod(add,metal,[.093,.106,.029],[.135,.172,.034],.008);
  rod(add,zinc,[.135,.172,.034],[.166,.226,.037],.0045);
  for (const x of [-.085,.085]) add('box',grille,x,.005,.014,.028,.009,.067);
}

function calculator(add:PropBuild) {
  const caseColor=0xa3987c,key=0x4b5147,dark=0x373e38,film=0x75836b,ink=0x384e44;
  add('bevel',0x55584b,0,.013,0,.131,.025,.188);
  add('bevel',caseColor,0,.026,-.001,.132,.017,.185);
  add('bevel',dark,0,.036,-.058,.103,.007,.050);
  add('box',film,0,.040,-.058,.085,.0025,.035);
  for (const x of [.021,.034]) add('box',ink,x,.042,-.058,.003,.0015,.020);
  for (const z of [-.068,-.048]) add('box',ink,.0275,.042,z,.014,.0015,.003);
  add('box',0x6b5548,-.029,.0355,-.022,.043,.002,.008);
  for (const x of [-.043,-.030,-.017]) add('box',0x99816a,x,.037,-.022,.001,.001,.007);
  for (let row=0;row<4;row++) for (let col=0;col<3;col++) {
    const x=-.043+col*.027,z=-.003+row*.023;
    add('bevel',key,x,.037,z,.021,.009,.017);
    add('box',zinc,x,.042,z,.007,.001,.002);
  }
  add('bevel',amber,.044,.038,.046,.018,.011,.047);
  add('box',dark,.044,.044,.046,.010,.001,.0025);
  add('box',dark,.044,.045,.046,.0025,.001,.010);
  add('bevel',key,.044,.038,.005,.018,.011,.020);
}

function walkman(add:PropBuild) {
  const shell=0x778286,door=0xa8aaa1,dark=0x364447;
  add('bevel',dark,0,.015,0,.083,.028,.122);
  add('bevel',shell,0,.030,0,.082,.020,.120);
  add('bevel',door,-.006,.040,.004,.061,.007,.101);
  add('bevel',dark,-.006,.044,-.013,.054,.006,.038);
  add('box',0x665f53,-.006,.0485,-.012,.046,.002,.023);
  for (const x of [-.020,.008]) {
    add('barrel',paper,x,.050,-.012,.017,.002,.017);
    add('barrel',black,x,.0515,-.012,.008,.0015,.008);
    add('box',zinc,x,.0525,-.012,.002,.001,.009,0,.38);
  }
  add('box',0x9e5145,-.006,.0445,.023,.059,.002,.009);
  add('box',0x595c58,-.013,.0445,.038,.036,.0015,.003);
  for (const [i,color] of [dark,metal,metal,0xa2594c].entries())
    add('bevel',color,.037,.032,-.034+i*.020,.015,.013,.016);
  add('barrel',black,.018,.021,.061,.012,.009,.012,halfTurn);
  add('barrel',zinc,.018,.021,.065,.009,.003,.009,halfTurn);
  add('barrel',black,.018,.021,.067,.004,.002,.004,halfTurn);
  add('box',dark,-.018,.023,.059,.024,.014,.005);
}

function circuitBoard(add:PropBuild) {
  const mask=0x4d6d56,edge=0x637964,trace=0xb09d59,chip=0x303b35;
  add('bevel',mask,-.010,.005,0,.151,.010,.107);
  add('bevel',mask,.075,.005,-.024,.034,.010,.057);
  for (const [x,z] of [[-.074,-.039],[-.074,.039],[.074,-.039]]) {
    add('barrel',edge,x,.0104,z,.013,.002,.013);
    add('barrel',black,x,.0117,z,.006,.002,.006);
  }
  for (let i=0;i<9;i++) {
    const x=-.064+i*.013;
    add('box',trace,x,.010,.049,.009,.002,.019);
    topTrace(add,trace,[[x,.042],[x,.033],[x+.007,.026],[x+.007,.019]],.0105,.0021);
  }
  for (const [x,z,w,d,count] of [[-.030,-.007,.047,.032,6],[.038,.005,.034,.023,4]]) {
    add('bevel',chip,x,.015,z,w,.010,d);
    add('box',metal,x-w*.16,.0205,z,w*.30,.001,d*.12);
    for (let i=0;i<count;i++) for (const side of [-1,1]) {
      const pin=x-w*.39+i*w*.78/(count-1);
      add('box',zinc,pin,.0115,z+side*(d*.5+.0024),.003,.003,.008);
    }
  }
  for (const [x,z,h,d] of [[.022,-.030,.018,.016],[.043,-.033,.023,.016],[.063,-.033,.014,.013]]) {
    add('barrel',0x536b68,x,.010+h/2,z,d,h,d);
    add('barrel',zinc,x,.010+h,z,d*.83,.003,d*.83);
  }
  for (const [x,z] of [[-.056,-.036],[-.035,-.036],[-.014,-.035],[-.057,.018],[.065,.023]])
    add('box',0xb59768,x,.012,z,.011,.005,.004);
  add('bevel',black,.081,.015,-.020,.021,.017,.027);
  for (const z of [-.026,-.018,-.010]) add('box',trace,.093,.016,z,.005,.003,.004);
}

function handheldGame(add:PropBuild) {
  const caseColor=0xa59e85,red=0x8c554e,dark=0x3b4140;
  add('bevel',red,0,.013,0,.096,.026,.161);
  add('bevel',caseColor,0,.027,-.001,.096,.017,.159);
  add('bevel',dark,0,.037,-.038,.081,.008,.064);
  add('box',0x8e9c70,0,.042,-.039,.061,.002,.043);
  // Pixel boat above three lines of the game's rising water.
  add('box',0x495c43,-.006,.044,-.044,.027,.0015,.005);
  add('box',0x495c43,-.009,.044,-.052,.012,.0015,.013);
  add('box',0x495c43,.004,.044,-.039,.012,.0015,.004);
  for (const [x,z,w] of [[-.006,-.031,.026],[.015,-.027,.022],[-.010,-.022,.022]])
    add('box',0x526a49,x,.044,z,w,.0015,.002);
  add('barrel',0xa75c51,.032,.041,-.065,.004,.0015,.004);
  add('bevel',dark,-.023,.039,.023,.031,.011,.009);
  add('bevel',dark,-.023,.0396,.023,.009,.011,.031);
  for (const [x,z] of [[.018,.033],[.035,.020]]) add('barrel',red,x,.040,z,.016,.013,.016);
  for (const x of [-.010,.006]) add('box',0x74776d,x,.036,.054,.011,.005,.004,0,-.28);
  for (const z of [.050,.057,.064]) add('box',0x666961,.027,.0355,z,.026,.0015,.0026);
}

function vcr(add:PropBuild) {
  const shell=0x525c61,trim=0x383f42,lens=0x364c4b;
  add('bevel',shell,0,.063,.006,.222,.108,.166);
  add('bevel',trim,0,.060,-.071,.220,.104,.030);
  add('bevel',0x697372,-.019,.111,.011,.184,.024,.149);
  add('barrel',black,-.049,.061,-.091,.079,.038,.079,halfTurn);
  add('barrel',metal,-.049,.061,-.109,.081,.009,.081,halfTurn);
  add('barrel',black,-.049,.061,-.115,.069,.006,.069,halfTurn);
  add('barrel',lens,-.049,.061,-.119,.055,.004,.055,halfTurn);
  add('box',0x75998d,-.062,.073,-.122,.013,.004,.0015,0,0,-.26);
  add('bevel',0x495559,.109,.060,.007,.019,.083,.128);
  add('box',black,.119,.080,.010,.002,.004,.100);
  add('box',paper,.120,.062,.018,.002,.026,.048,0,.09,0);
  for (const z of [.003,.017,.031]) add('box',0x837253,.122,.064,z,.002,.009,.003,0,.09,0);
  add('bevel',black,.028,.129,.021,.055,.019,.066);
  add('bevel',0x626a69,.028,.139,.041,.044,.018,.067);
  add('box',black,.028,.140,.075,.032,.009,.003);
  add('bevel',0x9c4c42,.081,.084,-.083,.019,.014,.013);
  frontSocket(add,.079,.051,-.088,.019,zinc);
  add('box',black,.064,.027,-.086,.044,.009,.004);
  for (const x of [-.064,.064]) add('box',black,x,.006,-.001,.031,.012,.087);
}

function datalogger(add:PropBuild) {
  const frame=0x6a7978,face=0x464e4e,trim=0x313838;
  add('bevel',frame,0,.087,0,.304,.162,.202);
  add('bevel',trim,0,.089,-.092,.300,.157,.032);
  add('bevel',face,-.020,.091,-.110,.242,.130,.010);
  add('box',0x999d88,-.055,.137,-.116,.152,.012,.0025);
  for (let i=0;i<4;i++) {
    const x=-.107+i*.035;
    add('box',face,x,.137,-.118,.017,.004,.002);
    for (const y of [.111,.079,.047]) frontSocket(add,x,y,-.119,.018);
  }
  add('box',trim,.060,.119,-.118,.060,.038,.004);
  add('box',0x516e60,.060,.121,-.121,.048,.024,.002);
  for (let i=0;i<4;i++) add('box',green,.045+i*.011,.121,-.1225,.004,.009,.0015);
  add('bevel',black,.059,.075,-.118,.064,.020,.008);
  add('box',zinc,.060,.075,-.123,.046,.003,.002);
  add('barrel',amber,.084,.046,-.119,.016,.009,.016,halfTurn);
  add('barrel',green,.052,.046,-.120,.009,.006,.009,halfTurn);
  for (const x of [-.124,.124]) add('bevel',black,x,.008,0,.028,.016,.143);
  handle(add,trim,0,.164,.012,.115,.024);
  for (const z of [-.050,-.036,-.022,-.008,.006,.020,.034,.048]) add('box',face,.050,.169,z,.100,.003,.004);
  add('box',paper,-.098,.1685,.007,.045,.003,.061,0,-.12);
  for (const z of [-.006,.006,.019]) add('box',0x827657,-.097,.1705,z,.030,.001,.003,0,-.12);
}

function directorReceiver(add:PropBuild) {
  const olive=0x626b53,trim=0x353d36,panel=0x78816a;
  add('bevel',olive,0,.074,.004,.269,.134,.157);
  add('bevel',panel,0,.074,-.071,.255,.110,.023);
  for (const x of [-.122,.122]) {
    add('bevel',trim,x,.073,-.035,.025,.133,.096);
    handle(add,trim,x,.116,-.075,.027,.022);
  }
  add('bevel',black,-.035,.096,-.086,.135,.043,.007);
  add('box',0x5d8174,-.035,.096,-.090,.121,.030,.0025);
  for (let i=0;i<11;i++) add('box',green,-.085+i*.010,.092,-.092,.002,.010,.001);
  add('box',amber,-.025,.097,-.093,.003,.021,.001);
  add('barrel',trim,.080,.079,-.086,.048,.021,.048,halfTurn);
  add('barrel',metal,.080,.079,-.099,.030,.006,.030,halfTurn);
  add('box',black,.080,.086,-.103,.003,.012,.0015);
  for (const x of [-.087,-.061,-.034,-.008]) frontSocket(add,x,.048,-.087,.014);
  add('bevel',0x53605c,.012,.151,.018,.094,.030,.091);
  add('box',0x9b683b,.012,.168,.018,.026,.004,.089);
  add('box',paper,.019,.169,.024,.040,.003,.017,0,-.31);
  rod(add,trim,[.056,.152,-.007],[.097,.152,-.027],.009);
  rod(add,trim,[.097,.152,-.027],[.134,.115,-.046],.009);
  rod(add,trim,[.134,.115,-.046],[.099,.050,-.052],.009);
  rod(add,metal,[-.101,.132,.061],[-.138,.156,.064],.010);
  rod(add,zinc,[-.138,.156,.064],[-.203,.160,.066],.0055);
  for (const x of [-.089,.089]) add('bevel',trim,x,.008,0,.030,.016,.091);
}

function signalAnalyzer(add:PropBuild) {
  const cabinet=0x6e7460,face=0x8c8e76,rail=0x525c50,screen=0x2c4841;
  add('bevel',cabinet,0,.204,0,.408,.389,.193);
  add('bevel',rail,0,.206,-.094,.392,.368,.031);
  for (const [y,h] of [[.289,.157],[.164,.080],[.077,.072]])
    add('bevel',face,0,y,-.110,.358,h,.020);
  for (const side of [-1,1]) {
    const x=side*.173;
    add('bevel',rail,x,.209,-.124,.018,.320,.012);
    add('bevel',zinc,x,.366,-.130,.022,.015,.020);
    add('bevel',zinc,x,.264,-.130,.022,.015,.020);
    add('box',metal,x,.316,-.146,.017,.110,.018);
  }
  add('bevel',black,-.033,.292,-.128,.193,.129,.027);
  add('bevel',screen,-.033,.292,-.142,.164,.105,.010);
  for (const x of [-.087,-.059,-.031,-.003,.025]) add('box',0x456455,x,.292,-.148,.0018,.087,.001);
  for (const y of [.261,.281,.301,.321]) add('box',0x456455,-.033,y,-.148,.144,.0018,.001);
  const spectrum=[.268,.276,.272,.298,.273,.281,.325,.282,.288,.277,.300,.273,.280,.267];
  for (let i=1;i<spectrum.length;i++)
    rod(add,0x9bc29d,[-.104+(i-1)*.011,spectrum[i-1],-.150],[-.104+i*.011,spectrum[i],-.150],.0034);
  for (const [x,y,size] of [[.111,.319,.034],[.111,.272,.024],[-.142,.163,.025],[-.084,.163,.028]]) {
    add('barrel',rail,x,y,-.125,size,.021,size,halfTurn);
    add('box',zinc,x,y+.003,-.136,.003,.010,.001);
  }
  for (const x of [-.041,-.007,.027,.061]) frontSocket(add,x,.157,-.122,.017);
  for (const y of [.062,.074,.086,.098]) add('box',rail,-.086,y,-.122,.127,.004,.005);
  add('box',paper,.105,.091,-.122,.072,.031,.004,0,0,-.05);
  for (const x of [.086,.101,.118]) add('box',0x776752,x,.091,-.125,.008,.013,.002,0,0,-.05);
  add('barrel',0xbc6549,.119,.158,-.125,.014,.005,.014,halfTurn);
  add('barrel',green,.147,.157,-.125,.009,.005,.009,halfTurn);
  for (const z of [-.056,-.039,-.022,-.005,.012,.029,.046,.063]) add('box',rail,.076,.399,z,.185,.004,.006);
  add('bevel',rail,0,.204,.093,.300,.247,.018);
  for (const y of [.102,.122,.142,.162,.182]) add('box',black,0,y,.104,.256,.007,.005);
  add('box',paper,-.045,.267,.104,.153,.045,.005,0,0,-.04);
  for (const x of [-.092,-.065,-.037,-.009,.015]) add('box',0xa15843,x,.267,.108,.014,.018,.002,0,0,-.16);
  for (const x of [-.125,.125]) add('bevel',rail,x,.008,0,.041,.016,.129);
}

function motor(add:PropBuild) {
  const iron=0x57716d,fin=0x607a73,flange=0x71847b,base=0x465955;
  add('barrel',iron,0,.088,0,.133,.165,.133,halfTurn);
  for (let i=0;i<8;i++) {
    const angle=(i+.5)*Math.PI/4;
    add('bevel',fin,.066*Math.sin(angle),.088+.066*Math.cos(angle),.001,.015,.022,.145,0,0,-angle);
  }
  for (const z of [-.085,.087]) {
    add('barrel',flange,0,.088,z,.148,.023,.148,halfTurn);
    for (const x of [-.048,.048]) for (const y of [.041,.135])
      add('barrel',zinc,x,y,z*1.17,.013,.010,.013,halfTurn);
  }
  add('barrel',base,0,.088,-.100,.123,.015,.123,halfTurn);
  for (const x of [-.030,-.015,0,.015,.030]) add('box',black,x,.088,-.110,.005,.047,.003);
  add('barrel',base,0,.088,.104,.066,.019,.066,halfTurn);
  add('barrel',metal,0,.088,.134,.025,.056,.025,halfTurn);
  add('box',base,0,.096,.148,.007,.008,.022);
  for (const x of [-.061,.061]) {
    add('bevel',base,x,.013,0,.048,.026,.157);
    for (const z of [-.061,.061]) add('barrel',zinc,x,.028,z,.012,.005,.012);
  }
  add('bevel',base,.042,.161,-.031,.075,.025,.072);
  add('bevel',flange,.043,.178,-.031,.076,.013,.072);
  add('box',paper,.044,.185,-.031,.040,.002,.038);
  for (const z of [-.041,-.030,-.018]) add('box',base,.042,.187,z,.025,.001,.003);
  add('barrel',black,.085,.166,-.031,.017,.024,.017,0,0,halfTurn);
}

export const electronicProps:Record<string,(add:PropBuild)=>void>={
  director_receiver:directorReceiver,relay,elec01:radio,elec02:walkman,elec03:calculator,board:circuitBoard,
  elec05:handheldGame,vcr,datalogger,signalAnalyzer,mat_motor:motor,
};

export const electronicViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  director_receiver:[24,23],relay:[28,29],elec01:[19,22],elec02:[62,19],elec03:[62,164],board:[63,24],
  elec05:[57,162],vcr:[22,49],datalogger:[22,22],signalAnalyzer:[16,25],mat_motor:[28,139],
  loot_ceramic_fuse:[37,42],loot_aa_battery_pair:[48,21],
};
