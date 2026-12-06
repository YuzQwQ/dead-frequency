import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadSurfaceTexture, surfaceRepeat } from './surface-textures.ts';
import { bounds, roads, pads, buildings, floorHeight } from './sector-layout.ts';
import { connectorPaving } from './sector-connectors.ts';
import { industrialDistrict, industrialGround } from './sector-industrial.ts';
import { campusDistrict, campusGround } from './sector-campus.ts';
import { outsideGround } from './sector-ground.ts';
import type { GroundArea as Patch } from './sector-ground.ts';
import { sectorGroundOverhang } from './environment-config.ts';
import type { Building, Solid } from './sector.ts';

const asphalt='floor-asphalt', concrete='floor-concrete', tile='floor-ceramic', pavers='floor-pavers',
  grass='floor-grass-soil', gravel='floor-compacted-gravel', epoxy='floor-matte-epoxy',
  vinyl='floor-commercial-vinyl', gripTile='floor-slip-resistant-tile';
const plaster='wall-plaster', masonry='wall-concrete', brick='wall-brick',
  glaze='wall-ceramic', metal='wall-corrugated-metal';

type Zone=readonly [x1:number,z1:number,x2:number,z2:number,material:string,tint?:number];
type Level={floor:string;tint?:number;zones?:readonly Zone[];wet?:readonly [number,number,number,number]};
// Room coordinates are local to the building and follow the existing partition lines.
const levels:Record<string,readonly Level[]>={
  research:[{floor:epoxy,zones:[[-27.5,-7,12,8,tile]]},{floor:tile,zones:[[4,-17,27.5,-5,vinyl]]}],
  broadcast:[{floor:tile,zones:[[-35,-18,15,-7,vinyl,0x899491]]},
    {floor:vinyl,zones:[[-35,-18,17,-7,epoxy]]},{floor:vinyl,tint:0xa9b6b3}],
  security:[{floor:tile,zones:[[-29,-16,12,-7,vinyl,0xb1bbb6]]},{floor:vinyl}],
  warehouse:[{floor:concrete}],workshop:[{floor:concrete,zones:[[-11,-3,19,5,epoxy,0xa3aca3]]}],
  power:[{floor:concrete,zones:[[-16,-8,6,-3,epoxy,0x91a496]]}],
  transmitter:[{floor:epoxy}],pump:[{floor:concrete,zones:[[-9.5,-1,1,7.5,gripTile]],wet:[-9.5,-1,1,7.5]}],
  dorm:[{floor:vinyl,zones:[[13,6,18,13.5,gripTile]],wet:[13,6,18,13.5]},
    {floor:vinyl,zones:[[-18,-4,18,9,vinyl,0xbfc3ac]]}],
  medical:[{floor:vinyl,tint:0xb5c8bf,zones:[[1,2,15.5,10,tile,0xc0cdc5]],wet:[-15.5,-10,15.5,10]}],
  canteen:[{floor:tile,zones:[[-16,3,16,10.5,gripTile]],wet:[-16,3,16,10.5]}],
};
const rect=(x:number,z:number,w:number,d:number):Patch=>({x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2});
const withoutDistricts=(area:Patch)=>outsideGround(area,industrialDistrict).flatMap(part=>outsideGround(part,campusDistrict));
const local=(b:Building,[x1,z1,x2,z2]:readonly [number,number,number,number,...unknown[]]):Patch=>
  ({x1:b.x+x1,z1:b.z+z1,x2:b.x+x2,z2:b.z+z2});

export class SectorFinishes {
  private readonly materials=new Map<string,T.MeshStandardMaterial>();
  private readonly geometry:T.BufferGeometry[]=[];

  build(solids:readonly Solid[],includeGround=true,structures:readonly Building[]=buildings) {
    const group=new T.Group();
    group.name='sector-finishes';
    const batches=new Map<string,T.BufferGeometry[]>();
    const tint=new T.Color();
    const add=(id:string,mesh:T.PlaneGeometry,color:number,axis:'x'|'y'|'z')=>{
      const repeat=surfaceRepeat(id);
      const {position,uv}=mesh.attributes;
      const colors=new Float32Array(position.count*3);
      tint.setHex(color);
      for(let i=0;i<position.count;i++) {
        uv.setXY(i,(axis==='x'?position.getZ(i):position.getX(i))/repeat,
          (axis==='y'?-position.getZ(i):position.getY(i))/repeat);
        colors.set([tint.r,tint.g,tint.b],i*3);
      }
      mesh.setAttribute('color',new T.BufferAttribute(colors,3));
      const batch=batches.get(id)??[];
      batch.push(mesh);batches.set(id,batch);
    };
    const floor=(id:string,area:Patch,y:number,color=0xffffff)=>{
      const {x1,z1,x2,z2}=area;
      if(x2-x1<.001||z2-z1<.001) return;
      add(id,new T.PlaneGeometry(x2-x1,z2-z1).rotateX(-Math.PI/2).translate((x1+x2)/2,y,(z1+z2)/2),color,'y');
    };
    if (includeGround) {
      const ground=(bounds+sectorGroundOverhang)*2;
      for (const part of withoutDistricts(rect(0,0,ground,ground))) floor(grass,part,0,0xbec7b7);
      floor(gravel,rect(-147,-58,26,21),.003,0xd0cec0);
      for(const pad of pads) {
        if(pad.kind==='loading') for (const part of withoutDistricts(rect(pad.x,pad.z,pad.w+6,pad.d+6)))
          floor(gravel,part,.003,0xd3d2c8);
        for (const part of withoutDistricts(rect(pad.x,pad.z,pad.w,pad.d)))
          floor(pad.kind==='parking'?asphalt:pad.kind==='walk'?pavers:concrete,part,.0075,0xcccec3);
      }
      for(const [index,road] of roads.entries()) for (const part of withoutDistricts(rect(road.x,road.z,road.w,road.d)))
        floor(asphalt,part,.014+index*.0003,road.kind==='main'?0xe5e8e0:0xf3f1e2);
      for(const patch of connectorPaving) floor(pavers,rect(patch.x,patch.z,patch.w,patch.d),.0215);
      const industrialMaterial={
        grass:[grass,0xbec7b7],gravel:[gravel,0xc9bda0],asphalt:[asphalt,0xe4e2d6],concrete:[concrete,0xd4d1c4],
      } as const;
      for (const part of industrialGround) {
        const [material,color]=industrialMaterial[part.surface];
        floor(material,part,.006,color);
      }
      const campusMaterial={
        grass:[grass,0xc5cdb8],asphalt:[asphalt,0xdedfd7],concrete:[concrete,0xdaddd1],pavers:[pavers,0xd7d6c8],
      } as const;
      for (const part of campusGround) {
        const [material,color]=campusMaterial[part.surface];
        floor(material,part,.006,color);
      }
    }

    const roomFloor=(b:Building,level:number,area:Patch,height:number)=>{
      const spec=levels[b.id][level];
      const indoorTint=b.id==='research'||b.id==='medical'?0xc6d0c9:0xffffff;
      floor(spec.floor,area,height,spec.tint??indoorTint);
      for(const zone of spec.zones??[]) {
        const part=local(b,zone);
        floor(zone[4],{x1:Math.max(area.x1,part.x1),z1:Math.max(area.z1,part.z1),
          x2:Math.min(area.x2,part.x2),z2:Math.min(area.z2,part.z2)},height+.001,zone[5]??indoorTint);
      }
    };
    for(const b of structures) roomFloor(b,0,rect(b.x,b.z,b.w-.25,b.d-.25),.0285);
    for(const solid of solids) {
      const arch=solid.architecture;
      if(!arch) continue;
      const {building:b,level,kind,outside}=arch;
      const {x,z,w,d,y,h}=solid;
      if(kind==='deck') {roomFloor(b,level,rect(x,z,w,d),y+h+.0015);continue;}
      const horizontal=outside?outside==='n'||outside==='s':w>d;
      const length=horizontal?w:d;
      const rotation=horizontal?0:Math.PI/2;
      const industrial=b.id==='warehouse'||b.id==='workshop';
      const levelBase=level*floorHeight;
      const wet=levels[b.id][level].wet;
      // Close the wall around openings without a second box behind the textured faces.
      for(const sign of [-1,1]) {
        add(masonry,new T.PlaneGeometry(horizontal?d:w,h)
          .rotateY(rotation+sign*Math.PI/2).translate(x+(horizontal?sign*w/2:0),y+h/2,z-(horizontal?0:sign*d/2)),
          b.tint,horizontal?'x':'z');
        add(masonry,new T.PlaneGeometry(w,d).rotateX(-sign*Math.PI/2).translate(x,sign>0?y+h:y,z),b.tint,'y');
      }
      for(const sign of [-1,1]) {
        const px=x+(horizontal?0:sign*w/2),pz=z+(horizontal?sign*d/2:0);
        const front=(outside==='n'||outside==='w')?-1:1;
        const exterior=kind==='shell'&&sign===front;
        const left=-length/2,right=length/2;
        const face=(id:string,from:number,to:number,color:number,lo=left,hi=right)=>{
          if(to-from<.001||hi-lo<.001) return;
          const offset=(lo+hi)/2;
          add(id,new T.PlaneGeometry(hi-lo,to-from).rotateY(rotation+(sign<0?Math.PI:0))
            .translate(px+(horizontal?offset:0),(from+to)/2,pz+(horizontal?0:offset)),color,horizontal?'z':'x');
        };
        const base=y===0&&h>=.47?.47:y;
        face(masonry,y,base,0x6a7b72);
        if(exterior) {
          const facade=b.id==='canteen'||b.id==='dorm'?brick:masonry;
          const split=industrial?Math.max(base,Math.min(y+h,1.45)):y+h;
          face(facade,base,split,0xd9e1d8);
          face(metal,split,y+h,0xdce7df);
        } else {
          const inner=b.id==='transmitter'||industrial?masonry:plaster;
          const color=b.id==='research'||b.id==='medical'?0xbccac2:0xe8e8db;
          const area=wet&&local(b,wet);
          const roomEdge=horizontal?z:x,center=horizontal?x:z;
          const near=area&&(horizontal?area.z1:area.x1),far=area&&(horizontal?area.z2:area.x2);
          const skirtTop=Math.min(y+h,levelBase+1.28);
          if(area&&near!==undefined&&far!==undefined&&roomEdge>=near-.17&&roomEdge<=far+.17&&skirtTop>base) {
            const lo=Math.max(left,(horizontal?area.x1:area.z1)-center);
            const hi=Math.min(right,(horizontal?area.x2:area.z2)-center);
            if(hi>lo) {
              face(inner,skirtTop,y+h,color);
              face(inner,base,skirtTop,color,left,lo);
              face(glaze,base,skirtTop,0xf2f8f2,lo,hi);
              face(inner,base,skirtTop,color,hi,right);
              continue;
            }
          }
          face(inner,base,y+h,color);
        }
      }
    }
    for(const [id,parts] of batches) {
      const geometry=mergeGeometries(parts);
      for(const part of parts) part.dispose();
      this.geometry.push(geometry);
      const mesh=new T.Mesh(geometry,this.material(id));
      mesh.name=`sector-finish:${id}`;
      mesh.receiveShadow=true;
      mesh.castShadow=id.startsWith('wall-');
      group.add(mesh);
    }
    return group;
  }

  private material(id:string) {
    let material=this.materials.get(id);
    if(material) return material;
    const map=loadSurfaceTexture(id);
    material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:id===metal?.75:.95});
    this.materials.set(id,material);
    return material;
  }

  dispose() {
    for(const geometry of this.geometry) geometry.dispose();
    for(const material of this.materials.values()) {material.map?.dispose();material.dispose();}
  }
}
