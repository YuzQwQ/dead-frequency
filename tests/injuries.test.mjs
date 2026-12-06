import assert from 'node:assert/strict';
import test from 'node:test';
import { ammunition } from '../src/ballistics-data.ts';
import { injuryChanceAfterArmor, resolveBallistic } from '../src/ballistics.ts';
import { Injuries } from '../src/injuries.ts';
import { injuryKinds, injuryMedicines } from '../src/injury-data.ts';
import { items, vendors } from '../src/data.ts';
import { characterKit, insert, stack } from '../src/inventory.ts';
import { Player } from '../src/player.ts';
import { decode, newProfile } from '../src/save.ts';
import { healthMedicines, recoveryDose } from '../src/health-medicine.ts';

const draw=(...values)=>()=>{
  assert.ok(values.length,'损伤判定次数超出预期');
  return values.shift();
};

test('阻挡与部分伤害按比例结算致残率',()=>{
  const id='ammo_919_rip',armor=stack('vest');
  const blocked=resolveBallistic(id,'chest',100,armor);
  assert.ok(blocked.healthDamage>0);
  const injuries=new Injuries();
  assert.equal(injuries.hit(blocked,draw()),undefined);
  assert.equal(injuryChanceAfterArmor(.24,40,20,false),.12);
  assert.equal(injuryChanceAfterArmor(.24,40,0,false),0);
  assert.equal(resolveBallistic(id,'rightArm',100,armor).injuryChance,ammunition[id].injuryChance);
  assert.equal(resolveBallistic('ammo_76239_bp','chest',100,armor).injuryChance,.08);
});

test('根据部位抽取单一损伤，重复状态跳过，三类状态可并存',()=>{
  const hit=region=>resolveBallistic('ammo_919_rip',region,100);
  const injuries=new Injuries();
  assert.equal(injuries.hit(hit('head'),draw(.24)),undefined);
  assert.equal(injuries.hit(hit('chest'),draw(0,.69)),'bleeding');
  assert.equal(injuries.hit(hit('leftArm'),draw(0,.53)),undefined);
  assert.equal(injuries.hit(hit('rightLeg'),draw(0,.92)),'fracture');
  assert.equal(injuries.hit(hit('abdomen'),draw(0,.88)),'severe');
  assert.deepEqual(injuries.readings().map(row=>row.kind),injuryKinds);
  assert.equal(injuries.update(5),4);
});

test('镇痛时保留损伤和重伤生命上限，结束后恢复惩罚',()=>{
  const injuries=new Injuries();
  for (const kind of injuryKinds) injuries.add(kind);
  assert.equal(injuries.treat('med_painkillers'),true);
  assert.equal(injuries.fractured,false);
  assert.equal(injuries.impaired,true);
  assert.equal(injuries.treat('med_combat_analgesic'),true);
  assert.equal(injuries.fractured,false);
  assert.equal(injuries.impaired,false);
  assert.equal(injuries.healthFactor,.8);
  injuries.update(119);
  assert.equal(injuries.readings().find(row=>row.kind==='severe').suppressedFor,1);
  injuries.update(1);
  assert.equal(injuries.fractured,true);
  assert.equal(injuries.impaired,true);
  assert.equal(injuries.treat('med_trauma_kit'),true);
  assert.equal(injuries.healthFactor,1);
  assert.equal(injuries.update(1),0);
  assert.deepEqual(injuries.readings(),[{kind:'fracture',suppressedFor:0}]);
});

test('镇痛期间新增的损伤也受抑制，药品次数可跨存档保留',()=>{
  const injuries=new Injuries();
  assert.equal(injuries.treat('med_combat_analgesic'),true);
  injuries.update(20);
  injuries.add('severe');
  assert.deepEqual(injuries.readings(),[{kind:'severe',suppressedFor:100}]);
  assert.equal(injuries.impaired,false);
  const profile=newProfile(),medicine=stack('med_polymer_splint');
  medicine.integrity=2;
  insert(profile.stash,medicine);
  const restored=decode(JSON.parse(JSON.stringify(profile))).stash.find(entry=>entry.key===medicine.key);
  assert.equal(restored.integrity,2);
  assert.equal(restored.maxDurability,3);
});

test('新药达到设定次数且均在医生货架有供应',()=>{
  const doctor=vendors.find(vendor=>vendor.id==='lin');
  for (const [id,medicine] of Object.entries(injuryMedicines)) {
    const entry=stack(id);
    assert.equal(entry.integrity,medicine.uses);
    assert.equal(entry.maxDurability,medicine.uses);
    assert.equal(items[id].maxStack,1);
    assert.ok(doctor.offers.some(([offer])=>offer===id));
  }
});

test('玩家骨折限制移动和跳跃，重伤延迟开镜并限制恢复',()=>{
  const player=()=>new Player({x:0,z:0,heading:0},characterKit('test'));
  const baseline=player(),hurt=player(),sprinting=player();
  hurt.injuries.add('fracture');
  const ground={blocked:()=>false,floor:()=>0},dt=1/240;
  const controls=(keys=[],jump=false)=>({aim:false,down:new Set(keys),pop:()=>{
    const pressed=jump;jump=false;return pressed;
  }});
  const walk=controls(['KeyW']),run=controls(['KeyW','ShiftLeft']);
  for (let frame=0;frame<240;frame++) {
    baseline.update(dt,walk,ground);
    hurt.update(dt,run,ground);
    sprinting.update(dt,run,ground);
  }
  assert.ok(Math.abs(hurt.speed/baseline.speed-.75)<.001);
  assert.equal(hurt.sprint,0);
  assert.ok(sprinting.sprint>.9);
  let normalHeight=0,reducedHeight=0;
  const jump=controls([],true),injuredJump=controls([],true);
  for (let frame=0;frame<240;frame++) {
    baseline.update(dt,jump,ground);
    hurt.update(dt,injuredJump,ground);
    normalHeight=Math.max(normalHeight,baseline.feet);
    reducedHeight=Math.max(reducedHeight,hurt.feet);
  }
  assert.ok(Math.abs(reducedHeight/normalHeight-.5)<.01);
  hurt.injuries.add('severe');
  baseline.stamina=hurt.stamina=20;
  const timing={aimRaiseTime:.2,aimSettleTime:.1,aimMovement:1};
  baseline.update(.2,controls(),ground,true,true,timing);
  hurt.update(.2,controls(),ground,true,true,timing);
  assert.equal(baseline.ads,1);
  assert.ok(hurt.ads<1);
  hurt.update(.06,controls(),ground,true,true,timing);
  assert.ok(Math.abs(1-hurt.ads)<.00001);
  assert.ok(Math.abs(hurt.stamina-20-17*.7*.26)<.00001);
});

test('医疗包仅按有效回血量消耗容量，旧医疗包以满容量迁移',()=>{
  const basic=healthMedicines.medkit;
  assert.deepEqual(recoveryDose(basic,60,4,1),{spent:4,healed:4});
  assert.deepEqual(recoveryDose(basic,3,20,1),{spent:3,healed:3});
  assert.deepEqual(recoveryDose(basic,60,6,1.2),{spent:5,healed:6});
  const old=newProfile(),kit=stack('medkit');
  old.version=24;
  delete kit.integrity;
  delete kit.maxDurability;
  assert.equal(insert(old.stash,kit),1);
  const restored=decode(JSON.parse(JSON.stringify(old)));
  const entry=restored.stash.find(item=>item.key===kit.key);
  assert.equal(entry.integrity,60);
  entry.integrity=13.2;
  assert.equal(decode(JSON.parse(JSON.stringify(restored))).stash.find(item=>item.key===kit.key).integrity,13.2);
});
