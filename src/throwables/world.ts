import type { Group, Quaternion } from 'three';
import { throwables } from './definitions.ts';
import type { ThrowableEffect, ThrowableId } from './definitions.ts';
import type { Collision } from '../collision.ts';
import { SmokeZone } from './smoke-zone.ts';
import type { Position } from './smoke-zone.ts';
import { moveThrowable, previewVertices, sampleTrajectory, throwVelocity } from './physics.ts';
import { ThrowableRendering } from './rendering.ts';

export type ThrowableActor={x:number;z:number;y:number;eyeY:number;yaw:number;pitch:number;
  hurt:(amount:number,label:string,origin:Position,damageType:'blast'|'fire')=>void;flash:(strength:number,duration:number)=>void};
type Entity={id:ThrowableId; position:Position;velocity:Position;age:number;model:Group};
type Fire=Extract<ThrowableEffect,{kind:'fire'}>;
type FireZone={position:Position;config:Fire;age:number;next:number;model:ReturnType<ThrowableRendering['fire']>};

export class ThrowableWorld {
  private readonly entities:Entity[]=[];
  private readonly smoke:{zone:SmokeZone;model:ReturnType<ThrowableRendering['smoke']>}[]=[];
  private readonly fires:FireZone[]=[];
  private readonly blasts:{age:number;model:ReturnType<ThrowableRendering['blast']>}[]=[];
  private readonly rendering:ThrowableRendering;
  private readonly trajectoryPoints=new Float32Array(previewVertices*3);
  private serial=0;
  private flashLeft=0;
  private flashDuration=1;
  private flashPeak=0;
  private shakeLeft=0;
  private shakePeak=0;
  private fog=0;
  get flash() {return this.flashPeak*(this.flashLeft/this.flashDuration)**1.5;}
  get shake() {return this.shakePeak*(this.shakeLeft/.34)*Math.sin(this.shakeLeft*64);}
  get smokeFog() {return this.fog;}

  constructor(private root:Group,private collision:Collision,private prop:(id:ThrowableId)=>Group,
    private actors:()=>Iterable<ThrowableActor>,private cue:(kind:ThrowableEffect['kind'],origin:Position)=>void,
    private debug=false) {
    this.rendering=new ThrowableRendering(root,this.trajectoryPoints);
  }

  launch(id:ThrowableId,low:boolean,x:number,y:number,z:number,yaw:number,pitch:number) {
    const model=this.prop(id);
    model.position.set(x,y,z);
    this.root.add(model);
    this.entities.push({id,position:{x,y,z},velocity:throwVelocity(low,yaw,pitch),age:0,model});
  }

  preview(id:ThrowableId|undefined,low:boolean,origin:Position|undefined,yaw:number,pitch:number) {
    const count=id && origin ? sampleTrajectory(this.collision,this.trajectoryPoints,origin,low,yaw,pitch,throwables[id].timeout) : 0;
    this.rendering.preview(count);
  }

  blocksSight(x:number,y:number,z:number,tx:number,ty:number,tz:number) {
    return this.smoke.some(({zone})=>zone.occlusionActive && zone.intersects(x,y,z,tx,ty,tz));
  }

  flashPlayer(strength:number,duration:number) {
    if (strength<this.flash && duration<=this.flashLeft) return;
    const peak=Math.max(strength,this.flash);
    this.flashLeft=this.flashDuration=Math.max(duration,this.flashLeft);
    this.flashPeak=peak;
  }

  update(dt:number,camera:Position) {
    this.flashLeft=Math.max(0,this.flashLeft-dt);
    this.shakeLeft=Math.max(0,this.shakeLeft-dt);
    for (let i=this.smoke.length-1;i>=0;i--) {
      const {zone,model}=this.smoke[i];
      zone.advance(dt);
      if (zone.age>=zone.config.lifetime) {model.dispose();this.smoke.splice(i,1);}
    }
    const inside=this.smoke.some(({zone})=>zone.occlusionActive && zone.contains(camera.x,camera.y,camera.z));
    const goal=inside?1:0;
    this.fog+=(goal-this.fog)*(1-Math.exp(-dt*15));
    if (Math.abs(goal-this.fog)<.002) this.fog=goal;

    for (let i=this.fires.length-1;i>=0;i--) {
      const fire=this.fires[i],{config,position,model}=fire;
      fire.age+=dt;
      while (fire.next<=Math.min(fire.age+1e-8,config.lifetime)) {
        for (const actor of this.actors()) {
          if (actor.y<position.y-.22 || actor.y>position.y+config.height ||
              (actor.x-position.x)**2+(actor.z-position.z)**2>config.radius**2) continue;
          if (this.collision.visible(position.x,position.y+.2,position.z,actor.x,actor.y+.4,actor.z))
            actor.hurt(config.damage,'火焰',position,'fire');
        }
        fire.next+=config.interval;
      }
      if (fire.age+1e-8>=config.lifetime) {model.dispose();this.fires.splice(i,1);}
      else model.animate(fire.age,config.lifetime-fire.age);
    }
    for (let i=this.blasts.length-1;i>=0;i--) {
      const effect=this.blasts[i];
      effect.age+=dt;
      if (effect.age>=.32) {effect.model.dispose();this.blasts.splice(i,1);}
      else effect.model.animate(effect.age);
    }

    for (let i=this.entities.length-1;i>=0;i--) {
      const entity=this.entities[i],{id,position,velocity,model}=entity;
      const def=throwables[id];
      entity.age+=dt;
      const contact=moveThrowable(position,velocity,dt,this.collision);
      model.position.set(position.x,position.y,position.z);
      if (Math.abs(velocity.x)+Math.abs(velocity.z)+Math.abs(velocity.y)>0) {
        model.rotation.x+=dt*9;model.rotation.z+=dt*4;
      }
      const expired=entity.age+1e-9>=def.timeout;
      const triggered=def.trigger==='surface' ? Boolean(contact) : def.trigger==='landing' ? contact?.[1]===1 : expired;
      if (triggered) for (const effect of def.effects) this.trigger(effect,position,contact?.[1]===1,camera,def.item.name);
      if (triggered || expired) {model.removeFromParent();this.entities.splice(i,1);}
    }
  }

  private trigger(effect:ThrowableEffect,position:Position,landed:boolean,camera:Position,itemName:string) {
    this.cue(effect.kind,position);
    switch (effect.kind) {
      case 'smoke': {
        const zone=new SmokeZone(++this.serial,{...position,y:Math.max(0,position.y-.039)},effect);
        this.smoke.push({zone,model:this.rendering.smoke(zone,this.debug)});
        break;
      }
      case 'fire': {
        const y=landed ? Math.max(0,position.y-.039) : this.collision.floor(position.x,position.z,.025,position.y);
        const base={...position,y};
        const model=this.rendering.fire(base,effect.radius);
        model.animate(0,effect.lifetime);
        this.fires.push({position:base,config:effect,age:0,next:effect.interval,model});
        break;
      }
      case 'blast': {
        const model=this.rendering.blast(position);model.animate(0);
        this.blasts.push({age:0,model});
        const distance=Math.hypot(camera.x-position.x,camera.y-position.y,camera.z-position.z);
        const shake=Math.max(0,1-distance/(effect.radius*1.7))*.026;
        if (shake>0) {this.shakePeak=shake;this.shakeLeft=.34;}
        for (const actor of this.actors()) {
          const y=actor.y+(actor.eyeY-actor.y)*.56;
          const distance=Math.hypot(actor.x-position.x,y-position.y,actor.z-position.z);
          if (distance>=effect.radius || !this.collision.visible(position.x,position.y,position.z,actor.x,y,actor.z)) continue;
          actor.hurt(effect.damage*(1-distance/effect.radius)**1.1,itemName,position,'blast');
        }
        break;
      }
      case 'flash': {
        const model=this.rendering.blast(position);model.animate(0);
        this.blasts.push({age:.18,model});
        for (const actor of this.actors()) {
          const dx=position.x-actor.x,dy=position.y-actor.eyeY,dz=position.z-actor.z;
          const distance=Math.hypot(dx,dy,dz);
          if (distance>=effect.radius || !this.collision.visible(position.x,position.y,position.z,actor.x,actor.eyeY,actor.z)) continue;
          const dot=distance>0 ? (dy*Math.sin(actor.pitch)-(dx*Math.sin(actor.yaw)+dz*Math.cos(actor.yaw))*Math.cos(actor.pitch))/distance : 1;
          const strength=(1-(distance/effect.radius)**1.5)*(.23+.77*Math.max(0,dot));
          actor.flash(strength,effect.duration*(.36+.64*strength));
        }
        break;
      }
    }
  }

  render(camera:Quaternion) {for (const {model} of this.smoke) model.animate(camera);}

  dispose() {
    for (const entity of this.entities) entity.model.removeFromParent();
    for (const effect of [...this.smoke,...this.fires,...this.blasts]) effect.model.dispose();
    this.entities.length=this.smoke.length=this.fires.length=this.blasts.length=0;
    this.rendering.dispose();
  }
}
