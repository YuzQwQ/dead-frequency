import { surfaceNormal } from '../collision.ts';
import type { Collision, Normal } from '../collision.ts';
import type { Position } from './smoke-zone.ts';
import { simulationStep } from '../game-time.ts';

const clearance=.035;
const previewSeconds=3.5;
export const previewVertices=Math.ceil(previewSeconds/simulationStep)+1;

export function throwOrigin(collision:Collision,x:number,eyeY:number,z:number,yaw:number):Position {
  const right=.30,forward=.48,y=eyeY-.19;
  const dx=Math.cos(yaw)*right-Math.sin(yaw)*forward;
  const dz=-Math.sin(yaw)*right-Math.cos(yaw)*forward;
  const reach=Math.hypot(dx,dz),nx=dx/reach,nz=dz/reach;
  const {distance,hit}=collision.cast(x,y,z,nx,0,nz,reach,clearance);
  const travel=hit ? Math.max(0,distance-.005) : reach;
  return {x:x+nx*travel,y,z:z+nz*travel};
}

export function throwVelocity(low:boolean,yaw:number,pitch:number):Position {
  const speed=low?5.4:13.4, direction=pitch+(low?-.13:.20);
  return {x:-Math.sin(yaw)*Math.cos(direction)*speed,y:Math.sin(direction)*speed,z:-Math.cos(yaw)*Math.cos(direction)*speed};
}

export function sampleTrajectory(collision:Collision,points:Float32Array,origin:Position,low:boolean,yaw:number,pitch:number,timeout:number) {
  const position={...origin},velocity=throwVelocity(low,yaw,pitch);
  const steps=Math.ceil(Math.min(timeout,previewSeconds)/simulationStep);
  points.set([position.x,position.y,position.z],0);
  for (let step=1;step<=steps;step++) {
    const contact=moveThrowable(position,velocity,simulationStep,collision);
    const offset=step*3;
    points[offset]=position.x;points[offset+1]=position.y;points[offset+2]=position.z;
    if (contact) return step+1;
  }
  return steps+1;
}

export function moveThrowable(position:Position,velocity:Position,dt:number,collision:Collision):Normal|undefined {
  if (velocity.x===0 && velocity.y===0 && velocity.z===0) return;
  velocity.y-=13*dt;
  const length=Math.hypot(velocity.x,velocity.y,velocity.z);
  if (length===0) return;
  const dx=velocity.x/length,dy=velocity.y/length,dz=velocity.z/length,range=length*dt;
  const {distance,hit}=collision.cast(position.x,position.y,position.z,dx,dy,dz,range,clearance);
  const ground=dy<0 ? Math.max(0,(position.y-clearance)/-dy) : Infinity;
  const travel=Math.min(distance,ground);
  position.x+=dx*travel;position.y+=dy*travel;position.z+=dz*travel;
  const normal:Normal|undefined=ground<=distance ? [0,1,0] : hit ? surfaceNormal(hit,position.x,position.y,position.z) : undefined;
  if (!normal) return;
  const [nx,ny,nz]=normal;
  position.x+=nx*.004;position.y+=ny*.004;position.z+=nz*.004;
  const inward=Math.min(0,nx*velocity.x+ny*velocity.y+nz*velocity.z)*1.6;
  velocity.x=(velocity.x-nx*inward)*.68;
  velocity.y=(velocity.y-ny*inward)*.68;
  velocity.z=(velocity.z-nz*inward)*.68;
  if (ny===1 && Math.abs(velocity.y)<.75) velocity.x=velocity.y=velocity.z=0;
  return normal;
}
