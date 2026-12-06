import { bounds } from './sector.ts';
import type { Point, Solid } from './sector.ts';

const EPSILON = .0001;
const SOLID_CELL=12;
const bucketAt=(value:number)=>Math.floor(value/SOLID_CELL);

export class Collision {
  private buckets=new Map<number,Map<number,Solid[]>>();

  constructor(readonly solids:Solid[],private limits?:NavigationBounds) {
    for (const solid of solids) this.index(solid);
  }

  private index(solid:Solid,remove=false) {
    for (let z=bucketAt(solid.z-solid.d/2);z<=bucketAt(solid.z+solid.d/2);z++) {
      let row=this.buckets.get(z);
      if (!row) {row=new Map();this.buckets.set(z,row);}
      for (let x=bucketAt(solid.x-solid.w/2);x<=bucketAt(solid.x+solid.w/2);x++) {
        let bucket=row.get(x);
        if (!bucket) {bucket=[];row.set(x,bucket);}
        if (remove) {
          const index=bucket.indexOf(solid);
          if (index>=0) bucket.splice(index,1);
        } else bucket.push(solid);
      }
    }
  }

  moveSolid(solid:Solid,shape:Pick<Solid,'x'|'z'|'w'|'d'>) {
    const span=({x,z,w,d}:Pick<Solid,'x'|'z'|'w'|'d'>)=>[
      bucketAt(x-w/2),bucketAt(x+w/2),bucketAt(z-d/2),bucketAt(z+d/2),
    ];
    const next=span(shape),changed=span(solid).some((part,i)=>part!==next[i]);
    if (changed) this.index(solid,true);
    Object.assign(solid,shape);
    if (changed) this.index(solid);
  }

  private *nearby(minX:number,minZ:number,maxX:number,maxZ:number) {
    const firstX=bucketAt(minX),lastX=bucketAt(maxX);
    for (let z=bucketAt(minZ);z<=bucketAt(maxZ);z++) {
      const row=this.buckets.get(z);
      if (!row) continue;
      for (let x=firstX;x<=lastX;x++) {
        const bucket=row.get(x);
        if (bucket) yield* bucket;
      }
    }
  }

  private *raySolids(minX:number,minZ:number,maxX:number,maxZ:number) {
    for (const box of this.nearby(minX,minZ,maxX,maxZ)) {
      if (box.hitParts) yield* box.hitParts;
      else yield box;
    }
  }

  floor(x:number,z:number,radius:number,limit:number) {
    let height=0;
    for (const box of this.nearby(x-radius,z-radius,x+radius,z+radius)) {
      const top=box.y+box.h;
      if (top<=height || top>limit+EPSILON) continue;
      const dx=Math.max(0,Math.abs(x-box.x)-box.w/2);
      const dz=Math.max(0,Math.abs(z-box.z)-box.d/2);
      if (dx*dx+dz*dz<radius*radius) height=top;
    }
    return height;
  }

  blocked(x:number,z:number,radius:number,feet=0,height=1.72) {
    const limits=this.limits;
    if (limits && (x-radius<limits.minX || x+radius>limits.maxX ||
        z-radius<limits.minZ || z+radius>limits.maxZ)) return true;
    for (const box of this.nearby(x-radius,z-radius,x+radius,z+radius)) {
      if (feet >= box.y+box.h-EPSILON || feet+height <= box.y+EPSILON) continue;
      const dx = Math.max(0,Math.abs(x-box.x)-box.w/2);
      const dz = Math.max(0,Math.abs(z-box.z)-box.d/2);
      if (dx*dx+dz*dz<radius*radius) return true;
    }
    return false;
  }

  slide(point:Point,dx:number,dz:number,radius:number,feet=0,height=1.72) {
    if (!this.blocked(point.x+dx,point.z,radius,feet,height)) point.x += dx;
    if (!this.blocked(point.x,point.z+dz,radius,feet,height)) point.z += dz;
  }

  clearPath(x:number,z:number,tx:number,tz:number,radius:number) {
    const segments = Math.ceil(Math.hypot(tx-x,tz-z)/.39);
    for (let i=1;i<=segments;i++) {
      const t = i/segments;
      if (this.blocked(x+(tx-x)*t,z+(tz-z)*t,radius)) return false;
    }
    return true;
  }

  cast(x:number,y:number,z:number,dx:number,dy:number,dz:number,range:number,padding=0) {
    let distance = range;
    let hit:Solid | null = null;
    const ix = 1/(Math.abs(dx)<1e-9 ? 1e-9 : dx);
    const iy = 1/(Math.abs(dy)<1e-9 ? 1e-9 : dy);
    const iz = 1/(Math.abs(dz)<1e-9 ? 1e-9 : dz);
    const endX=x+dx*range,endZ=z+dz*range;
    for (const solid of this.raySolids(Math.min(x,endX)-padding,Math.min(z,endZ)-padding,Math.max(x,endX)+padding,Math.max(z,endZ)+padding)) {
      const ax=(solid.x-solid.w/2-padding-x)*ix, bx=(solid.x+solid.w/2+padding-x)*ix;
      const ay=(solid.y-padding-y)*iy, by=(solid.y+solid.h+padding-y)*iy;
      const az=(solid.z-solid.d/2-padding-z)*iz, bz=(solid.z+solid.d/2+padding-z)*iz;
      const near=Math.max(Math.min(ax,bx),Math.min(ay,by),Math.min(az,bz),0);
      const far=Math.min(Math.max(ax,bx),Math.max(ay,by),Math.max(az,bz));
      if (near>far || near>=distance) continue;
      distance=near;
      hit=solid;
    }
    return {distance,hit};
  }

  visible(x:number,y:number,z:number,tx:number,ty:number,tz:number) {
    const dx=tx-x,dy=ty-y,dz=tz-z;
    const range=Math.hypot(dx,dy,dz);
    return range<=.015 || !this.cast(x,y,z,dx/range,dy/range,dz/range,range-.015).hit;
  }
}

export type Normal = readonly [number,number,number];

/* 射线命中 AABB 后，判断落点贴着六个面中的哪一个，返回朝外的单位法线。
   弹孔贴花靠它对齐墙面；slab 求交的 near 一定落在某个面上，取误差最小的轴面即可。 */
export function surfaceNormal(s:Solid,x:number,y:number,z:number):Normal {
  const faces:[number,Normal][] = [
    [Math.abs(x-(s.x-s.w/2)),[-1,0,0]],
    [Math.abs(x-(s.x+s.w/2)),[1,0,0]],
    [Math.abs(y-s.y),[0,-1,0]],
    [Math.abs(y-(s.y+s.h)),[0,1,0]],
    [Math.abs(z-(s.z-s.d/2)),[0,0,-1]],
    [Math.abs(z-(s.z+s.d/2)),[0,0,1]],
  ];
  let best=faces[0];
  for (const face of faces) if (face[0]<best[0]) best=face;
  return best[1];
}

export type NavigationBounds={minX:number;maxX:number;minZ:number;maxZ:number;cell:number};
const sectorNavigation={minX:-bounds,maxX:bounds,minZ:-bounds,maxZ:bounds,cell:2};
const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const NAV_RADIUS=.48;
type SearchNode={id:number;score:number};

function push(open:SearchNode[],node:SearchNode) {
  let child=open.push(node)-1;
  while (child>0) {
    const parent=(child-1)>>1;
    if (open[parent].score<=node.score) break;
    open[child]=open[parent];child=parent;
  }
  open[child]=node;
}

function pop(open:SearchNode[]) {
  const first=open[0],last=open.pop()!;
  if (!open.length) return first;
  let parent=0;
  for (let child=1;child<open.length;child=parent*2+1) {
    if (child+1<open.length && open[child+1].score<open[child].score) child++;
    if (last.score<=open[child].score) break;
    open[parent]=open[child];parent=child;
  }
  open[parent]=last;
  return first;
}

export class Navigator {
  private width:number;
  private height:number;
  private nodes:number;
  private clear:Uint8Array; // initialized for the selected map
  private costs:Float32Array;
  private parents:Int32Array;
  private closed:Uint8Array;
  private checked:Uint8Array;
  private edges:Uint8Array;

  constructor(private collision:Collision,private limits:NavigationBounds=sectorNavigation) {
    this.width=Math.floor((limits.maxX-limits.minX)/limits.cell);
    this.height=Math.floor((limits.maxZ-limits.minZ)/limits.cell);
    this.nodes=this.width*this.height;
    this.clear=new Uint8Array(this.nodes);
    this.costs=new Float32Array(this.nodes);
    this.parents=new Int32Array(this.nodes);
    this.closed=new Uint8Array(this.nodes);
    this.checked=new Uint8Array(this.nodes);
    this.edges=new Uint8Array(this.nodes);
    for (let id=0;id<this.nodes;id++) {
      const p=this.position(id);
      this.clear[id]=collision.blocked(p.x,p.z,NAV_RADIUS) ? 0 : 1;
    }
  }

  refreshNear(solid:Solid) {
    const {cell,minX,minZ}=this.limits;
    const margin=NAV_RADIUS+cell*2;
    const firstX=Math.max(0,Math.floor((solid.x-solid.w/2-margin-minX)/cell));
    const lastX=Math.min(this.width-1,Math.floor((solid.x+solid.w/2+margin-minX)/cell));
    const firstZ=Math.max(0,Math.floor((solid.z-solid.d/2-margin-minZ)/cell));
    const lastZ=Math.min(this.height-1,Math.floor((solid.z+solid.d/2+margin-minZ)/cell));
    for (let z=firstZ;z<=lastZ;z++) for (let x=firstX;x<=lastX;x++) {
      const id=z*this.width+x,p=this.position(id);
      this.clear[id]=this.collision.blocked(p.x,p.z,NAV_RADIUS) ? 0 : 1;
      this.checked[id]=this.edges[id]=0;
    }
  }

  private position(id:number):Point {
    return {x:this.limits.minX+(id%this.width+.5)*this.limits.cell,z:this.limits.minZ+(Math.floor(id/this.width)+.5)*this.limits.cell};
  }

  private nearest(p:Point) {
    const x=Math.floor((p.x-this.limits.minX)/this.limits.cell);
    const z=Math.floor((p.z-this.limits.minZ)/this.limits.cell);
    const blocked=this.collision.blocked(p.x,p.z,NAV_RADIUS);
    let closest=-1, distance=Infinity;
    for (let dz=-2;dz<=2;dz++) for (let dx=-2;dx<=2;dx++) {
      const nx=x+dx,nz=z+dz;
      if (nx<0 || nx>=this.width || nz<0 || nz>=this.height) continue;
      const id=nz*this.width+nx;
      if (!this.clear[id]) continue;
      const point=this.position(id), d=Math.hypot(point.x-p.x,point.z-p.z);
      if (d<distance && (blocked || this.collision.clearPath(p.x,p.z,point.x,point.z,NAV_RADIUS))) {
        closest=id; distance=d;
      }
    }
    return closest;
  }

  path(from:Point,to:Point):Point[] {
    const start=this.nearest(from), end=this.nearest(to);
    if (start<0 || end<0 || start===end) return [];
    this.costs.fill(Infinity);
    this.parents.fill(-1);
    this.closed.fill(0);
    this.costs[start]=0;
    const goalX=end%this.width, goalZ=Math.floor(end/this.width);
    const open:SearchNode[]=[{id:start,score:0}];
    while (open.length) {
      const {id}=pop(open);
      if (this.closed[id]) continue;
      if (id===end) {
        const path:Point[]=[];
        for (let cursor=id;cursor>=0;cursor=this.parents[cursor]) path.push(this.position(cursor));
        return path.reverse();
      }
      this.closed[id]=1;
      const x=id%this.width,z=Math.floor(id/this.width);
      for (const [direction,[dx,dz]] of directions.entries()) {
        const nx=x+dx,nz=z+dz;
        if (nx<0 || nx>=this.width || nz<0 || nz>=this.height) continue;
        const next=nz*this.width+nx;
        if (!this.clear[next] || this.closed[next]) continue;
        if (dx && dz && (!this.clear[z*this.width+nx] || !this.clear[nz*this.width+x])) continue;
        const cost=this.costs[id]+(dx && dz ? Math.SQRT2 : 1);
        if (cost>=this.costs[next]) continue;
        const bit=1<<direction;
        if (!(this.checked[id]&bit)) {
          this.checked[id]|=bit;
          const a=this.position(id),b=this.position(next);
          if (this.collision.clearPath(a.x,a.z,b.x,b.z,NAV_RADIUS)) this.edges[id]|=bit;
        }
        if (!(this.edges[id]&bit)) continue;
        this.costs[next]=cost;
        this.parents[next]=id;
        const ax=Math.abs(nx-goalX),az=Math.abs(nz-goalZ);
        push(open,{id:next,score:cost+Math.max(ax,az)+(Math.SQRT2-1)*Math.min(ax,az)});
      }
    }
    return [];
  }
}
