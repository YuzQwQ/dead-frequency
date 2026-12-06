#!/usr/bin/env node
/**
 * 按节点名给 GLB 上色：写进 glTF 的 baseColorFactor，不生成贴图。
 *
 *   node tools/model-studio/cli/glb-paint.mjs in.glb --out painted.glb \
 *     --map stock=#8f4413,grip=#8f4413 --rough 0.6 --metal 0.05
 *
 * 颜色按 sRGB 传入，写文件前转成线性（glTF 的 baseColorFactor 是线性空间，
 * 直接写 sRGB 数值会让颜色偏亮偏灰）。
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

/** sRGB 0–255 → 线性 0–1 */
const srgbToLinear = (value) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const hexToLinear = (hex) => {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [0, 2, 4].map((i) => +srgbToLinear(parseInt(full.slice(i, i + 2), 16)).toFixed(5));
};

const args = process.argv.slice(2);
const positional = [];
const flags = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) { flags[args[i].slice(2)] = args[i + 1]; i += 1; }
  else positional.push(args[i]);
}

const input = positional[0];
if (!input || !flags.out) {
  console.error('用法：glb-paint.mjs <in.glb> --out <out.glb> --map name=#hex,… [--rough 0.6] [--metal 0.05]');
  process.exit(1);
}

const paint = new Map();
// --palette 读一个 { "部件名": "#hex", … } 的 JSON，便于入库复用
if (flags.palette) {
  const palette = JSON.parse(readFileSync(flags.palette, 'utf8'));
  for (const [name, hex] of Object.entries(palette)) {
    if (typeof hex === 'string' && hex.startsWith('#')) paint.set(name, hex);
  }
}
for (const pair of (flags.map ?? '').split(',')) {
  const [name, hex] = pair.split('=').map((s) => s.trim());
  if (name && hex) paint.set(name, hex);
}
const roughness = flags.rough !== undefined ? Number(flags.rough) : 0.62;
const metalness = flags.metal !== undefined ? Number(flags.metal) : 0.08;

const { gltf, bin } = parseGlb(readFileSync(input));

// 节点名 → 材质索引
const materialOf = new Map();
for (const node of gltf.nodes ?? []) {
  if (node.mesh === undefined) continue;
  const prim = gltf.meshes[node.mesh].primitives?.[0];
  if (!prim || prim.material === undefined) continue;
  materialOf.set(node.name ?? gltf.meshes[node.mesh].name, prim.material);
}

const applied = [];
const missing = [];
for (const [name, materialIndex] of materialOf) {
  const hex = paint.get(name);
  if (!hex) { missing.push(name); continue; }
  const material = gltf.materials[materialIndex];
  material.pbrMetallicRoughness = {
    ...(material.pbrMetallicRoughness ?? {}),
    baseColorFactor: [...hexToLinear(hex), 1],
    metallicFactor: metalness,
    roughnessFactor: roughness,
  };
  material.name = name;
  applied.push(`${name}=${hex}`);
}

const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
const jsonChunk = Buffer.alloc(jsonRaw.length + jsonPad, 0x20);
jsonRaw.copy(jsonChunk);

const binPad = (4 - (bin.length % 4)) % 4;
const binChunk = Buffer.alloc(bin.length + binPad);
bin.copy(binChunk);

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

console.log(`已上色 ${applied.length} 个部件 → ${flags.out}`);
for (const item of applied) console.log(`   ${item}`);
if (missing.length) console.log(`未指定颜色（保持原色）：${missing.join(', ')}`);
