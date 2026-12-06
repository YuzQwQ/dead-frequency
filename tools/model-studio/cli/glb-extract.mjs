#!/usr/bin/env node
/**
 * 从 GLB 里抽取指定节点，单独存成一个 GLB。
 *
 * 典型用途：切分器切到一半，想把某一块单独拿出来继续处理，
 * 或者只想给某一块单独上材质。
 *
 *   node tools/model-studio/cli/glb-extract.mjs in.glb --parts body,grip --out out.glb
 *   node tools/model-studio/cli/glb-extract.mjs in.glb --list
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

/** 解析 GLB 容器，返回 glTF JSON 与二进制块。 */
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

function componentSize (gltf, accessor) {
  const type = accessor.type;
  const count = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
  const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType];
  if (!count || !size) throw new Error(`不支持的访问器类型 ${type}/${accessor.componentType}`);
  return { count, size, stride: count * size };
}

function readAccessor (gltf, bin, index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const { count, size, stride } = componentSize(gltf, accessor);
  const step = view.byteStride ?? stride;
  const base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const out = [];
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < count; c++) {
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
  // count 是被读取的元素个数（顶点数），components 是每个元素的分量数
  return { data: out, count: accessor.count, components: count };
}

/** 收集场景里所有带网格的节点。 */
function meshNodes (gltf) {
  const nodes = [];
  gltf.nodes?.forEach((node, index) => {
    if (node.mesh === undefined) return;
    const mesh = gltf.meshes[node.mesh];
    const prim = mesh.primitives?.[0];
    if (!prim || (prim.mode ?? 4) !== 4) return;
    const pos = gltf.accessors[prim.attributes.POSITION];
    nodes.push({
      name: node.name ?? mesh.name ?? `node_${index}`,
      triangles: prim.indices !== undefined ? Math.floor(gltf.accessors[prim.indices].count / 3) : Math.floor(pos.count / 3),
    });
  });
  return nodes;
}

const args = process.argv.slice(2);
const input = args[0];
if (!input) {
  console.error('用法：glb-extract.mjs <in.glb> --parts a,b --out out.glb');
  console.error('      glb-extract.mjs <in.glb> --list');
  process.exit(1);
}

const flag = (name, fallback = null) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
};

const { gltf, bin } = parseGlb(readFileSync(input));

if (args.includes('--list')) {
  for (const node of meshNodes(gltf)) console.log(`${node.name}\t${node.triangles} 面`);
  process.exit(0);
}

const wanted = new Set((flag('parts', '') || '').split(',').map((s) => s.trim()).filter(Boolean));
if (!wanted.size) {
  console.error('用 --parts 指定要抽取的节点名；先跑 --list 看有哪些');
  process.exit(1);
}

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

const found = new Set();

gltf.nodes?.forEach((node, index) => {
  if (node.mesh === undefined) return;
  const name = node.name ?? gltf.meshes[node.mesh].name ?? `node_${index}`;
  if (!wanted.has(name)) return;

  const mesh = gltf.meshes[node.mesh];
  const prim = mesh.primitives[0];
  const position = readAccessor(gltf, bin, prim.attributes.POSITION);
  const normal = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
  const indices = prim.indices !== undefined
    ? readAccessor(gltf, bin, prim.indices).data
    : Array.from({ length: position.count }, (_, i) => i);

  const positions = new Float32Array(position.data);
  const normals = normal ? new Float32Array(normal.data) : new Float32Array(positions.length);

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], positions[i + axis]);
      max[axis] = Math.max(max[axis], positions[i + axis]);
    }
  }

  const posView = pushView(Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength), 34962);
  const norView = pushView(Buffer.from(normals.buffer, normals.byteOffset, normals.byteLength), 34962);
  const useShort = position.count <= 65535;
  const indexArray = useShort ? new Uint16Array(indices) : new Uint32Array(indices);
  const idxView = pushView(Buffer.from(indexArray.buffer, indexArray.byteOffset, indexArray.byteLength), 34963);

  const posAccessor = accessors.length;
  accessors.push({ bufferView: posView, componentType: 5126, count: position.count, type: 'VEC3', min, max });
  const norAccessor = accessors.length;
  accessors.push({ bufferView: norView, componentType: 5126, count: position.count, type: 'VEC3' });
  const idxAccessor = accessors.length;
  accessors.push({ bufferView: idxView, componentType: useShort ? 5123 : 5125, count: indices.length, type: 'SCALAR' });

  const source = prim.material !== undefined ? gltf.materials?.[prim.material] : null;
  materials.push(source ?? { name, pbrMetallicRoughness: { baseColorFactor: [0.72, 0.74, 0.78, 1], metallicFactor: 0.1, roughnessFactor: 0.68 } });

  meshes.push({
    name,
    primitives: [{ attributes: { POSITION: posAccessor, NORMAL: norAccessor }, indices: idxAccessor, material: materials.length - 1, mode: 4 }],
  });
  nodes.push({ name, mesh: meshes.length - 1 });
  found.add(name);
});

const missing = [...wanted].filter((name) => !found.has(name));
if (missing.length) console.warn(`未找到节点：${missing.join(', ')}`);
if (!nodes.length) {
  console.error('没有抽到任何网格');
  process.exit(1);
}

const outGltf = {
  asset: { version: '2.0', generator: 'dead-frequency glb-extract' },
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

const target = flag('out', `${basename(input, '.glb')}-part.glb`);
writeFileSync(target, out);
console.log(`已抽取 ${nodes.length} 个部件 → ${target}（${(total / 1024).toFixed(1)} KB）`);
