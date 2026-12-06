import type { PropBuild } from '../props.ts';

type HandguardFamily='ar56'|'g36c'|'akm';
type HandguardFinish={upper:number;lower:number;collar:number;mark?:number};
const metal=0x343e43, dark=0x20282c, edge=0x4e585c;

/** Cosmetic game geometry. The returned point is local to the lower accessory rail. */
export function buildModularHandguard(add:PropBuild,family:HandguardFamily,finish?:HandguardFinish):[number,number,number] {
  const ar=family==='ar56', ak=family==='akm';
  const shell=ak?0x464e43:metal;
  const length=ar?.50:ak?.43:.44;
  const width=ar?.135:ak?.144:.152;
  const lowerY=ak?-.076:-.091;
  if (ak) {
    add('barrel',finish?.upper??dark,0,.047,-.016,.108,length*.87,.091,Math.PI/2);
    add('barrel',finish?.lower??shell,0,-.021,0,width,length,.114,Math.PI/2);
    add('box',finish?.collar??edge,0,.006,length*.43,width*.94,.061,.043);
    if (finish?.mark!==undefined) for (const side of [-1,1]) {
      // Seat the short mark on the lower shell facet below the vent row.
      add('box',finish.mark,side*.0647,-.035,-.085,.0016,.0065,.070,0,0,-side*.482);
    }
  } else {
    add('barrel',shell,0,-.003,0,width,length,.173,Math.PI/2);
    add('box',metal,0,.075,ar?0:.048,width*.72,.030,ar?length*.96:length*.78);
    if (!ar) add('box',dark,0,.007,-length*.48,width*.80,.121,.027);
  }

  const vents=ar?5:ak?4:3;
  for (const side of [-1,1]) {
    for (let i=0;i<vents;i++) {
      const z=(i-(vents-1)/2)*length/(vents+1);
      add('box',dark,side*(width*.5-.002),ak?-.022:.013,z,.006,ak?.012:.017,ar?.049:.041);
    }
    if (!ar&&!ak) {
      add('box',edge,side*(width*.47),-.039,-.039,.014,.026,.190);
      for (const z of [-.103,-.06,-.017,.026]) add('box',dark,side*(width*.51),-.037,z,.011,.030,.019);
    }
  }

  const railZ=ak?-.028:0;
  const railLength=length*(ar?.78:ak?.63:.84);
  add('box',dark,0,lowerY,railZ,width*.58,.023,railLength);
  const teeth=ar?8:ak?5:6;
  for (let i=0;i<teeth;i++) {
    const z=railZ+(i-(teeth-1)/2)*railLength/teeth;
    add('box',edge,0,lowerY-.016,z,width*.68,.012,railLength/teeth*.56);
  }
  return [0,lowerY-.022,railZ];
}
