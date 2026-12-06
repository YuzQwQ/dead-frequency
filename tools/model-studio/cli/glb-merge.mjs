#!/usr/bin/env node
/**
 * 把多个 GLB 的网格合并成一个，顺便改名 / 剔除。
 *
 *   node tools/model-studio/cli/glb-merge.mjs out.glb a.glb b.glb \
 *     --skip part_10 --names muzzle,handguard,magazine,stock
 *
 * - 所有输入只取三角网格（POSITION/NORMAL/索引），保留各自的材质颜色
 * - --skip 按节点名剔除（逗号分隔，对全部输入生效）
 * - --names 按合并后的顺序重命名，数量不够的沿用原名
 * - 输出结构：root + 每个部件一个 node
 */
import { readFileSync, writeFileSync } from 'node:fs';

const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

function parseGlb (buffer) {
  if (buffer.readUInt32LE(0) !== GLB_MAGIC) throw new Error('不是 GLB 文件');
  let offset = 12;
  let gltf = null;
  let bin = Buffer.alloc(0);
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === JSON_CHUNK) gltf = JSON.parse(data.toString('utf8'));
    else if (type === BIN_CHUNK) bin = data;
    offset += 8 + length;
    if (offset % 4) offset += 4 - (offset % 4);
  }
  if (!gltf) throw new Error('文件里没有 JSON 块');
  return { gltf, bin };
}

function readAccessor (gltf, bin, index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
  const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType];
  const step = view.byteStride ?? components * size;
  const base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const out = [];
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < components; c++) {
      const at = base + i * step + c * size;
      switch (accessor.componentType) {
        case 5126: out.push(bin.readFloatLE(at)); break;
        case 5125: out.push(bin.readUInt32LE(at)); break;
        case 5123: out.push(bin.readUInt16LE(at)); break;
        case 5121: out.push(bin.readUInt8(at)); break;
        case 5122: out.push(bin.readInt16LE(at)); break;
        case 5120: out.push(bin.readInt8(at)); break;
        default: throw new Error('未知分量类型');
      }
    }
  }
  return { data: out, count: accessor.count, components };
}

const args = process.argv.slice(2);
const positional = [];
const flags = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) { flags[args[i].slice(2)] = args[i + 1]; i += 1; }
  else positional.push(args[i]);
}

const [outPath, ...inputs] = positional;
if (!outPath || !inputs.length) {
  console.error('用法：glb-merge.mjs <out.glb> <in1.glb> [in2.glb …] [--skip a,b] [--names x,y,…]');
  process.exit(1);
}

const skip = new Set((flags.skip ?? '').split(',').map((s) => s.trim()).filter(Boolean));
const names = (flags.names ?? '').split(',').map((s) => s.trim()).filter(Boolean);

const chunks = [];
let byteLength = 0;
const bufferViews = [];
const accessors = [];
const meshes = [];
const nodes = [];
const materials = [];

const align = () => {
  const pad = (4 - (byteLength % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); byteLength += pad; }
};
const pushView = (buffer, target) => {
  align();
  bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: buffer.length, target });
  chunks.push(buffer);
  byteLength += buffer.length;
  return bufferViews.length - 1;
};

/** 把单个 GLB 的每个网格写进输出缓冲，返回 {name, color, triangles} 列表。 */
async function addFile (path, fileIndex) {
  const { gltf, bin } = parseGlb(readFileSync(path));
  const added = [];

  for (const node of gltf.nodes ?? []) {
    if (node.mesh === undefined) continue;
    const name = node.name ?? gltf.meshes[node.mesh].name ?? `node_${nodes.length}`;
    // 跳过支持两种写法：`part_10`（对所有输入生效）与 `0:part_10`（只对第 0 个输入生效）
    if (skip.has(name) || skip.has(`${fileIndex}:${name}`)) continue;
    const prim = gltf.meshes[node.mesh].primitives?.[0];
    if (!prim || (prim.mode ?? 4) !== 4) continue;

    const position = readAccessor(gltf, bin, prim.attributes.POSITION);
    const normal = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
    const index = prim.indices !== undefined
      ? readAccessor(gltf, bin, prim.indices).data
      : Array.from({ length: position.count }, (_, i) => i);

    const positions = new Float32Array(position.data);
    const normals = normal ? new Float32Array(normal.data) : null;

    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis], positions[i + axis]);
        max[axis] = Math.max(max[axis], positions[i + axis]);
      }
    }

    const posAccessor = accessors.length;
    accessors.push({
      bufferView: pushView(Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength), 34962),
      componentType: 5126, count: position.count, type: 'VEC3', min, max,
    });
    const attributes = { POSITION: posAccessor };
    if (normals) {
      const norAccessor = accessors.length;
      accessors.push({
        bufferView: pushView(Buffer.from(normals.buffer, normals.byteOffset, normals.byteLength), 34962),
        componentType: 5126, count: position.count, type: 'VEC3',
      });
      attributes.NORMAL = norAccessor;
    }

    const useShort = position.count <= 65535;
    const indexArray = useShort ? new Uint16Array(index) : new Uint32Array(index);
    const idxAccessor = accessors.length;
    accessors.push({
      bufferView: pushView(Buffer.from(indexArray.buffer, indexArray.byteOffset, indexArray.byteLength), 34963),
      componentType: useShort ? 5123 : 5125, count: index.length, type: 'SCALAR',
    });

    const source = prim.material !== undefined ? gltf.materials?.[prim.material] : null;
    const pbr = source?.pbrMetallicRoughness ?? {};
    materials.push({
      name,
      pbrMetallicRoughness: {
        baseColorFactor: pbr.baseColorFactor ?? [0.72, 0.74, 0.78, 1],
        metallicFactor: pbr.metallicFactor ?? 0.1,
        roughnessFactor: pbr.roughnessFactor ?? 0.68,
      },
      doubleSided: true,
    });

    meshes.push({ name, primitives: [{ attributes, indices: idxAccessor, material: materials.length - 1, mode: 4 }] });
    nodes.push({ name, mesh: meshes.length - 1 });
    added.push({ name, triangles: Math.floor(index.length / 3) });
  }
  return added;
}

const summary = [];
for (const [index, path] of inputs.entries()) {
  const added = await addFile(path, index);
  summary.push({ path, parts: added });
}

// 应用重命名，并保证最终名字唯一
const used = new Set();
nodes.forEach((node, i) => {
  const wanted = names[i] ?? node.name;
  let final = wanted;
  let suffix = 2;
  while (used.has(final)) { final = `${wanted}_${suffix}`; suffix += 1; }
  used.add(final);
  node.name = final;
  meshes[node.mesh].name = final;
  materials[meshes[node.mesh].primitives[0].material].name = final;
});

const outGltf = {
  asset: { version: '2.0', generator: 'dead-frequency glb-merge' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'root', children: nodes.map((_, i) => i + 1) }, ...nodes],
  meshes,
  materials,
  accessors,
  bufferViews,
  buffers: [{ byteLength }],
};

const jsonRaw = Buffer.from(JSON.stringify(outGltf), 'utf8');
const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
const jsonChunk = Buffer.alloc(jsonRaw.length + jsonPad, 0x20);
jsonRaw.copy(jsonChunk);

const binChunk = Buffer.alloc(byteLength);
let cursor = 0;
for (const chunk of chunks) { chunk.copy(binChunk, cursor); cursor += chunk.length; }

const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
const out = Buffer.alloc(total);
out.writeUInt32LE(GLB_MAGIC, 0);
out.writeUInt32LE(2, 4);
out.writeUInt32LE(total, 8);
out.writeUInt32LE(jsonChunk.length, 12);
out.writeUInt32LE(JSON_CHUNK, 16);
jsonChunk.copy(out, 20);
const binHead = 20 + jsonChunk.length;
out.writeUInt32LE(binChunk.length, binHead);
out.writeUInt32LE(BIN_CHUNK, binHead + 4);
binChunk.copy(out, binHead + 8);

writeFileSync(outPath, out);

for (const item of summary) {
  console.log(`${item.path}`);
  for (const part of item.parts) console.log(`   ${part.name.padEnd(18)} ${part.triangles} 面`);
}
console.log(`\n→ ${outPath}（${nodes.length} 个部件，${(total / 1024).toFixed(1)} KB）`);
