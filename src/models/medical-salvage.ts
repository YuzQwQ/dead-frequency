import type { PropBuild } from '../props.ts';
import { propRod as rod } from './prop-geometry.ts';
import { numberStamp, topStroke } from './prop-markings.ts';

const quarter=Math.PI/2;
const paper=0xcfc5a7;
const ivory=0xdfd9c6;
const ink=0x677064;
const glass=0xb0c9b8;
const steel=0x9caaa1;
const graphite=0x394742;

function syringe(add:PropBuild) {
  const card=0xd4ceba,mint=0x849f90;
  add('bevel',card,0,.004,0,.065,.008,.180,0,.05);
  for (const x of [-.029,.029]) add('bevel',mint,x,.007,0,.005,.004,.171,0,.05);
  add('barrel',glass,0,.017,.003,.025,.074,.025,quarter,0,0,'glass');
  add('barrel',0x8ca391,0,.017,-.001,.014,.069,.014,quarter);
  add('barrel',steel,0,.017,.049,.010,.036,.010,quarter);
  add('bevel',mint,0,.017,.033,.033,.007,.012);
  add('barrel',0xb7bda8,0,.017,.067,.025,.007,.025,quarter);
  add('barrel',0xb88360,0,.016,-.059,.018,.032,.018,quarter);
  for (const [i,z] of [-.022,-.013,-.004,.005,.014,.023].entries())
    add('box',graphite,.004,.030,z,i%2===0?.013:.007,.0015,.0019);
  add('bevel',glass,0,.017,-.003,.040,.031,.153,0,0,0,'glass');
  add('box',mint,0,.010,.081,.044,.002,.008,0,.05);
}

function xray(add:PropBuild) {
  const shades=0x485d63,bones=0xa2bdb5,soft=0x718b87;
  add('bevel',0xa3906e,.019,.006,.023,.231,.012,.260,0,-.13);
  add('bevel',paper,.022,.011,.027,.222,.005,.253,0,-.13);
  add('bevel',shades,-.019,.014,-.019,.198,.006,.246,0,.06);
  add('bevel',0x3d5059,-.019,.018,-.020,.188,.003,.233,0,.06);
  for (const side of [-1,1]) {
    for (let i=0;i<6;i++) {
      const z=-.062+i*.017;
      const points:[number,number][]=[[-.021+side*.012,z],[-.021+side*.046,z-.008],[-.021+side*.071,z+.002],
        [-.021+side*.057,z+.019],[-.021+side*.017,z+.025]];
      topStroke(add,bones,.0205,points,i<2?.003:.0025);
    }
    topStroke(add,soft,.0208,[[-.021+side*.019,-.073],[-.021+side*.054,-.091],[-.021+side*.077,-.080]],.007);
  }
  for (let i=0;i<10;i++) add('bevel',bones,-.021+i*.0004,.022,-.079+i*.015,.022,.003,.012,0,.06);
  add('box',paper,-.085,.021,-.116,.037,.002,.010,0,.05);
  topStroke(add,graphite,.023,[[-.091,-.120],[-.091,-.113],[-.080,-.113]],.0015);
  add('box',0xb49e74,.074,.015,.125,.063,.003,.012,0,-.13);
}

function slideCase(add:PropBuild) {
  const wood=0x806a53,frame=0x5f5044,liner=0x4c5751;
  add('bevel',wood,0,.010,0,.258,.020,.137);
  add('bevel',liner,0,.022,0,.240,.009,.119);
  for (const x of [-.122,.122]) add('bevel',frame,x,.024,0,.014,.031,.136);
  for (const z of [-.063,.063]) add('bevel',wood,0,.025,z,.248,.032,.014);
  for (let i=0;i<7;i++) {
    const x=(3-i)*.033;
    if (i<6) add('box',frame,x-.01675,.029,0,.004,.022,.105);
    if (i===6) continue;
    add('bevel',glass,x,.032,-.002,.026,.006,.086,0,(i%3-1)*.035,0,'glass');
    add('box',paper,x,.036,.028,.022,.003,.018);
    numberStamp(add,ink,x+.0025,.038,.031,.007,String(i+1),-1);
    add('shard',0x8c6661,x,.036,-.020,.015,.002,.018,0,i*.46);
  }
  const angle=1.02,sin=Math.sin(angle),cos=Math.cos(angle);
  const lid=(x:number,along:number,offset:number):[number,number,number]=>[x,.035+along*sin+offset*cos,.063+along*cos-offset*sin];
  add('bevel',wood,...lid(0,.059,0),.258,.014,.125,-angle);
  add('bevel',0x978267,...lid(0,.061,.009),.239,.006,.111,-angle);
  for (const x of [-.077,.077]) add('barrel',0x9c895d,x,.039,.062,.009,.032,.009,0,0,quarter);
  add('box',paper,...lid(.013,.062,.015),.104,.003,.037,-angle);
  for (const x of [-.019,.004,.028]) add('box',ink,...lid(x,.064,.017),.012,.002,.012,-angle);
  rod(add,0xa26054,lid(-.031,.051,.019),lid(.055,.075,.019),.0027);
  add('bevel',0xaa925f,0,.024,-.071,.026,.022,.008);
}

function ecg(add:PropBuild) {
  const shell=0xa4a89b,trim=0x5e706a,dark=0x3c4d47,screen=0x516d62,pale=0xa8c4a6;
  add('bevel',trim,0,.018,0,.229,.036,.154);
  add('bevel',shell,0,.057,0,.226,.074,.160);
  add('bevel',trim,-.027,.074,-.071,.134,.058,.027,-.20);
  add('box',screen,-.028,.078,-.087,.109,.039,.006,-.20);
  const height=[.075,.076,.076,.080,.073,.087,.071,.077,.079,.077,.078];
  for (let i=1;i<height.length;i++) rod(add,pale,[-.075+(i-1)*.009,height[i-1],-.092],[-.075+i*.009,height[i],-.092],.0022);
  add('bevel',dark,.066,.054,-.082,.064,.039,.012);
  add('box',steel,.066,.049,-.089,.050,.005,.004);
  add('bevel',paper,.066,.042,-.110,.044,.004,.061,-.15);
  add('bevel',paper,.066,.030,-.142,.044,.004,.025,-.46);
  const paperY=(z:number)=>.0444+(z+.110)*Math.tan(.15);
  const trace:[number,number][]=[[.063,-.085],[.063,-.092],[.069,-.097],[.061,-.103],
    [.077,-.107],[.054,-.111],[.066,-.116],[.067,-.123]];
  for (let i=1;i<trace.length;i++) {
    const [x,z]=trace[i-1],[tx,tz]=trace[i];
    rod(add,0x776b62,[x,paperY(z),z],[tx,paperY(tz),tz],.0019);
  }
  for (const x of [-.080,-.057,-.034]) add('bevel',steel,x,.096,.024,.015,.009,.020);
  for (const x of [-.040,.040]) add('bevel',trim,x,.105,.036,.014,.026,.019);
  add('bevel',trim,0,.118,.035,.094,.014,.023);
  add('box',0x7d9090,-.010,.126,.034,.020,.002,.017,0,-.18);
  add('barrel',0xb4865b,.082,.089,.014,.016,.012,.016);
  add('box',dark,.113,.048,.024,.004,.031,.042);
}

function heartValve(add:PropBuild) {
  const tray=0xaab7aa,mint=0x788d82,tissue=0x343a36;
  add('bevel',paper,0,.006,0,.117,.012,.097,0,.06);
  add('bevel',tray,-.008,.014,.005,.086,.010,.076);
  add('barrel',mint,-.008,.020,.005,.063,.009,.063);
  add('sleeve',0xac8b74,-.008,.026,.005,.063,.013,.063);
  add('sleeve',steel,-.008,.032,.005,.056,.012,.056);
  for (const x of [-.019,.003]) add('bevel',tissue,x,.032,.005,.021,.005,.040,0,0,x<0 ? .15 : -.15);
  add('bevel',glass,-.008,.033,.005,.081,.035,.071,0,0,0,'glass');
  add('bevel',mint,.044,.014,.008,.025,.003,.074,0,.06);
  topStroke(add,graphite,.016,[[.049,.006],[.037,.006],[.043,-.002],[.037,.006],[.043,.013]],.0024);
  for (const z of [.024,.030]) add('box',ivory,.045,.0165,z,.014,.0016,.002,0,.06);
}

function heartSpecimen(add:PropBuild) {
  const flesh=0xba9c90,pale=0xd3b8a4,vein=0xab8175,wax=0x965c50;
  add('bevel',0x8caaa0,0,.008,0,.198,.016,.150);
  add('bevel',glass,0,.016,0,.183,.009,.139,0,0,0,'glass');
  for (const x of [-.091,.091]) add('bevel',glass,x,.023,0,.013,.021,.145,0,0,0,'glass');
  for (const z of [-.067,.067]) add('bevel',glass,0,.023,z,.179,.021,.013,0,0,0,'glass');
  for (const [x,z] of [[-.084,-.062],[.084,.062]]) add('barrel',wax,x,.030,z,.023,.007,.023);
  for (const x of [-.031,.031]) rod(add,steel,[x,.021,.024],[x*.75,.094,.019],.008);
  add('specimenHeart',flesh,0,.101,-.003,.119,.132,.088);
  add('specimenHeart',pale,0,.101,-.003,.124,.139,.095,0,0,0,'glass');
  for (const path of [[[-.024,.143,0],[-.035,.178,-.005],[-.030,.203,-.003],[-.017,.218,.006]],
    [[.011,.152,.016],[.021,.181,.012],[.042,.200,.024],[.059,.204,.027]],
    [[.022,.144,-.013],[.042,.168,-.014],[.052,.184,-.031],[.069,.191,-.035]] ] as [number,number,number][][]) {
    for (let i=1;i<path.length;i++) rod(add,i===1?flesh:pale,path[i-1],path[i],i===1?.022:.015-i*.0015);
  }
  rod(add,vein,[-.008,.152,-.043],[-.003,.119,-.046],.0038);
  rod(add,vein,[-.003,.119,-.046],[-.018,.083,-.043],.0029);
  rod(add,vein,[-.003,.119,-.046],[.031,.109,-.035],.0026);
  for (const [i,[x,y,z]] of [[-.035,.195,-.009],[.047,.175,-.029]].entries()) {
    rod(add,steel,[x,y,z],[x-.008,y+.012,z-.009],.0024);
    add('box',paper,x-.013,y+.012,z-.010,.019,.012,.003,0,0,-.12);
    add('box',ink,x-.013,y+.013,z-.012,i===0?.007:.010,.002,.0015,0,0,-.12);
  }
  add('box',paper,.038,.025,-.051,.041,.002,.020,0,-.16);
  add('box',ink,.039,.027,-.052,.025,.002,.004,0,-.16);
}

function sterileSupplies(add:PropBuild) {
  const wrap=0xc4cbbc,fold=0xa5af9d,blue=0x6f8f89;
  add('bevel',fold,0,.005,0,.161,.010,.109);
  add('bevel',wrap,0,.013,0,.154,.017,.101);
  add('bevel',0xd4d2bd,0,.022,.002,.148,.006,.095);
  for (const z of [-.047,.048]) {
    add('box',blue,0,.015,z,.154,.006,.010);
    for (const x of [-.055,-.039,-.023,-.007,.009,.025,.041,.057]) add('box',0xa5b8ad,x,.019,z,.003,.002,.008);
  }
  add('bevel',blue,-.037,.026,-.005,.051,.005,.057,0,.07);
  for (const [z,w] of [[-.012,.031],[-.004,.025],[.004,.028]]) add('box',paper,-.040,.030,z,w,.0016,.0025,0,.07);
  add('box',0x91665b,.040,.026,-.024,.029,.003,.016,0,-.13);
  for (const x of [.020,.030,.040,.051]) add('box',ink,x,.026,.023,.0027,.002,.012);
}

export const medicalSalvageProps:Record<string,(add:PropBuild)=>void>={
  med02:syringe,med03:xray,med06:slideCase,ecg,heartValve,heartSpecimen,mat_medical_supplies:sterileSupplies,
};

export const medicalViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  med_bandage:[48,20],med_tourniquet:[52,20],med_splint:[55,166],med_polymer_splint:[55,166],
  med_surgery_kit:[49,163],med_trauma_kit:[31,22],med_painkillers:[59,154],med_combat_analgesic:[54,153],
  bandage:[52,166],medkit:[24,20],medkit_blue:[22,21],medkit_purple:[22,21],
  med02:[58,156],med03:[58,166],med06:[36,23],ecg:[22,25],heartValve:[54,160],heartSpecimen:[19,24],mat_medical_supplies:[57,162],
};
