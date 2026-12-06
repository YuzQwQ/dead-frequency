# Silent Model Studio Agent 使用指南

用 JSON 参数制作《死寂频率》的低多边形场景道具、家具和库存物品。在游戏仓库根目录运行命令。开始新资产只需读本页、查对应参数，再选一个相近示例。

## 从需求到交付

1. 拆成主体和少量识别部件，确定米制尺寸。`+X` 向右，`+Y` 向上，`+Z` 是正面，`size` 顺序是宽、高、深。角度用度数。
2. 用 `pnpm model create <id>` 起稿，编辑 `tools/model-studio/workspace/drafts/<id>.model.json`。先用 `attach` 描述部件之间的贴合，再给主体填写绝对坐标。
3. `pnpm model validate <file> --json`。按错误的 `path` 与 `suggestion` 修改。
4. `pnpm model inspect <file> --json`。核对 `bounds.size`、`instances`、`triangles` 和 `placements`。结果中的位置已经过原点调整。
5. `pnpm model preview <file> --view all`。检查正面、侧面和等距视图，关注比例、浮空和穿插。通常最多做三轮修正。
6. `pnpm model export <file>` 和 `pnpm model icon <file>`。交付 JSON、GLB、PNG 与必要的预览，列出尚需人工判断的警告。正式游戏资产的接入由开发者审核后另行处理。

## 最小配置

```json
{
  "schemaVersion": 1,
  "id": "sample_crate",
  "name": "物资箱",
  "category": "prop",
  "parts": [
    {"id":"body","type":"box","size":[0.60,0.30,0.40],"material":"wood_light"},
    {"id":"lid","type":"box","size":[0.62,0.04,0.42],"material":"wood_dark","attach":{"target":"body","face":"top"}}
  ]
}
```

`attach` 使两个包围面接触，默认贴在表面中心。四条桌腿用 `"placement":"four_corners"`，再用 `inset` 留边。同父组的部件可以互相吸附。`repeat` 可用 `spacing` 或 `span`，`mirror` 设 `axis` 即可保留原件并镜像复制。[完整协议](MODEL_SCHEMA.md)

## 查询和自动化

```sh
pnpm model list primitives
pnpm model describe primitive rounded_box
pnpm model list materials
pnpm model describe material painted_metal
pnpm model batch validate tools/model-studio/workspace/drafts --json
pnpm model batch export tools/model-studio/workspace/drafts --json
pnpm model batch icon tools/model-studio/workspace/drafts --json
```

- `create`、`preview`、`export` 和 `icon` 可用 `--out <目录>`。默认工作目录下的 `drafts` 存 JSON、`exports` 存 GLB、`previews` 存预览和图标。
- 命令输出 JSON，退出码 `0` 表示成功，`1` 表示失败。批处理递归检查 `.model.json`，有失败文件时仍继续，并返回单文件结果。shell 脚本若需要无包装输出，可用 `pnpm --silent model …`。
- 预览与图标需要 Playwright Chromium。若缺浏览器，在项目根目录执行 `pnpm exec playwright install chromium`。配置检查和 GLB 导出可直接在 Node.js 中运行。
- `ATTACH_TARGET_NOT_FOUND` 表示目标 ID 不存在。`ATTACH_SCOPE` 表示两个部件不在同一组。`ATTACH_CYCLE` 表示吸附链没有起点，请让其中一个部件改用 `position`。`INSTANCE_LIMIT` 表示展开的实例过多，请减少阵列或镜像。

优先用大色块、低饱和度材质和易读轮廓。几何体之间少量相交可以用于隐藏接缝。遇到工具暂时无法表达的形状，交付可用近似或报告缺失能力，资产任务的改动范围限于模型源和生成产物。[美术规范](ART_GUIDE.md) · [标准示例](EXAMPLES.md)
