import { Raycaster, Vector3 } from 'three';
import type { Group } from 'three';

/* Layers are unmounted torso-local models. A probe sees the outside surface in the direction of the clothing. */
export function torsoLayerProbe(layers:Group[]) {
  for (const layer of layers) layer.updateMatrixWorld(true);
  const ray=new Raycaster(),origin=new Vector3(),direction=new Vector3();
  return (side:-1|1,x:number,y:number):number|undefined=>{
    if (!layers.length) return undefined;
    ray.set(origin.set(x,y,side),direction.set(0,0,-side));
    return ray.intersectObjects(layers,true)[0]?.point.z;
  };
}
