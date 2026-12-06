import * as T from 'three';
import { drifterRules } from '../drifter-rules.ts';

const shadow=new T.Color(0x251a3e),purple=new T.Color(0x50396f),lilac=new T.Color(0x70529a);
const rays=new T.Raycaster(),origin=new T.Vector3(),direction=new T.Vector3();
const intersections:T.Intersection[]=[];
const arrangement=[[-.325,.10,-.04,.091,.163,.094], [.302,.20,-.073,.103,.139,.084],
  [.34,-.15,.08,.088,.168,.092], [-.288,-.232,.13,.103,.133,.094],
  [-.045,.342,.09,.09,.138,.074], [.031,-.377,-.074,.091,.135,.085]] as const;

function crystal(core=false) {
  const geometry=new T.IcosahedronGeometry(1,0),position=geometry.getAttribute('position');
  const colors:number[]=[];
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const radius=1+.11*Math.sin(x*21+y*9+z*17);
    position.setXYZ(i,x*radius+y*.13,y*radius,z*radius+x*.075);
    if (!core) {
      const face=Math.floor(i/3),color=face%7===0 ? shadow : face%3===0 ? lilac : purple;
      colors.push(color.r,color.g,color.b);
    }
  }
  if (!core) geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
}

export class DrifterModels {
  readonly crystal=crystal();
  readonly core=crystal(true);
  readonly energy=new T.MeshBasicMaterial({color:0xd7baff,transparent:true,opacity:.50,depthWrite:false});
  dispose() {this.crystal.dispose();this.core.dispose();this.energy.dispose();}
}

type Pose={moving?:number;dragX?:number;dragZ?:number;alert?:boolean;charge?:number;recovery?:number;hit?:number;dead?:number};

export class DrifterRig {
  readonly root=new T.Group();
  private floating=new T.Group();
  private readonly hull:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[];
  private readonly core:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  private readonly motes:T.Mesh[]=[];
  private readonly gathering:T.Mesh;
  private readonly shell=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.87,emissive:0x70529a,emissiveIntensity:.10});
  private readonly glow=new T.MeshStandardMaterial({color:0xd7baff,flatShading:true,roughness:.65,emissive:0xba91ff,emissiveIntensity:.41});
  private dragX=0;
  private dragZ=0;
  private angle=0;

  constructor(models:DrifterModels) {
    this.root.name='drifter';this.floating.name='drifter-float';this.root.add(this.floating);
    this.core=new T.Mesh(models.core,this.glow);this.core.name='drifter-weakpoint';
    this.floating.add(this.core);
    for (let i=0;i<arrangement.length;i++) {
      const shard=new T.Mesh(models.crystal,this.shell);shard.name=`drifter-shard-${i+1}`;
      this.hull.push(shard);this.floating.add(shard);
    }
    for (let i=0;i<5;i++) {
      const mote=new T.Mesh(models.core,models.energy);mote.name='drifter-mote';
      this.motes.push(mote);this.floating.add(mote);
    }
    this.gathering=new T.Mesh(models.core,models.energy);this.gathering.name='drifter-gathering';this.floating.add(this.gathering);
    this.pose(0,0,{});
  }

  get coreY() {return this.floating.position.y;}

  pose(time:number,dt:number,{moving=0,dragX=0,dragZ=moving,alert=false,charge=0,recovery=0,hit=0,dead}:Pose) {
    this.angle+=dt*(alert?.58:.33);
    this.dragX=T.MathUtils.damp(this.dragX,dragX,7,dt);
    this.dragZ=T.MathUtils.damp(this.dragZ,dragZ,7,dt);
    this.floating.position.y=drifterRules.coreY+Math.sin(time*2.2)*.077;
    const pulse=.5+.5*Math.sin(time*3),impact=recovery*recovery;
    const loss=dead===undefined ? 0 : T.MathUtils.clamp(dead/drifterRules.dissolve,0,1);
    const shrink=1-loss**1.5;
    const orbit=1-charge*.26+impact*.26+hit*.14+loss*.92+(alert?.05:0);
    this.core.rotation.set(time*.29,time*.54,time*.18);
    this.core.scale.setScalar((.161+charge*.023)*shrink);
    this.glow.emissiveIntensity=.34+pulse*.22+charge*1.26+hit*.75+Math.sin(Math.PI*Math.min(1,loss*1.9))*1.17;
    this.shell.emissiveIntensity=.11+charge*.17+hit*.36;
    this.core.visible=loss<.97;
    const sin=Math.sin(this.angle),cos=Math.cos(this.angle);
    this.hull.forEach((shard,i)=>{
      const [x,y,z,w,h,d]=arrangement[i];
      const wobble=Math.sin(time*2.4+i*1.68);
      const trail=.11+i*.009;
      shard.position.set((x*cos+z*sin)*orbit+this.dragX*trail,(y+wobble*.027)*orbit,(-x*sin+z*cos)*orbit+this.dragZ*trail);
      shard.scale.set(w*shrink,h*shrink,d*shrink);
      shard.rotation.set(i*.74+time*.32+loss*1.2,i*1.6+time*.45,i*.53+wobble*.19+loss);
    });
    this.motes.forEach((mote,i)=>{
      const angle=i*2.399+time*.43, radius=(.39+i*.016)*orbit;
      mote.position.set(Math.sin(angle)*radius+this.dragX*.13,Math.cos(angle+i)*.36,Math.cos(angle)*radius+this.dragZ*.13);
      mote.scale.setScalar((.014+(i%3)*.005)*shrink);
      mote.rotation.y=angle;
    });
    this.gathering.visible=dead===undefined && charge>.13;
    this.gathering.position.set(0,0,-.214-charge*.13);
    this.gathering.scale.setScalar(charge*.078);
  }

  trace(x:number,y:number,z:number,dx:number,dy:number,dz:number,limit:number) {
    const radius=.78,ax=this.root.position.x-x,ay=this.coreY-y,az=this.root.position.z-z;
    const t=T.MathUtils.clamp(ax*dx+ay*dy+az*dz,0,limit);
    if ((ax-dx*t)**2+(ay-dy*t)**2+(az-dz*t)**2>radius*radius) return;
    this.root.updateWorldMatrix(true,true);
    rays.set(origin.set(x,y,z),direction.set(dx,dy,dz));rays.far=limit;
    intersections.length=0;
    rays.intersectObject(this.core,false,intersections);rays.intersectObjects(this.hull,false,intersections);
    const first=intersections[0];
    if (first && first.distance<limit) return {length:first.distance,weakpoint:first.object===this.core};
  }

  dispose() {this.shell.dispose();this.glow.dispose();}
}
