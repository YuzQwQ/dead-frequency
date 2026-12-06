export const calibers={
  '545x39':{name:'5.45×39mm',weight:.012,stack:30},
  '556x45':{name:'5.56×45mm',weight:.013,stack:30}, '762x39':{name:'7.62×39mm',weight:.016,stack:30},
  '762x51':{name:'7.62×51mm',weight:.024,stack:20},
  '762x54r':{name:'7.62×54mm R',weight:.025,stack:20},
  '9x19':{name:'9×19mm',weight:.012,stack:30}, '12x70':{name:'12×70mm',weight:.05,stack:12},
} as const;
export type CaliberId=keyof typeof calibers;

const round=(caliber:CaliberId,model:string,short:string,tier:1|2|3|4|5,damage:number,penetration:number,
  projectileCount:number,price:number,injuryChance:number,description:string)=>({caliber,model,short,tier,damage,penetration,
    projectileCount,price,injuryChance,description,name:calibers[caliber].name+' '+model});

export const ammunition={
  ammo_54539_prs:round('545x39','PRS','PRS',1,26,15,1,95,.10,'旧训练库存，封锁区外围的常见补给。'),
  ammo_54539_t:round('545x39','T','T',2,25,22,1,135,.12,'巡逻队留在站区的常备批次。'),
  ammo_54539_ps:round('545x39','PS','PS',3,24,30,1,205,.12,'封锁时期的安保配给。'),
  ammo_54539_bt:round('545x39','BT','BT',4,23,38,1,315,.18,'从封存补给箱中流出的稀见批次。'),
  ammo_54539_bs:round('545x39','BS','BS',5,22,45,1,480,.08,'极少流入交易渠道的专项储备。'),
  ammo_556_m193:round('556x45','M193','M193',1,37,16,1,100,.10,'站区旧库存中常见的制式批次。'),
  ammo_556_m855:round('556x45','M855','M855',2,35,24,1,145,.12,'安保采购批次，军火商仍有供货。'),
  ammo_556_m856a1:round('556x45','M856A1','M856A1',3,33,33,1,225,.18,'通信设施安保仓储中偶有库存。'),
  ammo_556_m855a1:round('556x45','M855A1','M855A1',4,31,43,1,350,.08,'封锁区后期的少量专项配给。'),
  ammo_556_m995:round('556x45','M995','M995',5,28,55,1,520,.08,'保留原批号的稀少应急储备。'),
  ammo_76239_hp:round('762x39','HP','HP',1,47,18,1,120,.18,'地方渠道流通的旧批次。'),
  ammo_76239_t45m:round('762x39','T-45M','T-45M',2,44,27,1,175,.10,'曾配给外围巡逻单位。'),
  ammo_76239_ps:round('762x39','PS','PS',3,41,37,1,265,.12,'集中存放于封锁区安保仓库。'),
  ammo_76239_bp:round('762x39','BP','BP',4,38,47,1,405,.08,'晚期补给货单中的小批量库存。'),
  ammo_76239_mai_ap:round('762x39','MAI AP','MAI',5,35,58,1,590,.08,'少见的专项储备，封存箱标签仍有记录。'),
  ammo_76251_t2:round('762x51','基础弹','基础',2,48,28,1,260,.16,'重型步枪的基础补给，适合对付轻装目标。'),
  ammo_76251_t3:round('762x51','常规弹','常规',3,45,36,1,390,.14,'战斗步枪的标准配给，可正面应对三级护甲。'),
  ammo_76251_t4:round('762x51','高级弹','高级',4,42,39,1,610,.11,'限量配给，四级护甲出现损耗后更容易被穿透。'),
  ammo_76251_t5:round('762x51','顶级弹','顶级',5,40,46,1,980,.09,'严格限购的专项储备，可穿透完好的四级护甲。'),
  ammo_76254_t2:round('762x54r','巡猎弹','巡猎',2,66,26,1,340,.16,'狙击步枪的基础补给，侧重单发伤害。'),
  ammo_76254_t3:round('762x54r','精射弹','精射',3,62,34,1,490,.14,'兼顾肉伤与穿透的常规精确射击配给。'),
  ammo_76254_t4:round('762x54r','穿甲弹','穿甲',4,57,40,1,740,.11,'面向高等级护甲的限量配给。'),
  ammo_76254_t5:round('762x54r','特种弹','特种',5,53,47,1,1180,.09,'高穿透专项储备，每轮仅少量供应。'),
  ammo_919_rip:round('9x19','RIP','RIP',1,31,8,1,60,.24,'民间回收渠道常见的存货。'),
  ammo_919_pst:round('9x19','Pst','Pst',2,29,16,1,95,.10,'当地安保部门的常备型号。'),
  ammo_919_ap63:round('9x19','AP 6.3','AP6.3',3,27,23,1,145,.12,'封锁时期入库的补充批次。'),
  ammo_919_7n39:round('9x19','7N39','7N39',4,25,32,1,215,.08,'封锁区货单以 9×19mm 登记的专项配给。'),
  ammo_919_pbp:round('9x19','PBP','PBP',5,23,39,1,335,.08,'仍带有安保库批号的限量存货。'),
  ammo_1270_00buck:round('12x70','00 Buckshot','00 Buck',1,18,8,8,160,.10,'后勤和民用渠道流通的库存。'),
  ammo_1270_flechette:round('12x70','Flechette','Flech.',2,14,19,8,220,.08,'少量安保试用批次留存在站区。'),
  ammo_1270_ftx:round('12x70','FTX Slug','FTX',3,85,28,1,290,.24,'地方采购清单中的独头弹型号。'),
} as const;
export type AmmoId=keyof typeof ammunition;
export const isAmmo=(id:string):id is AmmoId=>Object.hasOwn(ammunition,id);
export const caliberMatches=(base:AmmoId,id:string):id is AmmoId=>
  isAmmo(id)&&ammunition[id].caliber===ammunition[base].caliber;

export const defaultAmmo={
  '545x39':'ammo_54539_prs',
  '556x45':'ammo_556_m193','762x39':'ammo_76239_hp','762x51':'ammo_76251_t2','762x54r':'ammo_76254_t2',
  '9x19':'ammo_919_rip','12x70':'ammo_1270_00buck',
} as const satisfies Record<CaliberId,AmmoId>;

const legacyAmmo:Record<string,AmmoId>={
  '556':'ammo_556_m193','556_ii':'ammo_556_m855','556_iii':'ammo_556_m856a1','556_iv':'ammo_556_m855a1','556_v':'ammo_556_m995',
  '762x39sp':'ammo_76239_hp',
  '9mm':'ammo_919_rip','9mm_ii':'ammo_919_pst','9mm_iii':'ammo_919_ap63','9mm_iv':'ammo_919_7n39','9mm_v':'ammo_919_pbp',
  '12g':'ammo_1270_00buck','12g_reinforced':'ammo_1270_flechette','12g_slug':'ammo_1270_ftx',
};
export const normalizeAmmoId=(id:string)=>Object.hasOwn(legacyAmmo,id)?legacyAmmo[id]:id;

export const humanHealth=100;
export const regions={head:2.5,chest:1,abdomen:.9,leftArm:.65,rightArm:.65,leftLeg:.75,rightLeg:.75} as const;
export type HitRegion=keyof typeof regions;
export const regionLabels:Record<HitRegion,string>={
  head:'头部',chest:'胸部',abdomen:'腹部',leftArm:'左臂',rightArm:'右臂',leftLeg:'左腿',rightLeg:'右腿',
};
export const armorMaterials={
  aramid:{name:'芳纶',blunt:1.25,wear:.75,repair:.035},
  polyethylene:{name:'聚乙烯',blunt:.90,wear:.90,repair:.05},
  ceramic:{name:'陶瓷',blunt:.55,wear:1.35,repair:.09},
  steel:{name:'装甲钢',blunt:.75,wear:.70,repair:.015},
} as const;

type MaterialId=keyof typeof armorMaterials;
type ArmorLevel=1|2|3|4|5|6;
const item=(name:string,short:string,level:ArmorLevel,rarity:ArmorLevel,material:MaterialId,max:number,weight:number,baseSellPrice:number,description:string)=>
  ({name,short,level,rarity,material,max,weight,baseSellPrice,description,retailPrice:Math.ceil(baseSellPrice/54)*100});
type ProtectionItem=ReturnType<typeof item>;
const body=(def:ProtectionItem,full:boolean,movement=0,ergonomics=0,height=3)=>
  ({...def,coverage:(full?['chest','abdomen']:['chest']) as readonly HitRegion[],movement,ergonomics,slot:'armor' as const,
    size:[3,height] as const,hearing:0,headsetCompatible:true});
const helmet=(def:ProtectionItem,hearing=0,ergonomics=0,headsetCompatible=true)=>
  ({...def,coverage:['head'] as readonly HitRegion[],movement:0,ergonomics,slot:'helmet' as const,size:[2,2] as const,hearing,headsetCompatible});

export const ballisticArmor={
  armor_civilian:body(item('民用防护背心','民用甲',1,1,'aramid',25,2.8,2700,'民间安保单位使用的简易防护背心，轻便易得，长期使用后可靠性有限。'),false),
  armor_legacy_patrol:body(item('老式巡逻背心','巡逻甲',1,1,'steel',40,6.2,4050,'早期巡逻部队留下的钢制背心。结构虽已过时，仍常见于二手装备市场。'),true,.03,.02),
  armor_light_aramid:body(item('轻型芳纶背心','轻芳纶',2,2,'aramid',40,3.5,7200,'常见于巡逻员和运输人员的轻量芳纶背心。'),false),
  vest:body(item('旧芳纶背心','芳纶',2,2,'aramid',60,7.5,8370,'地方守备部队曾大量配发的芳纶背心，在拾荒者之间几经转手。'),true,.04,.03),
  armor_light_tactical:body(item('轻型战术背心','轻战术',3,3,'polyethylene',55,4.8,15300,'为长时间保持机动性的行动人员配发的轻量战术背心。'),false,.01),
  armor_steel_plate:body(item('钢板防护背心','钢板甲',3,3,'steel',80,10.5,13500,'使用传统重型钢板，维护成本较低，常见于长期在封锁区活动的人员。'),true,.06,.05),
  plate:body(item('陶瓷插板背心','插板',4,4,'ceramic',75,11.8,22950,'灾害发生前正规行动单位的防护背心，能有效缓和钝击，维修成本偏高。'),true,.04,.03),
  armor_heavy_assault:body(item('重型突击护甲','突击甲',4,4,'steel',95,15.2,30600,'高强度行动使用的厚重护甲，防护集中于胸部和腹部。'),true,.09,.08,4),
  helmet_soft:helmet(item('软质防护帽','软护帽',1,1,'aramid',15,.65,1800,'临时作业人员和拾荒者常用的加厚织物防护帽。')),
  helmet_legacy_steel:helmet(item('老式钢盔','老钢盔',1,1,'steel',30,1.8,2700,'旧军械库存留下的圆形钢盔，结构简单，维护方便。'),.05,.01),
  helmetLight:helmet(item('轻型防护盔','轻盔',2,2,'aramid',30,1.25,5130,'适合日常巡逻的轻型芳纶防护盔，兼顾舒适性与基础防护。')),
  helmet_patrol:helmet(item('巡逻防护盔','巡逻盔',2,2,'steel',45,2.1,5940,'地方巡逻部队配发的低边钢盔，结构坚固，适合常规值守。'),.08,.02),
  helmet_highcut:helmet(item('高切战术盔','高切盔',3,3,'polyethylene',40,1.45,12600,'高切战术盔，盔体紧凑，为通信和辅助装备预留了侧面空间。')),
  helmetHeavy:helmet(item('重型防护盔','重盔',3,3,'steel',60,2.6,10530,'用于高风险行动的重型钢盔，侧面覆盖较深。'),.15,.03,false),
  helmet_composite:helmet(item('复合战术盔','复合盔',4,4,'polyethylene',55,1.85,21600,'专业行动单位使用的新式复合防护头盔，封锁区内存量很少。')),
  helmet_heavy_assault:helmet(item('重型突击盔','突击盔',4,4,'steel',80,3.9,18900,'专为高强度行动配备的重型头盔，盔壳厚实，佩戴负担显著。'),.25,.05,false),
} as const;
export type BallisticArmorId=keyof typeof ballisticArmor;
export const armorIds=Object.keys(ballisticArmor) as BallisticArmorId[];
export const armorDefinition=(id:string|undefined)=>
  id&&Object.hasOwn(ballisticArmor,id)?ballisticArmor[id as BallisticArmorId]:undefined;

export const legacyArmor={
  vestLight:['armor_civilian',35],vestPatrol:['armor_light_tactical',55],vestStandard:['armor_steel_plate',70],
  vestHeavy:['armor_heavy_assault',85],vestSpecial:['armor_heavy_assault',100],
  helmetReinforced:['helmet_highcut',40],helmetTactical:['helmet_composite',50],
  helmetAdvanced:['helmet_composite',60],helmetSpecial:['helmet_heavy_assault',75],
} as const satisfies Record<string,readonly [BallisticArmorId,number]>;
export function legacyArmorEntry(id:string) {
  return Object.hasOwn(legacyArmor,id)?legacyArmor[id as keyof typeof legacyArmor]:undefined;
}

export const combatRules={bluntRatio:.08,tierScale:10,wearSpan:10,wearBase:.035,wearPerPenetration:.009,
  wearOnPenetration:false};
