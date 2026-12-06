import * as T from 'three';
import models from '../assets/studio/models.json' with {type:'json'};
import type { StudioAssetId, StudioPlacement } from './studio-placement.ts';

export class StudioAssets {
  private readonly surfaces=new Map<StudioAssetId,{geometry:T.BufferGeometry;material:T.MeshStandardMaterial}[]>();

  private get(id:StudioAssetId) {
    let parts=this.surfaces.get(id);
    if (!parts) {
      parts=models[id].surfaces.map(({vertices,color,roughness,metalness,opacity})=>{
        const buffer=new T.InterleavedBuffer(new Float32Array(vertices),6);
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
        geometry.setAttribute('normal',new T.InterleavedBufferAttribute(buffer,3,3));
        const material=new T.MeshStandardMaterial({color,roughness,metalness,opacity,
          transparent:opacity<1,depthWrite:opacity>=1});
        return {geometry,material};
      });
      this.surfaces.set(id,parts);
    }
    return parts;
  }

  model(id:StudioAssetId) {
    const root=new T.Group();
    root.name=id;
    for (const {geometry,material} of this.get(id)) {
      const mesh=new T.Mesh(geometry,material);
      mesh.castShadow=mesh.receiveShadow=true;
      root.add(mesh);
    }
    return root;
  }

  addBatches(root:T.Group,placements:StudioPlacement[]) {
    const groups=new Map<StudioAssetId,T.Matrix4[]>();
    const transform=new T.Object3D();
    for (const {id,x,y,z,yaw=0,scale} of placements) {
      transform.position.set(x,y,z);
      transform.rotation.y=yaw;
      if (scale) transform.scale.set(...scale);
      else transform.scale.setScalar(1);
      transform.updateMatrix();
      let group=groups.get(id);
      if (!group) groups.set(id,group=[]);
      group.push(transform.matrix.clone());
    }
    const batches:T.InstancedMesh[]=[];
    for (const [id,matrices] of groups) for (const {geometry,material} of this.get(id)) {
      const mesh=new T.InstancedMesh(geometry,material,matrices.length);
      mesh.name=id;
      matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
      mesh.receiveShadow=true;
      batches.push(mesh);
      root.add(mesh);
    }
    return batches;
  }

  dispose() {
    for (const parts of this.surfaces.values()) for (const {geometry,material} of parts) {
      geometry.dispose();
      material.dispose();
    }
    this.surfaces.clear();
  }
}
