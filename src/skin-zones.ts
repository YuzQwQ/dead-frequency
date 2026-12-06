/* 武器涂装分区。
   枪体被收敛成固定的六个可涂装区 + 一个「五金」兜底区：瞄具、导轨、扳机、
   拉机柄、枪口装置这类拆装件有精度要求，保持原厂深色金属，不参与涂装。
   分区优先取模型里显式写的 zone，其次按装配组继承，最后按部件名推导；
   名字里明确是五金的（sight / rail / trigger …）一律判为五金，避免同一类
   零件在不同枪上被判成不同区。 */
export type Zone='stock'|'body'|'grip'|'magazine'|'handguard'|'barrel'|'hardware';

export const zoneIds:readonly Zone[]=['stock','body','grip','magazine','handguard','barrel','hardware'];

export const zoneLabels:Record<Zone,string>={
  stock:'枪托', body:'枪身', grip:'握把', magazine:'弹匣',
  handguard:'护木', barrel:'枪管', hardware:'五金',
};

/* 会被涂装覆盖的区；五金不在其中。 */
export const paintedZones:readonly Zone[]=zoneIds.slice(0,6);

export const isZone=(value:unknown):value is Zone=>
  typeof value==='string' && (zoneIds as readonly string[]).includes(value);

/* 装配组名 → 分区。多数长枪已经按 *-assembly 分组，直接继承即可。 */
const groupZones:Record<string,Zone>={
  'stock-assembly':'stock',
  'receiver-assembly':'body','slide-assembly':'body','cocking-assembly':'body',
  'barrel-assembly':'barrel','front-assembly':'barrel',
  'handguard-assembly':'handguard','furniture-assembly':'handguard',
  'foregrip-assembly':'handguard','pump':'handguard',
  'grip-assembly':'grip','magazine-assembly':'magazine',
  'carry-handle':'hardware','rail-assembly':'hardware','sights':'hardware',
  'rear-sight-assembly':'hardware','front-sight-assembly':'hardware','trigger-group':'hardware',
};

export const groupZone=(name:string) => groupZones[name];

/* 名字即结论：这类零件无论挂在哪个组里都不上漆。 */
const hardwareName=/sight|rail|trigger|sling|flash|charging|cocking|selector/;

/* 没有装配组可继承时（p12、mp5 是平铺结构），靠名字认区。 */
const paintedNames:[Zone,RegExp][]=[
  ['handguard',/handguard|foregrip|fore-end|pump/],
  ['magazine',/magazine|mag-well/],
  ['stock',/stock|butt|comb|heel/],
  ['barrel',/^(barrel|muzzle|forward-tube|front-collar|front-shroud)/],
  ['grip',/^(grip|pistol-grip)(-|$)/],
  ['body',/^(receiver|upper-shell|upper-channel|dust-cover|top-cover|slide|bolt|frame)/],
];

/* 个别零件名字推导不出来，按枪逐条点名；等模型里写上显式 zone 后可以删掉。
   p12 与 mp5 是平铺结构（没有 *-assembly 组），细节件只能这样补。 */
const overrides:Record<string,Record<string,Zone>>={
  p12:{'lower-tube':'barrel','right-inset-face':'body','left-panel':'body','right-recess':'body'},
  mp5:{'side-recess':'body','side-stamping':'body','rear-cap':'body','fore-collar':'barrel'},
};

export function partZone(id:string|undefined,name:string,explicit?:unknown,inherited?:Zone):Zone {
  if (isZone(explicit)) return explicit;
  if (hardwareName.test(name)) return 'hardware';
  if (inherited) return inherited;
  for (const [zone,pattern] of paintedNames) if (pattern.test(name)) return zone;
  const named=id ? overrides[id]?.[name] : undefined;
  return named ?? 'hardware';
}
