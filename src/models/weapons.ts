import type { WeaponId } from '../data.ts';
import type { ModelRecipe, XYZ } from '../model-parts.ts';
import type { GunGlbFit } from '../assets.ts';
import { parseModel } from './format.ts';
import p12 from './p12.json' with { type:'json' };
import { ar56Model, ar56ModularModel } from './ar56-model.ts';
import akm from './akm.json' with { type:'json' };
import k9 from './k9.json' with { type:'json' };
import mp5 from './mp5.json' with { type:'json' };
import g36c from './g36c.json' with { type:'json' };
import sks from './sks.json' with { type:'json' };
import uzi from './uzi.json' with { type:'json' };
import scar from './scar.json' with { type:'json' };
import mk47 from './mk47.json' with { type:'json' };
import aug from './aug.json' with { type:'json' };
import hk416 from './hk416.json' with { type:'json' };
import s12k from './s12k.json' with { type:'json' };
import { ak308Recipe, falRecipe, scarHeavyRecipe } from './battle-rifles.ts';
import { mosinRecipe, sv98Recipe, svdRecipe } from './precision-rifles.ts';

export type WeaponRecipe = ModelRecipe & {
  concept:string;
  muzzle:XYZ;
  sightHeight:number;
  viewDepth?:number;
  motion?:{part:string; travel:XYZ};
};

export const ar56ModularRecipe=parseModel(ar56ModularModel,'ar56') as WeaponRecipe;
const akmRecipe=parseModel(akm,'akm') as WeaponRecipe;
const scarRecipe=parseModel(scar,'scar') as WeaponRecipe;

// Both prototypes are authored at the same scale. The offset seats each grip in game space.
export const rifle556Fits = {
  aug:{scale:2,position:[0,-.485,-.24]},
  hk416:{scale:2,position:[0,-.485,-.565]},
} satisfies Record<'aug'|'hk416',GunGlbFit>;

function fittedRecipe(id:WeaponId,source:unknown,fit:GunGlbFit,firingOffset:XYZ,supportOffset:XYZ):WeaponRecipe {
  const body=parseModel(source,id) as WeaponRecipe;
  const {scale,position}=fit;
  const hands=scarRecipe.parts.filter(part=>part.hand).map(part=>{
    const offset=part.name==='firing-hand'?firingOffset:supportOffset;
    const [x,y,z]=part.at??[0,0,0];
    return {...part,at:[x+offset[0],y+offset[1],z+offset[2]] as XYZ};
  });
  const [x,y,z]=body.muzzle;
  return {...body,materials:{...scarRecipe.materials,...body.materials},
    muzzle:[x*scale+position[0],y*scale+position[1],z*scale+position[2]],
    sightHeight:body.sightHeight*scale+position[1],
    parts:[{kind:'group',name:'prototype-body',at:position,scale,parts:body.parts},...hands],
  };
}

export const weaponRecipes:Record<WeaponId,WeaponRecipe> = {
  p12:parseModel(p12,'p12') as WeaponRecipe,
  ar56:parseModel(ar56Model,'ar56') as WeaponRecipe,
  akm:akmRecipe,
  // Keep the existing hands and provide an AK-platform fallback if the GLB cannot load.
  aks74u:akmRecipe,
  ak12:akmRecipe,
  nl545gp:akmRecipe,
  k9:parseModel(k9,'k9') as WeaponRecipe,
  mp5:parseModel(mp5,'mp5') as WeaponRecipe,
  g36c:parseModel(g36c,'g36c') as WeaponRecipe,
  aug:fittedRecipe('aug',aug,rifle556Fits.aug,[0,.015,0],[0,-.09,.085]),
  hk416:fittedRecipe('hk416',hk416,rifle556Fits.hk416,[0,.022,0],[0,-.015,-.055]),
  s12k:fittedRecipe('s12k',s12k,{scale:2,position:[0,-.458,-.686]},[0,.044,0],[0,.012,-.16]),
  sks:parseModel(sks,'sks') as WeaponRecipe,
  uzi:parseModel(uzi,'uzi') as WeaponRecipe,
  scar:scarRecipe,
  fal:falRecipe(akmRecipe),
  scarh:scarHeavyRecipe(scarRecipe),
  ak308:ak308Recipe(akmRecipe),
  mosin:mosinRecipe(scarRecipe),
  sv98:sv98Recipe(scarRecipe),
  svd:svdRecipe(scarRecipe),
  mk47:parseModel(mk47,'mk47') as WeaponRecipe,
};
