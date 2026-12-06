#!/usr/bin/env node
/**
 * 把外部 GLB 按语义部件重新切分，输出带规范节点名的 GLB。
 *
 * 背景：AI 生成平台（Tripo/VAST 等）导出的分件是按空间切块（tripo_part_N），
 * 与枪械的真实部件无关。皮肤分区、换件、上漆都需要语义部件，这里按几何位置重新分组。
 *
 * 用法：
 *   node tools/model-studio/cli/glb-split.mjs <in.glb> [--out out.glb] [--debug] [--json]
 *
 * --debug 给每个部件不同颜色，便于肉眼验证切分是否合理。
 *
 * 坐标约定：枪口朝 -Z，+Y 向上，X 为左右，单位米。分界值按 AKM 类步枪调过，
 * 换枪型时用 --rules 覆盖或改 ZONE_RULES。
 */
import fs from 'node:fs';
import path from 'node:path';

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

/** 部件顺序即输出顺序，也是涂装分区的判定优先级。 */
const ZONE_ORDER = ['stock', 'body', 'handguard', 'barrel', 'magazine', 'grip', 'hardware'];

const ZONE_COLOR = {
  stock: [0xa8, 0x58, 0x23],
  body: [0x2a, 0x2a, 0x30],
  handguard: [0xba, 0x64, 0x28],
  barrel: [0x2a, 0x2a, 0x30],
  magazine: [0x6e, 0x1c, 0x20],
  grip: [0x96, 0x4e, 0x1e],
  hardware: [0x2a, 0x2a, 0x30],
};

/**
 * 切分决策树。按顺序执行，每一层用平面把当前剩余的几何切一刀，
 * 命中的部分归 zone，其余继续往下走。这样边界是干净的直线，
 * 而不是按三角形质心打标记留下的锯齿。
 *
 * 分界值取自 AKM 结构参考图（按枪长比例换算成米）：
 *   枪管/护木 24.0% → z -0.234；护木/机匣 39.7% → z -0.093；
 *   机匣/握把 66.9% → z +0.152；握把/枪托 71.6% → z +0.194。
 * 机匣下沿在枪高 44% 处 → y 0.19；弹匣与握把都在该高度以下，用 y 分离。
 */
const DECISIONS = [
  // 枪管、准星座、导气箍：最前端
  { zone: 'barrel', axis: 'z', value: -0.234, keep: 'lt' },
  // 护木：上下护木连同导气管
  { zone: 'handguard', axis: 'z', value: -0.093, keep: 'lt' },
  // 枪托：机匣之后，含托底板
  { zone: 'stock', axis: 'z', value: 0.194, keep: 'gt' },
  // 机匣下沿以上全部归机匣
  { zone: 'body', axis: 'y', value: 0.16, keep: 'gt' },
  // 下沿以下：靠前是弹匣
  { zone: 'magazine', axis: 'z', value: 0.07, keep: 'lt' },
  // 扳机护圈与机匣下部留给机匣
  { zone: 'body', axis: 'z', value: 0.135, keep: 'lt' },
  // 余下为握把
  { zone: 'grip', axis: 'z', value: 0.19, keep: 'lt' },
  // 兜底：机匣尾端下部
  { zone: 'body', axis: 'z', value: Infinity, keep: 'lt' },
];

/* ---------- 平面裁剪 ---------- */

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * 用 axis=value 平面裁剪一个三角形多边形，保留 keep 侧。
 * 返回顶点数组（0、3 或 4 个顶点），顶点形如 { p:[x,y,z], n:[x,y,z] }。
 */
function clipPolygon (poly, axis, value, keep, strict = false) {
  const axisIndex = { x: 0, y: 1, z: 2 }[axis];
  const out = [];
  const inside = (v) => {
    if (keep === 'lt') return strict ? v.p[axisIndex] < value : v.p[axisIndex] <= value;
    return strict ? v.p[axisIndex] > value : v.p[axisIndex] >= value;
  };

  for (let i = 0; i < poly.length; i++) {
    const current = poly[i];
    const next = poly[(i + 1) % poly.length];
    const currentIn = inside(current);
    const nextIn = inside(next);

    if (currentIn) out.push(current);
    if (currentIn !== nextIn) {
      const dc = current.p[axisIndex] - value;
      const dn = next.p[axisIndex] - value;
      const t = dc / (dc - dn);
      out.push({
        p: [lerp(current.p[0], next.p[0], t), lerp(current.p[1], next.p[1], t), lerp(current.p[2], next.p[2], t)],
        n: [lerp(current.n[0], next.n[0], t), lerp(current.n[1], next.n[1], t), lerp(current.n[2], next.n[2], t)],
      });
    }
  }
  return out;
}

/** 凸多边形三角化（扇形），保证顶点顺序与原三角形同向。 */
function triangulate (poly) {
  const tris = [];
  for (let i = 1; i + 1 < poly.length; i++) tris.push([poly[0], poly[i], poly[i + 1]]);
  return tris;
}

/** 把一组三角形按决策树切开，返回 zone → 三角形列表。 */
function carve (tris) {
  const buckets = new Map(ZONE_ORDER.map((zone) => [zone, []]));
  let pending = tris;

  for (const decision of DECISIONS) {
    if (!pending.length) break;
    if (decision.value === Infinity) {
      buckets.get(decision.zone).push(...pending);
      pending = [];
      break;
    }

    const rest = [];
    for (const tri of pending) {
      const kept = clipPolygon(tri, decision.axis, decision.value, decision.keep);
      if (!kept.length) { rest.push(tri); continue; }
      buckets.get(decision.zone).push(...triangulate(kept));
      // 另一半继续参与后续切分（用严格判定，保证与保留侧不重复）
      const opposite = decision.keep === 'lt' ? 'gt' : 'lt';
      const other = clipPolygon(tri, decision.axis, decision.value, opposite, true);
      if (other.length >= 3) rest.push(...triangulate(other));
    }
    pending = rest;
  }

  return buckets;
}

/* ---------- GLB 读写 ---------- */

function readGlb (file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== GLB_MAGIC) throw new Error('不是二进制 GLB');
  let offset = 12;
  let gltf = null;
  let bin = null;
  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32LE(offset);
    const type = buf.readUInt32LE(offset + 4);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === CHUNK_JSON) gltf = JSON.parse(data.toString('utf8'));
    if (type === CHUNK_BIN) bin = data;
    offset += 8 + length;
    if (offset % 4) offset += 4 - (offset % 4);
  }
  return { gltf, bin };
}

function writeGlb (gltf, bin) {
  const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);

  const binPad = (4 - (bin.length % 4)) % 4;
  const binChunk = Buffer.concat([bin, Buffer.alloc(binPad, 0)]);

  const total = 12 + 8 + jsonChunk.length + (binChunk.length ? 8 + binChunk.length : 0);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(GLB_MAGIC, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(CHUNK_JSON, 4);

  const parts = [header, jsonHeader, jsonChunk];
  if (binChunk.length) {
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binChunk.length, 0);
    binHeader.writeUInt32LE(CHUNK_BIN, 4);
    parts.push(binHeader, binChunk);
  }
  return Buffer.concat(parts);
}

/** 读取一个 accessor 为扁平数字数组。 */
function readAccessor (gltf, bin, index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
  const Ctor = {
    5120: Int8Array, 5121: Uint8Array, 5122: Int16Array,
    5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array,
  }[accessor.componentType];
  const bytes = Ctor.BYTES_PER_ELEMENT;
  const stride = view.byteStride ?? comps * bytes;
  const base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const out = new Array(accessor.count * comps);
  const view8 = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < comps; c++) {
      const p = base + i * stride + c * bytes;
      let value;
      if (Ctor === Float32Array) value = view8.getFloat32(p, true);
      else if (Ctor === Uint32Array) value = view8.getUint32(p, true);
      else if (Ctor === Uint16Array) value = view8.getUint16(p, true);
      else if (Ctor === Uint8Array) value = view8.getUint8(p);
      else if (Ctor === Int16Array) value = view8.getInt16(p, true);
      else value = view8.getInt8(p);
      out[i * comps + c] = value;
    }
  }
  return out;
}

/* ---------- 主流程 ---------- */

function split (file, options = {}) {
  const { gltf, bin } = readGlb(file);
  const meshes = gltf.meshes || [];
  const nodes = gltf.nodes || [];
  const scene = (gltf.scenes || [])[gltf.scene ?? 0];
  const roots = scene?.nodes ?? nodes.map((_, i) => i);

  // 只走场景可达节点，顺带剔除未引用网格
  const reachable = [];
  const walk = (index) => {
    const node = nodes[index];
    if (!node) return;
    if (node.mesh !== undefined && !reachable.includes(node.mesh)) reachable.push(node.mesh);
    for (const child of node.children || []) walk(child);
  };
  for (const root of roots) walk(root);

  // 读取所有可达三角形，统一成 {p,n} 顶点
  const sourceTris = [];
  let sourceTriangles = 0;
  let skipped = 0;
  let hasNormals = false;

  for (const meshIndex of reachable) {
    for (const prim of meshes[meshIndex].primitives || []) {
      if ((prim.mode ?? 4) !== 4) { skipped += 1; continue; }
      if (prim.attributes?.POSITION === undefined) continue;
      const positions = readAccessor(gltf, bin, prim.attributes.POSITION);
      const normals = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
      if (normals) hasNormals = true;
      const indices = prim.indices !== undefined
        ? readAccessor(gltf, bin, prim.indices)
        : Array.from({ length: positions.length / 3 }, (_, i) => i);

      const vertex = (index) => ({
        p: [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]],
        n: normals ? [normals[index * 3], normals[index * 3 + 1], normals[index * 3 + 2]] : [0, 1, 0],
      });

      for (let i = 0; i + 2 < indices.length; i += 3) {
        sourceTris.push([vertex(indices[i]), vertex(indices[i + 1]), vertex(indices[i + 2])]);
        sourceTriangles += 1;
      }
    }
  }

  // 按决策树沿平面实际裁剪几何
  const carved = carve(sourceTris);

  const buckets = new Map();
  ZONE_ORDER.forEach((zone) => buckets.set(zone, { positions: [], normals: [], indices: [], cache: new Map() }));

  for (const [zone, tris] of carved) {
    const bucket = buckets.get(zone);
    for (const tri of tris) {
      for (const vertex of tri) {
        // 位置与法线一起做键，切分产生的新顶点也能复用
        const key = vertex.p.map((v) => Math.round(v * 1e5)).join(',') + '|' + vertex.n.map((v) => Math.round(v * 1e3)).join(',');
        let local = bucket.cache.get(key);
        if (local === undefined) {
          local = bucket.positions.length / 3;
          bucket.cache.set(key, local);
          bucket.positions.push(vertex.p[0], vertex.p[1], vertex.p[2]);
          if (hasNormals) bucket.normals.push(vertex.n[0], vertex.n[1], vertex.n[2]);
        }
        bucket.indices.push(local);
      }
    }
  }

  // 序列化：每个部件一份 position / normal / index bufferView
  const chunks = [];
  let byteLength = 0;
  const bufferViews = [];
  const accessors = [];

  const pushBufferView = (data, target) => {
    const padded = (4 - (byteLength % 4)) % 4;
    if (padded) { chunks.push(Buffer.alloc(padded, 0)); byteLength += padded; }
    const view = { buffer: 0, byteOffset: byteLength, byteLength: data.length };
    if (target) view.target = target;
    chunks.push(data);
    byteLength += data.length;
    bufferViews.push(view);
    return bufferViews.length - 1;
  };

  const pushAccessor = (count, type, componentType, view, min, max) => {
    const accessor = { bufferView: view, componentType, count, type };
    if (min) accessor.min = min;
    if (max) accessor.max = max;
    accessors.push(accessor);
    return accessors.length - 1;
  };

  const newMeshes = [];
  const newNodes = [];
  const materials = [];
  const stats = [];

  for (const zone of ZONE_ORDER) {
    const bucket = buckets.get(zone);
    if (!bucket.indices.length) continue;

    const positions = Float32Array.from(bucket.positions);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis], positions[i + axis]);
        max[axis] = Math.max(max[axis], positions[i + axis]);
      }
    }

    const posView = pushBufferView(Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength), 34962);
    const posAccessor = pushAccessor(positions.length / 3, 'VEC3', 5126, posView, min, max);

    const attributes = { POSITION: posAccessor };
    if (bucket.normals.length) {
      const normals = Float32Array.from(bucket.normals);
      const normalView = pushBufferView(Buffer.from(normals.buffer, normals.byteOffset, normals.byteLength), 34962);
      attributes.NORMAL = pushAccessor(normals.length / 3, 'VEC3', 5126, normalView);
    }

    const useShort = positions.length / 3 <= 65535;
    const indexArray = useShort ? Uint16Array.from(bucket.indices) : Uint32Array.from(bucket.indices);
    const indexView = pushBufferView(Buffer.from(indexArray.buffer, indexArray.byteOffset, indexArray.byteLength), 34963);
    const indexAccessor = pushAccessor(indexArray.length, 'SCALAR', useShort ? 5123 : 5125, indexView);

    let materialIndex = 0;
    if (options.debug) {
      const rgb = ZONE_COLOR[zone].map((v) => v / 255);
      materials.push({
        name: `debug_${zone}`,
        pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: 0.05, roughnessFactor: 0.72 },
      });
      materialIndex = materials.length - 1;
    }

    newMeshes.push({
      name: zone,
      primitives: [{ attributes, indices: indexAccessor, material: materialIndex, mode: 4 }],
    });
    newNodes.push({ name: zone, mesh: newMeshes.length - 1 });
    stats.push({ zone, triangles: indexArray.length / 3, vertices: positions.length / 3 });
  }

  if (!options.debug) materials.push({ name: 'white', pbrMetallicRoughness: { baseColorFactor: [0.86, 0.87, 0.89, 1], metallicFactor: 0.05, roughnessFactor: 0.65 } });

  const totalTriangles = stats.reduce((sum, item) => sum + item.triangles, 0);
  const totalVertices = stats.reduce((sum, item) => sum + item.vertices, 0);

  // 六件套挂在一个统一根节点下，方便游戏中整体挂到武器骨架
  const rootNode = { name: 'root', children: newNodes.map((_, i) => i + 1) };
  const nodesOut = [rootNode, ...newNodes];

  const outGltf = {
    asset: { version: '2.0', generator: 'dead-frequency glb-split' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: nodesOut,
    meshes: newMeshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
  };

  const outBin = Buffer.concat(chunks);
  outGltf.buffers[0].byteLength = outBin.length;

  const output = writeGlb(outGltf, outBin);
  return { output, stats, sourceTriangles, totalTriangles, totalVertices, skipped };
}

/* ---------- 入口 ---------- */

const args = process.argv.slice(2);
const files = args.filter((arg) => !arg.startsWith('--'));
if (!files.length) {
  console.error('用法：node tools/model-studio/cli/glb-split.mjs <in.glb> [--out out.glb] [--debug] [--json]');
  process.exit(1);
}

const input = path.resolve(files[0]);
const outIndex = args.indexOf('--out');
const debug = args.includes('--debug');
const asJson = args.includes('--json');

const defaultOut = path.join(
  path.dirname(input),
  `${path.basename(input, '.glb')}${debug ? '-parts' : '-split'}.glb`,
);
const output = outIndex >= 0 ? path.resolve(args[outIndex + 1]) : defaultOut;

const result = split(input, { debug });
fs.writeFileSync(output, result.output);

if (asJson) {
  console.log(JSON.stringify({
    ok: true,
    input,
    output,
    bytes: result.output.length,
    sourceTriangles: result.sourceTriangles,
    totalTriangles: result.totalTriangles,
    totalVertices: result.totalVertices,
    parts: result.stats,
  }, null, 2));
} else {
  console.log(`输出 ${output}`);
  console.log(`体积 ${(result.output.length / 1024).toFixed(1)} KB  源三角 ${result.sourceTriangles} → 拆分后 ${result.totalTriangles}（顶点 ${result.totalVertices}）`);
  console.log('');
  const width = Math.max(...result.stats.map((item) => item.triangles));
  for (const item of result.stats) {
    const bar = '█'.repeat(Math.max(1, Math.round((item.triangles / width) * 28)));
    console.log(`  ${item.zone.padEnd(10)} ${String(item.triangles).padStart(5)} 面  ${String(item.vertices).padStart(5)} 顶点  ${bar}`);
  }
}
