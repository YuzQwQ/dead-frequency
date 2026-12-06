/* 带贴图的 GLB 收集品：Tripo 这类平台的产出是「单网格 + 一张 baseColor 贴图」，
   而收集品原有的 studio 管线（assets/studio/sources/*.model.json）是把顶点烤成数组、
   每个材质只存纯色，装不下贴图与 UV。所以贴图物品单独走这一条通道。

   与 gun-glb.ts 一样放在 assets.ts 之外：Node 侧的规则测试会 import assets.ts，
   而 ?url 导入的二进制在 Node 里解析不了。 */
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import dollUrl from './models/glb/doll_songle.glb?url';
import { registerItemGlb } from './assets.ts';
import type { GlbItemId } from './item-glb-ids.ts';

/* 贴图物品不做摆位修正：Tripo 导出的原点已经在底面中心，米制尺寸。
   尺寸在导出阶段就用 glb-texture.mjs --scale 烤进节点，运行时不再缩放。 */
const sources:Record<GlbItemId,string> = {
  odd15:dollUrl,
};

export async function preloadItemModels() {
  const loader=new GLTFLoader();
  for (const [id,url] of Object.entries(sources) as [GlbItemId,string][]) {
    try {
      const buffer=await (await fetch(url)).arrayBuffer();
      const gltf=await loader.parseAsync(buffer,'');
      registerItemGlb(id,gltf.scene);
    } catch (error) {
      /* 拿不到就保持未注册状态，assets.prop() 会退回占位方块，
         不能让仓库界面因为一张贴图炸掉。 */
      console.warn(`[item-glb] ${id} 加载失败，退回占位模型`,error);
    }
  }
}
