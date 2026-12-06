import type { ThrowableEffect } from './definitions.ts';

export type Position={x:number;y:number;z:number};
type SmokeConfig=Extract<ThrowableEffect,{kind:'smoke'}>;

export class SmokeZone {
  private ticks=0;
  private time=0;
  constructor(readonly id:number,readonly position:Position,readonly config:SmokeConfig) {}

  // Compensated sum keeps transitions on their intended simulation tick.
  advance(dt:number) {
    const increment=dt-this.ticks,next=this.time+increment;
    this.ticks=(next-this.time)-increment;
    this.time=next;
  }

  get age() {return this.time;}
  get occlusionActive() {return this.age>=this.config.occlusionStart && this.age<this.config.occlusionEnd;}

  contains(x:number,y:number,z:number) {
    const {position:p,config:{height,radius}}=this;
    return y>=p.y && y<=p.y+height && (x-p.x)**2+(z-p.z)**2<=radius**2;
  }

  intersects(x:number,y:number,z:number,tx:number,ty:number,tz:number) {
    const {position:p,config:{height,radius:r}}=this;
    if (Math.min(x,tx)>p.x+r || Math.max(x,tx)<p.x-r || Math.min(z,tz)>p.z+r || Math.max(z,tz)<p.z-r ||
        Math.min(y,ty)>p.y+height || Math.max(y,ty)<p.y) return false;
    const dx=tx-x,dy=ty-y,dz=tz-z;
    let from=0,to=1;
    if (dy!==0) {
      const bottom=(p.y-y)/dy,top=(p.y+height-y)/dy;
      from=Math.max(0,Math.min(bottom,top));
      to=Math.min(1,Math.max(bottom,top));
    }
    // Use the closest point on the portion of the segment within the height slab.
    const length2=dx*dx+dz*dz;
    const t=length2===0 ? from : Math.max(from,Math.min(to,((p.x-x)*dx+(p.z-z)*dz)/length2));
    return (x+dx*t-p.x)**2+(z+dz*t-p.z)**2<=r*r;
  }
}
