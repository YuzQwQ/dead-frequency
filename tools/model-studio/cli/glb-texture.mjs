#!/usr/bin/env node
/**
 * 重压 GLB 里的贴图，可选缩放整体尺寸。
 *
 *   node tools/model-studio/cli/glb-texture.mjs in.glb --out out.glb --size 512 --quality 82
 *   node tools/model-studio/cli/glb-texture.mjs in.glb --out out.glb --size 256 --scale 0.35
 *   node tools/model-studio/cli/glb-texture.mjs in.glb --out out.glb --scale 0.32 --ground
 *
 * 为什么不用第三方图像库：项目只装了 playwright，没有 sharp / jimp。
 * 这里借 headless Chromium 的 canvas 做重采样与 JPEG 编码，node 只负责重打包 GLB。
 *
 * --size   贴图目标边长（保持正方形；非正方形按长边缩到该值）
 * --quality JPEG 质量，默认 82
 * --scale  把根节点的 scale 乘上这个系数，用于把 AI 按真实尺寸生成的模型缩到游戏内尺寸
 * --ground 把模型抬到底面落在 y=0（地面道具要求原点在底部中心）。
 *          Tripo 有一半的导出以包围盒中心为原点，不抬会陷进地里一半。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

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

const args = process.argv.slice(2);
const positional = [];
const flags = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--ground') { flags.ground = '1'; continue; }
  if (args[i].startsWith('--')) { flags[args[i].slice(2)] = args[i + 1]; i += 1; }
  else positional.push(args[i]);
}

const input = positional[0];
if (!input || !flags.out) {
  console.error('用法：glb-texture.mjs <in.glb> --out <out.glb> [--size 512] [--quality 82] [--scale 0.35]');
  process.exit(1);
}

/* --size 省略时不动贴图，只做缩放——已经导出成 512 的文件不要二次压缩 */
const resize = flags.size !== undefined;
const targetSize = Number(flags.size ?? 512);
const quality = Number(flags.quality ?? 82);
const scale = flags.scale === undefined ? null : Number(flags.scale);

if (!resize && scale === null) {
  console.error('既没有 --size 也没有 --scale，没有可做的事');
  process.exit(1);
}

const source = readFileSync(input);
const { gltf, bin } = parseGlb(source);

const images = gltf.images ?? [];

/* ---------- 用浏览器重采样并编码 ---------- */

const tasks = resize ? images.map((image, index) => {
  if (image.bufferView === undefined) throw new Error(`贴图 #${index} 是外链文件，暂不支持`);
  const view = gltf.bufferViews[image.bufferView];
  const bytes = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + (view.byteLength ?? 0));
  return { index, mime: image.mimeType ?? 'image/jpeg', base64: bytes.toString('base64') };
}) : [];

const encoded = [];
if (tasks.length) {
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id="c"></canvas>');

for (const task of tasks) {
  const result = await page.evaluate(async ({ mime, base64, size, quality }) => {
    const img = new Image();
    img.src = `data:${mime};base64,${base64}`;
    await img.decode();
    const longSide = Math.max(img.naturalWidth, img.naturalHeight);
    const ratio = Math.min(1, size / longSide);
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    const canvas = document.getElementById('c');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return {
      from: `${img.naturalWidth}×${img.naturalHeight}`,
      to: `${w}×${h}`,
      data: canvas.toDataURL('image/jpeg', quality).split(',')[1],
    };
  }, { mime: task.mime, base64: task.base64, size: targetSize, quality });
  encoded.push({ index: task.index, ...result });
}
await browser.close();
}

/* ---------- 重打包二进制 ---------- */

const imageViews = resize
  ? new Set(images.map((image) => image.bufferView).filter((v) => v !== undefined))
  : new Set();
const chunks = [];
let cursor = 0;
const place = (buffer) => {
  const start = cursor;
  chunks.push(buffer);
  cursor += buffer.length;
  const pad = (4 - (cursor % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); cursor += pad; }
  return { offset: start, length: buffer.length };
};

const rebuiltViews = [];
const imageViewNewIndex = new Map();
let imageCursor = 0;

for (let i = 0; i < (gltf.bufferViews ?? []).length; i++) {
  const view = gltf.bufferViews[i];
  if (imageViews.has(i)) {
    const picked = encoded[imageCursor++];
    const bytes = Buffer.from(picked.data, 'base64');
    const placed = place(bytes);
    rebuiltViews.push({ ...view, byteOffset: placed.offset, byteLength: placed.length });
    imageViewNewIndex.set(i, bytes.length);
  } else {
    const bytes = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + (view.byteLength ?? 0));
    const placed = place(bytes);
    rebuiltViews.push({ ...view, byteOffset: placed.offset, byteLength: placed.length });
  }
}

const newBin = Buffer.concat(chunks);
gltf.bufferViews = rebuiltViews;
gltf.buffers = [{ byteLength: newBin.length }];
if (resize) for (const image of gltf.images) image.mimeType = 'image/jpeg';

if (scale !== null) {
  const roots = gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? [];
  for (const index of roots) {
    const node = gltf.nodes[index];
    const current = node.scale ?? [1, 1, 1];
    node.scale = current.map((v) => +(v * scale).toFixed(6));
    if (node.matrix) {
      // matrix 与 scale 不能共存，把缩放烤进矩阵
      const m = node.matrix.slice();
      m[0] *= scale; m[1] *= scale; m[2] *= scale; m[3] *= scale;
      m[4] *= scale; m[5] *= scale; m[6] *= scale; m[7] *= scale;
      m[8] *= scale; m[9] *= scale; m[10] *= scale; m[11] *= scale;
      node.matrix = m;
      delete node.scale;
    }
  }
}

/* --ground：把根节点抬到底面落在 y = 0。
   和 glb-inspect 用同一套矩阵：节点局部矩阵 → 世界矩阵 → 变换包围盒八角。 */
if (flags.ground) {
  const roots = gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? [];
  let minY = Infinity;
  const visit = (index, parent) => {
    const node = gltf.nodes?.[index];
    if (!node) return;
    const local = node.matrix ? node.matrix.slice() : fromTRS(node.translation, node.rotation, node.scale);
    const world = multiply(parent, local);
    if (node.mesh !== undefined) {
      for (const prim of gltf.meshes?.[node.mesh]?.primitives ?? []) {
        const accessor = gltf.accessors?.[prim.attributes?.POSITION];
        if (!accessor?.min || !accessor?.max) continue;
        for (let corner = 0; corner < 8; corner++) {
          minY = Math.min(minY, transformPoint(world, [
            corner & 1 ? accessor.max[0] : accessor.min[0],
            corner & 2 ? accessor.max[1] : accessor.min[1],
            corner & 4 ? accessor.max[2] : accessor.min[2],
          ])[1]);
        }
      }
    }
    for (const child of node.children ?? []) visit(child, world);
  };
  for (const index of roots) visit(index, identity());
  if (Number.isFinite(minY) && Math.abs(minY) > 1e-6) {
    for (const index of roots) {
      const node = gltf.nodes[index];
      if (node.matrix) node.matrix[13] -= minY;
      else {
        const t = node.translation ?? [0, 0, 0];
        node.translation = [t[0], +(t[1] - minY).toFixed(6), t[2]];
      }
    }
    console.log(`  抬升 ${(-minY).toFixed(4)} m，底面落到 y=0`);
  }
}

/* ---------- 写文件 ---------- */

const jsonText = JSON.stringify(gltf);
const jsonBytes = Buffer.from(jsonText, 'utf8');
const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]);
const binPad = (4 - (newBin.length % 4)) % 4;
const binChunk = Buffer.concat([newBin, Buffer.alloc(binPad)]);

const header = Buffer.alloc(12);
header.writeUInt32LE(GLB_MAGIC, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + binChunk.length, 8);

const jsonHeader = Buffer.alloc(8);
jsonHeader.writeUInt32LE(jsonChunk.length, 0);
jsonHeader.writeUInt32LE(JSON_CHUNK, 4);

const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(binChunk.length, 0);
binHeader.writeUInt32LE(BIN_CHUNK, 4);

const out = Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binChunk]);
writeFileSync(flags.out, out);

const kb = (n) => (n / 1024).toFixed(1);
console.log(`原文件  ${kb(source.length)} KB`);
for (const item of encoded) console.log(`  贴图 #${item.index}  ${item.from} → ${item.to}  ${kb(Buffer.from(item.data, 'base64').length)} KB`);
console.log(`新文件  ${kb(out.length)} KB${scale !== null ? `   缩放 ×${scale}` : ''}`);

/* ---------- 4×4 矩阵（列主序，和 glTF 一致） ---------- */

function identity () {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function multiply (a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function fromTRS (t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;

  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}

function transformPoint (m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}
