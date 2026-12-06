import * as T from 'three';
import { Collision } from './collision.ts';
import type { ContainerSite, EnemySite, Exit, Solid, Start } from './sector.ts';
import { bindContents, characterKit, firstFirearm, insert, kitEntries, settleLootMarks, stack } from './inventory.ts';
import type { Kit } from './inventory.ts';
import type { WeaponId } from './data.ts';
import { firearmSlots } from './data.ts';
import { effectiveWeapon } from './weapon-stats.ts';
import { addAmmo, loadedAmmo } from './ballistics.ts';
import { isThrowable } from './throwables/definitions.ts';

export const shootingRangeMap={
  id:'range',name:'室内靶场',seconds:Infinity,extractSeconds:0,
  nav:{minX:-4,maxX:4,minZ:-55,maxZ:4,cell:2},
  starts:[{id:'R01',name:'射击线',x:0,z:0,heading:0}] as readonly Start[],
  enemySites:[] as readonly EnemySite[],containers:[] as readonly ContainerSite[],exits:[] as readonly Exit[],
  area:()=> '固定靶道',indoors:()=>true,
} as const;

export const targetPositions=[{distance:10,x:-2.2},{distance:20,x:0},{distance:50,x:2.2}]
  .map(({distance,x})=>({distance,x,z:-Math.sqrt(distance*distance-x*x)}));

export function rangeKit(source:Kit):Kit {
  const kit=characterKit('player');
  kit.appearance=structuredClone(source.appearance);
  kit.gear=structuredClone(source.gear);
  for (const entry of Object.values(kit.gear)) if (entry) bindContents(entry);
  source.pockets?.forEach((pocket,index)=>{
    const target=kit.pockets?.[index];
    if (target) for (const entry of pocket) if (isThrowable(entry.id)) insert(target,structuredClone(entry));
  });
  settleLootMarks(kitEntries(kit));
  if (!firstFirearm(kit)) kit.gear.primary=stack('ar56');
  for (const slot of firearmSlots) {
    const gun=kit.gear[slot];
    if (!gun) continue;
    const {ammo,capacity}=effectiveWeapon(gun.id as WeaponId,gun.attachments);
    const preferred=gun.preferredAmmo??loadedAmmo(gun,ammo).at(-1)?.id??ammo;
    addAmmo(gun,ammo,preferred,Math.max(0,capacity-(gun.rounds??0)));
  }
  return kit;
}

export class ShootingRange {
  readonly root=new T.Group();
  readonly solids:Solid[]=[];
  private readonly geometry=new T.BoxGeometry();
  private readonly materials:T.Material[]=[];
  private readonly signs:T.CanvasTexture[]=[];
  private readonly plates=new Map<Solid,{target:number; head:boolean}>();
  private readonly targets:{light:T.MeshStandardMaterial;time:number}[]=[];
  private readonly hitVolumes:Collision;

  constructor() {
    const floor=this.material(0x4c5356),wall=this.material(0x676e70),ceiling=this.material(0x3d4549);
    ceiling.emissive.setHex(0x222a2c);
    this.block(floor,0,-.25,-25.5,8,.25,59);
    this.block(ceiling,0,3.8,-25.5,8,.28,59);
    for (const x of [-4,4]) this.block(wall,x,0,-25.5,.32,3.8,59);
    for (const z of [-55,4]) this.block(wall,0,0,z,8,3.8,.32);
    const trim=this.material(0x313b40), paint=this.material(0xbf9b50),fixture=this.material(0xced9d4);
    fixture.emissive.setHex(0x74857d);
    for (const x of [-3.8,3.8]) this.box(trim,x,.48,-25.5,.05,.96,59);
    this.box(paint,0,.006,0,7.65,.012,.08);
    for (const z of [1,-6,-14,-22,-30,-38,-46,-53]) {
      this.box(fixture,0,3.72,z,2.7,.12,.27);
    }
    for (const [index,{distance,x,z}] of targetPositions.entries()) {
      const plate=this.material(0xce9b5f);
      this.targets.push({light:plate,time:0});
      this.box(trim,x,.35,z-.08,.11,.70,.13);
      this.box(trim,x,.08,z-.13,.66,.16,.54);
      const sections=[
        {y:.64,h:.59,w:.40},{y:1.14,h:.30,w:.58},{y:1.43,h:.28,w:.24},
      ];
      for (const [part,{y,h,w}] of sections.entries()) {
        const solid:Solid={x,y,z:z-.06,w,d:.12,h,surface:'steel'};
        this.plates.set(solid,{target:index,head:part===2});
        this.box(plate,x,y+h/2,solid.z,w,h,.12);
      }
      this.box(paint,x,.008,z,1.38,.016,.10);
      this.sign(distance,x,z);
    }
    this.hitVolumes=new Collision([...this.plates.keys()]);
  }

  private material(color:number) {
    const material=new T.MeshStandardMaterial({color,roughness:.94,flatShading:true});
    this.materials.push(material);
    return material;
  }

  private box(material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number) {
    const mesh=new T.Mesh(this.geometry,material);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    this.root.add(mesh);
  }

  private block(material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number) {
    this.solids.push({x,y,z,w,h,d,surface:'concrete'});
    this.box(material,x,y+h/2,z,w,h,d);
  }

  private sign(distance:number,x:number,z:number) {
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=80;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#273034';ctx.fillRect(0,0,256,80);
    ctx.fillStyle='#efe4bf';ctx.font='bold 54px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(`${distance} m`,128,42);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;this.signs.push(texture);
    const material=new T.MeshBasicMaterial({map:texture});
    this.materials.push(material);
    this.box(material,x,2.18,z-.07,1.55,.48,.06);
  }

  hitRay(x:number,y:number,z:number,dx:number,dy:number,dz:number,range:number) {
    const hit=this.hitVolumes.cast(x,y,z,dx,dy,dz,range);
    const part=hit.hit&&this.plates.get(hit.hit);
    if (!part) return;
    const target=this.targets[part.target];
    target.time=.19;target.light.emissive.setHex(0xe5a84d);target.light.emissiveIntensity=1;
    return {length:hit.distance,headshot:part.head};
  }

  update(dt:number) {
    for (const target of this.targets) if (target.time>0) {
      target.time=Math.max(0,target.time-dt);
      target.light.emissiveIntensity=target.time/.19;
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.geometry.dispose();
    this.materials.forEach(material=>material.dispose());
    this.signs.forEach(texture=>texture.dispose());
  }
}
