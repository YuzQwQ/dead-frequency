import { OrthographicCamera, Vector3 } from 'three';

export function sideIconCamera(center:Vector3,size:Vector3,bias=1) {
  const halfSpan=Math.max(size.y,size.z)/2*1.08/bias;
  const camera=new OrthographicCamera(-halfSpan,halfSpan,halfSpan,-halfSpan,.01,40);
  camera.position.copy(center).add(new Vector3(-8,0,0));
  camera.lookAt(center);
  return {camera,halfSpan};
}
