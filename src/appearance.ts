export const appearanceOptions={
  hair:['平头','短寸','后梳短发','偏分短发','短平头','高发际线','光头','灰色短发','凌乱短发'],
  brows:['平眉','微压眉','锐角眉','柔和眉','宽平眉','挑眉','短平眉','灰色斜眉'],
  eyeStyle:['卡通眼（带高光）','极简眼（纯色）'],
  eyes:['标准方眼','微压眼','锐压眼','圆角大眼','饱满眼','小方眼','宽距大眼','平短眼'],
  beard:['无胡须','小胡子','山羊胡','下巴短胡'],
  mouth:['平直','微抿','下弯','微笑','弯线','短直线','宽平线','下压嘴角'],
  head:['标准型','硬朗型','清瘦型'],
  skin:['浅肤色','暖浅肤色','自然肤色','小麦肤色','棕肤色','深肤色'],
  hairColor:['黑色','深棕色','棕色','浅棕色','金棕色','灰白色'],
  upper:['灰绿色制服','深灰工作夹克'],
  lower:['战术长裤','普通工装裤'],
  gloves:['战术手套','裸手'],
  boots:['战术靴','工作靴'],
} as const;

export type AppearancePart=keyof typeof appearanceOptions;
export type Appearance=Record<AppearancePart,number>;
export const appearanceParts=Object.keys(appearanceOptions) as AppearancePart[];
export const appearanceLabels:Record<AppearancePart,string>={hair:'发型',brows:'眉毛',eyeStyle:'眼睛样式',eyes:'眼型',beard:'胡须',mouth:'嘴巴',
  head:'脸型',skin:'肤色',hairColor:'发色',upper:'上衣',lower:'裤装',gloves:'手套',boots:'鞋靴'};
export const defaultAppearance:Readonly<Appearance>={hair:3,brows:0,eyeStyle:0,eyes:0,beard:0,mouth:0,head:0,skin:2,hairColor:1,upper:0,lower:0,gloves:0,boots:0};
export const faceParts=['hair','brows','eyes','eyeStyle','beard','mouth','skin','hairColor','head'] as const;
export const skinColors=[0xd4b295,0xc49c78,0xb58c69,0xa47b55,0x805b40,0x624632] as const;
export const hairColors=[0x282725,0x44372b,0x69513b,0x93754f,0xb49a69,0x999a93] as const;
export const facePresets=[
  {id:'standard',label:'标准',brows:0,eyes:0,mouth:0,beard:0},
  {id:'stern',label:'冷峻',brows:1,eyes:2,mouth:1,beard:0},
  {id:'young',label:'年轻',brows:3,eyes:4,mouth:4,beard:0},
  {id:'weathered',label:'沧桑',brows:7,eyes:7,mouth:7,beard:3},
  {id:'friendly',label:'温和',brows:3,eyes:3,mouth:3,beard:0},
  {id:'rough',label:'粗犷',brows:4,eyes:2,mouth:6,beard:2},
  {id:'serious',label:'认真',brows:2,eyes:1,mouth:0,beard:0},
] as const;

export function matchingFacePreset({brows,eyes,mouth,beard}:Appearance) {
  return facePresets.find(preset=>preset.brows===brows&&preset.eyes===eyes&&preset.mouth===mouth&&preset.beard===beard);
}

export function readAppearance(value:unknown):Appearance {
  const appearance={...defaultAppearance};
  if (!value || typeof value!=='object') return appearance;
  const source=value as Partial<Record<AppearancePart,unknown>>;
  for (const part of appearanceParts) {
    const option=source[part];
    if (typeof option==='number' && Number.isInteger(option) && option>=0 && option<appearanceOptions[part].length)
      appearance[part]=option;
  }
  if (source.hairColor===undefined && source.hair===7) appearance.hairColor=5;
  return appearance;
}

export function randomAppearance(random=Math.random):Appearance {
  const look={...defaultAppearance};
  for (const part of faceParts) {
    if (part==='eyeStyle') continue;
    look[part]=Math.floor(random()*appearanceOptions[part].length);
  }
  return look;
}

export function npcAppearance(role:'scav'|'salvager',random=Math.random):Appearance {
  const choose=<T>(pool:readonly T[])=>pool[Math.floor(random()*pool.length)]!;
  const scav=role==='scav';
  const preset=facePresets[choose(scav?[3,4,5]:[0,6,2,4])];
  return {...defaultAppearance,brows:preset.brows,eyes:preset.eyes,mouth:preset.mouth,beard:preset.beard,
    hair:choose(scav?[1,5,6,8]:[0,1,2,3]),hairColor:choose(scav?[0,1,2,3,5]:[0,1,2,3]),
    skin:choose([0,1,2,3,4,5]),upper:scav?1:choose([0,0,0,1]),
    lower:scav?choose([0,1,1]):choose([0,0,1]),gloves:scav?choose([0,1]):0,boots:scav?1:0};
}

export const appearanceKey=(look:Appearance)=>appearanceParts.map(part=>look[part]).join(':');
