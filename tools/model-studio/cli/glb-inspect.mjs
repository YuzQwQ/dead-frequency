#!/usr/bin/env node
/**
 * GLB 体检：不进 Three.js，直接解析 GLB 容器与 glTF JSON，输出面数、顶点、贴图、分件与真实尺寸。
 *
 * 用法：
 *   node tools/model-studio/cli/glb-inspect.mjs <file.glb> [--json]
 *
 * 用途：外援交付的模型先过一遍，判断是否够进游戏（面数预算、是否分件、贴图是否内嵌、单位是否为米）。
 */
import fs from 'node:fs';
import path from 'node:path';

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

/** 三角面预算：枪械第一人称高频出现，比收藏品和家具都紧。 */
const BUDGET = { prop: 5000, furniture: 10000, weapon: 15000 };

function die (message) {
  console.error(message);
  process.exit(1);
}

function humanBytes (n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function parseGlb (file) {
  const buf = fs.readFileSync(file);
  if (buf.length < 12) die('文件过小，不是有效的 GLB。');
  if (buf.readUInt32LE(0) !== GLB_MAGIC) {
    die('不是二进制 GLB（magic 不匹配）。若是 .gltf 文本格式，请让外援改导 GLB。');
  }
  const version = buf.readUInt32LE(4);
  const declared = buf.readUInt32LE(8);

  const chunks = [];
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32LE(offset);
    const type = buf.readUInt32LE(offset + 4);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    chunks.push({ type, data, length });
    offset += 8 + length;
    if (offset % 4 !== 0) offset += 4 - (offset % 4);
  }

  const jsonChunk = chunks.find((c) => c.type === CHUNK_JSON);
  const binChunk = chunks.find((c) => c.type === CHUNK_BIN);
  if (!jsonChunk) die('GLB 缺少 JSON chunk，文件可能已损坏。');

  let gltf;
  try {
    gltf = JSON.parse(jsonChunk.data.toString('utf8'));
  } catch (error) {
    die(`JSON chunk 解析失败：${error.message}`);
  }

  return {
    gltf,
    version,
    declared,
    actual: buf.length,
    jsonBytes: jsonChunk.length,
    binBytes: binChunk ? binChunk.length : 0,
    bin: binChunk ? binChunk.data : null,
  };
}

/* ---------- 矩阵：glTF 用列主序 4×4 ---------- */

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

/* ---------- 贴图尺寸 ---------- */

function imageInfo (bytes) {
  if (!bytes || bytes.length < 4) return { format: 'unknown' };
  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    return { format: 'png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) { i += 1; continue; }
      const marker = bytes[i + 1];
      if (marker === 0xd8 || marker === 0xda) { i += 2; continue; }
      const length = bytes.readUInt16BE(i + 2);
      const isSOF = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSOF) {
        return { format: 'jpg', height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
      }
      i += 2 + length;
    }
    return { format: 'jpg' };
  }
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    return { format: 'webp' };
  }
  return { format: 'unknown' };
}

/* ---------- 主分析 ---------- */

function analyse (file) {
  const { gltf, version, declared, actual, jsonBytes, binBytes, bin } = parseGlb(file);

  const accessors = gltf.accessors || [];
  const meshes = gltf.meshes || [];
  const nodes = gltf.nodes || [];
  const materials = gltf.materials || [];
  const images = gltf.images || [];
  const bufferViews = gltf.bufferViews || [];

  let primitiveCount = 0;
  let strippedPrimitives = 0;
  const usedMaterials = new Set();

  /** 统计一组 mesh 的三角面与顶点。顶点按 accessor 去重，共享顶点不重复计数。 */
  const measure = (meshIndices) => {
    const seen = new Set();
    let tri = 0;
    let vert = 0;
    for (const meshIndex of meshIndices) {
      for (const prim of meshes[meshIndex]?.primitives || []) {
        if ((prim.mode ?? 4) !== 4) continue;
        if (prim.indices !== undefined) tri += Math.floor((accessors[prim.indices]?.count ?? 0) / 3);
        else tri += Math.floor((accessors[prim.attributes?.POSITION]?.count ?? 0) / 3);
        const posIndex = prim.attributes?.POSITION;
        if (posIndex !== undefined && !seen.has(posIndex)) {
          seen.add(posIndex);
          vert += accessors[posIndex]?.count ?? 0;
        }
      }
    }
    return { tri, vert };
  };

  for (const mesh of meshes) {
    for (const prim of mesh.primitives || []) {
      primitiveCount += 1;
      if ((prim.mode ?? 4) !== 4) strippedPrimitives += 1;
      if (prim.material !== undefined) usedMaterials.add(prim.material);
    }
  }

  const fileTotal = measure(meshes.map((_, index) => index));

  // 贴图
  let imageBytes = 0;
  const textureList = images.map((image, index) => {
    let bytes = null;
    let byteLength = 0;
    if (image.bufferView !== undefined) {
      const view = bufferViews[image.bufferView];
      byteLength = view?.byteLength ?? 0;
      imageBytes += byteLength;
      if (bin && view) bytes = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + (view.byteLength ?? 0));
    }
    const info = imageInfo(bytes);
    return { index, ...info, bytes: byteLength, name: image.name ?? null };
  });

  // 节点树 + 世界包围盒
  const sceneIndex = gltf.scene ?? 0;
  const scene = (gltf.scenes || [])[sceneIndex];
  const roots = scene?.nodes ?? nodes.map((_, index) => index);

  const tree = [];
  const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const meshedNodes = new Set();
  let nodeCount = 0;

  const visit = (index, parentMatrix, depth) => {
    const node = nodes[index];
    if (!node) return;
    nodeCount += 1;
    const local = node.matrix ? node.matrix.slice() : fromTRS(node.translation, node.rotation, node.scale);
    const world = multiply(parentMatrix, local);

    if (node.mesh !== undefined) {
      meshedNodes.add(node.mesh);
      for (const prim of meshes[node.mesh]?.primitives || []) {
        const accessor = accessors[prim.attributes?.POSITION];
        if (!accessor?.min || !accessor?.max) continue;
        for (let corner = 0; corner < 8; corner++) {
          const point = [
            corner & 1 ? accessor.max[0] : accessor.min[0],
            corner & 2 ? accessor.max[1] : accessor.min[1],
            corner & 4 ? accessor.max[2] : accessor.min[2],
          ];
          const world3 = transformPoint(world, point);
          for (let axis = 0; axis < 3; axis++) {
            box.min[axis] = Math.min(box.min[axis], world3[axis]);
            box.max[axis] = Math.max(box.max[axis], world3[axis]);
          }
        }
      }
    }

    if (depth <= 4) tree.push({ depth, name: node.name ?? `node_${index}`, mesh: node.mesh ?? null });
    for (const child of node.children || []) visit(child, world, depth + 1);
  };

  for (const root of roots) visit(root, identity(), 0);

  const size = box.min[0] === Infinity
    ? null
    : [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]];

  /** 真正会被渲染的部分：场景可达的网格。未引用的网格只是占体积。 */
  const sceneTotal = measure([...meshedNodes]);

  const extensions = [...(gltf.extensionsUsed || []), ...(gltf.extensionsRequired || [])];
  const compressed = extensions.some((name) => /draco|meshopt|quantiz/i.test(name));

  return {
    file: path.basename(file),
    bytes: actual,
    glbVersion: version,
    declaredBytes: declared,
    jsonBytes,
    binBytes,
    geometryBytes: Math.max(0, binBytes - imageBytes),
    imageBytes,
    triangles: sceneTotal.tri,
    vertices: sceneTotal.vert,
    fileTriangles: fileTotal.tri,
    fileVertices: fileTotal.vert,
    unreferencedMeshes: meshes
      .map((mesh, index) => ({ index, name: mesh.name ?? `mesh_${index}` }))
      .filter((mesh) => !meshedNodes.has(mesh.index)),
    primitiveCount,
    strippedPrimitives,
    meshCount: meshes.length,
    materialCount: materials.length,
    usedMaterialCount: usedMaterials.size,
    materialNames: [...usedMaterials].map((index) => materials[index]?.name ?? `material_${index}`),
    nodeCount,
    rootCount: roots.length,
    meshedNodes: meshedNodes.size,
    images: textureList,
    extensions,
    compressed,
    size,
    tree,
  };
}

/* ---------- 报告 ---------- */

function report (data) {
  const lines = [];
  const push = (line = '') => lines.push(line);

  const tri = data.triangles.toLocaleString('en-US');
  const deadTri = data.fileTriangles - data.triangles;
  push(`文件      ${data.file}`);
  push(`体积      ${humanBytes(data.bytes)}   （JSON ${humanBytes(data.jsonBytes)} · 几何 ${humanBytes(data.geometryBytes)} · 贴图 ${humanBytes(data.imageBytes)}）`);
  push(`三角面    ${tri}${deadTri > 0 ? `   （文件内另有 ${deadTri.toLocaleString('en-US')} 面未被场景引用）` : ''}`);
  push(`顶点      ${data.vertices.toLocaleString('en-US')}   图元 ${data.primitiveCount} · 网格 ${data.meshCount}${data.strippedPrimitives ? ` · 非三角图元 ${data.strippedPrimitives}` : ''}`);
  push(`材质      ${data.usedMaterialCount}${data.materialNames.length ? `  （${data.materialNames.join(', ')}）` : ''}`);
  push(`贴图      ${data.images.length} 张${data.images.length ? '' : '   → 白模，无贴图'}`);
  for (const image of data.images) {
    const dims = image.width && image.height ? `${image.width}×${image.height}` : '尺寸未知';
    push(`          #${image.index} ${image.format} ${dims}`);
  }
  push(`节点      ${data.nodeCount} 个（根 ${data.rootCount}，挂网格 ${data.meshedNodes}）`);
  if (data.size) {
    const [x, y, z] = data.size.map((value) => value.toFixed(3));
    push(`尺寸      ${x} × ${y} × ${z} m  （长×高×深，含节点变换）`);
  }
  push(`扩展      ${data.extensions.length ? data.extensions.join(', ') : '无'}${data.compressed ? '  → 已压缩' : ''}`);

  if (data.tree.length) {
    push('');
    push('节点树（前三层）');
    for (const node of data.tree.slice(0, 24)) {
      push(`  ${'  '.repeat(node.depth)}- ${node.name}${node.mesh !== null ? `  [mesh ${node.mesh}]` : ''}`);
    }
    if (data.tree.length > 24) push(`  … 还有 ${data.tree.length - 24} 个节点未显示`);
  }

  // 诊断
  const warns = [];
  if (data.unreferencedMeshes.length) {
    const names = data.unreferencedMeshes.map((mesh) => mesh.name).slice(0, 6).join(', ');
    warns.push(`有 ${data.unreferencedMeshes.length} 个网格未被场景引用（${names}），只占体积不参与渲染，接入时该剔除`);
  }
  if (data.triangles > 0) {
    const ratio = data.vertices / data.triangles;
    if (ratio > 0.9) warns.push(`顶点/面 = ${ratio.toFixed(2)}，顶点几乎没复用（正常封闭网格约 0.5），硬边或接缝拆得过多`);
  }
  if (data.triangles > BUDGET.weapon) {
    warns.push(`面数 ${tri} 超出枪械预算 ${BUDGET.weapon.toLocaleString('en-US')} 的 ${(data.triangles / BUDGET.weapon).toFixed(1)} 倍`);
  }
  if (data.usedMaterialCount <= 1 && data.meshedNodes <= 1) {
    warns.push('只有单个网格 + 单个材质，未分件：皮肤分区只能按空间切');
  }
  if (!data.images.length) {
    warns.push('无贴图：若要用涂装，UV 必须已展开并落在 0–1');
  }
  if (data.size) {
    const longest = Math.max(...data.size);
    if (longest > 40) warns.push(`最长边 ${longest.toFixed(1)}，大概率是厘米或毫米单位，导出时要改成米`);
    if (longest < 0.02) warns.push(`最长边只有 ${longest.toFixed(3)} m，确认是否被意外缩小`);
  }
  if (data.bytes > 12 * 1024 * 1024) {
    warns.push(`单件 ${humanBytes(data.bytes)} 超过整个游戏单文件（约 9.4 MB）的量级`);
  }

  if (warns.length) {
    push('');
    push('诊断');
    for (const warn of warns) push(`  ! ${warn}`);
  }

  return lines.join('\n');
}

/* ---------- 入口 ---------- */

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const files = args.filter((arg) => !arg.startsWith('--'));

if (!files.length) {
  die('用法：node tools/model-studio/cli/glb-inspect.mjs <file.glb> [--json]');
}

const results = files.map((file) => {
  const resolved = path.resolve(file);
  if (!fs.existsSync(resolved)) die(`找不到文件：${resolved}`);
  try {
    return analyse(resolved);
  } catch (error) {
    die(`解析 ${path.basename(resolved)} 失败：${error.message}`);
  }
});

if (asJson) {
  console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
} else {
  console.log(results.map(report).join('\n\n'));
}
