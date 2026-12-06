#!/usr/bin/env node
/**
 * 用轴对齐平面切一个节点，切出来的两半各自成为新节点。
 *
 *   node tools/model-studio/cli/glb-cut.mjs in.glb --out out.glb \
 *     --node handguard-front --axis z --at -0.30 \
 *     --front front-sight --back handguard-front
 *
 * --axis z 时：坐标小于 --at 的一侧叫 front（枪口方向），另一侧叫 back。
 * 其它轴用 --front/--back 的名字表达「小于 / 大于」两半。其余节点原样带过去。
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

const input = positional[0];
if (!input || !flags.out || !flags.node) {
  console.error('用法：glb-cut.mjs <in.glb> --out <out.glb> --node <名> --axis x|y|z --at <值> [--front 名] [--back 名]');
  process.exit(1);
}

const axisIndex = { x: 0, y: 1, z: 2 }[flags.axis ?? 'z'];
if (axisIndex === undefined) throw new Error('--axis 只能是 x / y / z');
const at = Number(flags.at);
const frontName = flags.front ?? `${flags.node}_a`;
const backName = flags.back ?? `${flags.node}_b`;

const { gltf, bin } = parseGlb(readFileSync(input));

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

/** 把一组三角形写成节点。 */
function emitNode (name, tris, materialSource) {
  if (!tris.length) return null;
  // 顶点去重：坐标 + 法线相同的点合并
  const cache = new Map();
  const positions = [];
  const normals = [];
  const index = [];
  for (const tri of tris) {
    for (const vertex of tri) {
      const key = `${vertex.p.join(',')}|${vertex.n.join(',')}`;
      let local = cache.get(key);
      if (local === undefined) {
        local = positions.length / 3;
        cache.set(key, local);
        positions.push(...vertex.p);
        normals.push(...vertex.n);
      }
      index.push(local);
    }
  }

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], positions[i + k]);
      max[k] = Math.max(max[k], positions[i + k]);
    }
  }

  const posArray = new Float32Array(positions);
  const norArray = new Float32Array(normals);
  const posAccessor = accessors.length;
  accessors.push({
    bufferView: pushView(Buffer.from(posArray.buffer, posArray.byteOffset, posArray.byteLength), 34962),
    componentType: 5126, count: positions.length / 3, type: 'VEC3', min, max,
  });
  const norAccessor = accessors.length;
  accessors.push({
    bufferView: pushView(Buffer.from(norArray.buffer, norArray.byteOffset, norArray.byteLength), 34962),
    componentType: 5126, count: normals.length / 3, type: 'VEC3',
  });
  const useShort = positions.length / 3 <= 65535;
  const indexArray = useShort ? new Uint16Array(index) : new Uint32Array(index);
  const idxAccessor = accessors.length;
  accessors.push({
    bufferView: pushView(Buffer.from(indexArray.buffer, indexArray.byteOffset, indexArray.byteLength), 34963),
    componentType: useShort ? 5123 : 5125, count: index.length, type: 'SCALAR',
  });

  materials.push(JSON.parse(JSON.stringify(materialSource)));
  materials[materials.length - 1].name = name;
  meshes.push({
    name,
    primitives: [{ attributes: { POSITION: posAccessor, NORMAL: norAccessor }, indices: idxAccessor, material: materials.length - 1, mode: 4 }],
  });
  nodes.push({ name, mesh: meshes.length - 1 });
  return { name, triangles: tris.length };
}

/** 单个三角形对平面裁剪，返回保留侧的多边形顶点。
 *  keepBelow=true 保留坐标小于 at 的一侧（枪口方向），false 保留大于的一侧。 */
function clipTriangle (tri, keepBelow) {
  const distance = (vertex) => (keepBelow ? at - vertex.p[axisIndex] : vertex.p[axisIndex] - at);
  const out = [];
  for (let i = 0; i < 3; i++) {
    const current = tri[i];
    const next = tri[(i + 1) % 3];
    const dc = distance(current);
    const dn = distance(next);
    if (dc >= 0) out.push(current);
    if ((dc > 0 && dn < 0) || (dc < 0 && dn > 0)) {
      const t = dc / (dc - dn);
      out.push({
        p: [
          current.p[0] + (next.p[0] - current.p[0]) * t,
          current.p[1] + (next.p[1] - current.p[1]) * t,
          current.p[2] + (next.p[2] - current.p[2]) * t,
        ],
        n: [
          current.n[0] + (next.n[0] - current.n[0]) * t,
          current.n[1] + (next.n[1] - current.n[1]) * t,
          current.n[2] + (next.n[2] - current.n[2]) * t,
        ],
      });
    }
  }
  return out;
}

const fan = (poly) => {
  const tris = [];
  for (let i = 1; i + 1 < poly.length; i++) tris.push([poly[0], poly[i], poly[i + 1]]);
  return tris;
};

const report = [];
let cutDone = false;

for (const node of gltf.nodes ?? []) {
  if (node.mesh === undefined) continue;
  const name = node.name ?? gltf.meshes[node.mesh].name;
  const prim = gltf.meshes[node.mesh].primitives?.[0];
  if (!prim) continue;
  const material = gltf.materials?.[prim.material] ?? { name, pbrMetallicRoughness: {} };

  const position = readAccessor(gltf, bin, prim.attributes.POSITION);
  const normal = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
  const index = prim.indices !== undefined
    ? readAccessor(gltf, bin, prim.indices).data
    : Array.from({ length: position.count }, (_, i) => i);

  const vertex = (i) => ({
    p: [position.data[i * 3], position.data[i * 3 + 1], position.data[i * 3 + 2]],
    n: normal ? [normal.data[i * 3], normal.data[i * 3 + 1], normal.data[i * 3 + 2]] : [0, 1, 0],
  });

  if (name !== flags.node) {
    const tris = [];
    for (let i = 0; i + 2 < index.length; i += 3) tris.push([vertex(index[i]), vertex(index[i + 1]), vertex(index[i + 2])]);
    const added = emitNode(name, tris, material);
    if (added) report.push(added);
    continue;
  }

  cutDone = true;
  const below = [];
  const above = [];
  for (let i = 0; i + 2 < index.length; i += 3) {
    const tri = [vertex(index[i]), vertex(index[i + 1]), vertex(index[i + 2])];
    const values = tri.map((v) => v.p[axisIndex] - at);
    if (values.every((v) => v <= 0)) { below.push(tri); continue; }
    if (values.every((v) => v >= 0)) { above.push(tri); continue; }
    const low = clipTriangle(tri, true);
    const high = clipTriangle(tri, false);
    if (low.length >= 3) below.push(...fan(low));
    if (high.length >= 3) above.push(...fan(high));
  }
  const a = emitNode(frontName, below, material);
  const b = emitNode(backName, above, material);
  if (a) report.push(a);
  if (b) report.push(b);
}

if (!cutDone) {
  console.error(`没找到节点 ${flags.node}`);
  process.exit(1);
}

const outGltf = {
  asset: { version: '2.0', generator: 'dead-frequency glb-cut' },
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

const binPad = (4 - (byteLength % 4)) % 4;
const binChunk = Buffer.alloc(byteLength + binPad);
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

writeFileSync(flags.out, out);
for (const item of report) console.log(`   ${item.name.padEnd(20)} ${item.triangles} 面`);
console.log(`→ ${flags.out}（${nodes.length} 个部件，${(total / 1024).toFixed(1)} KB）`);
