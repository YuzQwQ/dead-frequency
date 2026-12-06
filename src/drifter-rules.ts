export const drifterRules={
  coreY:1.25,charge:.7,interval:3,recovery:.43,dissolve:.82,
  retreat:5,idealMin:7,idealMax:12,leash:22,spawnWeight:.30,
  boltSpeed:8,boltRange:20,boltRadius:.10,weakpoint:1.5,
} as const;

type XYZ={x:number;y:number;z:number};
type Body={x:number;z:number;feet:number;height:number;radius:number};

/** Swept bolt against the target's vertical body capsule. Direction is normalized. */
export function boltContact(p:XYZ,d:XYZ,body:Body,limit:number) {
  const radius=body.radius+drifterRules.boltRadius;
  const dx=p.x-body.x,dz=p.z-body.z;
  const low=body.feet+body.radius,high=body.feet+body.height-body.radius;
  const yClosest=Math.min(high,Math.max(low,p.y));
  if (dx*dx+dz*dz+(p.y-yClosest)**2<=radius*radius) return 0;
  let best=limit;
  for (const y of [low,high]) {
    const dy=p.y-y,b=dx*d.x+dy*d.y+dz*d.z;
    const discriminant=b*b-dx*dx-dy*dy-dz*dz+radius*radius;
    if (discriminant<0) continue;
    const t=-b-Math.sqrt(discriminant);
    if (t>=0 && t<best) best=t;
  }
  const a=d.x*d.x+d.z*d.z,b=dx*d.x+dz*d.z,c=dx*dx+dz*dz-radius*radius;
  const discriminant=b*b-a*c;
  if (a>1e-8 && discriminant>=0) {
    const t=(-b-Math.sqrt(discriminant))/a,y=p.y+t*d.y;
    if (t>=0 && t<best && y>=low && y<=high) best=t;
  }
  return best<limit ? best : undefined;
}
