import type { PropBuild } from '../props.ts';
import { propRod as rod } from './prop-geometry.ts';

const quarter=Math.PI/2;
const iron=0x475450;
const steel=0x74827d;
const polished=0xaab5ad;
const socket=0x2d3834;
const copper=0x9a6749;
const brass=0xb39762;
const paper=0xb8a782;

function copperCoil(add:PropBuild) {
  const wood=0x786245, edge=0x574835, wrap=0xc0ae82;
  add('barrel',copper,0,.098,0,.151,.094,.151,quarter);
  for (const z of [-.041,-.032,-.024,-.015,.015,.024,.032,.041])
    add('barrel',z>0 ? 0xa47550 : 0xb27a54,0,.098,z,.155,.004,.155,quarter);
  add('sleeve',wrap,0,.098,0,.161,.034,.161,quarter);
  for (const z of [-.055,.055]) {
    add('barrel',edge,0,.098,z,.196,.017,.196,quarter);
    add('barrel',wood,0,.098,z*1.14,.188,.007,.188,quarter);
    add('sleeve',steel,0,.098,z*1.25,.059,.014,.059,quarter);
    add('barrel',socket,0,.098,z*1.20,.049,.006,.049,quarter);
    for (const angle of [0,Math.PI*2/3,Math.PI*4/3])
      add('barrel',brass,.061*Math.sin(angle),.098+.061*Math.cos(angle),z*1.22,.010,.004,.010,quarter);
  }
  // Stamp and overlapping flap sit on the flat top facet of the kraft wrapping.
  add('box',0xb2a076,0,.173,.010,.042,.003,.016);
  add('sleeve',0x9b5247,0,.174,.001,.029,.002,.029);
  add('box',0x9b5247,0,.175,.001,.015,.002,.003,0,-.19);
  add('box',0x9b5247,.005,.1745,.006,.006,.001,.007,0,-.16);
}

function bearing(add:PropBuild) {
  add('sleeve',steel,0,.018,0,.167,.036,.167);
  add('sleeve',polished,0,.036,0,.166,.005,.166);
  add('sleeve',iron,0,.004,0,.159,.008,.159);
  add('sleeve',polished,0,.015,0,.098,.030,.098);
  add('sleeve',steel,0,.030,0,.099,.004,.099);
  const cage=0x9a8560;
  for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4+Math.PI/8;
    const x=Math.cos(angle),z=Math.sin(angle);
    add('bevel',polished,x*.058,.022,z*.058,.023,.023,.023,0,angle,.25);
    const separator=angle+Math.PI/8;
    add('box',cage,.058*Math.cos(separator),.012,.058*Math.sin(separator),.020,.007,.010,0,-separator,0);
  }
}

function pressureGauge(add:PropBuild) {
  const dial=0xd2c8a7, gauge=0x71827f, oxidizedBrass=0x8c7753;
  add('barrel',gauge,0,.094,.006,.149,.044,.149,quarter);
  add('barrel',iron,0,.094,.029,.132,.010,.132,quarter);
  add('barrel',dial,0,.094,-.016,.128,.010,.128,quarter);
  add('sleeve',steel,0,.094,-.024,.151,.016,.151,quarter);
  add('sleeve',polished,0,.094,-.033,.145,.006,.145,quarter);
  add('barrel',oxidizedBrass,0,.012,.004,.018,.024,.018);
  add('hex',brass,0,.028,.004,.036,.016,.036);
  add('barrel',copper,0,.038,.004,.025,.018,.025);
  for (const y of [.007,.011,.015,.019]) add('barrel',brass,0,y,.004,.020,.002,.020);
  for (let i=0;i<13;i++) {
    const a=(-126+i*21)*Math.PI/180;
    add('box',socket,.050*Math.sin(a),.094+.050*Math.cos(a),-.022,.0019,i%3===0 ? .009 : .005,.0014,0,0,-a);
  }
  const redline=113*Math.PI/180;
  add('box',0xa74f43,.052*Math.sin(redline),.094+.052*Math.cos(redline),-.023,.004,.011,.0015,0,0,-redline);
  rod(add,0xa74f43,[-.004,.096,-.025],[.044,.073,-.025],.0034);
  add('barrel',socket,0,.094,-.026,.012,.005,.012,quarter);
  // A corner of the old glass remains in the bezel. The exposed dial stays readable through the break.
  add('shard',0x94aaa2,-.039,.129,-.027,.042,.034,.0035,0,0,-.30);
  rod(add,0x657e79,[-.056,.112,-.029],[-.040,.117,-.029],.0018);
  rod(add,0x657e79,[-.040,.117,-.029],[-.029,.142,-.030],.0018);
  add('shard',0xa7b7ab,.036,.055,-.028,.012,.021,.003,0,0,-.55);
  add('shard',0x7e9c93,.044,.062,-.028,.009,.014,.002,0,0,.22);
  add('box',0x90826a,0,.070,-.022,.025,.004,.002);
}

function copperPipe(add:PropBuild) {
  const dark=0x71543f, patina=0x63705c;
  add('sleeve',dark,0,.038,0,.076,.427,.076,0,0,quarter);
  add('sleeve',0xab7957,0,.038,0,.063,.430,.063,0,0,quarter);
  for (const x of [-.212,.212]) add('sleeve',0xbc8b60,x,.038,0,.0767,.006,.0767,0,0,quarter);
  // Broken-up oxidation stays on the flat faces of the tube.
  for (const [i,start,length] of [[0,-.096,.165],[0,.105,.129],[1,-.117,.092],[1,.002,.102],[2,-.058,.199],[6,.068,.186],[7,-.111,.100],[7,.052,.167]]) {
    const a=(i+.5)*Math.PI/4, y=.038+.0357*Math.cos(a),z=.0357*Math.sin(a);
    add('bevel',i===2||i===6 ? 0x796852 : patina,start,y,z,length,.0022,i%2===0 ? .020 : .025,a);
  }
}

function valveBlock(add:PropBuild) {
  const body=0x596860,seal=0x9c5540,adapter=0xb8a270;
  add('bevel',iron,0,.026,0,.273,.047,.143);
  add('bevel',0x69786e,0,.061,.005,.250,.073,.133);
  for (const x of [-.081,0,.081]) {
    add('bevel',body,x,.084,.004,.075,.095,.146);
    add('barrel',steel,x,.139,.010,.046,.028,.046);
    add('hex',polished,x,.157,.010,.036,.017,.036);
    add('barrel',socket,x,.172,.010,.021,.021,.021);
    add('box',polished,x,.183,.010,.022,.003,.006);
    for (const [y,d] of [[.106,.034],[.062,.044]]) {
      add('nut',adapter,x,y,-.074,d,.024,d,quarter);
      if (y<.08&&x>=0) add('barrel',seal,x,y,-.087,d*.90,.005,d*.90,quarter);
      add('sleeve',brass,x,y,-.094,d*.74,.018,d*.74,quarter);
      add('barrel',socket,x,y,-.089,d*.55,.003,d*.55,quarter);
    }
  }
  for (const x of [-.135,.135]) {
    add('hex',brass,x,.074,.026,.058,.032,.058,0,0,quarter);
    add('sleeve',polished,x*1.17,.074,.026,.039,.023,.039,0,0,quarter);
    for (const z of [-.049,.049]) add('barrel',polished,x,.051,z,.015,.008,.015);
  }
  add('box',paper,-.060,.029,-.073,.046,.015,.004);
  for (const x of [-.075,-.063,-.051]) add('box',0x776e56,x,.031,-.076,.004,.006,.0016);
}

function gyro(add:PropBuild) {
  const housing=0x596d67, anodized=0x8a9e90, bronze=0xb39b65;
  add('bevel',iron,0,.013,0,.208,.026,.158);
  add('bevel',housing,0,.032,0,.165,.017,.129);
  for (const x of [-.072,.072]) for (const z of [-.053,.053])
    add('barrel',polished,x,.040,z,.015,.006,.015);
  for (const x of [-.062,.062]) add('bevel',iron,x,.076,.010,.027,.078,.062,0,0,x>0 ? -.17 : .17);
  add('barrel',housing,0,.120,.029,.172,.047,.172,quarter);
  add('sleeve',housing,0,.120,-.022,.184,.073,.184,quarter);
  add('sleeve',polished,0,.120,-.059,.179,.012,.179,quarter);
  add('sleeve',anodized,0,.120,-.030,.146,.018,.146,1.31,0,.43);
  add('sleeve',bronze,0,.120,-.033,.114,.015,.114,1.82,0,-.66);
  add('barrel',bronze,0,.120,-.034,.060,.041,.060,1.52,0,.56);
  add('barrel',iron,0,.120,-.058,.042,.007,.042,1.52,0,.56);
  rod(add,polished,[-.068,.100,-.032],[-.039,.110,-.034],.015);
  rod(add,polished,[.038,.131,-.034],[.066,.142,-.032],.015);
  for (const [x,y] of [[-.052,.172],[.052,.172],[-.052,.069],[.052,.069]])
    add('barrel',steel,x,y,-.068,.012,.004,.012,quarter);
  add('box',paper,0,.021,-.080,.055,.013,.003);
  add('box',0x7d7459,0,.022,-.082,.036,.004,.002);
}

function differenceEngine(add:PropBuild) {
  const wood=0x6b5040, column=0x66756d, gearShade=0x9d7d52;
  add('bevel',wood,0,.020,0,.354,.040,.220);
  add('bevel',iron,0,.045,-.003,.331,.021,.189);
  for (const x of [-.151,.151]) {
    add('bevel',column,x,.101,.013,.032,.122,.133);
    add('bevel',iron,x,.167,.015,.041,.023,.124);
    for (const z of [-.053,.065]) add('barrel',brass,x,.061,z,.015,.013,.015);
  }
  add('bevel',column,0,.170,.057,.300,.026,.054);
  for (const [i,[x,y,d]] of [[-.108,.105,.094],[-.039,.141,.068],[.035,.108,.094],[.106,.137,.069]].entries()) {
    add('barrel',polished,x,y,.000,.017,.152,.017,quarter);
    for (const z of [-.066,.006,.047]) {
      add('gear',z===-.066 ? (i%2===0 ? brass : gearShade) : gearShade,x,y,z,d,.012,d,quarter,i%2*.13);
      add('barrel',steel,x,y,z-.008,d*.37,.010,d*.37,quarter);
    }
  }
  add('bevel',iron,0,.196,.030,.235,.047,.035);
  add('box',paper,0,.198,.010,.206,.024,.008);
  for (let i=0;i<11;i++) add('box',0x625943,-.088+i*.018,.199,.005,.0025,i%3===0 ? .012 : .006,.002);
  add('box',0xa65947,.039,.201,.004,.003,.017,.003,0,0,-.07);
  add('barrel',brass,.173,.101,.011,.037,.032,.037,0,0,quarter);
  add('barrel',steel,.198,.101,.011,.019,.036,.019,0,0,quarter);
  add('bevel',steel,.216,.126,.003,.015,.067,.016,-.24,0,.08);
  add('barrel',wood,.237,.154,-.005,.025,.060,.025,0,0,quarter);
  add('box',brass,-.078,.031,-.111,.074,.020,.003);
  add('box',0x7f6c48,-.078,.032,-.114,.057,.004,.002);
}

function ballScrew(add:PropBuild) {
  const caseColor=0x5b6e68,blueBlack=0x3d4d49;
  add('barrel',steel,0,.064,0,.040,.396,.040,0,0,quarter);
  add('thread',polished,-.009,.064,0,.049,.348,.049,0,0,quarter);
  for (const x of [-.197,.197]) {
    add('bevel',blueBlack,x,.013,0,.070,.026,.120);
    add('bevel',caseColor,x,.046,0,.057,.072,.084);
    add('barrel',iron,x*1.10,.064,0,.059,.019,.059,0,0,quarter);
    add('barrel',polished,x*1.15,.064,0,.028,.026,.028,0,0,quarter);
    for (const side of [-1,1]) add('barrel',polished,x,.031,side*.044,.016,.010,.016);
  }
  add('bevel',iron,.059,.066,0,.069,.075,.079);
  add('hex',brass,.091,.064,0,.080,.014,.080,0,0,quarter);
  add('sleeve',polished,.102,.064,0,.050,.010,.050,0,0,quarter);
  add('box',paper,.058,.104,0,.041,.003,.028);
  for (const z of [-.008,0,.008]) add('box',0x7f7257,.058,.106,z,.026,.001,.0026);
}

function angleSteel(add:PropBuild) {
  const zinc=0x8b9a93, seam=0x687770;
  add('perforated',zinc,0,.041,-.029,.451,.077,.009);
  add('perforated',0x9ba59b,0,.0045,.010,.451,.087,.009,quarter);
  add('box',seam,0,.010,-.024,.448,.009,.008);
  for (const x of [-.210,.204]) {
    add('box',steel,x,.041,-.034,.006,.062,.002);
    add('box',steel,x,.009,.018,.005,.0016,.056);
  }
  for (const x of [-.170,-.033,.133]) add('box',0x7b8981,x,.068,-.034,.025,.005,.002,0,0,.07);
}

function fastenersBox(add:PropBuild) {
  const cardboard=0xa08357, edge=0x7f694b, inner=0xb2996c;
  add('bevel',edge,0,.006,0,.175,.012,.132);
  add('box',inner,0,.013,.002,.161,.007,.117);
  add('box',cardboard,0,.027,.062,.175,.040,.008);
  add('box',cardboard,0,.037,-.062,.175,.061,.008);
  for (const x of [-.084,.084]) add('bevel',cardboard,x,.033,0,.009,.052,.128,0,0,x>0 ? -.08 : .08);
  add('bevel',inner,0,.080,-.098,.174,.075,.009,-.89);
  add('box',paper,-.028,.089,-.113,.069,.021,.004,-.89);
  for (const x of [-.050,-.035,-.020,-.005]) add('box',edge,x,.091,-.115,.003,.012,.002,-.89);
  for (const [x,z,yaw] of [[-.041,-.016,.63],[-.012,.012,1.04],[.035,-.027,-.76],[.040,.028,-.50],[-.039,.042,.13]]) {
    const dx=.020*Math.sin(yaw),dz=.020*Math.cos(yaw);
    rod(add,steel,[x-dx,.025,z-dz],[x+dx,.031,z+dz],.015);
    add('hex',polished,x+dx,.032,z+dz,.024,.009,.024,quarter,yaw,0);
  }
  for (const [x,z,tilt] of [[-.064,-.037,.03],[.009,-.027,.24],[.061,.036,-.11],[.013,.047,.10]]) {
    add('nut',polished,x,.023,z,.023,.009,.023,tilt);
    add('sleeve',steel,x+.002,.016,z,.024,.004,.024);
  }
  add('box',paper,0,.027,.067,.070,.014,.002);
}

function repairKit(add:PropBuild) {
  const canvas=0x64715b, seam=0x45513f, lining=0x86846c, rubber=0x504943;
  add('bevel',canvas,0,.017,0,.267,.034,.193);
  add('bevel',seam,0,.031,0,.254,.011,.180);
  add('box',lining,0,.039,.005,.237,.009,.167);
  add('bevel',canvas,0,.039,-.097,.255,.010,.054,-.32);
  for (const x of [-.121,.121]) add('bevel',seam,x,.041,0,.014,.019,.174);
  for (const x of [-.102,-.074,-.046,-.018,.010,.038,.066,.094])
    add('box',0x9a987a,x,.046,.072,.014,.002,.0028);
  add('bevel',steel,-.079,.052,.010,.018,.012,.115,0,.06);
  add('sleeve',polished,-.081,.054,.065,.039,.012,.039);
  add('bevel',polished,-.077,.054,-.051,.035,.013,.025,0,-.09);
  for (const [x,angle] of [[-.092,-.34],[-.063,.34]])
    add('bevel',polished,x,.054,-.066,.014,.014,.028,0,angle);
  for (const side of [-1,1]) {
    rod(add,steel,[side*.006,.055,-.066],[side*.014,.055,-.032],.013);
    rod(add,iron,[side*.014,.054,-.032],[side*.022,.054,.053],.013);
    rod(add,rubber,[side*.016,.055,.008],[side*.022,.055,.066],.018);
  }
  add('barrel',polished,0,.063,-.027,.015,.005,.015);
  for (const [x,start,end,color] of [[.064,-.063,.066,0xb28b49],[.095,-.043,.058,0x975743]]) {
    rod(add,steel,[x,.050,start],[x,.050,end-.020],.009);
    rod(add,color,[x,.055,end-.052],[x,.055,end],.019);
    add('box',polished,x,.050,start,.012,.005,.012);
  }
  add('bevel',seam,0,.041,.083,.252,.017,.029);
  add('box',paper,.071,.053,.085,.048,.003,.017,0,.06);
}

export const industrialProps:Record<string,(add:PropBuild)=>void>={
  copper:copperCoil,ind01:copperPipe,ind02:bearing,ind03:pressureGauge,valveBlock,gyro,
  diffEngine:differenceEngine,ballscrew:ballScrew,mat_angle_steel:angleSteel,mat_fasteners:fastenersBox,
  tool_repair_kit:repairKit,
};

export const industrialViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  copper:[25,38],ind01:[25,65],ind02:[58,24],ind03:[23,18],valveBlock:[26,26],gyro:[20,22],
  diffEngine:[22,26],ballscrew:[35,29],mat_angle_steel:[42,142],mat_fasteners:[49,22],tool_repair_kit:[62,156],
  loot_adhesive_roll:[53,24],loot_contact_cleaner:[18,24],
};
