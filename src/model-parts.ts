import * as T from 'three';
import { groupZone, partZone } from './skin-zones.ts';
import type { Zone } from './skin-zones.ts';

export type XY = readonly [number, number];
export type XYZ = readonly [number, number, number];
export type LoftSection = readonly [x:number,y:number,z:number,width:number,depth:number];
type Transform = {name:string; at?:XYZ; rotation?:XYZ; hand?:true; zone?:Zone};
type Surface = {material:string};
type Primitive = Transform & Surface & {kind:'box'|'barrel'; size:XYZ};
type Profile = Transform & Surface & {
  kind:'profile'; outline:readonly XY[]; depth:number; bevel?:number; edgeDepth?:number;
  sideOffset?:number; rimMaterial?:string; holes?:readonly (readonly XY[])[];
};
type Loft = Transform & Surface & {kind:'loft'; sections:readonly LoftSection[]; across?:XYZ; cuffMaterial?:string};
type Group = Transform & {kind:'group'; scale?:number; parts:readonly ModelPart[]};
export type ModelPart = Primitive | Profile | Loft | Group;

const octagon:readonly XY[]=[[1,.64],[.64,1],[-.64,1],[-1,.64],[-1,-.64],[-.64,-1],[.64,-1],[1,-.64]];

export type ModelRecipe = {
  materials:Readonly<Record<string,number>>;
  parts:readonly ModelPart[];
};

export type BuildOptions = {material?:(color:number,zone:Zone,slot:string,part:string)=>T.Material; id?:string};

/* 涂装 UV：统一按「物体空间米制」烘焙，所有部件共用一套连续坐标，
   斑块因此能跨部件连起来，密度也不会被 mesh.scale 或部件长短拉坏。
   box 按面法线主轴做盒式投影，barrel 按圆柱弧长展开，
   profile / loft 同样走主轴投影（profile 的侧视轮廓正好落在 (z,y) 平面上）。 */
export function bakeSkinUV(geometry:T.BufferGeometry,kind:ModelPart['kind'],size?:XYZ) {
  const position=geometry.attributes.position, normal=geometry.attributes.normal;
  if (!normal) return;
  const count=position.count, uv=new Float32Array(count*2);
  const sx=size?.[0]??1, sy=size?.[1]??1, sz=size?.[2]??1;
  const radius=(sx+sz)/4;
  for (let i=0;i<count;i++) {
    const x=position.getX(i)*sx, y=position.getY(i)*sy, z=position.getZ(i)*sz;
    if (kind==='barrel') {
      uv[i*2]=Math.atan2(x,z)*radius;
      uv[i*2+1]=y;
      continue;
    }
    const nx=Math.abs(normal.getX(i)), ny=Math.abs(normal.getY(i)), nz=Math.abs(normal.getZ(i));
    if (nx>=ny && nx>=nz) { uv[i*2]=z; uv[i*2+1]=y; }
    else if (ny>=nz) { uv[i*2]=z; uv[i*2+1]=x; }
    else { uv[i*2]=x; uv[i*2+1]=y; }
  }
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
}

export class ModelParts {
  private customGeometry = new Map<Profile|Loft,T.BufferGeometry>();
  /* box / barrel 是全局共享图元，不能就地改 UV，按 (类型, 尺寸) 克隆一份 */
  private uvPrimitives = new Map<string,T.BufferGeometry>();

  constructor(private primitives:Record<'box'|'barrel',T.BufferGeometry>,
    private material:(color:number)=>T.Material) {}

  build(recipe:ModelRecipe, showHands=false, options:BuildOptions={}) {
    const root=new T.Group();
    const nodes=new Map<string,T.Object3D>();
    /* 手部标记挂在 firing-hand / support-hand 组上，要往下传，子件才不会被当成枪体上漆。
       分区同理：组名决定子件归属，细节件（凹槽、铭牌、铆钉）跟着所在组走。 */
    const add=(host:T.Object3D,parts:readonly ModelPart[],held=false,heldZone?:Zone) => {
      for (const part of parts) {
        const hand=held || part.hand===true;
        if (hand && !showHands) continue;
        const zone=partZone(options.id,part.name,part.zone,heldZone);
        let node:T.Object3D;
        if (part.kind==='group') {
          node=new T.Group();
          if (part.scale!==undefined) node.scale.setScalar(part.scale);
          add(node,part.parts,hand,groupZone(part.name) ?? heldZone);
        } else {
          const color=recipe.materials[part.material];
          if (color===undefined) throw new Error(`Unknown material ${part.material} for ${part.name}`);
          const geometry=part.kind==='profile' ? this.profile(part) :
            part.kind==='loft' ? this.loft(part) : this.primitive(part.kind,part.size);
          const trim=part.kind==='profile' ? part.rimMaterial : part.kind==='loft' ? part.cuffMaterial : undefined;
          /* 手部是人物装扮，不跟着枪一起上漆；涂装只盖枪体本身。 */
          const paint=(value:number,slot:string)=>
            (hand ? undefined : options.material?.(value,zone,slot,part.name)) ?? this.material(value);
          const mesh=new T.Mesh(geometry,trim===undefined ? paint(color,part.material) : [paint(color,part.material),paint(recipe.materials[trim],trim)]);
          if (part.kind==='box' || part.kind==='barrel') mesh.scale.set(...part.size);
          mesh.castShadow=true;
          mesh.receiveShadow=true;
          mesh.userData.zone=hand ? undefined : zone;
          if (hand) mesh.userData.armMaterialSlots=trim===undefined?[part.material]:[part.material,trim];
          node=mesh;
          if (part.kind==='profile' && part.sideOffset!==undefined) {
            const pair=new T.Group(), opposite=mesh.clone();
            mesh.name=opposite.name=part.name;
            mesh.position.x=part.sideOffset;
            opposite.position.x=-part.sideOffset;
            pair.add(mesh,opposite);
            /* 双侧对称件的外层是组，分区要一并挂上，取件时不必再往下找。 */
            pair.userData.zone=mesh.userData.zone;
            node=pair;
          }
        }
        node.name=part.name;
        if (nodes.has(part.name)) throw new Error(`Duplicate model part: ${part.name}`);
        nodes.set(part.name,node);
        if (part.at) node.position.set(...part.at);
        if (part.rotation) node.rotation.set(...part.rotation);
        host.add(node);
      }
    };
    add(root,recipe.parts);
    return {root,nodes};
  }

  private primitive(kind:'box'|'barrel',size:XYZ) {
    const key=`${kind}:${size.map(v=>v.toFixed(4)).join(':')}`;
    let geometry=this.uvPrimitives.get(key);
    if (!geometry) {
      geometry=this.primitives[kind].clone();
      bakeSkinUV(geometry,kind,size);
      this.uvPrimitives.set(key,geometry);
    }
    return geometry;
  }

  private profile(part:Profile) {
    const cached=this.customGeometry.get(part);
    if (cached) return cached;
    const shape=new T.Shape(part.outline.map(([u,v])=>new T.Vector2(u,v)));
    for (const hole of part.holes ?? []) shape.holes.push(new T.Path(hole.map(([u,v])=>new T.Vector2(u,v))));
    const bevel=part.bevel ?? 0;
    const depth=part.edgeDepth ?? part.depth-bevel*2;
    const geometry=new T.ExtrudeGeometry(shape,{
      depth, steps:1, bevelEnabled:bevel>0, bevelThickness:(part.depth-depth)/2,
      bevelSize:bevel, bevelSegments:1,
      // Tapered profiles use the editable contour as the thin rim and inset the thicker faces.
      bevelOffset:part.edgeDepth===undefined ? 0 : -bevel,
    });
    // Side-view contours use forward/up. Extrusion becomes the sideways thickness.
    geometry.translate(0,0,-depth/2);
    geometry.rotateY(Math.PI/2);
    bakeSkinUV(geometry,'profile');
    this.customGeometry.set(part,geometry);
    return geometry;
  }

  private loft(part:Loft) {
    const cached=this.customGeometry.get(part);
    if (cached) return cached;
    const centers=part.sections.map(([x,y,z])=>new T.Vector3(x,y,z));
    const across=new T.Vector3(...(part.across ?? [1,0,0])).normalize();
    const rings=part.sections.map(([, , , width,depth],i)=>{
      const tangent=centers[Math.min(i+1,centers.length-1)].clone()
        .sub(centers[Math.max(i-1,0)]).normalize();
      const normal=new T.Vector3().crossVectors(tangent,across);
      if (normal.lengthSq()<1e-8) {
        normal.crossVectors(tangent,Math.abs(tangent.y)<.9 ? new T.Vector3(0,1,0) : new T.Vector3(0,0,1));
      }
      normal.normalize();
      const side=new T.Vector3().crossVectors(normal,tangent);
      return octagon.map(([u,v])=>centers[i].clone().addScaledVector(side,u*width/2).addScaledVector(normal,v*depth/2));
    });
    const positions:number[]=[];
    const triangle=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    const geometry=new T.BufferGeometry();
    const last=rings.length-1;
    const cuffStart=last-2;
    const cap=(index:number,reverse:boolean)=>{
      const ring=rings[index];
      for (let j=0; j<ring.length; j++) {
        const a=ring[j],b=ring[(j+1)%ring.length];
        triangle(centers[index],reverse ? b : a,reverse ? a : b);
      }
    };
    cap(0,true);
    for (let i=0; i<last; i++) {
      if (part.cuffMaterial && i===cuffStart) geometry.addGroup(0,positions.length/3,0);
      for (let j=0; j<octagon.length; j++) {
        const next=(j+1)%octagon.length;
        const a=rings[i][j],b=rings[i][next],c=rings[i+1][j],d=rings[i+1][next];
        triangle(a,b,c);
        triangle(b,d,c);
      }
    }
    cap(last,false);
    if (part.cuffMaterial) {
      const offset=geometry.groups[0].count;
      geometry.addGroup(offset,positions.length/3-offset,1);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    bakeSkinUV(geometry,'loft');
    this.customGeometry.set(part,geometry);
    return geometry;
  }

  dispose() {
    this.customGeometry.forEach(geometry=>geometry.dispose());
    this.customGeometry.clear();
    this.uvPrimitives.forEach(geometry=>geometry.dispose());
    this.uvPrimitives.clear();
  }
}
