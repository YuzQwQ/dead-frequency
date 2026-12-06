# 标准示例

| 源文件 | 可复用结构 | 验收观察 |
|---|---|---|
| [木质办公桌](../examples/wooden_table.model.json) | 四角桌腿、底面吸附与镜像围板 | 桌腿顶面接触桌面，脚底齐平 |
| [工业货架](../examples/industrial_shelf.model.json) | 分组、层板线性阵列，边梁跟随阵列，立柱和脚垫跟随镜像 | 四层梁与板对应，开放层间保持清楚 |
| [便携急救箱](../examples/medical_case.model.json) | 圆角箱体、材质颜色覆盖、贴面十字、分组把手、双边定位 | 透明库存图标能识别把手、边条和十字 |

在项目根目录执行以下命令，可一次生成三组示例产物。

```sh
pnpm model batch preview tools/model-studio/examples --view all
pnpm model batch export tools/model-studio/examples
pnpm model batch icon tools/model-studio/examples
```
