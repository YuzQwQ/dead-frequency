import type { GunGlbFit, GunGlbMounts } from '../assets.ts';
import type { Rifle545Id } from '../data.ts';

// The three GLBs use the same exported scale and origin as the AKM model.
export const akPlatformGlbFit:GunGlbFit={scale:2.054,position:[0,-.501,-.769]};

// Mounts are measured after converting the GLBs into game model space.
export const rifle545Mounts:Record<Rifle545Id,GunGlbMounts>={
  aks74u:{
    optic:[.187654,-.598518,.014],
    muzzle:{exit:[.000351,.028466,-1.461955],barrel:'barrel-front',parts:['muzzle']},
    hands:{'firing-hand':[0,.005,-.076]},
  },
  ak12:{
    optic:[.189144,-.719704,0],
    muzzle:{exit:[0,.045364,-1.777514],barrel:'barrel',
      parts:['muzzle-neck','muzzle','muzzle-port-frame-left','muzzle-port-frame-right','muzzle-end']},
    foregrip:[0,-.024061,-1.196746],
    hands:{'firing-hand':[0,.034,-.15],'support-hand':[0,.027,-.32]},
  },
  nl545gp:{
    optic:[.152172,-.686840,0],
    muzzle:{exit:[0,.037148,-1.820648],barrel:'barrel',parts:['muzzle','muzzle-flutes-left','muzzle-flutes-right']},
    foregrip:[0,-.024467,-1.280373],
    hands:{'firing-hand':[0,.044,-.161],'support-hand':[0,.027,-.35]},
  },
};
