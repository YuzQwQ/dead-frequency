import type { PropBuild } from '../props.ts';
import { propRod } from './prop-geometry.ts';
import { numberStamp, topStroke } from './prop-markings.ts';

const HALF_PI=Math.PI/2;

function lowHumGlass(build:PropBuild) {
  const add:PropBuild=(shape,color,x,y,z,...part)=>build(shape,color,x,y+.0065,z,...part);
  const green=0x5a9e8e, glint=0x9ee1cb, dark=0x2a5c59;
  add('fracturedGlass',green,-.009,.079,.004,.097,.152,.049,.14,.29,-.17,'glass');
  add('fracturedGlass',0x397e73,-.010,.081,.006,.078,.136,.030,.14,.29,-.17);
  add('fracturedGlass',0x7cbeab,.038,.039,-.013,.064,.072,.038,-.30,-.67,.52,'glass');
  add('fracturedGlass',dark,.038,.039,-.012,.050,.061,.024,-.30,-.67,.52);
  add('fracturedGlass',glint,-.033,.044,.011,.059,.083,.033,.33,.61,-.44,'glass');
  add('shard',0x56948a,-.039,.041,.010,.041,.066,.029,.34,.60,-.38);
  add('fracturedGlass',dark,.018,.015,.029,.075,.029,.048,0,-.33,.06);
  add('fracturedGlass',0x7baea1,-.043,.011,-.026,.033,.020,.030,.09,-.9,-.22);
  add('fracturedGlass',0x4f8077,.052,.009,.030,.022,.017,.020,.2,.45);
  const cracks:[number,number,number][][]=[
    [[-.042,.073,-.017],[-.023,.081,-.023]],
    [[-.023,.081,-.023],[-.002,.108,-.028]],
    [[-.002,.108,-.028],[.021,.114,-.032]],
    [[-.023,.081,-.023],[-.012,.059,-.021]],
    [[-.012,.059,-.021],[.004,.053,-.019]],
    [[.024,.032,-.028],[.053,.049,-.026]],
  ];
  for (const [from,to] of cracks) propRod(add,glint,from,to,.0017);
}

function resonanceCore(add:PropBuild) {
  const lead=0x535c67, edge=0x6e777e, frame=0x343b47, steel=0x8f9795;
  const seal=0x994e41, copper=0xab7954;
  add('bevel',lead,0,.062,0,.185,.111,.161);
  add('bevel',frame,0,.010,0,.196,.020,.174);
  add('bevel',0x242d36,0,.111,0,.186,.006,.163);
  add('bevel',edge,0,.127,0,.195,.027,.173);
  for (const x of [-.078,.078]) {
    add('bevel',frame,x,.068,-.077,.028,.085,.028);
    add('bevel',steel,x,.065,-.091,.012,.061,.006);
    add('bevel',frame,x,.151,.014,.018,.033,.035);
    for (const z of [-.063,.068]) add('hex',steel,x,.142,z,.014,.006,.014);
  }
  add('bevel',frame,0,.172,.014,.167,.016,.027);
  add('bevel',0x70787b,0,.173,.014,.085,.017,.029);
  add('bevel',frame,0,.077,-.085,.131,.051,.019);
  add('box',0x111c24,0,.077,-.095,.118,.034,.004);
  // 面朝 −Z 的正面视角中，屏幕右侧对应模型的 −X。
  const display:PropBuild=(shape,color,x,y,z,w,h,d,_rx,ry=0)=>{
    add(shape,color,-x,.092-z,-.0975+y,w,h,d,HALF_PI,-ry);
  };
  numberStamp(display,0xb9cda2,-.051,0,.002,.024,'0397');
  add('bevel',0x8da89e,0,.077,-.099,.116,.032,.003,0,0,0,'glass');
  for (const x of [-.045,-.018,.009]) add('box',edge,x,.037,-.081,.017,.005,.005);
  add('bevel',0xb9a985,-.030,.142,.051,.054,.003,.027,0,-.11);
  numberStamp(add,0x494747,-.011,.145,.055,.013,'04',-1);
  for (const y of [.041,.056,.071]) add('bevel',0x626b76,.095,y,.018,.010,.008,.095);
  add('bevel',copper,.040,.142,-.043,.019,.004,.044,0,-.14);
  propRod(add,copper,[.041,.146,-.065],[.043,.134,-.087],.0033);
  propRod(add,copper,[.043,.134,-.087],[.052,.106,-.094],.0033);
  add('hex',seal,.057,.107,-.091,.024,.009,.024,HALF_PI);
  add('hex',0xb36c55,.057,.107,-.096,.013,.003,.013,HALF_PI);
}

function tideGauge(add:PropBuild) {
  const brass=0xb39358, rim=0xd5b278, patina=0x826941, base=0x493f38;
  add('barrel',base,0,.013,0,.206,.026,.206,0,Math.PI/8);
  add('barrel',patina,0,.026,0,.204,.010,.204,0,Math.PI/8);
  add('gimbalRing',brass,0,.033,0,.207,.006,.207);
  add('barrel',0x686150,0,.036,0,.151,.012,.151);
  for (let i=0;i<24;i++) {
    const angle=i*Math.PI/12;
    const major=i%3===0;
    add('box',major ? 0x574931 : rim,.092*Math.sin(angle),.0367,.092*Math.cos(angle),
      major ? .003 : .0018,.0014,major ? .010 : .005,0,angle);
  }
  for (const side of [-1,1]) {
    add('bevel',patina,side*.067,.067,.005,.036,.063,.040,0,0,side*.30);
    add('bevel',brass,side*.086,.106,.005,.031,.039,.034,0,0,side*.17);
    add('hex',rim,side*.105,.118,.004,.021,.013,.021,0,0,HALF_PI);
  }
  add('gimbalRing',brass,0,.119,.004,.231,.012,.231,1.14);
  add('gimbalRing',rim,0,.121,.004,.179,.010,.179,.17,0,-.57);
  add('barrel',0x36535a,0,.109,.004,.141,.019,.141,0,Math.PI/8);
  add('barrel',0x559c9b,0,.121,.004,.137,.010,.137,0,Math.PI/8);
  add('gimbalRing',patina,0,.123,.004,.146,.011,.146);
  add('shard',0x49665e,-.036,.126,.008,.059,.023,.066,.01,.4);
  add('shard',0x779386,-.035,.135,.010,.049,.007,.052,0,.4);
  topStroke(add,0x9ec7b5,.1265,[[-.013,.039],[-.006,.022],[-.011,.011]],.0027);
  topStroke(add,0x7db5ae,.1265,[[.006,-.025],[.016,-.021],[.026,-.023],[.035,-.019]],.003);
  topStroke(add,0x83c0b8,.1265,[[.012,.009],[.023,.006],[.036,.009],[.044,.005]],.003);
  topStroke(add,0x9ec7b5,.1265,[[.007,.033],[.019,.029],[.024,.031]],.0027);
  add('barrel',0x5f5140,-.037,.142,.011,.027,.009,.027);
  add('barrel',0xd6c9a6,-.037,.160,.011,.019,.030,.019);
  add('barrel',0x8b554a,-.037,.169,.011,.0195,.006,.0195);
  add('hex',0xe9d196,-.037,.179,.011,.012,.010,.012);
  add('cone',0x7d4744,-.037,.187,.011,.021,.011,.021);
  add('bevel',brass,0,.025,-.100,.060,.017,.012);
  add('box',0x5c533f,0,.025,-.106,.029,.004,.002);
}

function reverseHourglass(add:PropBuild) {
  const wood=0x644738, trim=0x4a352f, joint=0x9c7952;
  const amber=0xbd7f47, sand=0xdbad65, pale=0xf1cd89;
  for (const y of [.011,.279]) {
    add('bevel',wood,0,y,0,.180,.022,.134);
    for (const end of [-1,1]) add('box',trim,0,y,end*.066,.147,.009,.006);
    for (const x of [-.070,.070]) for (const z of [-.044,.044]) {
      const inner=y<.1 ? 1 : -1;
      add('bevel',joint,x,y+inner*.014,z,.026,.013,.024);
      add('hex',0xb1946a,x,y-inner*.008,z,.012,.007,.012);
    }
  }
  for (const x of [-.070,.070]) for (const z of [-.044,.044])
    add('hex',wood,x,.145,z,.016,.242,.016);
  add('barrel',trim,0,.030,0,.105,.019,.105);
  add('barrel',trim,0,.260,0,.105,.019,.105);
  add('sleeve',joint,0,.038,0,.095,.011,.095);
  add('sleeve',joint,0,.252,0,.095,.011,.095);
  add('hourglassBulb',0xa2bbad,0,.145,0,.117,.228,.110,0,0,0,'glass');
  add('cone',amber,0,.212,0,.100,.084,.094,Math.PI);
  add('barrel',sand,0,.241,0,.096,.026,.089);
  add('cone',sand,-.008,.218,-.008,.078,.056,.071,Math.PI);
  add('barrel',amber,0,.039,0,.093,.012,.085);
  add('cone',sand,.004,.048,.001,.078,.026,.075);
  for (const [x,y,z,size] of [
    [.003,.066,0,.006],[-.001,.081,.002,.004],[.004,.099,-.001,.005],[.001,.115,-.001,.004],
    [-.001,.130,.001,.005],[.001,.146,-.001,.004],[-.001,.161,.001,.005],[-.003,.178,.001,.004],
  ]) add('shard',pale,x,y,z,size,size*1.6,size,0,.2+y*11,.22);
  add('barrel',sand,0,.146,0,.003,.061,.003);
}

export const anomalySalvageProps:Record<string,(add:PropBuild)=>void>={
  crystal:lowHumGlass, core:resonanceCore, odd02:tideGauge, hourglass:reverseHourglass,
};
export const anomalySalvageViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  crystal:[20,24], core:[25,27], odd02:[27,22], hourglass:[13,18],
};
