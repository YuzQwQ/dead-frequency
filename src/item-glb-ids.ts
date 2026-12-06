/* 走「带贴图的 GLB」这条路的物品 id。
   单独一个文件，是因为 props.ts / assets.ts 会被 Node 测试直接 import，
   而 item-glb.ts 里有 ?url 导入和 GLTFLoader（Node 里解析不了）。
   新增一件就加在这里，item-glb.ts 的 sources 表会按这个类型强制补齐。 */
export const glbItemIds = ['odd15'] as const;

export type GlbItemId = typeof glbItemIds[number];

const ids=new Set<string>(glbItemIds);

export const isGlbItem = (id:string):boolean => ids.has(id);
