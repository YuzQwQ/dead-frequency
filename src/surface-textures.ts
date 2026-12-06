import * as T from 'three';
import library from '../assets/surfaces/index.json' with {type:'json'};

export function surfaceRepeat(id:string) {
  const entry=library.entries.find(entry=>entry.id===id);
  if(!entry) throw new Error(`Unknown surface texture: ${id}`);
  return entry.repeatMeters;
}

export function loadSurfaceTexture(id:string) {
  const map=new T.TextureLoader().load(new URL(`../assets/surfaces/${id}.png`,import.meta.url).href);
  map.name=id;
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}
