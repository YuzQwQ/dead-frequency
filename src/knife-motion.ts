import type { Group } from 'three';
import { meleeAttacks } from './melee.ts';
import type { MeleeMotion } from './melee.ts';

type Pose=readonly [x:number,y:number,z:number,pitch:number,yaw:number,roll:number];
type Frame=readonly [seconds:number,pose:Pose];
const rest:Pose=[0,0,0,0,0,0];
const lightHit=meleeAttacks.light.windup;
const heavyHit=meleeAttacks.heavy.windup;
const light=(side:-1|1):Frame[]=>[
  [0,rest],
  [lightHit*.64,[side*.142,.043,.08,-.20,-side*.50,side*.33]],
  [lightHit,[-side*.106,.093,-.23,.14,side*.68,-side*.28]],
  [lightHit+.085,[-side*.29,.036,-.16,.10,side*1.04,-side*.53]],
  [lightHit+.22,[-side*.108,-.027,-.065,.08,side*.40,-side*.18]],
  [lightHit+meleeAttacks.light.recovery,rest],
];
const slashes={[-1]:light(-1),1:light(1)};
const heavy:Frame[]=[
  [0,rest],
  [.25,[.071,-.026,.105,-.17,-.49,.26]],
  [.342,[.102,.012,.14,-.15,-.98,.29]],
  [heavyHit,[-.19,.068,-.34,.06,-1.85,.19]],
  [.50,[-.18,.044,-.29,.07,-1.72,.17]],
  [.68,[-.059,-.033,-.073,.14,-.62,.07]],
  [heavyHit+meleeAttacks.heavy.recovery,rest],
];

export function setKnifeAttack(arm:Group,wrist:Group,support:Group,attack:Readonly<MeleeMotion>|null) {
  if (!attack) {
    arm.position.set(0,0,0);
    arm.rotation.set(0,0,0);
    wrist.rotation.set(0,0,0);
    support.position.set(0,0,0);
    support.rotation.set(0,0,0);
    return;
  }
  const thrust=attack.kind==='heavy';
  const frames=thrust ? heavy : slashes[attack.side];
  const {windup,recovery}=meleeAttacks[attack.kind];
  const elapsed=Math.min(attack.elapsed,windup+recovery);
  let i=1;
  while (i<frames.length-1 && frames[i][0]<elapsed) i++;
  const [a,from]=frames[i-1], [b,to]=frames[i];
  const t=(elapsed-a)/(b-a), ease=t*t*(3-2*t);
  const lerp=(axis:0|1|2|3|4|5)=>from[axis]+(to[axis]-from[axis])*ease;
  arm.position.set(lerp(0),lerp(1),lerp(2));
  const yaw=lerp(4);
  const wristTurn=thrust ? yaw*.43 : 0;
  arm.rotation.set(lerp(3),yaw-wristTurn,lerp(5));
  wrist.rotation.y=wristTurn;
  if (thrust) {
    const balance=Math.sin(Math.PI*elapsed/(windup+recovery))**2;
    support.position.set(-balance*.068,-balance*.045,balance*.077);
    support.rotation.set(0,0,0);
  } else {
    const pullIn=Math.min(1,elapsed/(windup*.80));
    const release=Math.max(0,Math.min(1,(elapsed-windup-.08)/(recovery-.08)));
    const pull=pullIn*pullIn*(3-2*pullIn)*(1-release*release*(3-2*release));
    support.position.set(-.040*pull,.012*pull,.155*pull);
    support.rotation.set(.082*pull,.065*pull,.046*pull);
  }
}
