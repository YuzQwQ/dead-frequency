import models from '../assets/studio/models.json' with {type:'json'};

export type StudioAssetId = keyof typeof models;
export type StudioPlacement = {id:StudioAssetId;x:number;y:number;z:number;yaw?:number;scale?:[number,number,number]};
export const studioSize = (id:StudioAssetId) => models[id].size;

const centers=new Map<StudioAssetId,[number,number]>();
export function studioFootprintCenter(id:StudioAssetId):[number,number] {
  const cached=centers.get(id);
  if(cached) return cached;
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for(const {vertices} of models[id].surfaces) for(let i=0;i<vertices.length;i+=6) {
    minX=Math.min(minX,vertices[i]);maxX=Math.max(maxX,vertices[i]);
    minZ=Math.min(minZ,vertices[i+2]);maxZ=Math.max(maxZ,vertices[i+2]);
  }
  const center:[number,number]=[(minX+maxX)/2,(minZ+maxZ)/2];
  centers.set(id,center);
  return center;
}

export function isStudioItem(id:string):id is Extract<StudioAssetId,`loot_${string}`> {
  return id.startsWith('loot_') && Object.hasOwn(models,id);
}
