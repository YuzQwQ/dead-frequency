import type { LoftSection, ModelPart, ModelRecipe, XYZ } from '../model-parts.ts';
import openHands from './open-hands.json' with { type:'json' };

// Local angles at the existing joints of the open left glove, in degrees.
const rotations:Readonly<Record<string,XYZ>>={
  'left-index':[-31,9,0],
  'left-index-middle-pivot':[-43,3,0],
  'left-index-tip-pivot':[-22,1,0],
  'left-middle':[-36,2,0],
  'left-middle-middle-pivot':[-47,0,0],
  'left-middle-tip-pivot':[-24,0,0],
  'left-ring':[-40,-4,0],
  'left-ring-middle-pivot':[-48,-1,0],
  'left-ring-tip-pivot':[-24,0,0],
  'left-little':[-43,-9,0],
  'left-little-middle-pivot':[-45,-4,0],
  'left-little-tip-pivot':[-21,-1,0],
  'left-thumb':[-7,30,-11],
  'left-thumb-tip-pivot':[-11,24,-4],
};

const thumbSections:Readonly<Record<string,readonly LoftSection[]>>={
  'left-thumb-web':[
    [.025,-.008,-.021,.043,.040],
    [.037,-.014,-.035,.045,.035],
    [.049,-.020,-.047,.033,.027],
    [.056,-.023,-.056,.023,.020],
  ],
  'left-thumb-base':[
    [-.009,.002,.010,.034,.030],
    [.002,-.001,-.001,.037,.034],
    [.016,-.004,-.012,.031,.029],
    [.029,-.008,-.022,.028,.026],
    [.036,-.010,-.027,.025,.024],
  ],
  'left-thumb-tip':[
    [-.006,.0025,.006,.025,.024],
    [.003,-.001,-.003,.029,.026],
    [.017,-.006,-.016,.027,.025],
    [.026,-.009,-.027,.023,.021],
    [.031,-.010,-.032,.018,.016],
    [.034,-.011,-.035,.012,.010],
  ],
};

function curl(part:ModelPart):ModelPart {
  if (part.kind==='loft' && Object.hasOwn(thumbSections,part.name)) return {...part,sections:thumbSections[part.name]};
  if (part.kind!=='group') return part;
  const children=part.parts.map(curl);
  if (!Object.hasOwn(rotations,part.name)) return {...part,parts:children};
  const [x,y,z]=rotations[part.name];
  const radians=Math.PI/180;
  return {...part,parts:children,rotation:[x*radians,y*radians,z*radians]};
}

const left=(openHands as unknown as ModelRecipe).parts.find(part=>part.name==='left-hand')!;
export const leftHandGrip:ModelRecipe={
  materials:openHands.materials,
  parts:[curl({...left,at:[0,0,0],rotation:[0,0,0]})],
};
