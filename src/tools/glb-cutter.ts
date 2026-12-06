/**
 * GLB 切分器：画折线把外部 GLB 拆成语义部件。
 *
 * 数据模型是「参数化重放」：原始三角形不变，切线以有序列表保存，
 * 每次改动都从原始几何重放所有切线。因此线是持久对象，可以选中、拖点、整体移动，
 * 改完自动重算，不需要撤销重画。
 *
 * 操作：
 * - 画线模式：左键逐点画折线，右键单击确认切分，Esc 放弃
 * - 移动模式：点击线选中，拖折点改形状，拖线段整体平移，Delete 删除
 */
import './glb-cutter.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

type Vec3 = [number, number, number];
interface Vertex { p: Vec3; n: Vec3 }
type Tri = [Vertex, Vertex, Vertex];
interface Part { tag: string; name: string; color: string; tris: Tri[]; visible: boolean; locked: boolean }
type ViewMode = 'side' | 'top' | 'front';
type Mode = 'draw' | 'move';

/** 一条切线：视图 + 折点（世界坐标，落在该视图平面上）。 */
interface CutLine { id: number; view: ViewMode; points: THREE.Vector3[]; targetTag: string | null }
interface TagStyle { name: string; color: string; visible: boolean; locked: boolean }
/** 载入时按网格拆好的初始分组，重放切线的起点。 */
interface BaseGroup { tag: string; tris: Tri[] }

const PALETTE = [
  '#c9cdd2', '#c58a4a', '#6f8fb8', '#7fae7c', '#b45a5a',
  '#9b7fbc', '#c9b45a', '#5fae9e', '#b8b0a0', '#8a6f5c', '#7a8fa6', '#a86f8a',
];

const canvas = document.getElementById('view') as HTMLCanvasElement;
const stage = document.getElementById('stage') as HTMLElement;
const refImg = document.getElementById('reference') as HTMLImageElement;
const refOpacity = document.getElementById('reference-opacity') as HTMLInputElement;
const partList = document.getElementById('part-list') as HTMLElement;
const statusEl = document.getElementById('status') as HTMLElement;
const fileNameEl = document.getElementById('file-name') as HTMLElement;
const fileInput = document.getElementById('file') as HTMLInputElement;
const refInput = document.getElementById('reference-file') as HTMLInputElement;

/* ---------- 状态 ---------- */

let baseGroups: BaseGroup[] = [];
let parts: Part[] = [];
let lines: CutLine[] = [];
let tagStyles = new Map<string, TagStyle>();
let tagIds = new Map<string, number>();
let viewMode: ViewMode = 'side';
let mode: Mode = 'draw';
let selectedTag: string | null = null;
let selectedLineId: number | null = null;
let pending: THREE.Vector3[] = [];
let hoverPoint: THREE.Vector3 | null = null;
let bounds: THREE.Box3 | null = null;
let center = new THREE.Vector3();
let fileName = 'model';
let lineSequence = 1;
const partMeshes = new Map<string, THREE.Mesh>();
/** 部件合并关系（并查集父指针）。合并只是显示层面的聚合，不影响切线。 */
const mergeParent = new Map<string, string>();

/* ---------- 渲染基础 ---------- */

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10160f);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 50);

scene.add(new THREE.HemisphereLight(0xffffff, 0x39443a, 2.1));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
keyLight.position.set(1.2, 1.8, 1.4);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xdfe8ff, 0.9);
fillLight.position.set(-1.4, -0.5, -1.2);
scene.add(fillLight);

const modelRoot = new THREE.Group();
scene.add(modelRoot);
const lineRoot = new THREE.Group();
scene.add(lineRoot);

/* ---------- 工具 ---------- */

const vec = (point: THREE.Vector3): Vec3 => [point.x, point.y, point.z];

function setStatus(text: string): void {
  statusEl.textContent = text;
}

const stretchVector = (): THREE.Vector3 => {
  if (viewMode === 'side') return new THREE.Vector3(1, 0, 0);
  if (viewMode === 'top') return new THREE.Vector3(0, 1, 0);
  return new THREE.Vector3(0, 0, 1);
};

const viewPlane = (): THREE.Plane => {
  const normal = stretchVector();
  return new THREE.Plane(normal, -normal.dot(center));
};

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function pointOnViewPlane(clientX: number, clientY: number): THREE.Vector3 | null {
  const rect = canvas.getBoundingClientRect();
  ndc.set(
    (clientX - rect.left) / rect.width * 2 - 1,
    -((clientY - rect.top) / rect.height * 2 - 1),
  );
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  return raycaster.ray.intersectPlane(viewPlane(), hit) ? hit : null;
}

function modelExtent(): number {
  if (!bounds) return 1;
  return bounds.getSize(new THREE.Vector3()).length() * 3;
}

function screenOf(point: THREE.Vector3): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const projected = point.clone().project(camera);
  return {
    x: (projected.x * 0.5 + 0.5) * rect.width + rect.left,
    y: (-projected.y * 0.5 + 0.5) * rect.height + rect.top,
  };
}

/* ---------- 裁剪 ---------- */

interface CutPlane { n: THREE.Vector3; d: number }
type DistanceField = (v: Vertex) => number;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function clipByField(poly: Vertex[], distance: DistanceField, keepPositive: boolean, strict = false): Vertex[] {
  const out: Vertex[] = [];
  const inside = (v: Vertex): boolean => {
    const value = distance(v);
    if (keepPositive) return strict ? value > 0 : value >= 0;
    return strict ? value < 0 : value <= 0;
  };

  for (let i = 0; i < poly.length; i++) {
    const current = poly[i];
    const next = poly[(i + 1) % poly.length];
    const currentIn = inside(current);
    const nextIn = inside(next);
    if (currentIn) out.push(current);
    if (currentIn !== nextIn) {
      const dc = distance(current);
      const dn = distance(next);
      const t = dc / (dc - dn);
      out.push({
        p: [lerp(current.p[0], next.p[0], t), lerp(current.p[1], next.p[1], t), lerp(current.p[2], next.p[2], t)],
        n: [lerp(current.n[0], next.n[0], t), lerp(current.n[1], next.n[1], t), lerp(current.n[2], next.n[2], t)],
      });
    }
  }
  return out;
}

function triangulate(poly: Vertex[]): Tri[] {
  const tris: Tri[] = [];
  for (let i = 1; i + 1 < poly.length; i++) tris.push([poly[0], poly[i], poly[i + 1]]);
  return tris;
}

/** 面积接近 0 的三角形会在渲染时与相邻面 z-fighting，表现为零散斑点。 */
function isDegenerate(tri: Tri): boolean {
  const [a, b, c] = tri;
  const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2];
  const vx = c.p[0] - a.p[0], vy = c.p[1] - a.p[1], vz = c.p[2] - a.p[2];
  const cx = uy * vz - uz * vy;
  const cy = uz * vx - ux * vz;
  const cz = ux * vy - uy * vx;
  return cx * cx + cy * cy + cz * cz < 1e-20;
}

function splitByField(tris: Tri[], distance: DistanceField): { positive: Tri[]; negative: Tri[] } {
  const positive: Tri[] = [];
  const negative: Tri[] = [];

  for (const tri of tris) {
    const d0 = distance(tri[0]);
    const d1 = distance(tri[1]);
    const d2 = distance(tri[2]);
    if (d0 >= 0 && d1 >= 0 && d2 >= 0) { positive.push(tri); continue; }
    if (d0 <= 0 && d1 <= 0 && d2 <= 0) { negative.push(tri); continue; }

    const pos = clipByField(tri as unknown as Vertex[], distance, true);
    const neg = clipByField(tri as unknown as Vertex[], distance, false, true);
    for (const piece of triangulate(pos)) if (!isDegenerate(piece)) positive.push(piece);
    for (const piece of triangulate(neg)) if (!isDegenerate(piece)) negative.push(piece);
  }
  return { positive, negative };
}

interface P2 { a: number; b: number }

function viewAxes(target: ViewMode): [number, number] {
  if (target === 'side') return [2, 1];
  if (target === 'top') return [0, 2];
  return [0, 1];
}

function polylineSide(p: P2, poly: P2[]): number {
  let nearestSigned = 0;
  let nearestDistance = Infinity;

  for (let i = 0; i + 1 < poly.length; i++) {
    const alpha = poly[i];
    const beta = poly[i + 1];
    const abA = beta.a - alpha.a;
    const abB = beta.b - alpha.b;
    const lengthSq = abA * abA + abB * abB;
    if (lengthSq < 1e-14) continue;

    const apA = p.a - alpha.a;
    const apB = p.b - alpha.b;
    const cross = abA * apB - abB * apA;
    const t = (apA * abA + apB * abB) / lengthSq;
    const length = Math.sqrt(lengthSq);

    // 落在段内：直接给垂直距离，符号即左右
    if (t >= 0 && t <= 1) return cross / length;

    // 段外：用夹到端点的实际距离定符号，避免拐角外侧出现极小值抖动
    const clampT = t < 0 ? 0 : 1;
    const dx = p.a - (alpha.a + abA * clampT);
    const dy = p.b - (alpha.b + abB * clampT);
    const gap = Math.hypot(dx, dy);
    if (gap < nearestDistance) {
      nearestDistance = gap;
      nearestSigned = cross >= 0 ? gap : -gap;
    }
  }
  return nearestSigned;
}

/**
 * 拐角圆角化：把每个尖角替换成一小段圆弧。
 * 尖角外侧的点投影不在任何段内，符号会跳变，导致边界附近被切出零散碎屑；
 * 圆弧化后折线在拐角处连续可投影，符号随之稳定。
 */
function filletPolyline(flat: P2[], radius: number): P2[] {
  if (flat.length < 3) return flat;
  const STEPS = 6;
  const out: P2[] = [flat[0]];

  for (let i = 1; i + 1 < flat.length; i++) {
    const prev = flat[i - 1];
    const curr = flat[i];
    const next = flat[i + 1];
    const l1 = Math.hypot(curr.a - prev.a, curr.b - prev.b);
    const l2 = Math.hypot(next.a - curr.a, next.b - curr.b);
    const r = Math.min(radius, l1 * 0.45, l2 * 0.45);
    if (r < 1e-6 || l1 < 1e-9 || l2 < 1e-9) { out.push(curr); continue; }

    const start = { a: curr.a + (prev.a - curr.a) / l1 * r, b: curr.b + (prev.b - curr.b) / l1 * r };
    const end = { a: curr.a + (next.a - curr.a) / l2 * r, b: curr.b + (next.b - curr.b) / l2 * r };

    for (let k = 0; k <= STEPS; k++) {
      const t = k / STEPS;
      const w0 = (1 - t) * (1 - t);
      const w1 = 2 * (1 - t) * t;
      const w2 = t * t;
      out.push({
        a: w0 * start.a + w1 * curr.a + w2 * end.a,
        b: w0 * start.b + w1 * curr.b + w2 * end.b,
      });
    }
  }

  out.push(flat[flat.length - 1]);
  return out;
}

/** 折线两端沿首尾方向延伸后，得到覆盖整个模型的标量场。 */
function polylineField(points: THREE.Vector3[], view: ViewMode, extent: number): DistanceField {
  const [ua, va] = viewAxes(view);
  const flat: P2[] = points.map((point) => {
    const p = [point.x, point.y, point.z];
    return { a: p[ua], b: p[va] };
  });
  if (flat.length < 2) return () => 0;

  const rounded = filletPolyline(flat, extent * 0.004);

  const head = rounded[0];
  const second = rounded[1];
  const tail = rounded[rounded.length - 1];
  const beforeTail = rounded[rounded.length - 2];

  const headLength = Math.hypot(head.a - second.a, head.b - second.b) || 1;
  const tailLength = Math.hypot(tail.a - beforeTail.a, tail.b - beforeTail.b) || 1;

  const extended: P2[] = [
    { a: head.a + (head.a - second.a) / headLength * extent, b: head.b + (head.b - second.b) / headLength * extent },
    ...rounded,
    { a: tail.a + (tail.a - beforeTail.a) / tailLength * extent, b: tail.b + (tail.b - beforeTail.b) / tailLength * extent },
  ];

  return (vertex) => polylineSide({ a: vertex.p[ua], b: vertex.p[va] }, extended);
}

function planeField(plane: CutPlane): DistanceField {
  return (v) => plane.n.x * v.p[0] + plane.n.y * v.p[1] + plane.n.z * v.p[2] + plane.d;
}

/* ---------- 重放 ---------- */

function styleOf(tag: string): TagStyle {
  let style = tagStyles.get(tag);
  if (!style) {
    const index = tagIds.size;
    style = { name: uniquePartName(), color: PALETTE[index % PALETTE.length], visible: true, locked: false };
    tagStyles.set(tag, style);
  }
  if (!tagIds.has(tag)) tagIds.set(tag, tagIds.size);
  return style;
}

/** 新部件的名字避开已被占用的编号，重命名过的名字也不会被覆盖。 */
function uniquePartName(): string {
  const used = new Set(Array.from(tagStyles.values()).map((style) => style.name));
  let index = 0;
  while (used.has(`part_${index}`)) index += 1;
  return `part_${index}`;
}

/** 追踪合并关系，得到部件所属的根标签。 */
function tagRoot(tag: string): string {
  const chain: string[] = [];
  let current = tag;
  while (mergeParent.has(current)) {
    chain.push(current);
    current = mergeParent.get(current)!;
  }
  for (const item of chain) mergeParent.set(item, current);
  return current;
}

function mergeTags(from: string, into: string): void {
  const rootFrom = tagRoot(from);
  const rootInto = tagRoot(into);
  if (rootFrom === rootInto) return;
  mergeParent.set(rootFrom, rootInto);
  // 并入后不再单独锁定，锁定状态以被并入的那一方为准
  const fromStyle = tagStyles.get(rootFrom);
  if (fromStyle) fromStyle.locked = false;
}

/** 锁定的部件不参与后续切线，用来把已切好的部分「收起来」。 */
function isLocked(tag: string): boolean {
  return tagStyles.get(tagRoot(tag))?.locked === true;
}

/** 从原始几何重放全部切线，得到最新的部件分组。 */
function replay(): void {
  const extent = modelExtent();
  let groups = new Map<string, Tri[]>(baseGroups.map((group) => [group.tag, group.tris] as [string, Tri[]]));

  for (const line of lines) {
    const field = polylineField(line.points, line.view, extent);
    const next = new Map<string, Tri[]>();
    for (const [tag, tris] of groups) {
      // 当前分组已锁定：原样保留，后面的线不再切它
      if (isLocked(tag)) { next.set(tag, tris); continue; }
      if (line.targetTag !== null && tag !== line.targetTag) { next.set(tag, tris); continue; }
      const { positive, negative } = splitByField(tris, field);
      if (!positive.length || !negative.length) { next.set(tag, tris); continue; }
      next.set(tag, negative);
      const childTag = `${line.id}/${tag}`;
      next.set(childTag, [...(next.get(childTag) ?? []), ...positive]);
    }
    groups = next;
  }

  // 按合并关系把标签聚成部件
  const merged = new Map<string, Tri[]>();
  for (const [tag, tris] of groups) {
    const root = tagRoot(tag);
    merged.set(root, [...(merged.get(root) ?? []), ...tris]);
  }

  parts = [];
  for (const [tag, tris] of merged) {
    if (!tris.length) continue;
    const style = styleOf(tag);
    parts.push({ tag, name: style.name, color: style.color, tris, visible: style.visible, locked: style.locked });
  }
}

/* ---------- 几何与渲染 ---------- */

function buildGeometry(tris: Tri[]): THREE.BufferGeometry {
  const positions = new Float32Array(tris.length * 9);
  const normals = new Float32Array(tris.length * 9);
  let offset = 0;
  for (const tri of tris) {
    for (const vertex of tri) {
      positions[offset] = vertex.p[0];
      positions[offset + 1] = vertex.p[1];
      positions[offset + 2] = vertex.p[2];
      normals[offset] = vertex.n[0];
      normals[offset + 1] = vertex.n[1];
      normals[offset + 2] = vertex.n[2];
      offset += 3;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geometry;
}

function rebuild(): void {
  for (const mesh of partMeshes.values()) {
    modelRoot.remove(mesh);
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }
  partMeshes.clear();

  for (const part of parts) {
    const geometry = buildGeometry(part.tris);
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(part.color),
      roughness: 0.68,
      metalness: 0.1,
      side: THREE.DoubleSide,
      transparent: part.locked,
      opacity: part.locked ? 0.4 : 1,
      depthWrite: !part.locked,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = part.visible;
    modelRoot.add(mesh);
    partMeshes.set(part.tag, mesh);
  }

  renderPartList();
  renderLines();
  updateStats();
  alignReference();
}

function updateStats(): void {
  let tris = 0;
  const unique = new Set<string>();
  for (const part of parts) {
    tris += part.tris.length;
    for (const tri of part.tris) {
      for (const vertex of tri) {
        unique.add(`${Math.round(vertex.p[0] * 1e4)},${Math.round(vertex.p[1] * 1e4)},${Math.round(vertex.p[2] * 1e4)}`);
      }
    }
  }
  document.getElementById('tri-count')!.textContent = tris.toLocaleString('en-US');
  document.getElementById('vert-count')!.textContent = unique.size.toLocaleString('en-US');
  document.getElementById('parts-count')!.textContent = String(parts.length);
  document.getElementById('part-count')!.textContent = String(parts.length);
  document.getElementById('line-count')!.textContent = String(lines.length);
  document.getElementById('lock-count')!.textContent = String(parts.filter((part) => part.locked).length);
  const target = selectedTag !== null
    ? `${parts.find((part) => part.tag === selectedTag)?.name ?? '—'}${isLocked(selectedTag) ? '（锁）' : ''}`
    : '全部未锁定';
  document.getElementById('target-count')!.textContent = target;
}

/* ---------- 切线渲染 ---------- */

const LINE_COLOR = 0xffc46a;
const LINE_ACTIVE = 0x8fe3ff;
const PREVIEW_COLOR = 0xffe9b0;

function pushLine(points: THREE.Vector3[], color: number, opacity: number, order: number): void {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity });
  const line = new THREE.Line(geometry, material);
  line.renderOrder = order;
  lineRoot.add(line);
}

function pushDots(points: THREE.Vector3[], color: number, size: number, order: number): void {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.PointsMaterial({ color, size, sizeAttenuation: false, depthTest: false });
  const dots = new THREE.Points(geometry, material);
  dots.renderOrder = order;
  lineRoot.add(dots);
}

/** 折线两端沿首尾方向延长，让线在视觉上也贯穿模型。 */
function extendedPath(points: THREE.Vector3[]): THREE.Vector3[] {
  const extent = modelExtent();
  const head = points[0];
  const second = points[1];
  const tail = points[points.length - 1];
  const beforeTail = points[points.length - 2];
  const headDir = new THREE.Vector3().subVectors(head, second);
  const tailDir = new THREE.Vector3().subVectors(tail, beforeTail);
  if (headDir.lengthSq() < 1e-12 || tailDir.lengthSq() < 1e-12) return points.slice();
  headDir.normalize();
  tailDir.normalize();
  return [
    head.clone().addScaledVector(headDir, extent),
    ...points,
    tail.clone().addScaledVector(tailDir, extent),
  ];
}

function renderLines(): void {
  while (lineRoot.children.length) {
    const child = lineRoot.children.pop()!;
    const item = child as THREE.Line;
    item.geometry.dispose();
    (item.material as THREE.Material).dispose();
  }

  for (const line of lines) {
    if (line.view !== viewMode) continue;
    const active = line.id === selectedLineId;
    pushLine(extendedPath(line.points), active ? LINE_ACTIVE : LINE_COLOR, active ? 0.95 : 0.5, 20);
    if (active) pushDots(line.points, LINE_ACTIVE, 9, 21);
  }

  const preview = hoverPoint ? [...pending, hoverPoint] : pending;
  if (preview.length >= 2) pushLine(extendedPath(preview), PREVIEW_COLOR, 0.9, 22);
  if (preview.length >= 1) pushDots(preview, PREVIEW_COLOR, 8, 23);
}

/* ---------- 部件列表 ---------- */

function renderPartList(): void {
  partList.textContent = '';
  for (const part of parts) {
    const row = document.createElement('div');
    row.className = 'part-row' + (part.tag === selectedTag ? ' active' : '') + (part.locked ? ' locked' : '');

    const swatch = document.createElement('button');
    swatch.className = 'swatch';
    swatch.style.background = part.color;
    swatch.title = '改颜色';
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = part.color;
    colorInput.style.position = 'absolute';
    colorInput.style.opacity = '0';
    colorInput.style.pointerEvents = 'none';
    swatch.addEventListener('click', () => colorInput.click());
    colorInput.addEventListener('input', () => {
      part.color = colorInput.value;
      const style = tagStyles.get(part.tag);
      if (style) style.color = part.color;
      swatch.style.background = part.color;
      const mesh = partMeshes.get(part.tag);
      if (mesh) (mesh.material as THREE.MeshStandardMaterial).color.set(part.color);
    });

    const name = document.createElement('input');
    name.className = 'part-name';
    name.value = part.name;
    name.spellcheck = false;
    name.addEventListener('change', () => {
      part.name = name.value.trim() || part.name;
      name.value = part.name;
      const style = tagStyles.get(part.tag);
      if (style) style.name = part.name;
      updateStats();
    });

    const tris = document.createElement('span');
    tris.className = 'part-tris';
    tris.textContent = String(part.tris.length);

    const eye = document.createElement('button');
    eye.className = 'eye';
    eye.textContent = part.visible ? '👁' : '—';
    eye.title = '显示 / 隐藏';
    eye.addEventListener('click', () => {
      part.visible = !part.visible;
      const style = tagStyles.get(part.tag);
      if (style) style.visible = part.visible;
      const mesh = partMeshes.get(part.tag);
      if (mesh) mesh.visible = part.visible;
      eye.textContent = part.visible ? '👁' : '—';
    });

    const lock = document.createElement('button');
    lock.className = 'lock';
    lock.textContent = part.locked ? '🔒' : '🔓';
    lock.title = part.locked ? '已锁定：不参与后续切分（点此解锁）' : '锁定：后续切线不再切到它';
    lock.addEventListener('click', () => {
      part.locked = !part.locked;
      const style = tagStyles.get(part.tag);
      if (style) style.locked = part.locked;
      const mesh = partMeshes.get(part.tag);
      if (mesh) {
        const material = mesh.material as THREE.MeshStandardMaterial;
        material.transparent = part.locked;
        material.opacity = part.locked ? 0.4 : 1;
        material.depthWrite = !part.locked;
        material.needsUpdate = true;
      }
      renderPartList();
      updateStats();
      setStatus(part.locked
        ? `已锁定「${part.name}」· 后续切线只会作用于未锁定的部件`
        : `已解锁「${part.name}」`);
    });

    row.addEventListener('pointerdown', (event) => {
      if ((event.target as HTMLElement).tagName === 'BUTTON') return;
      // Shift 点击：把这一块并进当前选中的部件
      if (event.shiftKey && selectedTag !== null && selectedTag !== part.tag) {
        const anchor = parts.find((item) => item.tag === selectedTag)?.name ?? '选中部件';
        mergeTags(part.tag, selectedTag);
        replay();
        rebuild();
        selectedTag = tagRoot(selectedTag);
        renderPartList();
        setStatus(`已把「${part.name}」并入「${anchor}」· 共 ${parts.length} 个部件`);
        return;
      }
      selectedTag = selectedTag === part.tag ? null : part.tag;
      renderPartList();
      updateStats();
    });

    row.append(swatch, name, tris, eye, lock, colorInput);
    partList.append(row);
  }
}

/* ---------- 相机 ---------- */

function fitCamera(): void {
  if (!bounds) return;
  bounds.getCenter(center);
  const size = bounds.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.y, size.z, 0.2);
  const distance = span * 4;

  const offsets: Record<ViewMode, [number, number, number]> = {
    side: [-distance, 0, 0],
    top: [0, distance, 0],
    front: [0, 0, distance],
  };
  const offset = offsets[viewMode];
  camera.position.set(center.x + offset[0], center.y + offset[1], center.z + offset[2]);
  camera.up.set(0, 1, 0);
  if (viewMode === 'top') camera.up.set(0, 0, -1);
  camera.lookAt(center);

  const aspect = Math.max(canvas.clientWidth, 1) / Math.max(canvas.clientHeight, 1);
  const width = viewMode === 'side' ? size.z : size.x;
  const height = viewMode === 'side' ? size.y : viewMode === 'top' ? size.z : size.y;
  const padding = 1.08;
  const halfHeight = Math.max(height * padding / 2, width * padding / 2 / aspect);
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  resizeRenderer();
}

function resizeRenderer(): void {
  const width = Math.max(stage.clientWidth, 1);
  const height = Math.max(stage.clientHeight, 1);
  renderer.setSize(width, height, false);
  const aspect = width / height;
  const halfHeight = Math.max(camera.top, 0.001);
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.updateProjectionMatrix();
}

/* ---------- 参考图 ---------- */

interface InkBounds { x0: number; y0: number; x1: number; y1: number }
let inkCache: { src: string; bounds: InkBounds | null } = { src: '', bounds: null };

function imageInkBounds(img: HTMLImageElement): InkBounds | null {
  if (inkCache.src === img.src) return inkCache.bounds;
  const off = document.createElement('canvas');
  off.width = img.naturalWidth;
  off.height = img.naturalHeight;
  const ctx = off.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, off.width, off.height);
  let x0 = off.width, y0 = off.height, x1 = -1, y1 = -1;
  for (let y = 0; y < off.height; y++) {
    for (let x = 0; x < off.width; x++) {
      const i = (y * off.width + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a > 24 && (r < 238 || g < 238 || b < 238)) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const bounds = x1 < 0 ? null : { x0, y0, x1, y1 };
  inkCache = { src: img.src, bounds };
  return bounds;
}

function alignReference(): void {
  if (refImg.hidden || !bounds || viewMode !== 'side') return;
  const ink = imageInkBounds(refImg);
  if (!ink) return;

  const rect = canvas.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const topLeft = new THREE.Vector3(center.x, bounds.max.y, bounds.min.z).project(camera);
  const bottomRight = new THREE.Vector3(center.x, bounds.min.y, bounds.max.z).project(camera);

  const sx0 = (topLeft.x * 0.5 + 0.5) * rect.width + (rect.left - stageRect.left);
  const sy0 = (-topLeft.y * 0.5 + 0.5) * rect.height + (rect.top - stageRect.top);
  const sx1 = (bottomRight.x * 0.5 + 0.5) * rect.width + (rect.left - stageRect.left);

  const inkWidth = ink.x1 - ink.x0;
  if (inkWidth < 4) return;
  const scale = (sx1 - sx0) / inkWidth;

  refImg.style.left = `${sx0 - ink.x0 * scale}px`;
  refImg.style.top = `${sy0 - ink.y0 * scale}px`;
  refImg.style.width = `${refImg.naturalWidth * scale}px`;
}

/* ---------- 加载 ---------- */

interface ImportGroup { name: string; color: string | null; tris: Tri[] }

/**
 * 按网格拆三角面。带分件的 GLB（比如本工具导出的结果）会保留成多个初始分组，
 * 重新打开时可以接着切；单网格模型仍然是一个整体。
 */
function collectGroups(root: THREE.Object3D): ImportGroup[] {
  root.updateMatrixWorld(true);
  const groups: ImportGroup[] = [];
  const position = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    const posAttr = geometry.getAttribute('position');
    if (!posAttr) return;
    const norAttr = geometry.getAttribute('normal');
    normalMatrix.getNormalMatrix(mesh.matrixWorld);

    const vertex = (index: number): Vertex => {
      position.fromBufferAttribute(posAttr, index).applyMatrix4(mesh.matrixWorld);
      if (norAttr) normal.fromBufferAttribute(norAttr, index).applyMatrix3(normalMatrix).normalize();
      else normal.set(0, 1, 0);
      return { p: [position.x, position.y, position.z], n: [normal.x, normal.y, normal.z] };
    };

    const tris: Tri[] = [];
    const index = geometry.getIndex();
    if (index) {
      for (let i = 0; i + 2 < index.count; i += 3) {
        tris.push([vertex(index.getX(i)), vertex(index.getX(i + 1)), vertex(index.getX(i + 2))]);
      }
    } else {
      for (let i = 0; i + 2 < posAttr.count; i += 3) {
        tris.push([vertex(i), vertex(i + 1), vertex(i + 2)]);
      }
    }
    if (!tris.length) return;

    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | undefined;
    groups.push({
      name: mesh.name || `part_${groups.length}`,
      color: material?.color ? `#${material.color.getHexString()}` : null,
      tris,
    });
  });
  return groups;
}

function computeBounds(tris: Tri[]): THREE.Box3 {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const tri of tris) {
    for (const vertex of tri) {
      point.set(vertex.p[0], vertex.p[1], vertex.p[2]);
      box.expandByPoint(point);
    }
  }
  return box;
}

async function openModel(file: File): Promise<void> {
  setStatus('正在解析模型…');
  const buffer = await file.arrayBuffer();
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(buffer, '');

  const groups = collectGroups(gltf.scene);
  const tris = groups.flatMap((group) => group.tris);
  if (!tris.length) { setStatus('这个文件里没有三角面'); return; }

  fileName = file.name.replace(/\.glb$/i, '');
  fileNameEl.textContent = file.name;
  lines = [];
  pending = [];
  hoverPoint = null;
  selectedTag = null;
  selectedLineId = null;
  lineSequence = 1;
  mergeParent.clear();
  tagStyles = new Map();
  tagIds = new Map();

  // 多网格 → 每个网格一个初始部件，命名沿用节点名，颜色沿用材质色
  const multi = groups.length > 1;
  baseGroups = groups.map((group, index) => {
    const tag = multi ? `m${index}` : 'root';
    tagStyles.set(tag, {
      name: group.name,
      color: group.color ?? PALETTE[index % PALETTE.length],
      visible: true,
      locked: false,
    });
    tagIds.set(tag, index);
    return { tag, tris: group.tris };
  });

  bounds = computeBounds(tris);

  replay();
  fitCamera();
  rebuild();
  setStatus(multi
    ? `已载入 ${tris.length.toLocaleString('en-US')} 个三角面 · ${groups.length} 个部件 · 左键画点，右键确认切分`
    : `已载入 ${tris.length.toLocaleString('en-US')} 个三角面 · 左键画点，右键确认切分`);
}

/* ---------- 交互 ---------- */

let leftPressed = false;
let leftPoint: THREE.Vector3 | null = null;
let leftOrigin = new THREE.Vector2();
let leftDragged = false;
let rightPressed = false;
let rightOrigin = new THREE.Vector2();
let rightMoved = false;
let panning = false;
let panOrigin = new THREE.Vector2();
const rightVector = new THREE.Vector3();
const upVector = new THREE.Vector3();

let dragHandle: { lineId: number; index: number } | null = null;
let dragBody: { lineId: number; last: THREE.Vector3 } | null = null;

function lineById(id: number): CutLine | undefined {
  return lines.find((line) => line.id === id);
}

/** 屏幕空间里找最近的可拖动对象：折点优先，其次线段。 */
function pickLine(clientX: number, clientY: number): { line: CutLine; index: number | null } | null {
  let bestPoint: { line: CutLine; index: number; distance: number } | null = null;

  for (const line of lines) {
    if (line.view !== viewMode) continue;
    for (let i = 0; i < line.points.length; i++) {
      const screen = screenOf(line.points[i]);
      const distance = Math.hypot(screen.x - clientX, screen.y - clientY);
      if (distance < 13 && (!bestPoint || distance < bestPoint.distance)) {
        bestPoint = { line, index: i, distance };
      }
    }
  }
  if (bestPoint) return { line: bestPoint.line, index: bestPoint.index };

  let bestSegment: { line: CutLine; distance: number } | null = null;
  for (const line of lines) {
    if (line.view !== viewMode) continue;
    for (let i = 0; i + 1 < line.points.length; i++) {
      const a = screenOf(line.points[i]);
      const b = screenOf(line.points[i + 1]);
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const lengthSq = abx * abx + aby * aby || 1;
      const t = Math.max(0, Math.min(1, ((clientX - a.x) * abx + (clientY - a.y) * aby) / lengthSq));
      const distance = Math.hypot(a.x + abx * t - clientX, a.y + aby * t - clientY);
      if (distance < 10 && (!bestSegment || distance < bestSegment.distance)) bestSegment = { line, distance };
    }
  }
  return bestSegment ? { line: bestSegment.line, index: null } : null;
}

function commitLine(): void {
  if (pending.length < 2) {
    setStatus('至少需要两个点才能切分');
    pending = [];
    hoverPoint = null;
    renderLines();
    return;
  }
  if (selectedTag !== null && isLocked(selectedTag)) {
    setStatus('选中的部件已锁定，解锁或取消选中后再确认切分');
    return;
  }
  const line: CutLine = {
    id: lineSequence++,
    view: viewMode,
    points: pending.map((point) => point.clone()),
    targetTag: selectedTag,
  };
  lines.push(line);
  pending = [];
  hoverPoint = null;
  selectedLineId = line.id;
  replay();
  rebuild();
  setStatus(`已切分 · 共 ${lines.length} 条线 · 切到移动模式（按 2）可以拖动调整`);
}

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

canvas.addEventListener('pointerdown', (event) => {
  const point = pointOnViewPlane(event.clientX, event.clientY);

  if (event.button === 2) {
    rightPressed = true;
    rightMoved = false;
    rightOrigin.set(event.clientX, event.clientY);
    panOrigin.set(event.clientX, event.clientY);
    panning = false;
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  if (event.button !== 0 || !parts.length) return;

  leftPressed = true;
  leftDragged = false;
  leftOrigin.set(event.clientX, event.clientY);
  leftPoint = point;

  if (mode === 'move' && point) {
    const hit = pickLine(event.clientX, event.clientY);
    if (hit) {
      selectedLineId = hit.line.id;
      if (hit.index !== null) dragHandle = { lineId: hit.line.id, index: hit.index };
      else dragBody = { lineId: hit.line.id, last: point.clone() };
      renderLines();
      setStatus(hit.index !== null ? '拖动折点调整形状' : '拖动整条线平移');
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    selectedLineId = null;
    renderLines();
  }
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', (event) => {
  if (rightPressed) {
    if (!rightMoved && rightOrigin.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 4) {
      rightMoved = true;
      panning = true;
      panOrigin.set(event.clientX, event.clientY);
    }
    if (panning) {
      const worldPerPixel = (camera.right - camera.left) / camera.zoom / Math.max(canvas.clientWidth, 1);
      rightVector.setFromMatrixColumn(camera.matrix, 0);
      upVector.setFromMatrixColumn(camera.matrix, 1);
      camera.position
        .addScaledVector(rightVector, -(event.clientX - panOrigin.x) * worldPerPixel)
        .addScaledVector(upVector, (event.clientY - panOrigin.y) * worldPerPixel);
      panOrigin.set(event.clientX, event.clientY);
    }
    return;
  }

  const point = pointOnViewPlane(event.clientX, event.clientY);

  if (dragHandle || dragBody) {
    if (!point) return;
    if (dragHandle) {
      const line = lineById(dragHandle.lineId);
      if (line) {
        line.points[dragHandle.index] = point.clone();
        replay();
        rebuild();
      }
    } else if (dragBody) {
      const line = lineById(dragBody.lineId);
      if (line) {
        const delta = new THREE.Vector3().subVectors(point, dragBody.last);
        for (const item of line.points) item.add(delta);
        dragBody.last.copy(point);
        replay();
        rebuild();
      }
    }
    return;
  }

  if (!point) return;
  hoverPoint = point;

  if (leftPressed) {
    if (leftOrigin.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5) leftDragged = true;
  }
  if (mode === 'draw' && pending.length) renderLines();
});

canvas.addEventListener('pointerup', (event) => {
  if (event.button === 2) {
    const wasClick = rightPressed && !rightMoved;
    rightPressed = false;
    panning = false;
    if (wasClick && mode === 'draw' && pending.length >= 1) commitLine();
    return;
  }

  if (dragHandle || dragBody) {
    dragHandle = null;
    dragBody = null;
    setStatus('线已更新，切分已重算');
    return;
  }

  if (!leftPressed) return;
  leftPressed = false;
  if (mode !== 'draw' || leftDragged) return;

  const point = pointOnViewPlane(event.clientX, event.clientY) ?? leftPoint;
  leftPoint = null;
  if (!point) return;

  const last = pending[pending.length - 1];
  if (last && last.distanceTo(point) < 0.004) return;
  pending.push(point);
  hoverPoint = point;
  renderLines();
  setStatus(pending.length === 1
    ? '已放 1 个点 · 继续左键加点，右键确认切分'
    : `已放 ${pending.length} 个点 · 右键确认，Esc 取消`);
});

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  const factor = Math.exp(-event.deltaY * 0.0015);
  camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, 0.15, 60);
  camera.updateProjectionMatrix();
  alignReference();
  renderLines();
}, { passive: false });

/* ---------- 撤销 ---------- */

function undoSomething(): void {
  if (pending.length) {
    pending.pop();
    hoverPoint = null;
    renderLines();
    setStatus('已移除上一个点');
    return;
  }
  if (selectedLineId !== null) {
    lines = lines.filter((line) => line.id !== selectedLineId);
    selectedLineId = null;
    replay();
    rebuild();
    setStatus('已删除选中的切线');
    return;
  }
  if (lines.length) {
    lines.pop();
    replay();
    rebuild();
    setStatus('已删除最后一条切线');
    return;
  }
  setStatus('没有可撤销的操作');
}

/* ---------- 导出 ---------- */

function exportGlb(list: Part[] = parts, label = ''): void {
  if (!list.length) return;

  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  const bufferViews: unknown[] = [];
  const accessors: unknown[] = [];
  const meshes: unknown[] = [];
  const nodes: unknown[] = [];
  const materials: unknown[] = [];

  const align = (): void => {
    const pad = (4 - (byteLength % 4)) % 4;
    if (pad) { chunks.push(new Uint8Array(pad)); byteLength += pad; }
  };

  const pushView = (data: Uint8Array, target: number): number => {
    align();
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: data.byteLength, target });
    chunks.push(data);
    byteLength += data.byteLength;
    return bufferViews.length - 1;
  };

  for (const part of list) {
    if (!part.tris.length) continue;

    const map = new Map<string, number>();
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (const tri of part.tris) {
      for (const vertex of tri) {
        const key = vertex.p.map((v) => Math.round(v * 1e5)).join(',') + '|' + vertex.n.map((v) => Math.round(v * 1e3)).join(',');
        let index = map.get(key);
        if (index === undefined) {
          index = positions.length / 3;
          map.set(key, index);
          positions.push(vertex.p[0], vertex.p[1], vertex.p[2]);
          normals.push(vertex.n[0], vertex.n[1], vertex.n[2]);
        }
        indices.push(index);
      }
    }

    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis], positions[i + axis]);
        max[axis] = Math.max(max[axis], positions[i + axis]);
      }
    }

    const positionArray = new Float32Array(positions);
    const normalArray = new Float32Array(normals);
    const posView = pushView(new Uint8Array(positionArray.buffer), 34962);
    const norView = pushView(new Uint8Array(normalArray.buffer), 34962);
    const useShort = positions.length / 3 <= 65535;
    const indexArray = useShort ? new Uint16Array(indices) : new Uint32Array(indices);
    const idxView = pushView(new Uint8Array(indexArray.buffer), 34963);

    const posAccessor = accessors.length;
    accessors.push({ bufferView: posView, componentType: 5126, count: positions.length / 3, type: 'VEC3', min, max });
    const norAccessor = accessors.length;
    accessors.push({ bufferView: norView, componentType: 5126, count: normals.length / 3, type: 'VEC3' });
    const idxAccessor = accessors.length;
    accessors.push({ bufferView: idxView, componentType: useShort ? 5123 : 5125, count: indices.length, type: 'SCALAR' });

    const color = new THREE.Color(part.color);
    materials.push({
      name: part.name,
      pbrMetallicRoughness: {
        baseColorFactor: [color.r, color.g, color.b, 1],
        metallicFactor: 0.1,
        roughnessFactor: 0.68,
      },
    });

    meshes.push({
      name: part.name,
      primitives: [{
        attributes: { POSITION: posAccessor, NORMAL: norAccessor },
        indices: idxAccessor,
        material: materials.length - 1,
        mode: 4,
      }],
    });
    nodes.push({ name: part.name, mesh: meshes.length - 1 });
  }

  if (!nodes.length) { setStatus('没有可导出的几何'); return; }

  const gltf = {
    asset: { version: '2.0', generator: 'dead-frequency glb-cutter' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'root', children: nodes.map((_, i) => i + 1) }, ...nodes],
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
  };

  const jsonRaw = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunk = new Uint8Array(jsonRaw.length + jsonPad);
  jsonChunk.set(jsonRaw);
  jsonChunk.fill(0x20, jsonRaw.length);

  const binChunk = new Uint8Array(byteLength);
  let cursor = 0;
  for (const chunk of chunks) { binChunk.set(chunk, cursor); cursor += chunk.byteLength; }

  const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonChunk.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonChunk, 20);
  const binHeader = 20 + jsonChunk.length;
  view.setUint32(binHeader, binChunk.length, true);
  view.setUint32(binHeader + 4, 0x004e4942, true);
  out.set(binChunk, binHeader + 8);

  const base = fileName.replace(/-split$/i, '');
  download(`${base}${label ? `-${label}` : '-split'}.glb`, new Blob([out], { type: 'model/gltf-binary' }));
  setStatus(`已导出 ${nodes.length} 个部件${label ? `（${label}）` : ''}`);
}

function download(name: string, blob: Blob): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* ---------- 动作绑定 ---------- */

for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-action]'))) {
  button.addEventListener('click', () => {
    const action = button.dataset.action;
    if (action === 'open') fileInput.click();
    if (action === 'reference') refInput.click();
    if (action === 'undo') undoSomething();
    if (action === 'reset') {
      if (!lines.length) { setStatus('还没有切线'); return; }
      lines = [];
      pending = [];
      selectedLineId = null;
      replay();
      rebuild();
      setStatus('已清空所有切线');
    }
    if (action === 'export-glb') exportGlb();
    if (action === 'export-selected') {
      const target = parts.find((part) => part.tag === selectedTag);
      if (!target) { setStatus('先在左侧点选一个部件'); return; }
      exportGlb([target], target.name);
    }
    if (action === 'lock-others') {
      if (selectedTag === null) { setStatus('先点选要保留可切的部件，再锁定其余'); return; }
      const keep = selectedTag;
      for (const part of parts) {
        const style = tagStyles.get(part.tag);
        if (!style) continue;
        style.locked = part.tag !== keep;
        part.locked = style.locked;
      }
      rebuild();
      const name = parts.find((part) => part.tag === keep)?.name ?? '部件';
      setStatus(`已锁定其余 ${parts.length - 1} 个部件 · 现在只有「${name}」会被切`);
    }
    if (action === 'merge-all') {
      if (parts.length < 2) { setStatus('只有一个部件，无需合并'); return; }
      const anchor = selectedTag ?? parts[0].tag;
      for (const part of parts) if (part.tag !== anchor) mergeTags(part.tag, anchor);
      replay();
      selectedTag = tagRoot(anchor);
      rebuild();
      setStatus('已把所有部件合并成一个');
    }
    if (action === 'unlock-all') {
      let count = 0;
      for (const part of parts) {
        const style = tagStyles.get(part.tag);
        if (style?.locked) { style.locked = false; count += 1; }
        part.locked = false;
      }
      rebuild();
      setStatus(count ? `已解锁 ${count} 个部件` : '没有锁定的部件');
    }
    if (action === 'export-rules') {
      const rules = lines.map((line) => ({ view: line.view, target: line.targetTag, points: line.points.map(vec) }));
      download(`${fileName}-rules.json`, new Blob([JSON.stringify({ cuts: rules }, null, 2)], { type: 'application/json' }));
    }
  });
}

for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'))) {
  button.addEventListener('click', () => {
    viewMode = button.dataset.view as ViewMode;
    for (const other of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'))) {
      other.setAttribute('aria-pressed', String(other === button));
    }
    document.getElementById('view-name')!.textContent = button.textContent ?? '';
    refImg.hidden = viewMode !== 'side';
    pending = [];
    hoverPoint = null;
    fitCamera();
    renderLines();
    alignReference();
  });
}

for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'))) {
  button.addEventListener('click', () => {
    mode = button.dataset.mode as Mode;
    for (const other of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'))) {
      other.setAttribute('aria-pressed', String(other === button));
    }
    pending = [];
    hoverPoint = null;
    canvas.style.cursor = mode === 'move' ? 'default' : 'crosshair';
    renderLines();
    setStatus(mode === 'draw' ? '画线模式：左键加点，右键确认' : '移动模式：点击选中线，拖折点或整条线');
  });
}

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) void openModel(file);
  fileInput.value = '';
});

refInput.addEventListener('change', () => {
  const file = refInput.files?.[0];
  if (!file) return;
  refImg.src = URL.createObjectURL(file);
  refImg.hidden = false;
  void refImg.decode().then(() => alignReference());
  refInput.value = '';
});

refOpacity.addEventListener('input', () => {
  refImg.style.opacity = String(Number(refOpacity.value) / 100);
});

/* ---------- 键盘 ---------- */

window.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    undoSomething();
  }
  if (event.key === 'Escape') {
    // 只放弃正在画的线；选中目标与已完成的切线保持不变
    pending = [];
    hoverPoint = null;
    selectedLineId = null;
    renderLines();
    renderPartList();
    updateStats();
  }
  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedLineId !== null) {
    event.preventDefault();
    lines = lines.filter((line) => line.id !== selectedLineId);
    selectedLineId = null;
    replay();
    rebuild();
    setStatus('已删除选中的切线');
  }
  if (event.key === '1') document.querySelector<HTMLButtonElement>('[data-mode="draw"]')?.click();
  if (event.key === '2') document.querySelector<HTMLButtonElement>('[data-mode="move"]')?.click();
});

/* ---------- 尺寸与循环 ---------- */

const resizeObserver = new ResizeObserver(() => {
  resizeRenderer();
  alignReference();
  renderLines();
});
resizeObserver.observe(stage);

stage.addEventListener('dragover', (event) => event.preventDefault());
stage.addEventListener('drop', (event) => {
  event.preventDefault();
  const file = event.dataTransfer?.files?.[0];
  if (file && /\.glb$/i.test(file.name)) void openModel(file);
});

function animate(): void {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

resizeRenderer();
animate();
renderPartList();
updateStats();
