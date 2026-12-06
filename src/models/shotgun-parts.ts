import { Box3, Group, MathUtils } from 'three';
import type { ModelRecipe } from '../model-parts.ts';
import { parseModel } from './format.ts';
import shotguns from './shotgun-attachments.json' with {type:'json'};
import handguard from './s12k-modular-handguard.json' with {type:'json'};

const recipes=Object.fromEntries(shotguns.variants.map(part=>
  [part.id,parseModel({materials:shotguns.materials,parts:part.parts},'knife')]));
export const shotgunPartRecipes:Partial<Record<string,ModelRecipe>>={
  ...recipes,handguard_s12k_modular:parseModel(handguard,'knife'),
};

export function mountS12kDrum(drum:Group) {
  const neck=drum.getObjectByName('neck')!;
  const collar=drum.getObjectByName('short-neck')!;
  const disc=drum.getObjectByName('round-body')!;
  const faces=drum.children.filter(part=>part!==neck&&part!==collar);

  // The display asset shows the disc broadside. Only the installed clone turns and seats higher.
  const pitch=new Group();
  pitch.position.set(0,.191,-.010);
  drum.add(pitch);
  const discMount=new Group();
  pitch.worldToLocal(new Box3().setFromObject(disc).getCenter(discMount.position));
  pitch.add(discMount);
  for (const face of faces) discMount.attach(face);

  const collarMount=new Group();
  pitch.worldToLocal(new Box3().setFromObject(collar).getCenter(collarMount.position));
  pitch.add(collarMount);
  collarMount.attach(collar);
  discMount.rotation.y=collarMount.rotation.y=Math.PI/2;
  pitch.rotation.x=MathUtils.degToRad(15);
  drum.position.y=.012;
  collarMount.position.y-=drum.position.y;
}
