import { Vector3 } from 'three';
import type { LoftSection, ModelPart, XYZ } from '../model-parts.ts';

type Loft=Extract<ModelPart,{kind:'loft'}>;
type Group=Extract<ModelPart,{kind:'group'}>;

const hands={
  'firing-hand':{palm:'grip-glove',thumb:'grip-thumb',prefix:'grip'},
  'support-hand':{palm:'support-glove',thumb:'support-thumb',prefix:'support'},
  'right-hand':{palm:'mitt',thumb:'thumb',prefix:'right'},
  'left-hand':{palm:'left-mitt',thumb:'left-thumb',prefix:'left'},
} as const;

const fingers=[
  {name:'index',offset:.362,width:.235,length:.94},
  {name:'middle',offset:.116,width:.241,length:1},
  {name:'ring',offset:-.126,width:.237,length:.92},
  {name:'little',offset:-.354,width:.204,length:.79},
] as const;
type Finger=typeof fingers[number];

function interpolate(a:LoftSection,b:LoftSection,t:number):LoftSection {
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,
    a[3]+(b[3]-a[3])*t,a[4]+(b[4]-a[4])*t];
}

function center([x,y,z]:LoftSection) { return new Vector3(x,y,z); }

function sectionAt(sections:readonly LoftSection[],t:number):LoftSection {
  const i=Math.min(sections.length-2,Math.max(0,Math.floor(t)));
  return interpolate(sections[i],sections[i+1],t-i);
}

function fingerAt(guide:Loft,finger:Finger,t:number,taper=1):LoftSection {
  const ring=sectionAt(guide.sections,t);
  const side=new Vector3(...(guide.across??[1,0,0]));
  const tangent=center(sectionAt(guide.sections,Math.min(guide.sections.length-1,t+.5)))
    .sub(center(sectionAt(guide.sections,Math.max(0,t-.5)))).normalize();
  // Project the hand's cross-section direction onto the plane normal to the curl.
  side.addScaledVector(tangent,-tangent.dot(side));
  if (side.lengthSq()<1e-8) {
    side.set(0,Math.abs(tangent.y)<.9?1:0,Math.abs(tangent.y)<.9?0:1);
    side.addScaledVector(tangent,-tangent.dot(side));
  }
  const [x,y,z]=center(ring).addScaledVector(side.normalize(),finger.offset*ring[3]).toArray();
  const width=ring[3]*finger.width;
  return [x,y,z,width*taper,Math.min(ring[4]*.84,width*1.33)*taper];
}

const xyz=([x,y,z]:LoftSection):XYZ=>[x,y,z];
const relative=(point:XYZ,origin:XYZ):XYZ=>[point[0]-origin[0],point[1]-origin[1],point[2]-origin[2]];
function localRings(rings:readonly LoftSection[],origin:XYZ):LoftSection[] {
  return rings.map(ring=>[...relative(xyz(ring),origin),ring[3],ring[4]]);
}

function makeDigit(guide:Loft,finger:Finger,prefix:string):Group {
  const name=prefix+'-'+finger.name;
  const length=(guide.sections.length-3)*finger.length;
  const hinges=[2,2+length*.42,2+length*.73];
  const tail=2+length;
  const joints=hinges.map(t=>xyz(fingerAt(guide,finger,t)));
  const stages=['base','middle','tip'] as const;
  const curls=stages.map((stage,i)=>{
    const start=hinges[i]-.12;
    const end=i===2?tail:hinges[i+1]+.09;
    const rings=[start,(start+hinges[i])*.5,(hinges[i]+end)*.5,end]
      .map((t,j)=>fingerAt(guide,finger,t,i===2&&j===3?.70:i===2&&j===2?.91:1));
    return {kind:'loft',name:name+'-'+stage,material:guide.material,across:guide.across,
      sections:localRings(rings,joints[i])} satisfies Loft;
  });
  const tip:Group={kind:'group',name:name+'-tip-pivot',at:relative(joints[2],joints[1]),parts:[curls[2]]};
  const middle:Group={kind:'group',name:name+'-middle-pivot',at:relative(joints[1],joints[0]),parts:[curls[1],tip]};
  return {kind:'group',name,at:joints[0],parts:[curls[0],middle]};
}

function splitPalm(guide:Loft,prefix:string,articulatedKnife:boolean):ModelPart[] {
  const {sections,material,across,at,rotation}=guide;
  const wrist:Loft={kind:'loft',name:prefix+'-wrist',material,across,
    sections:[sections[0],sectionAt(sections,.53),sectionAt(sections,.88)]};
  const transition=sectionAt(sections,.68);
  const palm:Loft={kind:'loft',name:guide.name,material,across,sections:[transition,sections[1],sections[2],
    articulatedKnife ? sections[3] : sectionAt(sections,2.15)]};
  const parts=[wrist,palm,...(articulatedKnife?[]:fingers.map(finger=>makeDigit(guide,finger,prefix)))];
  return at||rotation?[{kind:'group',name:prefix+'-hand-shape',at,rotation,parts}]:parts;
}

function splitThumb(guide:Loft):Group {
  const {name,at,rotation,sections,material,across}=guide;
  const base:Loft={kind:'loft',name:name+'-base',material,across,
    sections:[sections[0],sectionAt(sections,.58),sectionAt(sections,1.14)]};
  const joint=xyz(sections[1]);
  const tip:Loft={kind:'loft',name:name+'-tip',material,across,
    sections:localRings([sectionAt(sections,.90),sectionAt(sections,1.55),sections.at(-1)!],joint)};
  return {kind:'group',name,at,rotation,parts:[base,{kind:'group',name:name+'-tip-pivot',at:joint,parts:[tip]}]};
}

function knifePhalanges(guide:Loft):Group {
  const {name,material,at,rotation,across,sections}=guide;
  const final=name==='fingers-tip',end=sections.length-1;
  return {kind:'group',name,at,rotation,parts:fingers.map(finger=>({
    kind:'loft',name:name+'-'+finger.name,material,across,
    sections:sections.map((_,i)=>fingerAt(guide,finger,final&&i===end?i-(1-finger.length):i,final&&i===end?.73:1)),
  }))};
}

export function splitFirstPersonHands(parts:readonly ModelPart[]):ModelPart[] {
  return parts.map(part=>{
    if (part.kind!=='group') return part;
    const names=hands[part.name as keyof typeof hands];
    if (!part.hand || !names) return {...part,parts:splitFirstPersonHands(part.parts)};
    const knife=part.name==='right-hand';
    // Keep existing drafts editable. Only replace a legacy guide once.
    const mapped=part.parts.flatMap<ModelPart>(child=>{
      if (child.kind!=='loft') return [child];
      if (child.name===names.palm&&child.sections.length>=(knife?4:5)&&
          !part.parts.some(other=>other.name===names.prefix+'-wrist')) return splitPalm(child,names.prefix,knife);
      if (child.name===names.thumb&&child.sections.length===3) return [splitThumb(child)];
      if (knife&&(child.name==='fingers-base'||child.name==='fingers-middle'||child.name==='fingers-tip'))
        return [knifePhalanges(child)];
      return [child];
    });
    return {...part,parts:mapped};
  });
}
