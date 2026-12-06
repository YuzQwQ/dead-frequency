# Silent Model Studio 第二批试生产交付记录

- 日期：2026-11-28
- 范围：`ASSET_BACKLOG_BATCH_02.md` 中 P0 的 8 件与 P1 的 8 件，共 16 件。
- 执行：当前 shell 无 `pnpm` 命令，改用等价的 `node --experimental-transform-types --disable-warning=ExperimentalWarning tools/model-studio/cli/model.mjs …` 直接调用工具。
- 校验结果：`batch validate`、`batch inspect`、`batch preview --view all`、`batch export`、`batch icon` 全部 16/16 成功，无失败项。

## 产物路径

| 类型 | 路径 |
|---|---|
| 源 JSON | `tools/model-studio/workspace/drafts/batch02/p0/*.model.json`、`drafts/batch02/p1/*.model.json` |
| GLB | `tools/model-studio/workspace/exports/<id>.glb` |
| 多视角预览 | `tools/model-studio/workspace/previews/<id>.{iso,front,back,left,right,top,bottom}.png` |
| 库存图标 | `tools/model-studio/workspace/previews/<id>.icon.png` |

所有模型使用米制尺寸、`bottom_center` 原点；实际包围盒与清单目标一致或在 0.001 m 的浮点舍入范围内。

## P0 · 优先补齐 8 件

| ID | 实际包围盒 W×H×D（m） | 三角面 | 警告与人工判断 |
|---|---|---:|---|
| `market_service_counter` | 2.40 × 1.00 × 0.82 | 84 | 无。背面中上部留空、下层搁板可见；正面挡板与独立玻璃窗互不替代。 |
| `market_deli_display_case` | 1.76 × 0.860 × 0.92 | 108 | 底座/防撞边、托盘与斜玻璃罩的包围盒重叠：贴合与遮罩关系，属刻意。低矮横向轮廓与立式冷柜区分明显。 |
| `market_security_monitor_bank` | 1.20 × 0.38 × 0.29 | 120 | 无。三块暗灰蓝屏面朝 +Z，各自支座清楚。 |
| `market_exit_control_box` | 0.44 × 0.55 × 0.28 | 132 | 无。状态灯部件 ID 为 `status_lamp`，当前使用熄灯配色；接入时再按控制状态替换材质。 |
| `shared_pallet_rack_bay` | 2.10 × 2.00 × 1.20 | 96 | 无。四柱、两层旧橙横梁、开放背面；单跨可直接重复排列。 |
| `sector_repair_workbench` | 1.70 × 1.42 × 0.80 | 132 | 无。台面约 0.91 m，工具板在背侧，抽屉与小台钳可辨。 |
| `sector_backup_generator` | 2.00 × 1.45 × 0.90 | 192 | 无。宽低轮廓、散热格栅、排气件与端部控制盒可辨，区别于配电柜。 |
| `shared_office_desk` | 1.60 × 0.76 × 0.76 | 96 | 无。暖木色桌面、单侧抽屉与开放膝位，区别于实验台。 |

## P1 · 家具、陈列与掉落 8 件

| ID | 实际包围盒 W×H×D（m） | 三角面 | 警告与人工判断 |
|---|---|---:|---|
| `market_chest_freezer` | 1.38 × 0.89 × 0.72 | 72 | 玻璃盖/边框/分隔条包围盒重叠：平面贴合，属刻意。低平上表面与熟食斜罩区分。 |
| `shared_breakroom_table` | 1.55 × 0.75 × 0.72 | 144 | 无。圆角桌面、两端支脚与底撑清楚；座位沿用现有凳椅。 |
| `sector_archive_mobile_bay` | 0.95 × 1.95 × 0.52 | 268 | 无。开放档案层、端部手轮与贴地短导轨可辨。 |
| `market_boxed_goods_row` | 0.62 × 0.21 × 0.24 | 180 | 无。四盒两罐共用平底，褪色标签可辨。 |
| `loot_instant_noodles` | 0.150 × 0.180 × 0.045 | 60 | 袋体与折角包围盒重叠：折角贴合，属刻意。60px 图标可读出横向封边与暗红标签。 |
| `loot_canned_peaches` | 0.078 × 0.100 × 0.078 | 144 | 罐身与标签包围盒重叠：环贴标签，属刻意。矮罐比例与首批喷罐区分。 |
| `loot_boxed_juice` | 0.072 × 0.150 × 0.060 | 48 | 盒体与标签包围盒重叠：平面贴合，属刻意。纸盒剪影与盖口在 60px 下可读。 |
| `loot_liquid_soap` | 0.072 × 0.166 × 0.058 | 300 | 瓶体与标签包围盒重叠：平面贴合，属刻意。扁瓶与侧置压头可与瓶装水区分。 |

## 范围边界

按清单要求，本批只生产模型：未改地图摆位、碰撞、撤离控制箱状态灯逻辑、搜刮池或物品占格；新物品 ID 未在游戏内注册。正式接入由开发者审核后另行处理。
