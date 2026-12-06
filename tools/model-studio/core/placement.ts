import { Box3, Euler, MathUtils, Matrix4, Vector3 } from 'three';
import type { Axis, Face, Part, Vec } from './protocol.ts';

const v=(values:Vec)=>new Vector3(...values);
const directions:Record<Axis,Vec>={x:[1,0,0],y:[0,1,0],z:[0,0,1]};
// u points right and v up when the face is viewed from outside.
const frames:Record<Face,[n:Vec,u:Vec,v:Vec]>={
  front:[[0,0,1],[1,0,0],[0,1,0]],back:[[0,0,-1],[-1,0,0],[0,1,0]],
  right:[[1,0,0],[0,0,-1],[0,1,0]],left:[[-1,0,0],[0,0,1],[0,1,0]],
  top:[[0,1,0],[1,0,0],[0,0,-1]],bottom:[[0,-1,0],[1,0,0],[0,0,1]],
};
const anchors:Record<string,[number,number]>={
  top_left:[-1,1],top_center:[0,1],top_right:[1,1],center_left:[-1,0],center:[0,0],center_right:[1,0],
  bottom_left:[-1,-1],bottom_center:[0,-1],bottom_right:[1,-1],
};

export function rotation(part:Part) {
  const [x,y,z]=part.rotation??[0,0,0];
  return new Matrix4().makeRotationFromEuler(new Euler(MathUtils.degToRad(x),MathUtils.degToRad(y),MathUtils.degToRad(z),'XYZ'));
}

export function attachments(rule:NonNullable<Part['attach']>,target:Box3,child:Box3) {
  const [normal,u,w]=frames[rule.face].map(v);
  const targetCenter=target.getCenter(new Vector3()),childCenter=child.getCenter(new Vector3());
  const projection=(bounds:Box3,axis:Vector3)=>bounds.getSize(new Vector3())
    .dot(new Vector3(Math.abs(axis.x),Math.abs(axis.y),Math.abs(axis.z)))/2;
  const halfU=projection(target,u)-projection(child,u)-(rule.inset??0);
  const halfV=projection(target,w)-projection(child,w)-(rule.inset??0);
  const placement=rule.placement??'center';
  const singles:readonly [number,number][]=placement==='four_corners' ? [anchors.top_left,anchors.top_right,anchors.bottom_left,anchors.bottom_right]
    : placement==='two_edges' ? (rule.axis==='v' ? [[0,1],[0,-1]] : [[-1,0],[1,0]])
    : placement==='custom' ? [[rule.uv![0]*2-1,rule.uv![1]*2-1]] : [anchors[placement]];
  const center=targetCenter.sub(childCenter)
    .addScaledVector(normal,projection(target,normal)+projection(child,normal)+(rule.gap??0))
    .add(v(rule.offset??[0,0,0]));
  const overhang=singles.some(([u,v])=>(u!==0 && halfU< -1e-7)||(v!==0 && halfV< -1e-7));
  return {positions:singles.map(([x,y])=>center.clone().addScaledVector(u,x*Math.max(0,halfU)).addScaledVector(w,y*Math.max(0,halfV))),overhang};
}

export function repeats(rule:Part['repeat']) {
  if (!rule) return [new Vector3()];
  const step=rule.spacing??rule.span!/(rule.count-1);
  return Array.from({length:rule.count},(_,i)=>v(directions[rule.axis]).multiplyScalar(i*step));
}

export function reflection(axis:Axis) {
  const [x,y,z]=directions[axis];
  return new Matrix4().makeScale(1-2*x,1-2*y,1-2*z);
}
