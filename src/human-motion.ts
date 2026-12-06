import { Quaternion, Vector3 } from 'three';
import type { Group } from 'three';
import type { HumanModels } from './human-model.ts';

export type HumanPose='stand'|'armed'|'walk'|'run'|'crouch'|'raised45'|'raised90'|'patrol'|'ready';
type Rig=ReturnType<HumanModels['build']>;

// The preview uses the same arm and leg pivots as the game actor.
export function humanMotion(rig:Rig,rifle:Group) {
  const upper=new Vector3(),lower=new Vector3(),elbow=new Vector3(),target=new Vector3();
  const axis=new Vector3(),bend=new Vector3(),direction=new Vector3(),inverse=new Quaternion();
  const glove=new Vector3(0,-.280,-.012);
  const grip=new Vector3(.018,-.210,-.305);
  const support=new Vector3(-.014,-.061,-.695);
  const arms=rig.limbs.filter((_,index)=>index%2===0);
  const legs=rig.limbs.filter((_,index)=>index%2===1);
  const forearms=arms.map(arm=>arm.getObjectByName('forearm joint')!);
  const shins=legs.map(leg=>leg.getObjectByName('shin joint')!);
  const shoes=shins.map(shin=>shin.getObjectByName('footwear')!);
  const waist=rig.root.getObjectByName('lower wear')!;
  rifle.scale.setScalar(.42);
  rig.torso.add(rifle);

  function aimArm(index:number,point:Vector3) {
    const arm=arms[index],forearm=forearms[index];
    glove.x=index===0?.026:-.026;
    target.copy(point).applyMatrix4(rifle.matrix);
    axis.copy(target).sub(arm.position);
    const a=forearm.position.length(),b=glove.length();
    const distance=Math.min(axis.length(),a+b-.004);
    axis.normalize();
    const along=(a*a+distance*distance-b*b)/(2*distance);
    bend.set(index===0 ? -.22 : .28,-1,.15);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    elbow.copy(arm.position).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    upper.copy(elbow).sub(arm.position).normalize();
    arm.quaternion.setFromUnitVectors(direction.copy(forearm.position).normalize(),upper);
    inverse.copy(arm.quaternion).invert();
    lower.copy(target).sub(elbow).normalize().applyQuaternion(inverse);
    forearm.quaternion.setFromUnitVectors(direction.copy(glove).normalize(),lower);
  }

  return (mode:HumanPose,phase:number)=>{
    const armed=mode==='armed'||mode==='run'||mode==='patrol'||mode==='ready',running=mode==='run';
    const moving=mode==='walk'||running;
    const crouch=mode==='crouch',drop=crouch?.218:0;
    const armRaise=mode==='raised45' ? Math.PI/4 : mode==='raised90' ? Math.PI/2 : 0;
    const swing=moving ? Math.sin(phase) : 0;
    rig.torso.rotation.set(moving ? running?.13:.055 : crouch?-.19:0,0,swing*.027);
    rig.torso.position.y=.94-drop+Math.abs(swing)*(running?.041:.022);
    waist.position.y=-drop;
    rifle.visible=armed;
    if (armed) {
      rifle.position.set(.136,.314-Math.abs(swing)*.033,-.210);
      const patrol=mode==='patrol',ready=mode==='ready';
      rifle.rotation.set(patrol?-.31:running?-.15:-.035,ready?.13:.69,.025+swing*.065);
      rifle.updateMatrix();
      aimArm(0,support);
      aimArm(1,grip);
    } else for (let i=0;i<2;i++) {
      const side=i===0?-1:1;
      if (armRaise) {
        arms[i].rotation.set(0,0,side*armRaise);
        forearms[i].rotation.set(0,0,0);
      } else {
        arms[i].rotation.set(.035-side*swing*.31,0,side*.087);
        forearms[i].rotation.set(.20+Math.max(0,-side*swing)*.22,0,0);
      }
    }
    for (let i=0;i<2;i++) {
      const side=i===0?-1:1;
      const stride=side*swing;
      legs[i].position.y=.87-drop;
      legs[i].rotation.set(crouch?.64:stride*(running?.70:.43),side*.065,side*.032);
      shins[i].rotation.x=crouch?-1.28:moving?-Math.max(0,-stride)*(running?.88:.48):0;
      const footAngle=crouch?.64:0,ankle=-.322;
      shoes[i].rotation.x=footAngle;
      shoes[i].position.set(0,ankle*(1-Math.cos(footAngle)),-ankle*Math.sin(footAngle));
    }
    rig.updateJoints();
  };
}
