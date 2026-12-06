import * as T from 'three';
import { enemyTypes } from './data.ts';
import { boltContact, drifterRules } from './drifter-rules.ts';
import type { Collision } from './collision.ts';

type Point3={x:number;y:number;z:number};
type Target={x:number;z:number;feet:number;height:number;radius:number;hit:(source:Point3,damage:number,attackerId:string)=>void};
type Bolt={model:T.Group;direction:T.Vector3;remaining:number;source:Point3;damage:number;attackerId:string};
const forward=new T.Vector3(0,0,-1);

export class DrifterBolts {
  private readonly active:Bolt[]=[];
  private readonly geometry=new T.IcosahedronGeometry(1,0);
  private readonly material=new T.MeshBasicMaterial({color:0xd7baff});
  private readonly trail=new T.MeshBasicMaterial({color:0xba91ff,transparent:true,opacity:.49,depthWrite:false});

  constructor(private readonly scene:T.Group,private readonly collision:Collision,
    private readonly impact:(point:Point3)=>void) {}

  get count() {return this.active.length;}

  launch(x:number,y:number,z:number,target:Point3,damage=enemyTypes.drifter.damage,attackerId='unknown') {
    const direction=new T.Vector3(target.x-x,target.y-y,target.z-z).normalize();
    if (!direction.lengthSq()) return;
    const model=new T.Group();model.name='drifter-bolt';
    model.position.set(x,y,z);model.quaternion.setFromUnitVectors(forward,direction);
    const head=new T.Mesh(this.geometry,this.material);head.scale.setScalar(drifterRules.boltRadius);model.add(head);
    for (let i=0;i<3;i++) {
      const mark=new T.Mesh(this.geometry,this.trail),width=.048-i*.012;
      mark.position.z=.125+i*.095;mark.scale.set(width,width,width*1.55);model.add(mark);
    }
    this.scene.add(model);this.active.push({model,direction,remaining:drifterRules.boltRange,source:{x,y,z},damage,attackerId});
  }

  update(dt:number,targets:readonly Target[]) {
    const {boltSpeed,boltRadius}=drifterRules;
    for (let i=this.active.length-1;i>=0;i--) {
      const bolt=this.active[i],p=bolt.model.position,d=bolt.direction;
      const step=Math.min(bolt.remaining,boltSpeed*dt);
      const wall=this.collision.cast(p.x,p.y,p.z,d.x,d.y,d.z,step,boltRadius);
      const floor=d.y<0 ? Math.max(0,(boltRadius-p.y)/d.y) : Infinity;
      let distance=Math.min(wall.distance,floor),target:Target|undefined;
      for (const body of targets) {
        const contact=boltContact(p,d,body,distance);
        if (contact!==undefined) {distance=contact;target=body;}
      }
      p.addScaledVector(d,distance);bolt.remaining-=distance;
      if (!target && !wall.hit && floor>step && bolt.remaining>1e-6) continue;
      target?.hit(bolt.source,bolt.damage,bolt.attackerId);
      if (target || wall.hit || floor<=step) this.impact(p);
      bolt.model.removeFromParent();this.active.splice(i,1);
    }
  }

  dispose() {
    this.active.forEach(bolt=>bolt.model.removeFromParent());this.active.length=0;
    this.geometry.dispose();this.material.dispose();this.trail.dispose();
  }
}
