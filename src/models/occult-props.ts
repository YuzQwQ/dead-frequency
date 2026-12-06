import { Euler } from 'three';
import type { PropBuild } from '../props.ts';
import { propRod } from './prop-geometry.ts';
import { numberStamp, topStroke } from './prop-markings.ts';

const HALF_PI=Math.PI/2;

function prayerBell(add:PropBuild) {
  const silver=0x9ca3a5, edge=0xc0c3bd, tarnish=0x555f63;
  const tilt=1.26;
  const bell:PropBuild=(shape,color,x,y,z,w,h,d,rx=0)=>{
    add(shape,color,x,.084+y*Math.cos(tilt)-z*Math.sin(tilt),-.018+y*Math.sin(tilt)+z*Math.cos(tilt),
      w,h,d,rx+tilt);
  };
  bell('bellShell',silver,0,0,0,.138,.107,.138);
  bell('sleeve',edge,0,-.046,0,.139,.005,.139);
  bell('sleeve',tarnish,0,-.034,0,.116,.0035,.116);
  bell('sleeve',tarnish,0,-.004,0,.090,.004,.090);
  bell('sleeve',edge,0,.004,0,.086,.003,.086);
  bell('bevel',tarnish,0,.054,0,.038,.016,.031);
  bell('bevel',edge,0,.067,0,.027,.018,.025);
  bell('sleeve',silver,0,.092,0,.062,.016,.058,HALF_PI);
}

function waxSeal(add:PropBuild) {
  const stone=0x242128, stoneFace=0x6b5e69, wood=0x4d2d29, woodRidge=0x69453a;
  add('bevel',stone,-.013,.049,-.054,.097,.090,.032);
  add('waxStamp',stoneFace,-.013,.049,-.0703,.085,.081,.004);
  add('bevel',0x41434b,-.013,.049,-.032,.064,.060,.018);
  add('hex',0x96815f,-.013,.049,-.020,.042,.012,.042,HALF_PI);
  add('waxGrip',wood,-.013,.049,.024,.058,.087,.056,HALF_PI);
  add('barrel',woodRidge,-.013,.049,.067,.025,.0015,.026,HALF_PI);
  add('barrel',0x71363b,.063,.007,-.036,.064,.014,.058,0,.12);
  add('barrel',0x9d494b,.063,.015,-.036,.053,.006,.046,0,.12);
  topStroke(add,0x5e2a37,.018,[[.045,-.037],[.064,-.052],[.081,-.037],[.064,-.022],[.045,-.037]],.0025);
}

function scryingMirror(add:PropBuild) {
  const silver=0xa4a5a0, light=0xc1bdb0, patina=0x676974, obsidian=0x302c39;
  const tilt=-1.22;
  const height=.108, depth=-.018, diameter=.151;
  add('obsidianDisc',obsidian,0,height,depth,diameter,.022,diameter,tilt);
  add('obsidianGlint',0x3a3543,0,height+.0006,depth-.0018,diameter,.022,diameter,tilt);
  add('barrel',patina,0,height-.005,depth+.014,.158,.013,.158,tilt);
  add('barrel',silver,0,height-.009,depth+.021,.143,.009,.143,tilt);
  add('barrel',0x46434c,0,height-.011,depth+.029,.105,.010,.105,tilt);
  for (const side of [-1,1]) {
    add('bevel',light,side*.060,.060,-.008,.014,.024,.032,-.31,0,side*.65);
    add('bevel',light,side*.063,.147,.025,.012,.022,.030,-.28,0,-side*.59);
    propRod(add,silver,[side*.060,.052,.005],[side*.052,.013,-.045],.010);
    propRod(add,patina,[side*.064,.145,.038],[side*.038,.091,.054],.011);
    propRod(add,silver,[side*.038,.091,.053],[side*.030,.013,.076],.010);
    add('bevel',patina,side*.052,.008,-.045,.024,.015,.027);
    add('bevel',patina,side*.030,.008,.076,.022,.015,.024);
  }
  propRod(add,silver,[-.053,.020,-.042],[.053,.020,-.042],.008);
  propRod(add,light,[-.034,.059,.066],[.034,.059,.066],.008);
}

function codex(add:PropBuild) {
  const leather=0x3b2832, spine=0x5b353d, corner=0x8a694f;
  const cut=0x9d7950, paper=0xd8b786, page=0xe4c79b, ink=0x64534b;
  const binding=.058;
  const rotation=new Euler();
  for (const side of [-1,1]) {
    const tilt=side*(side===1 ? .16 : .25);
    const sheet:PropBuild=(shape,color,x,y,z,w,h,d,rx=0,ry=0)=>{
      rotation.set(rx,ry,tilt,'ZYX').reorder('XYZ');
      add(shape,color,x*Math.cos(tilt)-y*Math.sin(tilt),binding+x*Math.sin(tilt)+y*Math.cos(tilt),
        z,w,h,d,rotation.x,rotation.y,rotation.z);
    };
    sheet('bevel',leather,side*.065,-.043,0,.138,.030,.230);
    sheet('bevel',cut,side*.064,-.018,0,.119,.036,.210);
    sheet('bevel',paper,side*.064,.003,0,.121,.016,.211);
    for (const [layer,y] of [-.030,-.022,-.014,-.007].entries()) {
      const margin=.0015*(layer%2);
      sheet('box',0x765b48,side*(.124+margin),y,0,.0014,.0015,.194-layer*.006);
      for (const end of [-1,1]) sheet('box',0x765b48,side*.065,y,end*(.105+margin),
        .101-layer*.003,.0015,.0014);
    }
    sheet('box',page,side*.063,.012,0,.114,.003,.203);
    for (const end of [-1,1]) {
      sheet('bevel',corner,side*.123,-.041,end*.103,.031,.032,.028);
      sheet('bevel',0xa78961,side*.124,-.026,end*.103,.018,.005,.018);
    }
    sheet('bevel',spine,side*.130,-.021,-.013,.016,.025,.033);
    sheet('bevel',corner,side*.137,-.016,-.013,.008,.021,.024);
    if (side===-1) {
      numberStamp(sheet,ink,-.055,.015,.083,.027,'1',-1);
      topStroke(sheet,0x935747,.015,[[-.097,.043],[-.031,.043]],.0025);
      for (const [i,length] of [.073,.062,.079,.069,.049,.066,.054].entries()) {
        const z=.027-i*.015;
        topStroke(sheet,ink,.015,[[-.028,z],[-.028-length,z]],.0025);
      }
    } else {
      sheet('tornLeaf',0xc59d69,.023,.016,.001,.044,.005,.194,0,Math.PI);
      sheet('tornLeaf',0xf0cda0,.021,.019,-.001,.039,.004,.196,0,Math.PI);
      for (const z of [-.077,-.034,.031,.079]) sheet('bevel',0xa27251,.009,.022,z,.011,.0035,.005);
      topStroke(sheet,0xa68667,.015,[[.049,.063],[.092,.063],[.092,.039],[.053,.039]],.0025);
      for (const [x,z] of [[.053,.051],[.061,.046],[.071,.053],[.081,.042],[.088,.049]]) {
        topStroke(sheet,0xb29671,.015,[[x,z-.007],[x+.006,z+.005]],.0035);
      }
    }
  }
  add('bevel',spine,0,.015,0,.034,.029,.231);
  add('box',0x79574c,0,.057,0,.010,.008,.202);
  for (const z of [-.082,-.043,.043,.082]) add('bevel',0x98705c,0,.014,z,.036,.030,.012);
}

export const occultProps:Record<string,(add:PropBuild)=>void>={occ14:prayerBell,waxSeal,scryingMirror,codex};
export const occultViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  occ14:[21,27], waxSeal:[26,-32], scryingMirror:[19,26], codex:[53,20],
};
