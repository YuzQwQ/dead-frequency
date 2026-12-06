import { Box3, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import type { ActorModel } from './assets.ts';
import type { HitRegion } from './ballistics-data.ts';

type Vec=readonly [number,number,number];
type BodyPose={x:number;z:number;feet:number;yaw:number;bodyHeight:number;phase:number;speed:number};
type Volume={region:HitRegion;box:Box3;matrix:Matrix4};
const yAxis=new Vector3(0,1,0),xAxis=new Vector3(1,0,0);
const location=new Vector3(),scale=new Vector3(),rotation=new Quaternion();
const inverse=new Matrix4(),localRay=new Ray(),point=new Vector3();
const box=(center:Vec,half:Vec)=>new Box3(
  new Vector3(center[0]-half[0],center[1]-half[1],center[2]-half[2]),
  new Vector3(center[0]+half[0],center[1]+half[1],center[2]+half[2]),
);
const head=box([0,.088,0],[.146,.152,.131]);
const chest=box([0,.287,.007],[.252,.148,.151]);
const abdomen=box([0,.013,.008],[.192,.155,.133]);
const upperArm=box([0,-.112,0],[.08,.14,.082]);
const lowerArm=box([0,-.167,0],[.081,.179,.077]);
const thigh=box([0,-.175,.015],[.102,.215,.109]);
const shin=box([0,-.221,-.012],[.093,.246,.118]);
const sides=[
  {sign:-1,arm:'leftArm',leg:'leftLeg'},
  {sign:1,arm:'rightArm',leg:'rightLeg'},
] as const;

export function actorVolumes(actor:ActorModel):Volume[] {
  actor.root.updateMatrixWorld(true);
  const volumes:Volume[]=[
    {region:'head',box:head,matrix:actor.head.matrixWorld},
    {region:'chest',box:chest,matrix:actor.torso.matrixWorld},
    {region:'abdomen',box:abdomen,matrix:actor.torso.matrixWorld},
  ];
  for (const [i,limb] of actor.limbs.entries()) {
    const arm=i%2===0;
    const side=sides[Math.floor(i/2)],region=arm?side.arm:side.leg;
    volumes.push({region,box:arm?upperArm:thigh,matrix:limb.matrixWorld});
    const joint=limb.children.find(child=>child.name===(arm?'forearm joint':'shin joint'));
    if (joint) volumes.push({region,box:arm?lowerArm:shin,matrix:joint.matrixWorld});
  }
  return volumes;
}

export function playerVolumes(pose:BodyPose):Volume[] {
  const factor=pose.bodyHeight/1.76,swing=Math.sin(pose.phase)*Math.min(1,pose.speed/4);
  const transform=new Matrix4().compose(location.set(pose.x,pose.feet,pose.z),
    rotation.setFromAxisAngle(yAxis,pose.yaw),scale.set(1,factor,1));
  const joint=(parent:Matrix4,x:number,y:number,z:number,angle=0)=>new Matrix4().compose(
    location.set(x,y,z),rotation.setFromAxisAngle(xAxis,angle),scale.set(1,1,1)).premultiply(parent);
  const torso=joint(transform,0,.94+Math.abs(swing)*.035,0,Math.abs(swing)*.07);
  return [{region:'head',box:head,matrix:joint(torso,0,.57,0)},
    {region:'chest',box:chest,matrix:torso},{region:'abdomen',box:abdomen,matrix:torso},
    ...sides.flatMap(({sign,arm,leg}):Volume[]=>{
      const stride=sign*swing;
      const shoulder=joint(torso,sign*.31,.32,0,-.33-stride*.31);
      const hip=joint(transform,sign*.135,.87,.015,stride*.42);
      return [
        {region:arm,box:upperArm,matrix:shoulder},
        {region:arm,box:lowerArm,matrix:joint(shoulder,0,-.252,-.01,.20+Math.max(0,-stride)*.22)},
        {region:leg,box:thigh,matrix:hip},
        {region:leg,box:shin,matrix:joint(hip,0,-.388,.007)},
      ];
    })];
}

export function traceHuman(ray:Ray,range:number,volumes:readonly Volume[]) {
  let length=range,region:HitRegion|undefined;
  for (const volume of volumes) {
    inverse.copy(volume.matrix).invert();
    localRay.copy(ray).applyMatrix4(inverse);
    const hit=volume.box.containsPoint(localRay.origin)?localRay.origin:localRay.intersectBox(volume.box,point);
    if (!hit) continue;
    const distance=point.copy(hit).applyMatrix4(volume.matrix).distanceTo(ray.origin);
    if (distance>=length) continue;
    length=distance;region=volume.region;
  }
  return region?{length,region}:undefined;
}
