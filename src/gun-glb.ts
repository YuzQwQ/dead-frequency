/* GLB 枪械模型：在浏览器入口预加载，注册成 AssetFactory 可以克隆的原型。
   单独放在 assets.ts 之外，是因为 Node 侧测试会直接 import assets.ts，
   而 ?url 导入的二进制资源在 Node 里解析不了（和 skin-art.ts 同一个理由）。 */
import { Mesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import akmUrl from './models/glb/akm.glb?url';
import aks74uUrl from './models/glb/aks74u.glb?url';
import ak12Url from './models/glb/ak12.glb?url';
import nl545gpUrl from './models/glb/nl545gp.glb?url';
import augUrl from './models/glb/aug.glb?url';
import hk416Url from './models/glb/hk416.glb?url';
import { registerGunGlb } from './assets.ts';
import { bakeSkinUV } from './model-parts.ts';
import { addAkmRearInsert } from './models/akm-rear-insert.ts';
import { akPlatformGlbFit, rifle545Mounts } from './models/rifle-545.ts';
import { rifle556Fits } from './models/weapons.ts';

/* 枪空间里程序化 AKM 长约 2.0，而 GLB 是真实米制（0.901 m），要放大到同一尺度；
   位移则让 GLB 的握把落回程序化模型握把的位置，双手才对得上。 */
const sources={akm:akmUrl,aks74u:aks74uUrl,ak12:ak12Url,nl545gp:nl545gpUrl,aug:augUrl,hk416:hk416Url};

export async function preloadGunModels() {
  /* 开发期对比用：?noglb 强制走程序化模型，生产构建里这段是死代码。 */
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('noglb')) return;
  const loader=new GLTFLoader();
  for (const [id,url] of Object.entries(sources) as [keyof typeof sources,string][]) {
    try {
      const buffer=await (await fetch(url)).arrayBuffer();
      const gltf=await loader.parseAsync(buffer,'');
      const isNew556=id==='aug'||id==='hk416';
      const transform=isNew556?rifle556Fits[id]:akPlatformGlbFit;
      if (id==='akm') addAkmRearInsert(gltf.scene);
      // 导出时各零件的坐标已统一烘焙到枪体空间，加载时按游戏模型比例生成连续 UV。
      gltf.scene.traverse(node=>{
        if (node instanceof Mesh) bakeSkinUV(node.geometry,'box',[transform.scale,transform.scale,transform.scale]);
      });
      registerGunGlb(id,{scene:gltf.scene,fit:transform,mounts:id==='akm'||isNew556?undefined:rifle545Mounts[id]});
    } catch (error) {
      /* 加载失败就保持程序化模型，不能让整局游戏起不来。 */
      console.warn(`[gun-glb] ${id} 加载失败，回退到程序化模型`,error);
    }
  }
}
