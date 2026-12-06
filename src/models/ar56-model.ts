import { CubicBezierCurve3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { LoftSection, ModelPart, ModelRecipe, XYZ } from '../model-parts.ts';
import { defaultAr56HandTuning } from '../ar56-hand-tuning.ts';
import type { Ar56HandTuning, Ar56HandVariant } from '../ar56-hand-tuning.ts';
import { ar56ForegripPose } from './ar56-foregrip-poses.ts';
import type { ForegripId, HandHold } from './ar56-foregrip-poses.ts';
import { leftHandGrip } from './left-hand-grip.ts';
import ar56 from './ar56.json' with { type:'json' };
import openHands from './open-hands.json' with { type:'json' };

type Group=Extract<ModelPart,{kind:'group'}>;
type Loft=Extract<ModelPart,{kind:'loft'}>;
type Digit='thumb'|'index'|'middle'|'ring'|'little';
const firing:HandHold={
  at:[.115,-.287,-.229],forward:[-.40,.51,-.762],back:[1,0,0],scale:1.22,
  fingers:{
    thumb:[[.059,-.182,-.251],[.009,-.167,-.259]],
    index:[[.074,-.150,-.340],[.076,-.137,-.387],[.076,-.133,-.422]],
    middle:[[.069,-.210,-.394],[.031,-.217,-.392],[-.006,-.223,-.386]],
    ring:[[.066,-.244,-.399],[.029,-.248,-.390],[-.004,-.253,-.378]],
    little:[[.064,-.283,-.391],[.032,-.288,-.381],[.006,-.291,-.369]],
  },
};
const support:HandHold={
  at:[-.167,-.140,-.755],forward:[.84,.46,-.27],back:[-.18,-.95,0],scale:1.36,
  fingers:{
    thumb:[[-.118,-.077,-.847],[-.098,-.026,-.898]],
    index:[[.000,-.080,-.845],[.048,-.080,-.844],[.087,-.056,-.844]],
    middle:[[.027,-.082,-.810],[.076,-.078,-.809],[.102,-.038,-.808]],
    ring:[[.031,-.081,-.768],[.074,-.079,-.768],[.102,-.046,-.767]],
    little:[[.012,-.087,-.728],[.051,-.085,-.727],[.078,-.061,-.727]],
  },
};
const railSupport:HandHold={
  at:[-.153,-.100,-.775],forward:[.32,.839,-.44],back:[-1,0,0],scale:1.30,
  fingers:{
    thumb:[[-.112,-.003,-.728],[-.103,.035,-.738]],
    index:[[-.105,.102,-.788],[-.083,.143,-.795],[-.044,.152,-.805]],
    middle:[[-.108,.098,-.835],[-.083,.141,-.843],[-.044,.152,-.850]],
    ring:[[-.105,.067,-.858],[-.087,.112,-.863],[-.064,.141,-.872]],
    little:[[-.108,.020,-.880],[-.098,.054,-.883],[-.084,.082,-.887]],
  },
};

const rounded=(value:number)=>Number(value.toFixed(5));
const xyz=(point:Vector3):XYZ=>[rounded(point.x),rounded(point.y),rounded(point.z)];
const radians=Math.PI/180;
function angles(rotation:Quaternion):XYZ {
  const {x,y,z}=new Euler().setFromQuaternion(rotation);
  return [rounded(x),rounded(y),rounded(z)];
}
function sizeLoft(loft:Loft,scale:number):Loft {
  const material=loft.material==='finger'?'glove':loft.material==='back'?'palm':loft.material;
  const sections=loft.sections.map(([x,y,z,width,depth]):LoftSection=>
    [rounded(x*scale),rounded(y*scale),rounded(z*scale),rounded(width*scale),rounded(depth*scale)]);
  return {...loft,material,sections};
}

// Rotate from the authored curl so the fitted fingers keep its knuckle roll.
function bend(digit:Group,targets:readonly Vector3[],scale:number):Group {
  const [mesh,next]=digit.parts as readonly [Loft,Group?];
  const at=new Vector3(...digit.at!).multiplyScalar(scale);
  const [x,y,z]=next?.at ?? mesh.sections.at(-1)!;
  const axis=new Vector3(x,y,z).normalize();
  const aim=targets[0].clone().sub(at).normalize();
  const rotation=new Quaternion().setFromEuler(new Euler(...(digit.rotation??[0,0,0])));
  const correction=new Quaternion().setFromUnitVectors(axis.applyQuaternion(rotation),aim);
  rotation.premultiply(correction);
  const parts:ModelPart[]=[sizeLoft(mesh,scale)];
  if (next) {
    const inverse=rotation.clone().invert();
    parts.push(bend(next,targets.slice(1).map(point=>point.clone().sub(at).applyQuaternion(inverse)),scale));
  }
  return {...digit,at:xyz(at),rotation:angles(rotation),parts};
}

function supportSleeve(sleeve:Loft,last:Vector3,rotation:Quaternion,scale:number,tuning:Ar56HandTuning):Loft {
  const center=(section:LoftSection)=>new Vector3(section[0],section[1],section[2]);
  const elbow=center(sleeve.sections[0]);
  const reach=last.clone().sub(elbow);
  const forward=new Vector3(0,0,-1).applyQuaternion(rotation);
  const armDirection=reach.clone().normalize();
  armDirection.applyEuler(new Euler(tuning.armPitch*radians,tuning.armOut*radians,0,'YXZ'));
  const angle=forward.angleTo(armDirection);
  const turn=new Quaternion().setFromUnitVectors(forward,armDirection);
  const wristBendLimit=tuning.wristLimit*radians;
  const approach=forward.applyQuaternion(new Quaternion().slerp(turn,angle>wristBendLimit?wristBendLimit/angle:1));
  const length=reach.length();
  const forearmLength=length*.43;
  const forearmBase=last.clone().addScaledVector(approach,-forearmLength);
  const elbowAxis=center(sleeve.sections[2]).sub(elbow).normalize();
  const armLength=elbow.distanceTo(forearmBase);
  const path=new CubicBezierCurve3(elbow,elbow.clone().addScaledVector(elbowAxis,armLength*.31),
    forearmBase.clone().addScaledVector(approach,-armLength*.28),forearmBase);
  const sleeveWidth=.092*scale,sleeveDepth=.064*scale;
  const sections:LoftSection[]=path.getPoints(10).map((point,i)=>{
    const t=i/10*.67;
    return [...xyz(point),rounded(.154+(sleeveDepth-.154)*t),rounded(.185+(sleeveWidth-.185)*t)];
  });
  sections.push(
    [...xyz(last.clone().addScaledVector(approach,-forearmLength*.55)),rounded(sleeveDepth+.015),rounded(sleeveWidth+.017)],
    [...xyz(last.clone().addScaledVector(approach,-forearmLength*.24)),rounded(sleeveDepth+.003),rounded(sleeveWidth+.005)],
    [...xyz(last.clone().addScaledVector(approach,-forearmLength*.125)),rounded(sleeveDepth+.004),rounded(sleeveWidth+.005)],
    [...xyz(last),rounded(sleeveDepth),rounded(sleeveWidth)],
  );
  // The back of the glove gives the cuff a stable roll on the steeper grips.
  const across=xyz(new Vector3(0,1,0).applyQuaternion(rotation));
  return {...sleeve,across,sections};
}

function firingSleeve(sleeve:Loft,last:Vector3):Loft {
  const shoulder=sleeve.sections[3];
  const approach=last.clone().sub(new Vector3(shoulder[0],shoulder[1],shoulder[2])).normalize();
  const cuff=([distance,width,depth]:XYZ):LoftSection=>[...xyz(last.clone().addScaledVector(approach,-distance)),width,depth];
  const sections=[...sleeve.sections.slice(0,4),cuff([.075,.112,.089]),cuff([.048,.118,.090]),cuff([0,.101,.076])];
  return {...sleeve,sections};
}

function heldHand(legacy:Group,side:'left'|'right',prefix:string,pose:HandHold,tuning=defaultAr56HandTuning):Group {
  const source=(side==='left'?leftHandGrip.parts[0]:openHands.parts.find(part=>part.name==='right-hand')) as Group;
  const hand=source.parts.find(part=>part.name===side+'-wrist') as Group;
  const at=new Vector3(...pose.at);
  const z=new Vector3(...pose.forward).normalize().negate();
  const y=new Vector3(...pose.back);
  y.addScaledVector(z,-y.dot(z)).normalize();
  const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z));
  if (tuning.palmPitch || tuning.palmYaw || tuning.palmRoll) {
    const seat=new Vector3(0,0,-.075*pose.scale);
    at.add(seat.clone().applyQuaternion(rotation));
    rotation.multiply(new Quaternion().setFromEuler(new Euler(tuning.palmPitch*radians,
      tuning.palmYaw*radians,tuning.palmRoll*radians)));
    at.sub(seat.applyQuaternion(rotation));
  }
  const inverse=rotation.clone().invert();
  function nameParts(part:ModelPart):ModelPart {
    const suffix=part.name.slice(side.length+1);
    const name=prefix+'-'+(suffix==='palm'?'glove':suffix==='wrist-shell'?'wrist':suffix);
    return part.kind==='group'?{...part,name,parts:part.parts.map(nameParts)}:{...part,name};
  }
  const parts=hand.parts.map(part=>{
    if (part.kind==='loft') return sizeLoft(part,pose.scale);
    const targets=pose.fingers[part.name.slice(side.length+1) as Digit];
    return bend(part as Group,targets.map(point=>new Vector3(...point).sub(at).applyQuaternion(inverse)),pose.scale);
  }).map(nameParts);
  const sleeve=legacy.parts.find(part=>part.name===prefix+'-sleeve');
  if (sleeve?.kind!=='loft') return legacy;
  // Move the posed glove as a unit, then fit the cuff to its new wrist position.
  at.add(new Vector3(tuning.rightCm/100,tuning.upCm/100,-tuning.forwardCm/100));
  const last=new Vector3(0,-.012,.029).multiplyScalar(pose.scale).applyQuaternion(rotation).add(at);
  const forearm=side==='left' ? supportSleeve(sleeve,last,rotation,pose.scale,tuning) : firingSleeve(sleeve,last);
  return {...legacy,parts:[forearm,{...hand,name:prefix+'-wrist-pivot',
    at:xyz(at),rotation:angles(rotation),parts}]};
}

const parts=ar56.parts as unknown as ModelRecipe['parts'];
const factoryParts=parts.map(part=>{
  if (part.kind!=='group' || !part.hand) return part;
  // Leave a fitted hand saved by the editor intact on the next build.
  if (part.name==='firing-hand' && part.parts.some(child=>child.name==='grip-glove'))
    return heldHand(part,'right','grip',firing);
  if (part.name==='support-hand' && part.parts.some(child=>child.name==='support-glove'))
    return heldHand(part,'left','support',support);
  return part;
});
export const ar56Model={...ar56,parts:factoryParts};
export const ar56ModularModel={
  ...ar56,parts:factoryParts.map(part=>part.kind==='group' && part.hand && part.name==='support-hand'
    ? heldHand(part,'left','support',railSupport) : part),
};

const fittedSupports=new Map<ForegripId,{placement:Matrix4;hand:Group}>();
export function ar56ForegripHand(id:ForegripId,placement:Matrix4):Group|undefined {
  const cached=fittedSupports.get(id);
  if (cached?.placement.equals(placement)) return cached.hand;
  const support=factoryParts.find(part=>part.name==='support-hand');
  if (support?.kind!=='group') return undefined;
  const hand=heldHand(support,'left','support',ar56ForegripPose(id,placement));
  fittedSupports.set(id,{placement:placement.clone(),hand});
  return hand;
}

export function tunedAr56Support(variant:Ar56HandVariant,tuning:Ar56HandTuning,placement?:Matrix4):ModelRecipe|undefined {
  const legacy=parts.find(part=>part.name==='support-hand' && part.hand);
  if (legacy?.kind!=='group') return undefined;
  const pose=variant==='factory' ? support : variant==='rail' ? railSupport : placement && ar56ForegripPose(variant,placement);
  if (!pose) return undefined;
  return {materials:ar56.materials,parts:[heldHand(legacy,'left','support',pose,tuning)]};
}
