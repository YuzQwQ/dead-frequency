import * as T from 'three';
import type { Position, SmokeZone } from './smoke-zone.ts';

type Puff={x:number;y:number;z:number;scale:number;phase:number};

export class ThrowableRendering {
  private readonly puff=new T.IcosahedronGeometry(1,1);
  private readonly haze=new T.PlaneGeometry(1,1);
  private readonly flame=new T.ConeGeometry(1,1,5);
  private readonly spark=new T.OctahedronGeometry(1);
  private readonly puffMaterial=new T.MeshStandardMaterial({
    color:0xacafab,emissive:0xb1b4ae,emissiveIntensity:.70,flatShading:true,roughness:1,
  });
  private readonly flameMaterial=new T.MeshBasicMaterial();
  private readonly sparkMaterial=new T.MeshBasicMaterial({color:0xffae55});
  private readonly blastMaterial=new T.MeshBasicMaterial({color:0xffd596});
  private readonly hazeTexture: T.DataTexture;
  private readonly hazeMaterial: T.MeshBasicMaterial;
  private readonly transform=new T.Object3D();
  private readonly trajectory:T.Line<T.BufferGeometry,T.LineBasicMaterial>;

  constructor(private root:T.Group,points:Float32Array) {
    const position=new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage);
    this.trajectory=new T.Line(new T.BufferGeometry().setAttribute('position',position),
      new T.LineBasicMaterial({color:0xffffff,depthWrite:false,toneMapped:false}));
    this.trajectory.name='throwable-trajectory';
    this.trajectory.frustumCulled=false;
    const size=32,data=new Uint8Array(size*size*4);
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const i=(x+y*size)*4,r=Math.hypot((x+.5)*2/size-1,(y+.5)*2/size-1);
      data.set([255,255,255,Math.round(255*Math.max(0,1-r*r)**2)],i);
    }
    this.hazeTexture=new T.DataTexture(data,size,size);
    this.hazeTexture.magFilter=T.LinearFilter;
    this.hazeTexture.needsUpdate=true;
    this.hazeMaterial=new T.MeshBasicMaterial({color:0xc8cbc5,map:this.hazeTexture,transparent:true,opacity:.27,depthWrite:false});
  }

  preview(count:number) {
    if (count<2) {this.trajectory.removeFromParent();return;}
    this.trajectory.geometry.setDrawRange(0,count);
    this.trajectory.geometry.getAttribute('position').needsUpdate=true;
    if (!this.trajectory.parent) this.root.add(this.trajectory);
  }

  smoke(zone:SmokeZone,debug:boolean) {
    const {position,config:{radius,height,occlusionStart,fadeStart,lifetime}}=zone;
    const group=new T.Group();group.position.set(position.x,position.y,position.z);
    group.name=`smoke-zone-${zone.id}`;
    const puffs=new T.InstancedMesh(this.puff,this.puffMaterial,20);
    const haze=new T.InstancedMesh(this.haze,this.hazeMaterial,16);
    puffs.instanceMatrix.setUsage(T.DynamicDrawUsage);
    haze.instanceMatrix.setUsage(T.DynamicDrawUsage);
    puffs.boundingSphere=new T.Sphere(new T.Vector3(0,height*.5,0),radius*1.5+height);
    haze.boundingSphere=puffs.boundingSphere;
    group.add(puffs,haze);this.root.add(group);
    const layout:Puff[]=[];
    const add=(count:number,ring:number,y:number,phase:number)=>{
      for (let i=0;i<count;i++) {
        const angle=phase+i/count*Math.PI*2,spread=ring*(.90+Math.random()*.15);
        puffs.setColorAt(layout.length,new T.Color().setScalar(.88+Math.random()*.12));
        layout.push({x:Math.cos(angle)*spread,y:y+(Math.random()-.5)*.20,z:Math.sin(angle)*spread,
          scale:.81+Math.random()*.27,phase:Math.random()*6.28});
      }
    };
    add(10,.72,.28,0);add(7,.48,.50,.21);add(2,.23,.66,1);add(1,0,.32,0);
    const edge=Array.from({length:16},(_,i)=>({angle:i/16*Math.PI*2,y:.18+Math.random()*.58,size:.38+Math.random()*.17}));
    const guide=debug?new T.Mesh(new T.CylinderGeometry(radius,radius,height,20,1,true),
      new T.MeshBasicMaterial({color:0x54d8ff,wireframe:true,depthWrite:false})):undefined;
    if (guide) {guide.position.y=height/2;group.add(guide);}
    let lastAge=-1;
    const animate=(camera?:T.Quaternion)=>{
      const t=zone.age;
      const build=T.MathUtils.smoothstep(t,0,occlusionStart);
      const shape=1-T.MathUtils.smoothstep(t,fadeStart,lifetime);
      const spread=.35+.65*build;
      if (t!==lastAge) {
        lastAge=t;
        layout.forEach((p,i)=>{
          const wave=Math.sin(t*.8+p.phase),s=Math.max(.001,shape*build*p.scale);
          this.transform.position.set((p.x*spread+.018*wave)*radius,(p.y*spread+.019*wave)*height,p.z*spread*radius);
          this.transform.rotation.set(.12*wave,.47*p.phase+t*.04,.06*wave);
          this.transform.scale.set(radius*.37*s,height*.39*s*(1+.07*wave),radius*.37*s);
          this.transform.updateMatrix();puffs.setMatrixAt(i,this.transform.matrix);
        });
        puffs.instanceMatrix.needsUpdate=true;
        if (guide) guide.visible=zone.occlusionActive;
      }
      if (!camera) return;
      edge.forEach((p,i)=>{
        const angle=p.angle+Math.sin(t*.5+i)*.035;
        this.transform.position.set(Math.cos(angle)*radius*.96*spread,p.y*height*spread,Math.sin(angle)*radius*.96*spread);
        this.transform.quaternion.copy(camera);
        this.transform.scale.setScalar(Math.max(.001,radius*p.size*build*Math.sqrt(shape)));
        this.transform.updateMatrix();haze.setMatrixAt(i,this.transform.matrix);
      });
      haze.instanceMatrix.needsUpdate=true;
    };
    haze.count=0;
    animate();
    return {animate:(camera:T.Quaternion)=>{haze.count=edge.length;animate(camera);},dispose:()=>{
      group.removeFromParent();puffs.dispose();haze.dispose();guide?.geometry.dispose();guide?.material.dispose();
    }};
  }

  fire(position:Position,radius:number) {
    const group=new T.Group();group.position.set(position.x,position.y,position.z);
    const points=Array.from({length:15},(_,i)=>{
      const angle=i*2.39996,r=Math.sqrt(i/15)*radius*.91;
      return {x:Math.cos(angle)*r,z:Math.sin(angle)*r,h:.43+Math.random()*.75};
    });
    const flames=new T.InstancedMesh(this.flame,this.flameMaterial,points.length*2);
    const embers=new T.InstancedMesh(this.spark,this.sparkMaterial,points.length);
    flames.boundingSphere=new T.Sphere(new T.Vector3(),radius+2);
    embers.boundingSphere=flames.boundingSphere;
    group.add(flames,embers);this.root.add(group);
    for (let i=0;i<points.length;i++) {
      flames.setColorAt(i*2,new T.Color(i%2?0xda4b24:0xf76e29));
      flames.setColorAt(i*2+1,new T.Color(0xffc04b));
    }
    return {animate:(age:number,remaining:number)=>{
      points.forEach(({x,z,h},i)=>{
        const scale=h*(.78+.22*Math.sin(age*8+i*2))*Math.min(1,remaining*2);
        this.transform.rotation.set(.12*Math.sin(age*4+i),i*.5,.17*Math.sin(age*6+i));
        this.transform.position.set(x,scale*.47,z);this.transform.scale.set(.28,scale,.22);
        this.transform.updateMatrix();flames.setMatrixAt(i*2,this.transform.matrix);
        this.transform.position.set(x,scale*.28,z);this.transform.scale.set(.16,scale*.56,.15);
        this.transform.updateMatrix();flames.setMatrixAt(i*2+1,this.transform.matrix);
        const lift=(age*(.9+i%3*.2)+i*.45)%1;
        this.transform.position.set(x+lift*.3,.15+lift*1.7,z+lift*.15);
        this.transform.scale.setScalar(.043*(1-lift)*Math.min(1,remaining*2));
        this.transform.updateMatrix();embers.setMatrixAt(i,this.transform.matrix);
      });
      flames.instanceMatrix.needsUpdate=embers.instanceMatrix.needsUpdate=true;
    },dispose:()=>{group.removeFromParent();flames.dispose();embers.dispose();}};
  }

  blast(position:Position) {
    const mesh=new T.Mesh(this.puff,this.blastMaterial);
    mesh.position.set(position.x,position.y,position.z);this.root.add(mesh);
    return {animate:(age:number)=>{
      const size=.35+Math.sin(Math.PI*Math.min(1,age/.32))*1.45;
      mesh.scale.set(size,size*.74,size);
    },dispose:()=>mesh.removeFromParent()};
  }

  dispose() {
    this.trajectory.removeFromParent();
    this.trajectory.geometry.dispose();this.trajectory.material.dispose();
    for (const resource of [this.puff,this.haze,this.flame,this.spark,this.hazeTexture,this.puffMaterial,
      this.hazeMaterial,this.flameMaterial,this.sparkMaterial,this.blastMaterial]) resource.dispose();
  }
}
