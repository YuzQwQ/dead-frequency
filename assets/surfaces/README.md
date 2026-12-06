# 建筑表面素材 V1

十七张 512 × 512 sRGB 基础色贴图，均可沿横纵两个方向重复平铺。各材质的建议边长和用途见 [`index.json`](index.json)。可查看[基础套装](../../art/previews/surface-materials-v1.png)、[技术研究区地面](../../art/previews/sector-research-surfaces.png)、[商用 PVC 与压型金属板](../../art/previews/sector-vinyl-metal-surfaces.png)及[丰裕超市入口、仓储与厨房](../../art/previews/supermarket-new-surfaces.png)的 2 × 2 平铺预览。

按世界单位生成 UV。地面使用 X/Z 坐标，墙面使用墙面水平方向及 Y 坐标，然后将两个分量除以 `repeatMeters`。在 Three.js 中将 `wrapS`、`wrapT` 设为 `RepeatWrapping`，纹理的 `colorSpace` 设为 `SRGBColorSpace`。相邻模块使用同一坐标原点可保持砖缝对齐；场景灯光、道路标线和局部污迹可按地图独立设置。

运行 `node scripts/draw-surface-textures.mjs` 可重新生成 PNG、索引和预览。素材使用固定种子绘制，可在脚本中调整色板、砖缝和磨损密度。
