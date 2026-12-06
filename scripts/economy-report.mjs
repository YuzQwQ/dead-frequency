/* 经济与掉落模拟：按当前静态配置跑，输出容器期望、稀有度分布、红件概率，
   以及「网格放不下导致条目被丢弃」的真实发生率。 */
import { items, lootTables, lootNames, catNames } from '../src/data.ts';
import { containerSites, containerSpecs } from '../src/sector.ts';
import { insert, sellPrice, stack } from '../src/inventory.ts';
import { canStack, containerType, findAvailablePosition, registerInventory } from '../src/grid-inventory.ts';

const R = ['', '白', '绿', '蓝', '紫', '金', '红'];
const siteCount = {};
for (const site of containerSites) siteCount[site.kind] = (siteCount[site.kind] || 0) + 1;

const rows = [];
let grandDraws = 0, grandValue = 0, grandRed = 0;

for (const [kind, table] of Object.entries(lootTables)) {
  const total = table.pool.reduce((s, [, w]) => s + w, 0);
  const rarity = {};
  let redShare = 0;
  for (const [id, w] of table.pool) {
    const item = items[id];
    rarity[item.r] = (rarity[item.r] || 0) + w;
    if (item.r === 6) redShare += w;
  }
  let drawValue = 0;
  for (const [id, w, lo = 1, hi = lo] of table.pool) {
    drawValue += (w / total) * ((lo + hi) / 2) * sellPrice(stack(id, 1, true));
  }
  const draws = (table.count[0] + table.count[1]) / 2;
  const sites = siteCount[kind] || 0;
  const boxValue = drawValue * draws;

  rows.push({
    kind, name: kind==='corpse' ? '拾荒者尸体' : containerSpecs[kind]?.name ?? lootNames[kind], sites, draws: table.count,
    box: boxValue, red: redShare / total * 100,
    rarity: Object.fromEntries(Object.entries(rarity).map(([r, w]) => [r, w / total * 100])),
  });

  grandDraws += draws * sites;
  grandValue += boxValue * sites;
  grandRed += (redShare / total) * draws * sites;
}

rows.sort((a, b) => b.box - a.box);

console.log('=== 单箱期望（回收价，未计负重与风险） ===');
console.log('容器'.padEnd(12), '点位', '抽取', '单箱期望'.padStart(9), '红件率/抽');
for (const row of rows) {
  console.log(
    row.name.padEnd(12),
    String(row.sites).padStart(3),
    row.draws.join('-').padStart(4),
    Math.round(row.box).toLocaleString().padStart(10),
    (row.red.toFixed(2) + '%').padStart(8),
  );
}
console.log('\n全图搜刮（搜完全部固定容器）：抽取 %s 次，毛收益 %s，红件期望 %s 件',
  grandDraws.toFixed(0), Math.round(grandValue).toLocaleString(), grandRed.toFixed(2));

console.log('\n=== 稀有度分布（按权重） ===');
console.log('容器'.padEnd(12), ['白', '绿', '蓝', '紫', '金', '红'].map(x => x.padStart(6)).join(''));
for (const row of rows) {
  console.log(row.name.padEnd(12), [1, 2, 3, 4, 5, 6]
    .map(r => ((row.rarity[r] || 0).toFixed(1) + '%').padStart(6)).join(''));
}

/* ---- 蒙特卡洛：完全复刻 rollLoot 的循环，才能数出被网格挤掉的条目 ---- */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function drawContainer(kind, random) {
  const { count: [min, max], pool } = lootTables[kind];
  const entries = [];
  const grid = registerInventory(entries, containerType[kind], kind);
  const choices = pool.slice();
  const draws = min + Math.floor(random() * (max - min + 1));
  let dropped = 0, produced = 0;
  const fits = id => {
    const probe = stack(id, 1, true);
    return entries.some(other => canStack(other, probe) && other.qty < items[id].maxStack)
      || Boolean(findAvailablePosition(grid, probe));
  };
  for (let i = 0; i < draws && choices.length; i++) {
    const usable = choices.filter(([id]) => fits(id));
    if (!usable.length) break;
    let roll = random() * usable.reduce((sum, row) => sum + row[1], 0);
    let index = usable.findIndex(row => (roll -= row[1]) < 0);
    if (index < 0) index = usable.length - 1;
    const picked = usable[index];
    choices.splice(choices.indexOf(picked), 1);
    const [id, , low = 1, high = low] = picked;
    if (insert(entries, stack(id, low + Math.floor(random() * (high - low + 1)), true))) produced++;
    else dropped++;
  }
  return { entries, draws, dropped, produced };
}

const N = 60000;
console.log('\n=== 实际抽取模拟（每种容器 %d 次，含网格容量检查） ===', N);
console.log('容器'.padEnd(12), '平均件数', '丢弃率', '平均毛收益'.padStart(10), '中位'.padStart(8), 'P90'.padStart(8), '红件/箱'.padStart(8));

let allValue = 0, allDraws = 0, allDropped = 0;
for (const row of rows) {
  const random = rng(20261127 + row.kind.length * 7919 + row.sites);
  let attempts = 0, kept = 0, dropped = 0, reds = 0, sum = 0;
  const values = [];
  for (let i = 0; i < N; i++) {
    const { entries, draws, dropped: lost } = drawContainer(row.kind, random);
    attempts += draws; kept += entries.length; dropped += lost;
    let value = 0;
    for (const entry of entries) {
      value += sellPrice(entry);
      if (items[entry.id].r === 6) reds++;
    }
    sum += value;
    values.push(value);
  }
  values.sort((a, b) => a - b);
  allValue += sum; allDraws += kept; allDropped += dropped;
  console.log(
    row.name.padEnd(12),
    (kept / N).toFixed(2).padStart(6),
    (dropped / attempts * 100).toFixed(1).padStart(6) + '%',
    Math.round(sum / N).toLocaleString().padStart(10),
    Math.round(values[N >> 1]).toLocaleString().padStart(8),
    Math.round(values[Math.floor(N * 0.9)]).toLocaleString().padStart(8),
    (reds / N * 100).toFixed(2).padStart(7) + '%',
  );
}
console.log('\n平均每次抽取毛收益 %s CR；总丢弃率 %s',
  Math.round(allValue / allDraws).toLocaleString(), (allDropped / (allDraws + allDropped) * 100).toFixed(2) + '%');

/* ---- 单格价值体检 ---- */
console.log('\n=== 单格价值体检（基准回收价 ÷ 占格） ===');
const bands = { 1: [500, 1000], 2: [1500, 3000], 3: [4000, 8000], 4: [10000, 20000], 5: [30000, 80000], 6: [80000, 500000] };
const flags = [];
for (const item of Object.values(items)) {
  if (item.kind !== 'salvage') continue;
  const sell = sellPrice(stack(item.id));
  const slot = sell / (item.width * item.height);
  const [lo, hi] = bands[item.r];
  if (slot < lo || slot > hi) {
    flags.push({ name: item.name, r: item.r, slot: Math.round(slot), price: item.price, lo, hi, dir: slot < lo ? '偏低' : '偏高' });
  }
}
flags.sort((a, b) => a.slot - b.slot);
for (const f of flags) {
  console.log(R[f.r], f.dir, f.slot.toLocaleString().padStart(8), '/格 ', f.name.padEnd(12), '总价', f.price.toLocaleString());
}
console.log('偏离件数', flags.length, '/', Object.values(items).filter(i => i.kind === 'salvage').length);

/* ---- 分类 × 档位矩阵 ---- */
console.log('\n=== 收集品分类 × 档位（件数） ===');
const cats = ['life', 'ind', 'elec', 'med', 'mil', 'intel', 'collect', 'occult', 'odd'];
const matrix = {};
for (const item of Object.values(items)) {
  if (item.kind !== 'salvage' || !cats.includes(item.cat)) continue;
  (matrix[item.cat] ??= Array(6).fill(0))[item.r - 1]++;
}
console.log('类别'.padEnd(6), ['白', '绿', '蓝', '紫', '金', '红'].map(x => x.padStart(3)).join(''));
for (const cat of cats) console.log(catNames[cat].padEnd(6), (matrix[cat] || Array(6).fill(0)).map(n => String(n).padStart(3)).join(''));

/* ---- 装备与出击成本 ---- */
console.log('\n=== 装备售价与出击成本 ===');
for (const id of ['k9', 'p12', 'akm', 'ar56', 'vest', 'plate', 'helmetLight', 'helmetHeavy', 'rigLight', 'rigStandard', 'packLegacy', 'bandage', 'medkit', 'ammo_919_rip', 'ammo_556_m193']) {
  console.log(items[id].name.padEnd(16), items[id].price.toLocaleString().padStart(8), 'CR');
}
