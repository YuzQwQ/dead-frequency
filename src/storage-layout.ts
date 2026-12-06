import { inventorySizes, storageTypes } from './data.ts';

/* 储物布局的单一数据源：每件储物装备用一块「母网格」定位若干个独立分区。
   母网格只定义位置，不参与容量；分区之间的视觉间距由 CSS 的边缘内缩完成
   （--inventory-part-gap），逻辑坐标永远是整数格子 —— 位置里不掺任何间隙补偿，
   否则多格分区会因为吸收空隙而整体位移，横向纵向都对不齐。 */
export const STORAGE_LAYOUT_KEY='dead-frequency.storage-layout.v1';
export const layoutLimit=14;
export type StorageId=keyof typeof storageTypes;
export type StoragePart={x:number;y:number;columns:number;rows:number};
export type StorageLayouts=Partial<Record<StorageId,StoragePart[]>>;
export const storageIds=Object.keys(storageTypes) as StorageId[];

/* 默认布局与 storageTypes 一一对应（顺序即分区编号）。
   新增装备时只在这里补一行坐标，不需要改渲染组件。 */
const defaultLayouts:Record<StorageId,StoragePart[]>={
  junkCase:[{x:0,y:0,columns:8,rows:8}],
  ammoCase:[{x:0,y:0,columns:5,rows:5}],
  documentBag:[{x:0,y:0,columns:3,rows:3}],
  secureAtom:[{x:0,y:0,columns:1,rows:2}],
  secureBrick:[{x:0,y:0,columns:2,rows:2}],
  rigLight:[
    {x:0,y:0,columns:1,rows:2},{x:1,y:0,columns:1,rows:2},{x:2,y:0,columns:1,rows:2},{x:3,y:0,columns:1,rows:2},
  ],
  rigStandard:[
    {x:0,y:0,columns:1,rows:2},{x:1,y:0,columns:1,rows:2},{x:2,y:0,columns:1,rows:2},{x:3,y:0,columns:1,rows:2},
    {x:0,y:2,columns:1,rows:1},{x:1,y:2,columns:1,rows:1},{x:2,y:2,columns:1,rows:1},{x:3,y:2,columns:1,rows:1},
  ],
  rigUtility:[
    {x:1,y:0,columns:1,rows:2},{x:2,y:0,columns:1,rows:2},
    {x:0,y:2,columns:1,rows:1},{x:1,y:2,columns:1,rows:1},{x:2,y:2,columns:1,rows:1},{x:3,y:2,columns:1,rows:1},
    {x:0,y:3,columns:2,rows:2},{x:2,y:3,columns:2,rows:2},
  ],
  /* 多用途战术胸挂：6×3。四个纵向弹匣袋夹着左右各两个杂物袋，底部两条横向通用袋。
     四列的弹匣袋与下方 2×1 通用袋左右对齐；2×2 物品放不进任何一个分区。 */
  rigTactical:[
    {x:0,y:0,columns:1,rows:1},{x:0,y:1,columns:1,rows:1},
    {x:1,y:0,columns:1,rows:2},{x:2,y:0,columns:1,rows:2},{x:3,y:0,columns:1,rows:2},{x:4,y:0,columns:1,rows:2},
    {x:5,y:0,columns:1,rows:1},{x:5,y:1,columns:1,rows:1},
    {x:1,y:2,columns:2,rows:1},{x:3,y:2,columns:2,rows:1},
  ],
  packSmall:[{x:0,y:0,columns:4,rows:4}],
  packTactical:[{x:0,y:0,columns:5,rows:5}],
  packLegacy:[{x:0,y:0,columns:6,rows:6}],
  /* 轻型巡逻背包：4×5，14 格。主舱 2×3，两侧 1×2 侧袋与主舱同顶对齐，
     顶部两个 1×1 杂物袋，底部 2×1 横向袋与主舱左右边缘对齐，四角留空。 */
  packPatrol:[
    {x:1,y:0,columns:1,rows:1},{x:2,y:0,columns:1,rows:1},
    {x:0,y:1,columns:1,rows:2},{x:1,y:1,columns:2,rows:3},{x:3,y:1,columns:1,rows:2},
    {x:1,y:4,columns:2,rows:1},
  ],
  /* 模块化远征背包：5×6，30 格。3×4 主舱居中，四周是 1×3、1×2 侧袋与三条横向袋。 */
  packExpedition:[
    {x:0,y:0,columns:2,rows:1},{x:2,y:0,columns:1,rows:1},{x:3,y:0,columns:2,rows:1},
    {x:0,y:1,columns:1,rows:3},{x:1,y:1,columns:3,rows:4},{x:4,y:1,columns:1,rows:3},
    {x:0,y:4,columns:1,rows:2},{x:4,y:4,columns:1,rows:2},
    {x:1,y:5,columns:3,rows:1},
  ],
};

export function defaultStorageLayout(id:StorageId):StoragePart[] {
  return defaultLayouts[id].map(part=>({...part}));
}

/* 母网格尺寸 = 所有分区的最右 / 最下边界。空白区域不生成格子，也不计入容量。 */
export function layoutExtent(parts:StoragePart[]) {
  return parts.reduce((extent,part)=>({
    columns:Math.max(extent.columns,part.x+part.columns),
    rows:Math.max(extent.rows,part.y+part.rows),
  }),{columns:0,rows:0});
}

/* 装备容量 = 各独立分区面积之和。跨分区不合并，母网格空位不参与。 */
export function layoutCapacity(parts:StoragePart[]) {
  return parts.reduce((sum,part)=>sum+part.columns*part.rows,0);
}

/* 每个分区登记的网格尺寸必须与布局一致：布局是唯一坐标来源，
   storageTypes 里的类型只提供初始尺寸与放置规则。 */
export function layoutMatchesTypes(id:StorageId,parts:StoragePart[]) {
  return parts.every((part,index)=>{
    const size=inventorySizes[storageTypes[id][index]];
    return size[0]===part.columns && size[1]===part.rows;
  });
}

export function validStorageLayout(id:StorageId,parts:StoragePart[]) {
  return parts.length===storageTypes[id].length && parts.every((part,index)=>
    [part.x,part.y,part.columns,part.rows].every(Number.isInteger) &&
    part.x>=0 && part.y>=0 && part.columns>0 && part.rows>0 &&
    part.x+part.columns<=layoutLimit && part.y+part.rows<=layoutLimit &&
    parts.slice(0,index).every(other=>
      part.x+part.columns<=other.x || other.x+other.columns<=part.x ||
      part.y+part.rows<=other.y || other.y+other.rows<=part.y));
}

export function parseStorageLayouts(value:unknown):StorageLayouts {
  if (!value || typeof value!=='object' || !('version' in value) || value.version!==1 ||
      !('layouts' in value) || !value.layouts || typeof value.layouts!=='object' || Array.isArray(value.layouts))
    throw new Error('需要版本 1 的容量布局 JSON');
  const result:StorageLayouts={};
  for (const [id,config] of Object.entries(value.layouts)) {
    if (!Object.hasOwn(storageTypes,id) || !Array.isArray(config)) throw new Error('配置包含未知装备或无效分区');
    const storage=id as StorageId;
    const parts=config.map(part=>{
      if (!part || typeof part!=='object') throw new Error('分区数据无效');
      const {x,y,columns,rows}=part;
      return {x,y,columns,rows};
    });
    if (!validStorageLayout(storage,parts)) throw new Error(`${id} 的分区有重叠、越界或无效容量`);
    result[storage]=parts;
  }
  return result;
}

export const serializeStorageLayouts=(layouts:StorageLayouts)=>JSON.stringify({version:1,layouts},null,2);

let layouts:StorageLayouts={};
try {
  const stored=globalThis.localStorage?.getItem(STORAGE_LAYOUT_KEY);
  if (stored) layouts=parseStorageLayouts(JSON.parse(stored));
} catch {
  // A missing or unsupported layout falls back to the bundled definitions.
}

export const currentStorageLayouts=()=>structuredClone(layouts);
export const activeStorageLayout=(id:StorageId)=>layouts[id] ?? defaultStorageLayout(id);
export function useStorageLayouts(next:StorageLayouts) {layouts=next;}
