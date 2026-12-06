import type { ModelPart, ModelRecipe, XY } from '../model-parts.ts';

// Stylized game-space shells. All pieces face -Z and share the same mounting origin.
const materials={body:0x43494c,edge:0x586065,dark:0x282e30};
const octagon=(radius:number):XY[]=>Array.from({length:8},(_,i)=>{
  const a=(i+.5)*Math.PI/4;
  return [Math.cos(a)*radius,Math.sin(a)*radius];
});
const square:readonly XY[]=[[-.052,-.063],[.052,-.063],[.068,-.047],[.068,.046],
  [.051,.064],[-.051,.064],[-.068,.046],[-.068,-.047]];
const ring=(name:string,material:string,z:number,depth:number,radius:number,hole:number,outline:readonly XY[]=octagon(radius)):ModelPart=>({
  kind:'profile',name,material,at:[0,0,z],rotation:[0,Math.PI/2,0],depth,outline,holes:[octagon(hole)],
});
const collar=ring('mount-collar','dark',-.012,.024,.050,.027);
const rail=(name:string,z:number,length:number,x:number,y:number,roll:number,width=.027,height=.024):ModelPart=>({
  kind:'box',name,material:'body',at:[x,y,z],size:[width,height,length],rotation:[0,0,roll],
});
const spokes=(count:number,radius:number,z:number,length:number,width=.027,height=.024)=>Array.from({length:count},(_,i)=>{
  const tilt=i*Math.PI*2/count;
  return rail('shell-rib-'+i,z,length,-Math.sin(tilt)*radius,Math.cos(tilt)*radius,tilt,width,height);
});
const device=(exitZ:number,parts:readonly ModelPart[],palette=materials)=>({exitZ,recipe:{materials:palette,parts} satisfies ModelRecipe});

export const muzzleDevices={
  muzzle_test_01:device(-.094,[
    collar,ring('short-shell','body',-.054,.061,.053,.031),
    ring('front-rim','edge',-.086,.016,.050,.030),
  ]),
  muzzle_test_02:device(-.120,[
    collar,ring('cage-rear','body',-.032,.029,.056,.034),
    ...spokes(5,.042,-.074,.071),
    ring('cage-crown','edge',-.112,.016,.053,.036),
  ]),
  muzzle_dual_chamber:device(-.183,[
    collar,ring('first-wall','edge',-.037,.024,.065,.035),
    ...spokes(4,.049,-.073,.061),
    ring('middle-wall','body',-.105,.025,.064,.035),
    ...[.049,-.049].map((y,i)=>rail('outer-bridge-'+i,-.143,.072,0,y,0,.071)),
    ring('front-wall','edge',-.172,.022,.061,.038),
  ]),
  muzzle_square_compensator:device(-.131,[
    collar,ring('square-rear','body',-.038,.036,.065,.034,square),
    ...[-.049,.049].map((x,i)=>rail('corner-bridge-'+i,-.084,.076,x,-.042,0,.027,.036)),
    rail('square-upper-bridge',-.084,.076,0,.045,0,.076,.025),
    ring('square-face','edge',-.120,.022,.065,.037,square),
  ]),
  muzzle_trident:device(-.155,[
    collar,ring('prong-shoulder','edge',-.036,.038,.059,.034),
    ...spokes(3,.043,-.102,.106),
  ]),
  muzzle_short_suppressor:device(-.246,[
    collar,ring('matte-body','body',-.123,.203,.063,.032),
    ring('endcap','dark',-.224,.030,.061,.031),
    ring('front-edge','edge',-.241,.010,.056,.028),
  ]),
  muzzle_heavy_brake:device(-.196,[
    collar,
    ring('rear-block','dark',-.035,.028,.065,.033,square),
    ring('first-divider','body',-.080,.016,.065,.035,square),
    ring('second-divider','body',-.130,.017,.065,.035,square),
    ...[.049,-.049].map((y,i)=>rail('flat-bridge-'+i,-.118,.153,0,y,0,.086,.024)),
    ring('chamfered-face','edge',-.185,.022,.065,.038,square),
  ]),
  muzzle_enclosed_flash_hider:device(-.216,[
    collar,
    ring('rear-band','edge',-.037,.029,.054,.031),
    ring('cage-shoulder','dark',-.058,.026,.052,.032),
    ...spokes(4,.040,-.133,.153,.023,.019),
    ring('closed-front-rim','edge',-.205,.022,.054,.038),
  ],{body:0x2e363a,edge:0x414d52,dark:0x22292d}),
  muzzle_hybrid_suppressor:device(-.157,[
    collar,
    ring('wide-rear-band','dark',-.029,.034,.079,.035),
    ring('octagonal-collar','edge',-.053,.022,.083,.037),
    ring('stepped-shoulder','body',-.071,.021,.069,.038),
    ...spokes(5,.045,-.111,.073,.030,.027),
    ring('short-front-rim','edge',-.145,.024,.068,.041),
  ],{body:0x566269,edge:0x647078,dark:0x394348}),
};
