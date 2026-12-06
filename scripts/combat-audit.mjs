import { readFileSync } from 'node:fs';
import { Group } from 'three';
import { AssetFactory } from '../src/assets.ts';
import { ammunition, ballisticArmor, humanHealth, regions } from '../src/ballistics-data.ts';
import { applyBallistic, damageFalloff, setAmmo } from '../src/ballistics.ts';
import { Collision, Navigator } from '../src/collision.ts';
import { enemyTypes, items, vendors, weapons } from '../src/data.ts';
import { director, directorKit, LegendSquad } from '../src/director.ts';
import { Enemies } from '../src/enemies.ts';
import { simulationStep } from '../src/game-time.ts';
import { characterKit, stack } from '../src/inventory.ts';
import { Player } from '../src/player.ts';
import { ThrowableWorld } from '../src/throwables/world.ts';
import { effectiveWeapon } from '../src/weapon-stats.ts';

const candidatePath = process.argv[2];
if (candidatePath) {
  const candidate = JSON.parse(readFileSync(candidatePath,'utf8'));
  const activeCalibers = new Set(Object.values(weapons).map(gun => gun.caliber));
  const required = Object.keys(ammunition).filter(id =>
    ammunition[id].caliber !== '12x70' && activeCalibers.has(ammunition[id].caliber));
  const overrides = Object.entries(candidate ?? {});
  if (required.some(id => !Object.hasOwn(candidate ?? {},id)) ||
      overrides.some(([id,damage]) => !Object.hasOwn(ammunition,id) || ammunition[id].caliber === '12x70' ||
        !Number.isInteger(damage) || damage <= 0)) {
    throw new Error('Expected damage for regular ammo used by current guns and no 12x70 overrides.');
  }
  for (const [id,damage] of overrides) ammunition[id].damage = damage;
  for (const gun of Object.values(weapons)) gun.damage = ammunition[gun.ammo].damage;
}

const zones = ['head','chest','abdomen','leftArm','rightArm','leftLeg','rightLeg'];
const baselineZone = {leftArm:'arm',rightArm:'arm',leftLeg:'leg',rightLeg:'leg'};
const guns = Object.fromEntries(Object.keys(weapons).map(id => [id, effectiveWeapon(id)]));
const offers = new Map(vendors.find(vendor => vendor.id === 'edgar').offers);
const rounds = Object.fromEntries(Object.entries(ammunition).map(([id, round]) => [id, {
  ...round, merchantUnitPrice: offers.has(id) ? items[id].price : null, merchantLot: offers.get(id) ?? null,
  weapons: Object.keys(guns).filter(gun => guns[gun].caliber === round.caliber),
}]));
const protection = [[null, 0], ...Object.keys(ballisticArmor).flatMap(id => [1, .5, .1].map(integrity => [id, integrity]))];
const matrix = [];
for (const [ammo, round] of Object.entries(rounds)) for (const weapon of round.weapons) {
  const gun = guns[weapon];
  for (const distance of [0, gun.range * .8]) for (const [armorId, integrity] of protection) for (const zone of zones) {
    const region = Object.hasOwn(regions, zone) ? zone : baselineZone[zone];
    const gear = armorId ? {[ballisticArmor[armorId].slot]: stack(armorId)} : {};
    const armor = armorId ? gear[ballisticArmor[armorId].slot] : undefined;
    if (armor) armor.integrity = ballisticArmor[armorId].max * integrity;
    const kit = {gear};
    const scale = damageFalloff(distance, gun.range, ammo);
    let hp = humanHealth, shots = 0, time = 0, firstShotDamage = 0, projectiles = 0, effectiveHealthDamage = 0;
    let firstProjectileDamage = 0, firstProtection = 0, firstPenetrated = false, firstArmorWear = 0;
    while (hp > 0 && shots < 200) {
      if (shots) time += shots % gun.capacity ? gun.interval :
        Math.max(gun.interval, gun.reload * (gun.singleLoad ? gun.capacity : 1));
      for (let pellet = 0; pellet < round.projectileCount && hp > 0; pellet++) {
        const result = applyBallistic(ammo, region, hp, kit, scale);
        if (!projectiles) {
          firstProjectileDamage = result.healthDamage;
          firstProtection = result.protection;
          firstPenetrated = result.penetrated;
          firstArmorWear = result.durabilityLoss;
        }
        projectiles++;
        hp -= result.healthDamage;
        effectiveHealthDamage += result.healthDamage;
        if (!shots) firstShotDamage += result.healthDamage;
      }
      shots++;
    }
    matrix.push({ammo, weapon, distance, armor: armorId, integrity, zone, firstProjectileDamage, firstShotDamage, firstProtection,
      firstPenetrated, firstArmorWear, finalArmor: armor?.integrity ?? null, effectiveHealthDamage,
      shots: hp <= 0 ? shots : null, projectiles, ttk: hp <= 0 ? time : null,
      killCost: hp <= 0 && round.merchantUnitPrice !== null ? shots * round.merchantUnitPrice : null});
  }
}

function measureAI() {
  const assets = new AssetFactory();
  const collision = new Collision([]);
  const nav = new Navigator(collision);
  const scenarios = [
    ['scav','scav','k9','ammo_919_rip',1],
    ['equippedScav','scav','mp5','ammo_919_rip',1],
    ['salvager','salvager','ar56','ammo_556_m855',1],
    ['guard','scav','g36c','ammo_556_m856a1',1,'rifle'],
    ['boss','scav','scar','ammo_556_m855a1',1,'leader'],
    ['twoScavs','scav','k9','ammo_919_rip',2],
    ['guardAndBoss','scav','scar','ammo_556_m855a1',2,'leader'],
    ['scavSKS','scav','sks','ammo_76239_hp',1],
    ['equippedScavAR56','scav','ar56','ammo_556_m193',1],
    ['salvagerAR56','salvager','ar56','ammo_556_m193',1],
    ['eliteSalvagerSCAR','salvager','scar','ammo_556_m193',1],
    ['directorRifle','scav','akm','ammo_76239_ps',1,'rifle'],
    ['directorShotgun','scav','p12','ammo_1270_flechette',1,'shotgun'],
    ['directorLeader','scav','akm','ammo_76239_ps',1,'leader'],
    ['twoScavsSKS','scav','sks','ammo_76239_hp',2],
    ['directorCompany','scav','akm','ammo_76239_ps',4,'leader'],
    ['scavSKSClose','scav','sks','ammo_76239_hp',1,undefined,5],
    ['scavSKSFar','scav','sks','ammo_76239_hp',1,undefined,24],
    ['scavSKSAcrossX','scav','sks','ammo_76239_hp',1,undefined,12,true],
    ['equippedScavAR56Close','scav','ar56','ammo_556_m193',1,undefined,5],
    ['salvagerAR56Far','salvager','ar56','ammo_556_m193',1,undefined,24],
  ];
  const company = [
    {role:'leader',weapon:'akm',ammo:'ammo_76239_ps'},
    {role:'rifle',weapon:'akm',ammo:'ammo_76239_ps'},
    {role:'shotgun',weapon:'p12',ammo:'ammo_1270_flechette'},
    {role:'smg',weapon:'uzi',ammo:'ammo_919_ap63'},
  ];
  const originalRandom = Math.random;
  const results = [];
  try {
    for (const [scenario,kind,weapon,ammo,count,role,distance=12,acrossX=false] of scenarios) for (const armor of [null,'vest']) {
      const runs = [];
      for (let seed = 1; seed <= 32; seed++) {
        let state = Math.imul(seed, 0x9e3779b1) >>> 0;
        Math.random = () => (state = (Math.imul(state,1664525)+1013904223) >>> 0) / 2**32;
        const kit = characterKit('audit-player');
        if (armor) kit.gear.armor = stack(armor);
        const player = new Player(acrossX?{x:distance,z:0,heading:-Math.PI/2}:{x:0,z:-distance,heading:0},kit);
        const dynamic = new Group();
        const sites = Array.from({length:count}, (_,index) => {
          const x = (index-(count-1)/2)*6;
          return {kind,x,z:-distance+Math.sqrt(distance**2-x**2),
            heading:acrossX?-Math.PI/2:Math.asin(x/distance)};
        });
        let first, time, shots = 0, hits = 0;
        const landedShots = new Set();
        const fired = new Map();
        const enemies = new Enemies({assets,dynamic,tracer(){},bulletHole(){}},collision,nav,
          {play(){},gun(weapon,unit){
            shots++;
            if (!fired.has(unit)) fired.set(unit,{weapon,times:[]});
            fired.get(unit).times.push(time);
          }},()=>undefined,(damage,_label,region,result)=>{
            const before = player.hp;
            player.hurt(damage,region,Boolean(result));
            if (player.hp < before) {hits++;landedShots.add(shots);first ??= time;}
          },()=>{},sites);
        const squad = new LegendSquad('audit','audit',{x:0,z:0,w:80,d:80},45);
        let acquired;
        const acquire = enemies.acquire.bind(enemies);
        enemies.acquire = (unit,target) => {
          const detected = acquire(unit,target);
          if (detected && !detected.unit) acquired ??= time;
          return detected;
        };
        try {
          enemies.units.forEach((unit,index)=>{
            Object.assign(unit,sites[index]);
            const loadout = scenario === 'directorCompany' ? company[index] :
              scenario === 'guardAndBoss' && index === 0 ? {role:'rifle',weapon:'g36c',ammo:'ammo_556_m856a1'} :
                {role,weapon,ammo};
            const {weapon:selected,ammo:shell,role:actual} = loadout;
            if (scenario.startsWith('director')) unit.kit=directorKit(actual,'audit-'+index,()=>0);
            const gun = unit.kit.gear.primary?.id===selected?unit.kit.gear.primary:(unit.kit.gear.primary=stack(selected));
            setAmmo(gun,[{id:shell,count:guns[selected].capacity}]);
            if (actual) {
              const id = 'audit-'+index;
              unit.legend = {id,index,role:actual,squad};
              squad.memberIds.add(id);
              if (actual === 'leader') squad.leaderId = id;
              unit.hp = director.profiles[actual === 'leader' ? 'leader' : 'guard'].hp;
            }
          });
          for (let frame = 1; frame <= 1800; frame++) {
            time = frame * simulationStep;
            enemies.update(simulationStep,time,player);
            if (player.hp <= 0) break;
          }
          runs.push({seed,shots,hits,landedShots:landedShots.size,fireTimes:[...fired.values()],firstHit:first ?? null,acquired:acquired ?? null,
            survival: player.hp <= 0 ? time-acquired : null, ttk: player.hp <= 0 ? time-first : null});
        } finally { enemies.dispose(); }
      }
      results.push({scenario,weapon,ammo,count,armor,distance,axis:acrossX?'x':'z',
        ...(scenario === 'directorCompany' ? {loadouts:company} : {}),runs});
    }
  } finally { Math.random = originalRandom; assets.dispose(); }
  return results;
}

function measureThrowables() {
  const wall = {x:2,y:0,z:0,w:.15,d:8,h:2.7,surface:'concrete'};
  const results = {};
  for (const id of ['throwable_frag','throwable_fire']) {
    const targets = [[0,1],[0,3],[3,0]].map(([x,z],index)=>({
      player:new Player({x,z,heading:0},characterKit('audit-throwable-'+index)),hits:[],
    }));
    let time=0;
    const world = new ThrowableWorld(new Group(),new Collision([wall]),()=>new Group(),()=>targets.map(target=>{
      const {player,hits}=target;
      return {x:player.x,z:player.z,y:player.feet,eyeY:player.eyeY,yaw:player.yaw,pitch:player.pitch,
        hurt(amount,_label,_origin,type){
          if(player.hp>0) hits.push({time,type,damage:player.hurt(amount)});
        },
        flash(){},
      };
    }),()=>{});
    try {
      world.launch(id,true,0,.10,0,0,-Math.PI/2+.13);
      for (let step=1;step<=600;step++) {
        time=step*simulationStep;
        world.update(simulationStep,{x:0,y:1.64,z:0});
      }
      results[id]=targets.map(({player,hits})=>({x:player.x,z:player.z,hp:player.hp,hits}));
    } finally {world.dispose();}
  }
  return results;
}

console.log(JSON.stringify({
  enemyTypes,directorProfiles:director.profiles,regions,rounds,guns,armor:ballisticArmor,matrix,ai:measureAI(),
  throwables:measureThrowables(),
}));
