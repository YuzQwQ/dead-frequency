import type { PropBuild } from '../props.ts';
import type { ThrowableId } from '../throwables/definitions.ts';

// These exterior props share the same bottom origin for the hand pose, drops and icons.
function frag(add:PropBuild) {
  const olive=0x545d3e,facet=0x626c48,iron=0x303a32,mark=0xbfa76a;
  add('capsuleShell',olive,0,.073,0,.112,.146,.112);
  for (const y of [.068,.093]) {
    for (let side=0;side<8;side++) {
      const angle=side*Math.PI/4;
      const radius=y<.08?.051:.049;
      add('bevel',facet,radius*Math.sin(angle),y,radius*Math.cos(angle),.027,.020,.012,0,angle,0);
    }
  }
  add('canisterShell',iron,0,.138,0,.061,.024,.061);
  add('canisterShell',mark,0,.146,0,.062,.008,.062);
  add('bevel',iron,0,.164,0,.055,.030,.055);
  add('bevel',facet,.011,.181,0,.056,.012,.035);
  add('bevel',iron,.037,.152,0,.017,.065,.030,0,0,-.19);
  add('bevel',mark,0,.110,-.050,.020,.006,.004);
}

function fire(add:PropBuild) {
  const amber=0x784822,glass=0xbd9362,base=0x664527,paper=0xc2a478,ink=0x82583e,cloth=0xd6c7a6;
  add('canisterShell',amber,0,.079,0,.083,.143,.083);
  add('bottleShell',glass,0,.103,0,.100,.206,.100,0,0,0,'glass');
  add('canisterShell',base,0,.012,0,.096,.020,.096);
  add('canisterShell',base,0,.198,0,.047,.024,.047);
  add('bevel',glass,.028,.154,-.025,.006,.042,.003,0,-.50,.13,'glass');
  for (const side of [-1,1]) {
    const face=side*.047;
    add('bevel',paper,0,.099,face,.044,.050,.004,0,0,-.055);
    for (const x of [-.024,.024])
      add('bevel',paper,x,.099-x*.055,side*.041,.016,.050,.004,0,side*Math.sign(x)*.53,-.055);
    add('bevel',ink,-.004,.107,face+side*.003,.028,.007,.003,0,0,-.055);
    add('bevel',ink,-.005,.092,face+side*.003,.025,.0045,.003,0,0,-.055);
  }
  add('packet',cloth,.002,.219,.003,.047,.031,.046,.24,.15,.22);
  add('packet',0xa89173,.028,.224,-.006,.056,.019,.029,-.32,.38,-.49);
}

function flash(add:PropBuild) {
  const steel=0x626e7b,dark=0x313942,trim=0x9aaab4,mark=0xe4e9e7;
  add('canisterShell',steel,0,.087,0,.073,.154,.073);
  for (const y of [.017,.160]) {
    add('canisterShell',dark,0,y,0,.084,.034,.084);
    add('canisterShell',trim,0,y+.015,0,.079,.007,.079);
  }
  add('bevel',dark,.013,.186,0,.053,.023,.049,0,0,-.12);
  for (const side of [-1,1]) {
    const face=side*.036;
    add('bevel',dark,0,.091,face,.041,.085,.009);
    for (const angle of [0,Math.PI/2,Math.PI/4,-Math.PI/4])
      add('bevel',mark,0,.095,face+side*.005,.005,.033,.004,0,0,angle);
    add('bevel',trim,0,.063,face+side*.005,.021,.004,.004);
  }
}

function smoke(add:PropBuild) {
  const teal=0x4e6859,dark=0x33483e,edge=0x6d8574,paint=0xcfd3c8;
  add('canisterShell',teal,0,.089,0,.101,.168,.101);
  add('canisterShell',dark,0,.014,0,.109,.028,.109);
  add('canisterShell',edge,0,.030,0,.105,.006,.105);
  add('canisterShell',paint,0,.106,0,.105,.046,.105);
  add('canisterShell',dark,0,.171,0,.108,.033,.108);
  add('canisterShell',edge,0,.189,0,.075,.016,.075);
  add('bevel',paint,0,.199,0,.039,.010,.034);
  for (const side of [-1,1]) {
    const face=side*.052;
    for (const [y,offset,width] of [[.115,-.004,.036],[.105,.004,.039],[.095,-.005,.027]])
      add('bevel',dark,offset,y,face,width,.004,.004,0,0,.07);
  }
}

function standardFrag(add:PropBuild) {
  const olive=0x45543b,dark=0x29362d,mark=0xc9ab63;
  add('capsuleShell',olive,0,.084,0,.116,.168,.116);
  add('canisterShell',dark,0,.021,0,.089,.022,.089);
  add('canisterShell',mark,0,.116,0,.116,.018,.116);
  add('canisterShell',dark,0,.162,0,.073,.027,.073);
  add('bevel',0x626a50,0,.180,0,.060,.013,.051);
  add('bevel',dark,.034,.151,0,.019,.063,.031,0,0,-.19);
  for (const x of [-.024,0,.024]) add('bevel',0x727c57,x,.074,-.054,.011,.030,.006);
}

function impact(add:PropBuild) {
  const orange=0xa45d32,dark=0x343430,mark=0xe0bc83;
  add('canisterShell',dark,0,.015,0,.103,.030,.103);
  add('capsuleShell',orange,0,.074,0,.116,.144,.116);
  add('canisterShell',orange,0,.069,0,.112,.053,.112);
  add('canisterShell',dark,0,.112,0,.104,.020,.104);
  add('bevel',dark,0,.148,0,.067,.025,.067);
  for (const z of [-.057,.057]) {
    add('bevel',mark,-.010,.074,z,.012,.031,.005,0,0,-.38);
    add('bevel',mark,.010,.074,z,.012,.031,.005,0,0,-.38);
  }
}

function heavyFrag(add:PropBuild) {
  const steel=0x434849,dark=0x2c3434,mark=0x9d5743;
  add('capsuleShell',steel,0,.100,0,.132,.200,.132);
  add('canisterShell',dark,0,.022,0,.104,.036,.104);
  for (const y of [.063,.127]) add('canisterShell',mark,0,y,0,.128,.017,.128);
  add('canisterShell',dark,0,.191,0,.080,.030,.080);
  add('bevel',0x686e68,0,.206,0,.061,.020,.054);
  add('bevel',dark,.045,.169,0,.019,.074,.035,0,0,-.20);
  for (const z of [-.065,.065]) add('bevel',0xc39e83,0,.096,z,.033,.010,.006);
}

export const throwableProps={
  throwable_frag:frag,throwable_fire:fire,throwable_flash:flash,throwable_smoke:smoke,
  throwable_frag_standard:standardFrag,throwable_impact:impact,throwable_frag_heavy:heavyFrag,
} satisfies Record<ThrowableId,(add:PropBuild)=>void>;

export const throwableViews={
  throwable_frag:[24,28],throwable_fire:[20,30],throwable_flash:[20,24],throwable_smoke:[23,26],
  throwable_frag_standard:[24,28],throwable_impact:[24,29],throwable_frag_heavy:[24,28],
} as const satisfies Record<ThrowableId,readonly [number,number]>;
