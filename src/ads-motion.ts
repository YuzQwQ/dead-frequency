export type AdsMotion={walkSway:number;kickPitch:number;kickSlide:number};

export const defaultAdsMotion:Readonly<AdsMotion>={walkSway:.24,kickPitch:.34,kickSlide:1};

export type AdsMotionPreview={phase:number;pace:number;kickEnvelope:number;ads?:0|1};
