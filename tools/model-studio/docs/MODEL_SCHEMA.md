# 建模协议 V1

可校验的协议文件为 [`model.schema.json`](../core/model.schema.json)。模型必须包含 `schemaVersion: 1`、`id`、`name`、`category`、`parts`。类别为 `prop`、`furniture`、`collectible`、`equipment`、`industrial`、`scene`。

## 部件与原点

- `id` 以小写字母开头，可包含小写字母、数字、下划线、连字符，最多 64 字符。部件 ID 在整个模型内唯一，声明顺序不限。
- `parent` 指向一个 `type: "group"` 的部件。分组本身无几何，子件继承分组的位置、旋转和复制，能作为同级部件的吸附目标。没有 `parent` 时属于模型根级。
- `position` 默认 `[0,0,0]`，`rotation` 默认 `[0,0,0]`。位置和尺寸采用米，旋转采用右手坐标系的 Three.js 内禀欧拉 `XYZ`，数组单位是度。`+Z` 为正面。
- `visible: false` 会排除该部件或分组的可见输出，仍可作为定位参照。`name` 是可选显示名。
- `origin` 默认 `bottom_center`。`center` 采用最终可见包围盒中心。`{"mode":"custom","position":[0,0.5,0]}` 采用作者坐标中的指定点作为新原点。所有约束求解完成后统一移动到原点。

| 几何类型 | 必填参数 | 可选参数 |
|---|---|---|
| `box` | `size: [宽,高,深]` | |
| `rounded_box` | `size`、`radius` | 半径小于最短边的一半，固定低分段 |
| `cylinder` | `radius`、`height` | `segments` 默认 8，沿 Y 轴 |
| `cone` | `radiusBottom`、`height` | `radiusTop` 默认 0，`segments` 默认 8，沿 Y 轴 |
| `sphere` | `size` | `segments` 默认 8，`rings` 默认 5 |
| `wedge` | `size` | `direction` 指向较高一侧，默认 `front`，可选 `back`、`left`、`right` |
| `torus` | `radius`、`tubeRadius` | `segments` 默认 12，`rings` 默认 5，圆环位于 XZ 平面 |
| `capsule` | `radius`、`length` | `segments` 默认 8，`rings` 默认 3，沿 Y 轴。`length` 为中间直段，全高为 `length + 2 * radius` |

非分组部件必须指定 `material`。可直接引用标准材质 ID，也可用顶层 `"materials":{"safety_yellow":{"color":"#a08e53"}}` 新增材质颜色，或用相同 ID 覆盖预设的基础色。

## 约束与复制

`attach.target` 必须与当前部件属于同一父组。使用 `attach` 时不要写 `position`。当前部件的 `rotation` 相对目标局部坐标计算。部件将按旋转后的轴对齐包围盒贴合，斜面和曲面处可用 `gap` 修正。正 `gap` 沿吸附面的外法线留缝，负值使两件相交。`offset: [x,y,z]` 也用目标局部坐标。

九点定位采用 `top_left`、`top_center`、`top_right`、`center_left`、`center`、`center_right`、`bottom_left`、`bottom_center`、`bottom_right`。`four_corners` 复制到四角。`two_edges` 在 `axis: "u"` 或 `"v"` 的两端复制，默认 `u`。`custom` 使用 `uv: [u,v]`，两个值都在 `[0,1]`，`[0,0]` 为左下，`[1,1]` 为右上。`inset` 是子件外缘与目标边缘的留缝，居中轴无需留缝。

| 目标面 | 外法线 | `u` 向右 | `v` 向上 |
|---|---|---|---|
| `front` | +Z | +X | +Y |
| `back` | −Z | −X | +Y |
| `right` | +X | −Z | +Y |
| `left` | −X | +Z | +Y |
| `top` | +Y | +X | −Z |
| `bottom` | −Y | +X | +Z |

先定位，再应用 `repeat`，最后 `mirror`。阵列首件保留在定位点，`span` 是首尾中心的距离。吸附部件跟随目标所有阵列或镜像实例，使用各自的变换。无吸附时阵列沿父组轴平移，有吸附时沿目标局部轴平移。镜像面穿过所在父组的作者原点，根级采用模型作者原点，再做最终重定原点。`keepOriginal` 默认 `true`。镜像网格在输出时修正三角面朝向和法线。

## 图标与检查

`icon` 可设置 `resolution` 为单个尺寸或 `[宽,高]`，默认 512，允许 64–2048。`yaw` 从 +Z 旋向 +X，默认 38°。`pitch` 俯角默认 26°。`padding` 是每边留白占画幅的比例，默认 0.12。图标采用透明正交渲染，取景从最终实际包围盒计算。

每份配置最多 256 个声明部件，单阵列最多 64 件，整体最多展开 2048 个实例与 500,000 个三角面。`inspect` 的顶点数是展开后包含平面法线的顶点提交量。材质、整体比例、可疑悬浮、包围盒重叠及原点问题可产生警告。几何诊断基于包围盒，四角接触、曲面接触和刻意穿插仍需结合预览判断。
