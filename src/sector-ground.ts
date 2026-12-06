export type GroundArea={x1:number;z1:number;x2:number;z2:number};
export type GroundPatch<S extends string>=GroundArea & {surface:S};

export const groundArea=(x1:number,z1:number,x2:number,z2:number):GroundArea=>({x1,z1,x2,z2});
export const groundPatch=<S extends string>(surface:S,x1:number,z1:number,x2:number,z2:number):GroundPatch<S>=>
  ({...groundArea(x1,z1,x2,z2),surface});

export function groundSurfaceAt<S extends string>(patches:readonly GroundPatch<S>[],fallback:S,x:number,z:number):S {
  for (let i=patches.length-1;i>=0;i--) {
    const patch=patches[i];
    if (x>=patch.x1&&x<patch.x2&&z>=patch.z1&&z<patch.z2) return patch.surface;
  }
  return fallback;
}

// Partition adjoining strips instead of layering coplanar textures.
export function groundStrips<S extends string>({x1,z1,x2,z2}:GroundArea,patches:readonly GroundPatch<S>[],fallback:S) {
  const xs=[...new Set([x1,x2,...patches.flatMap(p=>[p.x1,p.x2])])].filter(x=>x>=x1&&x<=x2).sort((a,b)=>a-b);
  const zs=[...new Set([z1,z2,...patches.flatMap(p=>[p.z1,p.z2])])].filter(z=>z>=z1&&z<=z2).sort((a,b)=>a-b);
  return zs.slice(0,-1).flatMap((z,i)=>{
    const endZ=zs[i+1],midZ=(z+endZ)/2;
    const strips:GroundPatch<S>[]=[];
    for (const [index,x] of xs.slice(0,-1).entries()) {
      const endX=xs[index+1],surface=groundSurfaceAt(patches,fallback,(x+endX)/2,midZ);
      const previous=strips.at(-1);
      if (previous?.surface===surface) previous.x2=endX;
      else strips.push(groundPatch(surface,x,z,endX,endZ));
    }
    return strips;
  });
}

export function outsideGround(rect:GroundArea,cutout:GroundArea):GroundArea[] {
  const loX=Math.max(rect.x1,cutout.x1),hiX=Math.min(rect.x2,cutout.x2);
  const loZ=Math.max(rect.z1,cutout.z1),hiZ=Math.min(rect.z2,cutout.z2);
  if (loX>=hiX||loZ>=hiZ) return [rect];
  return [
    groundArea(rect.x1,rect.z1,rect.x2,loZ),groundArea(rect.x1,hiZ,rect.x2,rect.z2),
    groundArea(rect.x1,loZ,loX,hiZ),groundArea(hiX,loZ,rect.x2,hiZ),
  ].filter(part=>part.x2>part.x1&&part.z2>part.z1);
}
