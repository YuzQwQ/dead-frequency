import * as T from 'three';
import { echoAttack, echoDissolve } from '../echo-rules.ts';

const dark=0x251a3e, body=0x50396f, light=0x70529a, energy=0xba91ff, eye=0xd7baff;
type Ring=readonly [y:number,width:number,depth:number,x?:number,z?:number];
const ease=(t:number)=>{const x=T.MathUtils.clamp(t,0,1);return x*x*(3-2*x);};

function faceted(rings:readonly Ring[],sides=8) {
  const ring=rings.map(([y,w,d,x=0,z=0],level)=>Array.from({length:sides},(_,i)=>{
    const a=(i+.5)*Math.PI*2/sides;
    const perturb=1+.065*Math.sin(i*7.19+level*1.64);
    return [x+Math.sin(a)*w*perturb,y,z+Math.cos(a)*d*perturb];
  }));
  const points:number[]=[],colors:number[]=[];
  const palette=[new T.Color(body),new T.Color(light),new T.Color(dark)];
  const triangle=(a:number[],b:number[],c:number[],color:T.Color)=>{
    points.push(...a,...b,...c);for (let i=0;i<3;i++) colors.push(color.r,color.g,color.b);
  };
  for (let j=0;j<ring.length-1;j++) for (let i=0;i<sides;i++) {
    const lower=ring[j],upper=ring[j+1],n=(i+1)%sides;
    const shade=palette[[0,1,0,0,1,0,2,0][i]%3];
    triangle(lower[i],lower[n],upper[n],shade);triangle(lower[i],upper[n],upper[i],shade);
  }
  for (let i=1;i<sides-1;i++) {
    triangle(ring[0][0],ring[0][i+1],ring[0][i],palette[2]);
    const top=ring.at(-1)!;
    triangle(top[0],top[i],top[i+1],palette[1]);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  return geo;
}

export class EchoModels {
  readonly chest=faceted([[-.31,.095,.075,.014,.035],[-.16,.169,.103], [.06,.277,.126], [.16,.249,.104,-.009], [.205,.132,.087]]);
  readonly head=faceted([[-.127,.083,.074,.006],[-.067,.132,.114], [.060,.138,.116], [.128,.102,.087,-.013], [.15,.051,.054,-.019]]);
  readonly upper=faceted([[-.285,.062,.060],[-.18,.088,.069,.018],[-.05,.11,.083],[.031,.071,.069]]);
  readonly lower=faceted([[-.245,.059,.055],[-.145,.071,.066,-.009],[-.025,.084,.075],[.027,.059,.05]]);
  readonly hand=faceted([[-.09,.041,.037],[-.056,.068,.053], [.035,.064,.055],[.074,.043,.039]]);
  readonly tail=faceted([[-.309,.027,.031,.013,.042],[-.18,.062,.061,.027,.028],[-.085,.091,.071,-.003],[.070,.109,.086]],6);
  readonly shard=faceted([[-1,.12,.12,.15],[-.26,.72,.67], [.2,.85,.63,-.05], [.87,.16,.18,-.22]],5);
  readonly bar=new T.BoxGeometry();
  readonly shell=new T.MeshStandardMaterial({vertexColors:true,emissive:0x3e2762,emissiveIntensity:.22,flatShading:true,roughness:.91});
  readonly accent=new T.MeshBasicMaterial({color:energy});
  readonly eyes=new T.MeshBasicMaterial({color:eye});
  readonly mist=new T.MeshBasicMaterial({color:energy,transparent:true,opacity:.34,depthWrite:false});

  core() {
    const root=new T.Group(),crystal=new T.Group(),glow=new T.Group();
    root.name='echo_core';glow.name='core-glow';root.add(crystal);crystal.add(glow);
    const main=new T.Mesh(this.shard,this.shell);
    main.scale.set(.16,.22,.15);main.rotation.set(.12,-.24,-.18);
    crystal.add(main);
    for (const [i,x,y,z] of [[0,-.18,-.025,.04],[1,.15,.066,-.07],[2,.035,-.07,.17]]) {
      const fragment=new T.Mesh(this.shard,i===1 ? this.mist : this.shell);
      fragment.position.set(x,y,z);fragment.scale.set(.040,.06,.038);fragment.rotation.z=.49-i*.36;
      (i===1?glow:crystal).add(fragment);
    }
    for (let i=0;i<3;i++) {
      const seam=new T.Mesh(this.bar,this.accent),a=i*2.1;
      seam.position.set(Math.sin(a)*.10,.045,Math.cos(a)*.10);
      seam.scale.set(.012,.10,.014);seam.rotation.z=.18-i*.23;
      glow.add(seam);
    }
    return {root,pose:(time:number,charged:boolean)=>{
      crystal.position.y=.30+Math.sin(time*1.9)*.018;crystal.rotation.y=time*.65;glow.visible=charged;
    }};
  }

  dispose() {
    for (const r of [this.chest,this.head,this.upper,this.lower,this.hand,this.tail,this.shard,this.bar,
      this.shell,this.accent,this.eyes,this.mist]) r.dispose();
  }
}

type EchoPose={moving?:number;alert?:boolean;swing?:number;side?:number;hit?:number;dead?:number;lunge?:number};

export class EchoRig {
  readonly root=new T.Group();
  private readonly floating=new T.Group();
  private readonly torso=new T.Group();
  private readonly head=new T.Group();
  private readonly tail=new T.Group();
  private readonly shards=new T.Group();
  private readonly arms:{shoulder:T.Group;elbow:T.Group;trail:T.Mesh}[]=[];
  private readonly debris:T.Mesh[]=[];
  private readonly shell:T.MeshStandardMaterial;
  private readonly eyes:T.MeshBasicMaterial;
  private readonly fracture:T.MeshStandardMaterial;
  private readonly trail:T.MeshBasicMaterial;
  private velocity=0;
  private ready=0;
  private height=0;
  private forward=0;

  constructor(models:EchoModels) {
    this.shell=models.shell.clone();this.eyes=models.eyes.clone();
    this.fracture=models.shell.clone();this.fracture.transparent=true;this.fracture.depthWrite=false;
    this.trail=models.mist.clone();
    this.root.name='echo';this.root.add(this.floating);
    this.floating.add(this.torso,this.shards);
    this.torso.position.y=1.115;this.torso.add(new T.Mesh(models.chest,this.shell),this.head,this.tail);
    this.head.position.y=.402;this.head.add(new T.Mesh(models.head,this.shell));
    for (const sign of [-1,1]) {
      const eyeMesh=new T.Mesh(models.bar,this.eyes);
      eyeMesh.position.set(sign*.051,.025,-.119);eyeMesh.scale.set(.056,.014,.009);eyeMesh.rotation.z=sign*.08;
      this.head.add(eyeMesh);
      const shoulder=new T.Group(),elbow=new T.Group();
      shoulder.position.set(sign*.304,.108,.004);elbow.position.y=-.326;
      this.torso.add(shoulder);shoulder.add(elbow,new T.Mesh(models.upper,this.shell));
      const hand=new T.Mesh(models.hand,this.shell);hand.position.set(0,-.294,-.013);
      elbow.add(new T.Mesh(models.lower,this.shell),hand);
      const trail=new T.Mesh(models.shard,this.trail);
      trail.position.set(sign*.03,-.27,.16);trail.scale.set(.056,.20,.08);trail.visible=false;elbow.add(trail);
      this.arms.push({shoulder,elbow,trail});
    }
    for (const [x,y,z,length,tilt] of [[-.015,.023,-.116,.133,-.35],[.036,-.056,-.116,.077,.44],[.064,.062,-.119,.052,-.63]]) {
      const fissure=new T.Mesh(models.bar,models.accent);
      fissure.scale.set(.012,length,.007);fissure.position.set(x,y,z);fissure.rotation.z=tilt;this.torso.add(fissure);
    }
    this.tail.position.set(.014,-.31,.035);this.tail.add(new T.Mesh(models.tail,this.shell));
    const tailEnd=new T.Mesh(models.shard,models.mist);
    tailEnd.position.set(.04,-.454,.095);tailEnd.scale.set(.043,.096,.041);tailEnd.rotation.z=.34;this.tail.add(tailEnd);
    const positions=[[-.403,.84,-.011],[.420,.73,.013],[-.122,.49,.07],[.15,.385,.013],[-.064,.302,.105]];
    positions.forEach(([x,y,z],i)=>{
      const mesh=new T.Mesh(models.shard,i===2||i===4?models.mist:this.shell);
      mesh.position.set(x,y,z);mesh.scale.set(.023+i*.004,.048,.026);this.shards.add(mesh);
    });
    for (let i=0;i<8;i++) {
      const mesh=new T.Mesh(models.shard,this.fracture);
      mesh.visible=false;this.debris.push(mesh);this.root.add(mesh);
    }
    this.pose(0,1,{});
  }

  pose(time:number,dt:number,{moving=0,alert=false,swing,side=1,hit=0,dead,lunge=.08}:EchoPose) {
    this.velocity=T.MathUtils.damp(this.velocity,moving,7,dt);
    this.ready=T.MathUtils.damp(this.ready,alert?1:0,9,dt);
    const shake=hit*Math.sin(time*87)*.023;
    this.height=Math.sin(time*2.6)*.045+this.ready*.016;
    this.torso.rotation.set(-this.velocity*.16,0,Math.sin(time*1.65)*.041+shake);
    this.tail.rotation.set(this.velocity*.27,0,Math.sin(time*2)*.20);
    this.head.rotation.z=Math.sin(time*1.29)*.056;
    this.eyes.color.setHex(eye).multiplyScalar(.76+this.ready*.24);
    this.shell.emissive.setHex(hit>0 ? 0xbfa6ff : 0x3e2762);
    this.shell.emissiveIntensity=.22+hit*.65;
    let sweep=0;
    if (swing!==undefined) {
      sweep=swing<echoAttack.windup ? -.78*ease(swing/echoAttack.windup)
        : swing<echoAttack.impact ? T.MathUtils.lerp(-.78,1.64,ease((swing-echoAttack.windup)/(echoAttack.impact-echoAttack.windup)))
        : 1.64*(1-ease((swing-echoAttack.impact)/(echoAttack.end-echoAttack.impact)));
      this.torso.rotation.y=side*sweep*.24;
      this.torso.rotation.x-=sweep*.10;
    }
    this.forward=Math.max(0,sweep/1.64)*lunge;
    this.floating.position.set(shake,this.height,-this.forward);
    this.arms.forEach(({shoulder,elbow,trail},i)=>{
      const sign=i===0?-1:1, attack=sign===side?sweep:0;
      shoulder.rotation.set(.19*this.ready-this.velocity*.30+Math.sin(time*2.27+i)*.067+attack,
        -sign*Math.max(0,attack)*.35,sign*(.13+this.ready*.084-Math.max(0,attack)*.12));
      elbow.rotation.x=.14+this.ready*.2-Math.max(0,attack)*.14;
      trail.visible=sign===side && swing!==undefined && swing>=echoAttack.impact-.021 && swing<echoAttack.impact+.12;
    });
    this.shards.scale.setScalar(1+hit*.31);
    this.shards.children.forEach((mesh,i)=>{
      mesh.position.y=[.84,.73,.49,.385,.302][i]+Math.sin(time*2.1+i*1.7)*.047;
      mesh.rotation.set(Math.sin(time*.52+i)*.25,time*.29+i,Math.cos(time*.66+i)*.59);
    });
    if (dead===undefined) return;
    const fracture=ease(dead/.26),fade=1-ease((dead-.23)/(echoDissolve-.23));
    this.floating.scale.set(1+fracture*.16,1-fracture*.17,1+fracture*.16);
    this.floating.visible=dead<.24;
    this.torso.rotation.z+=Math.sin(dead*63)*fracture*.14;
    this.fracture.opacity=fade;
    this.debris.forEach((mesh,i)=>{
      const angle=i*2.399, spread=.14+fracture*.40+dead*.20,scale=(.093-i*.004)*fade;
      mesh.visible=dead>.075 && fade>.01;
      mesh.position.set(Math.sin(angle)*spread,.48+i*.135+dead*.21,Math.cos(angle)*spread);
      mesh.rotation.set(i*.74+dead,i+dead*.76,i*.85-dead);
      mesh.scale.set(scale,scale*1.85,scale);
    });
  }

  get lift() {return this.height;}
  get reach() {return this.forward;}
  dispose() {for (const material of [this.shell,this.eyes,this.fracture,this.trail]) material.dispose();}
}
