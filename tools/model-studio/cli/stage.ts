import * as T from 'three';
import { buildModel } from '../core/model.ts';

const orthogonal={front:[0,0,1],back:[0,0,-1],left:[-1,0,0],right:[1,0,0],top:[0,1,0],bottom:[0,-1,0]} as const;
type View=keyof typeof orthogonal|'iso';
type ImageSpec={view:View;icon:boolean;width:number;height:number};
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;
document.body.append(renderer.domElement);

function render(source:unknown,{view,icon,width,height}:ImageSpec) {
  const model=buildModel(source);
  try {
    const scene=new T.Scene(),{bounds}=model;
    scene.add(model.root,new T.HemisphereLight(0xe5e9dc,0x73776c,1.65));
    const camera=new T.OrthographicCamera();
    const center=bounds.getCenter(new T.Vector3()),radius=bounds.getSize(new T.Vector3()).length()/2;
    const settings=icon ? model.source.icon : undefined;
    const yaw=T.MathUtils.degToRad(settings?.yaw??38),pitch=T.MathUtils.degToRad(settings?.pitch??26);
    const dir=view==='iso' ? new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      : new T.Vector3(...orthogonal[view]);
    if (view==='top') camera.up.set(0,0,-1);
    if (view==='bottom') camera.up.set(0,0,1);
    camera.position.copy(center).addScaledVector(dir,radius*3+1);
    camera.near=.01;camera.far=radius*7+4;
    camera.lookAt(center);camera.updateMatrixWorld();
    const projected=new T.Box3();
    for (const x of [bounds.min.x,bounds.max.x]) for (const y of [bounds.min.y,bounds.max.y])
      for (const z of [bounds.min.z,bounds.max.z]) projected.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse));
    const framing=projected.getSize(new T.Vector3()),target=projected.getCenter(new T.Vector3());
    const aspect=width/height,fill=1-2*(settings?.padding??.12);
    const halfHeight=Math.max(framing.y,framing.x/aspect)/(2*fill);
    camera.left=target.x-halfHeight*aspect;camera.right=target.x+halfHeight*aspect;
    camera.top=target.y+halfHeight;camera.bottom=target.y-halfHeight;
    camera.updateProjectionMatrix();
    const key=new T.DirectionalLight(0xffebcc,2.3),fillLight=new T.DirectionalLight(0xc9dce5,1.05);
    key.position.set(-2,3,4);fillLight.position.set(3,1.3,2);
    camera.add(key,fillLight);scene.add(camera);
    renderer.setSize(width,height);renderer.setClearColor(0x242d2a,icon?0:1);
    renderer.render(scene,camera);
  } finally {model.dispose();}
}

Object.assign(window,{renderStudioModel:render});
