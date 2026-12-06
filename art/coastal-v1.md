# 临海公路街区 V1.0

在藏身处的出击界面选择「临海公路街区」。地图尺寸为 600 × 200 米，单局 30 分钟。主路在商业街旁向南转折，公寓小巷、步行街、公共院落及物流装卸环道提供局部绕行路线。地图编辑器可以载入街区底图并剖开屋顶查看室内。

![临海公路街区平面图](previews/coastal-map.png)

[局内导航](previews/coastal-in-raid-map.png) · [旅馆楼梯](previews/coastal-hotel-stairs.png) · [旅馆高资客房搜刮](previews/coastal-hotel-loot.png) · [货运仓库内部](previews/coastal-warehouse.png) · [海岸小码头](previews/coastal-pier.png) · [雾天下的转播站道路](previews/coastal-fog.png) · [东侧港口方向](previews/coastal-port.png)

## 街区、楼层与投放

| 街区 | 可探索建筑 | 容器 | 初始敌人 | 实机截图 |
| --- | --- | ---: | ---: | --- |
| 公路服务区 | 加油站营业室、便利店、汽修厂，均为 1 层 | 8 | 4 | [服务区](previews/coastal-service.png) |
| 居民街区 | 公寓 A 三层，公寓 B 两层，三栋民居各一层 | 11 | 4 | [居民区](previews/coastal-residential.png) |
| 商业街区 | 临海旅馆三层，珠宝店、餐馆、五金店各一层 | 11 | 5 | [商业街](previews/coastal-commercial.png) |
| 公共服务区 | 社区诊所、治安所各两层，行政服务厅一层 | 11 | 4 | [公共服务区](previews/coastal-public.png) |
| 物流仓储区 | 货运仓库、物流车间、物流办公楼，均为一层 | 9 | 3 | [物流区](previews/coastal-logistics.png) |

另有四处封闭建筑门面、两个可进入的集装箱和六处散落物资。旅馆三楼高资客房偏向私人收藏和电子设备，珠宝店储藏室偏向贵重物品，诊所二楼偏向医疗用品，治安所二楼偏向装备及配件。敌人以拾荒者为主，商业区、公共服务区及物流区各有一个异常生物点。空投预留在服务区停车场、商业广场、公共服务区停车场和装卸场。

## 撤离与天气

- S01–S03 开放东侧货运公路（EX02）和海岸小码头（EX03）。S04–S06 开放西侧公路（EX01）和居民区应急通道（EX04）。抵达可用撤离区后按 E，原地等待 6 秒，结算后返回藏身处。
- TR01 指向丰裕超市，TR02 指向 07 号转播站。导航、路牌和交互均会显示各自去向。
- 每次出击抽取晴天、阴天或雾天，比例为 25%、50%、25%。雾天的敌人视觉距离为基础值的 65%。水面用滚动纹理表现波纹，北部山体、北侧发射塔、西北超市和东侧港口均固定在世界坐标中。

## 模型复用与新增

复用转播站的墙体、门窗、楼板、楼梯、病床、宿舍床、围栏、车辆和室外摆件，以及超市的商品架、冷柜、员工储物柜、厨房设备和仓储组件。可搜容器沿用通用外观、库存和搜刮流程。

新增公寓、民居及旅馆的模块化建筑布局，沿海路面、人行道、加油棚、加油机、洗车棚、汽修举升机、商铺门面、护岸、栈桥、小船和可进入的集装箱。新增超市远景、山顶发射塔和港口起重机的低模轮廓。

## 主要文件

| 内容 | 文件 |
| --- | --- |
| 街区、建筑、出生点、物资、敌人与出口 | [`coastal-layout.ts`](../src/coastal-layout.ts)、[`coastal-interiors.ts`](../src/coastal-interiors.ts) |
| 共用建筑和场景组件 | [`sector.ts`](../src/sector.ts)、[`sector-interiors.ts`](../src/sector-interiors.ts)、[`outdoor-models.ts`](../src/outdoor-models.ts) |
| 场景批处理、海岸与天气 | [`coastal-view.ts`](../src/coastal-view.ts)、[`coastal-environment.ts`](../src/coastal-environment.ts)、[`coastal-weather.ts`](../src/coastal-weather.ts)、[`view.ts`](../src/view.ts)、[`environment.ts`](../src/environment.ts) |
| 对局、撤离、敌人可见距离与卸载 | [`raid-maps.ts`](../src/raid-maps.ts)、[`raid.ts`](../src/raid.ts)、[`main.ts`](../src/main.ts)、[`enemies.ts`](../src/enemies.ts) |
| 导航、出击界面和编辑器底图 | [`coastal-map.ts`](../src/coastal-map.ts)、[`ui.ts`](../src/ui.ts)、[`inventory-screen.css`](../src/inventory-screen.css)、[`map-layout.ts`](../src/map-layout.ts)、[`map-viewport.ts`](../src/tools/map-viewport.ts) |
| 测试与运行命令 | [`coastal-rules.test.mjs`](../tests/coastal-rules.test.mjs)、[`coastal-browser.mjs`](../tests/coastal-browser.mjs)、[`offline.mjs`](../tests/offline.mjs)、[`package.json`](../package.json) |

## 当前范围

跨地图路口目前提供导航和交互提示，角色状态继承、折返限制和联动入口留待后续接入。空投区域已配置，降雨和空投事件留待后续实现。敌人沿用单层寻路，可在地面层穿门和绕障，跨楼层追击仍待实现。店面、家具陈设和产出比例采用首轮可玩配置，后续可继续打磨。

## 验证与性能

- `pnpm test` 的 97 项测试通过，覆盖边界、十八个建筑入口、六段楼梯、容器占用、岸线、天气和撤离分配。每个出生点均有到两处可用撤离点的寻路结果。
- `pnpm test:coastal` 在 Chromium 中完成六次出击，验证真实行走和上楼、三种天气、敌人在局内移动和受击、旅馆开箱及取物、未开放出口的拦截、两个转移路口的提示以及四种撤离结算。测试使用固定机位定位检查项，性能采样期间保留角色渲染并暂停巡逻，未覆盖整局连续跑图或满负荷交战。
- `pnpm build`、`pnpm build:offline`、`pnpm build:map-editor`、`pnpm test:offline`、`node tests/sector-browser.mjs`、`node tests/supermarket-browser.mjs` 与 `node tests/map-editor.mjs` 通过。离线版三张地图均可进入，地图编辑器的场景切换和存储测试通过。

RTX 5070 Ti 使用 Chromium D3D11、1280 × 800 分辨率采样。GPU 样本由 `DF_COASTAL_GPU=1` 启用，可通过 `DF_COASTAL_SCREENSHOTS` 指定输出目录。

| 采样位置 | 渲染调用 | 帧间隔中位数 | 帧间隔 P95 |
| --- | ---: | ---: | ---: |
| 主公路 | 1114 | 16.7 ms | 16.7 ms |
| 住宅小巷 | 954 | 16.7 ms | 16.7 ms |
| 旅馆室内 | 1190 | 16.7 ms | 16.7 ms |
| 货运仓库 | 242 | 16.7 ms | 16.7 ms |

同样的场景在 SwiftShader 软件渲染下，帧间隔中位数约 83–167 ms。六次结算均释放街区场景、天气和本局实体，动态节点与纹理计数在各次退出后保持一致。测试数据见 [GPU 采样](previews/coastal-gpu-metrics.json) 与 [软件采样](previews/coastal-test-metrics.json)。
