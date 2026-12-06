import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Box3, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AssetFactory, registerGunGlb } from '../src/assets.ts';
import { addAmmo, fireAmmo } from '../src/ballistics.ts';
import { lootTables, vendors, weapons } from '../src/data.ts';
import { compatible, stack } from '../src/inventory.ts';
import { akPlatformGlbFit as fit, rifle545Mounts } from '../src/models/rifle-545.ts';
import { acceptsMod, attachmentIds, weaponSlots } from '../src/weapon-stats.ts';
import { writeGlb } from '../tools/model-studio/cli/output.mjs';

const loader=new GLTFLoader(),assets=new AssetFactory();
const sampleDirectory=process.argv[2];
function bounds(node) {
  node.updateWorldMatrix(true,true);
  return new Box3().setFromObject(node);
}
const origin=new Vector3(...fit.position);
const toGame=point=>point.multiplyScalar(fit.scale).add(origin);
const close=(a,b,epsilon=.0001)=>assert.ok(Math.abs(a-b)<=epsilon,`${a} differs from ${b}`);
const part=(root,name)=>{
  const node=root.getObjectByName(name);
  assert.ok(node,`Missing node ${name}`);
  return node;
};
for (const [name,mounts] of Object.entries(rifle545Mounts)) {
  const modelWith=attachments=>assets.gun(name,false,{...stack(name),attachments});
  const countChoices=(slot,check)=>{
    const choices=attachmentIds.filter(id=>acceptsMod(name,slot,id));
    for (const id of choices) check(id,modelWith({[slot]:stack(id)}));
    return choices.length;
  };
  assert.ok(vendors.find(vendor=>vendor.id==='edgar').offers.some(([id])=>id===name));
  assert.ok(lootTables.weapon.pool.some(([id,weight])=>id===name&&weight>0));
  const weapon=weapons[name],gun=stack(name);
  assert.ok(compatible('primary',gun));
  assert.equal(weapon.caliber,'545x39');
  assert.equal(gun.rounds,weapon.capacity);
  assert.equal(fireAmmo(gun,weapon.ammo),'ammo_54539_prs');
  addAmmo(gun,weapon.ammo,'ammo_54539_bt',1);
  assert.equal(fireAmmo(gun,weapon.ammo),'ammo_54539_bt');

  const file=await readFile(new URL(`../src/models/glb/${name}.glb`,import.meta.url));
  const {scene}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
  scene.updateMatrixWorld(true);
  const [opticY,opticZ,riser]=mounts.optic;
  const cover=part(scene,riser?'dust-cover':'rail-assembly');
  const coverTop=riser
    ? new Raycaster(new Vector3(0,1,(opticZ-origin.z)/fit.scale),new Vector3(0,-1,0)).intersectObject(cover,true)[0]?.point.y
    : bounds(cover).max.y;
  assert.ok(Number.isFinite(coverTop),`${name}: no support below the optic mount`);
  const seatY=toGame(new Vector3(0,coverTop,0)).y;
  close(opticY-riser,seatY);
  const muzzleBounds=bounds(part(scene,'muzzle'));
  const muzzle=muzzleBounds.getCenter(new Vector3());
  muzzle.z=Math.min(...mounts.muzzle.parts.map(id=>bounds(part(scene,id)).min.z));
  const exit=toGame(muzzle);
  registerGunGlb(name,{scene,fit,mounts});
  const base=modelWith({});
  assert.ok(base.flash.position.distanceTo(exit)<.0001);
  assert.ok(!weaponSlots(name).includes('magazine'));
  assert.ok(!acceptsMod(name,'magazine','magazine_test_02'));
  assert.ok(!acceptsMod(name,'handguard','handguard_akm_modular'));

  const optics=countChoices('optic',(id,model)=>{
    const optic=part(model.root,id);
    assert.ok(model.sightHeight>optic.position.y);
    close(optic.position.z,opticZ);
    if (riser) close(bounds(part(optic,'reflex-receiver-mount')).min.y,seatY,.002);
    else close(bounds(optic).min.y,seatY,.008);
    const ray=new Raycaster(new Vector3(0,model.sightHeight,.45),new Vector3(0,0,-1));
    model.root.updateMatrixWorld(true);
    assert.equal(ray.intersectObject(part(model.root,'weapon-body'),true).length,0,`${name}: ${id} sightline`);
  });
  const muzzles=countChoices('muzzle',(id,model)=>{
    const device=part(model.root,id);
    for (const original of mounts.muzzle.parts) assert.equal(model.root.getObjectByName(original),undefined);
    close(device.position.y,exit.y);
    close(device.position.z,bounds(part(model.root,mounts.muzzle.barrel)).min.z+.012);
    model.root.updateMatrixWorld(true);
    const tip=part(device,'muzzle-effect-origin').getWorldPosition(new Vector3());
    assert.ok(tip.distanceTo(model.flash.getWorldPosition(new Vector3()))<.0001);
  });
  const originalStock=base.root.getObjectByName('stock-assembly')??part(base.root,'stock');
  const stocks=countChoices('stock',(id,model)=>{
    assert.equal(part(model.root,'weapon-body').getObjectByName(originalStock.name),undefined);
    close(bounds(part(model.root,id)).min.z,bounds(originalStock).min.z);
  });
  const originalGrip=base.root.getObjectByName('grip-assembly')??part(base.root,'grip');
  const rearGrips=countChoices('reargrip',(id,model)=>{
    assert.equal(part(model.root,'weapon-body').getObjectByName(originalGrip.name),undefined);
    close(bounds(part(part(model.root,id),'rear-grip-body')).max.y,
      bounds(part(base.root,'grip')).max.y,.002);
  });
  const foregrips=countChoices('foregrip',(id,model)=>{
    const [,height,depth]=mounts.foregrip;
    const ray=new Raycaster(new Vector3(0,-1,depth),new Vector3(0,1,0));
    model.root.updateMatrixWorld(true);
    const support=ray.intersectObject(part(model.root,'handguard-assembly'),true)[0]?.point;
    assert.ok(support,`${name}: no rail above the foregrip`);
    close(support.y,height);
    assert.ok(part(model.root,id).position.distanceTo(new Vector3(...mounts.foregrip))<.0001);
  });
  assert.equal(Boolean(foregrips),name!=='aks74u');
  if (sampleDirectory) {
    const selected=modelWith({
      optic:stack(name==='aks74u'?'optic_micro':name==='ak12'?'optic_test_02':'optic_4x'),
      muzzle:stack(name==='aks74u'?'muzzle_test_01':name==='ak12'?'muzzle_dual_chamber':'muzzle_short_suppressor'),
      stock:stack(name==='aks74u'?'stock_compact':name==='ak12'?'stock_reinforced':'stock_hybrid'),
      reargrip:stack('reargrip_textured'),
    });
    await mkdir(sampleDirectory,{recursive:true});
    await writeGlb(selected.root,join(sampleDirectory,`${name}-fitted.glb`));
  }
  console.log(JSON.stringify({name,optics,muzzles,stocks,rearGrips,foregrips}));
}
assets.dispose();
