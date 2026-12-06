import * as T from 'three';

const count=180,span=22,height=12;
const wrap=(value:number,size:number)=>((value%size)+size)%size;
const stable=(index:number,salt:number)=>wrap(Math.sin(index*17.13+salt)*43758.5453,1);

export class RainView {
  private readonly positions=new Float32Array(count*6);
  private readonly offsets=Array.from({length:count},(_,i)=>[stable(i,7)*span,stable(i,19)*height,stable(i,25)*span]);
  private readonly points=new T.BufferAttribute(this.positions,3).setUsage(T.DynamicDrawUsage);
  readonly mesh=new T.LineSegments(new T.BufferGeometry().setAttribute('position',this.points),
    new T.LineBasicMaterial({color:0xa9c0cb,transparent:true,opacity:0,depthWrite:false}));

  constructor() {
    this.mesh.name='weather-rain';
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
  }

  update(camera:T.Vector3,time:number,intensity:number) {
    this.mesh.visible=intensity>0;
    if (!this.mesh.visible) return;
    this.mesh.material.opacity=.32*intensity;
    const edgeX=camera.x-span/2,edgeZ=camera.z-span/2,low=camera.y-height*.46;
    for (const [i,[a,b,c]] of this.offsets.entries()) {
      const x=edgeX+wrap(a+time*.94-edgeX,span);
      const y=low+wrap(b-time*(9+(i%5)*.35)-low,height);
      const z=edgeZ+wrap(c+time*.36-edgeZ,span);
      const index=i*6;
      this.positions[index]=x;this.positions[index+1]=y;this.positions[index+2]=z;
      this.positions[index+3]=x-.054;this.positions[index+4]=y+.52;this.positions[index+5]=z-.032;
    }
    this.points.needsUpdate=true;
  }

  dispose() {this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
