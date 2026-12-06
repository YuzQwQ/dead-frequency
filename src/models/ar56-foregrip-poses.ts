import { Matrix4, Vector3 } from 'three';
import type { XYZ } from '../model-parts.ts';
import type { foregrips } from './foregrips.ts';

export type ForegripId=keyof typeof foregrips;
const fourFingers=['index','middle','ring','little'] as const;
type Finger=typeof fourFingers[number];

export type HandHold={
  at:XYZ;
  forward:XYZ;
  back:XYZ;
  scale:number;
  fingers:Record<Finger|'thumb',readonly XYZ[]>;
};
type GripFit={
  center:XYZ;
  halfWidth:number;
  front:readonly [number,number,number,number];
  pitch?:number;
  scale?:number;
  knuckles?:readonly [number,number,number,number];
  rear?:number;
  thumbRear?:number;
  thumbSide?:number;
  thumbLift?:number;
  heelClearance?:number;
};

// Per-asset contact planes in the foregrip's model space. On the open frames,
// the contact plane follows the sloped lower brace, above the fingertips.
const fits:Record<ForegripId,GripFit>={
  foregrip_test_01:{center:[0,-.088,0],halfWidth:.027,front:[.039,.027,.030,.029]},
  foregrip_reinforced:{center:[0,-.095,0],halfWidth:.035,front:[.033,.036,.036,.037]},
  foregrip_compact:{center:[0,-.075,0],halfWidth:.024,front:[.026,.030,.028,.028],
    scale:1.10,knuckles:[.035,.013,-.016,-.043],rear:.083,thumbRear:.073,thumbSide:.006},
  foregrip_heavy:{center:[0,-.111,.010],halfWidth:.036,front:[.051,.043,.044,.043],
    rear:.068,thumbRear:.078,heelClearance:.012},
  foregrip_canted:{center:[-.002,-.107,0],halfWidth:.028,front:[.028,.029,.028,.030]},
  foregrip_test_02:{center:[0,-.086,.043],halfWidth:.029,front:[.023,.026,.026,.023],pitch:-.78,
    rear:.074,thumbRear:.051,thumbSide:.014,thumbLift:-.024},
  foregrip_skeleton:{center:[0,-.107,.022],halfWidth:.029,front:[.022,.032,.034,.028],pitch:-1.04,
    rear:.077,thumbRear:.053,thumbSide:.013},
  foregrip_ergonomic:{center:[0,-.108,-.007],halfWidth:.034,front:[.029,.032,.032,.032],pitch:-1.00,
    rear:.077,thumbSide:.017},
};

export function ar56ForegripPose(id:ForegripId,placement:Matrix4):HandHold {
  const {center,halfWidth,front,pitch=0,scale=1.20,knuckles=[.053,.019,-.020,-.055],
    rear=.087,thumbRear=.066,thumbSide=0,thumbLift=0,heelClearance=0}=fits[id];
  const frame=placement.clone().multiply(new Matrix4().makeRotationX(pitch).setPosition(...center));
  const point=(at:XYZ):XYZ=>new Vector3(...at).applyMatrix4(frame).toArray();
  // Keep the palm seated on the contact plane as its pitch eases toward the forearm.
  const forward=new Vector3(.44,.10,-.89);
  const braceDirection=forward.clone().transformDirection(frame);
  const palmDirection=forward.transformDirection(placement.clone().multiply(new Matrix4().makeRotationX(pitch*.60)));
  // Ease the palm pitch around the contact patch while the fingers follow the brace.
  const wrist=new Vector3(...point([-.070-halfWidth,-.009,rear]))
    .addScaledVector(braceDirection,.077).addScaledVector(palmDirection,-.077);
  function curl(index:number):readonly XYZ[] {
    const y=knuckles[index],edge=front[index];
    const heel=index===3 ? heelClearance : 0;
    const outer=index===0||index===3 ? .010 : 0;
    return [
      point([.004,y,-edge-.029-outer]),
      point([halfWidth+.019+heel,y-.004,-edge-.014-outer]),
      point([halfWidth+.019+heel,y-.009,-edge*.24-heel]),
    ];
  }
  return {
    at:wrist.toArray(),forward:palmDirection.toArray(),
    back:new Vector3(-1,0,0).transformDirection(frame).toArray(),scale,
    fingers:{
      index:curl(0),middle:curl(1),ring:curl(2),little:curl(3),
      thumb:pitch
        ? [point([-halfWidth-.025-thumbSide,.056+thumbLift,thumbRear]),
          point([-halfWidth-.016-thumbSide,.041+thumbLift,thumbRear-.018])]
        : [point([-.038-thumbSide,.056,thumbRear]),point([.012-thumbSide,.051,thumbRear-.003])],
    },
  };
}
