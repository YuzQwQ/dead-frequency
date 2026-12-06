# Silent Model Studio 首轮试生产交付记录

- 日期：2026-11-28
- 范围：`ASSET_BACKLOG.md` 中 P0 的 8 件与 P1 的 12 件，共 20 件。
- 执行：当前 shell 无 `pnpm` 命令，改用等价的 `node --experimental-transform-types --disable-warning=ExperimentalWarning tools/model-studio/cli/model.mjs …` 直接调用工具。
- 校验结果：`batch validate`、`batch inspect`、`batch preview --view all`、`batch export`、`batch icon` 全部 20/20 成功，无失败项。

## 产物路径

| 类型 | 路径 |
|---|---|
| 源 JSON | `tools/model-studio/workspace/drafts/p0/*.model.json`、`drafts/p1/*.model.json` |
| GLB | `tools/model-studio/workspace/exports/<id>.glb` |
| 多视角预览 | `tools/model-studio/workspace/previews/<id>.{iso,front,back,left,right,top,bottom}.png` |
| 库存图标 | `tools/model-studio/workspace/previews/<id>.icon.png` |

所有模型使用米制尺寸、`bottom_center` 原点；实际包围盒与清单目标一致或在 0.001 m 的浮点舍入范围内。

## P0 · 首轮 8 件

| ID | 实际包围盒 W×H×D（m） | 三角面 | 警告与人工判断 |
|---|---|---:|---|
| `market_checkout_lane` | 1.45 × 1.05 × 2.80 | 168 | 输送带与滚轮包围盒重叠：刻意穿插以隐藏接缝。工作台面留空供独立收银机摆放。 |
| `market_cash_register` | 0.56 × 0.240 × 0.46 | 324 | 屏幕与边框包围盒重叠：分层面板，属刻意贴合。 |
| `market_gondola_bay` | 2.05 × 2.18 × 1.25 | 252 | 无。两个单元并排可拼成 4.10 m 货架；商品需独立摆放。 |
| `market_shopping_cart` | 0.58 × 0.88 × 0.929 | 432 | 无。四轮、推把、篮筐边框与底架在等距视图中可辨。 |
| `sector_broadcast_rack` | 0.68 × 2.05 × 0.82 | 348 | 无。正面四层面板、通风口与状态色块清楚，背部简洁。 |
| `sector_dorm_bed` | 0.95 × 0.82 × 2.02 | 336 | 无。床头朝 −Z，枕头近床头，毯子折在床尾。 |
| `loot_bottled_water` | 0.067 × 0.205 × 0.067 | 240 | 标签与瓶身包围盒重叠：标签色带环绕瓶身，属刻意贴合。60px 图标轮廓清晰。 |
| `loot_ceramic_fuse` | 0.036 × 0.036 × 0.102 | 144 | 无。陶瓷芯与两端金属帽区分清楚。 |

## P1 · 第二轮 12 件

| ID | 实际包围盒 W×H×D（m） | 三角面 | 警告与人工判断 |
|---|---|---:|---|
| `market_upright_cooler_bay` | 1.10 × 2.12 × 0.85 | 204 | 无。门框、玻璃、内架和底部风口分层清楚；玻璃门后货架可见。 |
| `market_produce_island` | 3.00 × 0.85 × 1.40 | 96 | 无。低台座与两侧护边形成低遮挡轮廓，果盘/挡条可辨。 |
| `market_kitchen_prep_sink` | 1.55 × 1.03 × 0.68 | 204 | 无。盆口由四壁与底面围成下凹开口，水龙头与下层架清楚。 |
| `market_staff_locker` | 0.80 × 1.80 × 0.48 | 228 | 无。双门、门缝、把手、通风条与离地脚清楚。 |
| `sector_broadcast_console` | 1.60 × 1.200 × 0.78 | 156 | 斜置台面的包围盒包住推子，属旋转包围盒诊断假阳性；等距视图中推子位于台面上方且清晰可见。 |
| `sector_lab_bench` | 1.55 × 0.92 × 0.70 | 156 | 无。左侧抽屉柜、右侧露空脚架与背缘护条区分清楚。 |
| `sector_patient_cot` | 0.82 × 0.87 × 1.92 | 444 | 无。窄架、薄床垫、床头栏与四脚轮清楚，与宿舍床轮廓明显不同。 |
| `sector_breaker_cabinet` | 0.86 × 1.84 × 0.58 | 180 | 无。门缝、把手、散热格栅与低饱和警示面板清楚。 |
| `sector_pump_unit` | 1.35 × 0.90 × 0.62 | 344 | 无。电机、泵壳、进出短管与顶部表盘可辨；部分短管在等距视角互相遮挡，可看正视/侧视确认。 |
| `loot_aa_battery_pair` | 0.044 × 0.022 × 0.055 | 300 | 无。两根并排圆柱、端帽与灰黄腰线在 60px 图标中可区分。 |
| `loot_adhesive_roll` | 0.092 × 0.046 × 0.092 | 192 | 无。外圈、内芯、中心孔三层色块清楚；因协议无布尔运算，中心孔以低一层深色圆柱近似表达。 |
| `loot_contact_cleaner` | 0.054 × 0.178 × 0.054 | 144 | 标签与罐身包围盒重叠：环形标签贴合，属刻意。直筒盖与窄标签将其与瓶装水区分。 |

## 范围边界

按清单第 5 条，本轮只生产模型：未改地图摆位与碰撞、容器交互、掉落、价格或库存占格；新物品 ID 未在游戏内注册。正式接入由开发者审核后另行处理。
