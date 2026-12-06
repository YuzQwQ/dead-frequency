import type { ItemId } from './data.ts';
import type { Point, Solid } from './sector.ts';

export type DoorMode={kind:'normal'}|{kind:'locked';key:ItemId;hint:string}|{kind:'jammed';side:1|-1};
export type DoorSite=Point & {id:string;name:string;alongX:boolean;width:number;height:number;mode:DoorMode;
  hinge?:1|-1};
export type DoorOccupant=Point & {radius:number;feet:number};
const frame=.075,thickness=.095;
const openAngle=Math.PI/2;
const segments=5;

export class RoomDoor {
  mode:DoorMode;
  angle=0;
  private goal=0;
  private openingSpeed=5.2;
  direction:1|-1=1;
  readonly leafSides:readonly (1|-1)[];
  readonly leafWidth:number;
  readonly colliders:Solid[];

  constructor(readonly site:DoorSite) {
    this.mode=site.mode;
    this.leafSides=site.hinge===undefined?[-1,1]:[site.hinge];
    this.leafWidth=(site.width-2*frame)/this.leafSides.length;
    this.colliders=Array.from({length:segments*this.leafSides.length},()=>({
      x:site.x,z:site.z,y:.024,w:0,d:0,h:site.height-.105,surface:'steel',
    }));
    this.sync((solid,shape)=>Object.assign(solid,shape));
  }

  side(actor:Point) { return (this.site.alongX ? actor.z-this.site.z : actor.x-this.site.x)>=0 ? 1 : -1; }
  get closing() { return this.goal===0&&this.angle>0; }
  get opened() { return this.goal>0; }
  get moving() { return this.angle!==this.goal; }
  get passable() { return this.angle>(this.leafSides.length===1?1.42:1.08); }
  hinge(side:number) { return side*(this.site.width/2-frame); }

  prompt(actor:Point,hasKey:boolean) {
    const {name}=this.site;
    if (this.mode.kind==='locked') return hasKey ? 'E  用钥匙打开 '+name : name+'已上锁 · '+this.mode.hint;
    if (this.mode.kind==='jammed') return this.side(actor)===this.mode.side ? 'E  踹开 '+name : name+'卡住了 · 从另一侧踹开';
    return this.opened ? 'E  关闭 '+name : 'E  打开 '+name;
  }

  use(actor:Point,hasKey:boolean,occupants:readonly DoorOccupant[]) {
    const side=this.side(actor);
    if (this.mode.kind==='locked'&&!hasKey) return 'locked';
    if (this.mode.kind==='jammed'&&side!==this.mode.side) return 'wrongSide';
    if (this.opened) {
      if (this.obstructed(occupants,0,this.angle)) return 'blocked';
      this.goal=0;
      return 'close';
    }
    const result=this.mode.kind==='jammed'?'kick':this.mode.kind==='locked'?'unlock':'open';
    this.mode={kind:'normal'};
    this.openingSpeed=result==='kick'?10:5.2;
    if (!this.angle) this.direction=side===1?-1:1;
    this.goal=openAngle;
    return result;
  }

  update(dt:number,occupants:readonly DoorOccupant[]) {
    if (this.angle===this.goal) return false;
    const delta=dt*(this.goal ? this.openingSpeed : 4.2);
    const next=this.goal ? Math.min(this.goal,this.angle+delta) : Math.max(0,this.angle-delta);
    if (this.closing&&this.obstructed(occupants,next,this.angle)) {
      this.openingSpeed=5.2;
      this.goal=openAngle;
      return false;
    }
    this.angle=next;
    return true;
  }

  private obstructed(occupants:readonly DoorOccupant[],from:number,to:number) {
    const steps=Math.max(1,Math.ceil((to-from)/.14));
    for (let i=0;i<=steps;i++) {
      const angle=from+(to-from)*i/steps;
      for (const side of this.leafSides) {
        const hinge=this.point(side,0,angle),edge=this.point(side,1,angle);
        const dx=edge.x-hinge.x,dz=edge.z-hinge.z;
        for (const actor of occupants) {
          if (actor.feet>=this.site.height) continue;
          const fraction=Math.max(0,Math.min(1,((actor.x-hinge.x)*dx+(actor.z-hinge.z)*dz)/(this.leafWidth**2)));
          if (Math.hypot(actor.x-hinge.x-fraction*dx,actor.z-hinge.z-fraction*dz)<actor.radius+.075) return true;
        }
      }
    }
    return false;
  }

  private point(side:number,position:number,angle:number):Point {
    const u=this.hinge(side)-side*this.leafWidth*position*Math.cos(angle);
    const v=this.direction*this.leafWidth*position*Math.sin(angle);
    return this.site.alongX ? {x:this.site.x+u,z:this.site.z+v} : {x:this.site.x+v,z:this.site.z-u};
  }

  sync(move:(solid:Solid,shape:Pick<Solid,'x'|'z'|'w'|'d'>)=>void) {
    const leaf=this.leafWidth/segments;
    const along=leaf*Math.cos(this.angle)+thickness*Math.sin(this.angle);
    const across=leaf*Math.sin(this.angle)+thickness*Math.cos(this.angle);
    for (let i=0;i<this.colliders.length;i++) {
      const p=this.point(this.leafSides[Math.floor(i/segments)],((i%segments)+.5)/segments,this.angle);
      move(this.colliders[i],{...p,w:this.site.alongX?along:across,d:this.site.alongX?across:along});
    }
  }
}
