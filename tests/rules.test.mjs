import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Box3, BoxGeometry, CylinderGeometry, Euler, Group, NormalBlending, Quaternion, Ray, Raycaster, Vector3 } from 'three';
import { KnifeViewModel } from '../src/knife-viewmodel.ts';
import { AssetFactory, FIRE_COLOR } from '../src/assets.ts';
import { ModelParts } from '../src/model-parts.ts';
import { isZone } from '../src/skin-zones.ts';
import { isSkin, skins, skinZoneStyle, supportsSkin, zeroFrequencyPalette } from '../src/skins.ts';
import { cityFinishByWeapon, seriesSkinVariants, skinSeriesInfo } from '../src/skin-series.ts';
import { weaponRecipes } from '../src/models/weapons.ts';
import { ar56ForegripHand, ar56Model, ar56ModularModel } from '../src/models/ar56-model.ts';
import { Enemies } from '../src/enemies.ts';
import { chooseDirectorDeployment, director, directorKit, insideLegendHome, LegendSquad } from '../src/director.ts';
import { DrifterBolts } from '../src/drifter-bolts.ts';
import { drifterRules } from '../src/drifter-rules.ts';
import { echoAttack, echoDissolve } from '../src/echo-rules.ts';
import { fxColors } from '../src/view.ts';
import { armor, charmBurdenLoad, charmBurdenSpeed, charmDrainPerMinute, charmEyeWearBase, charmLeechHeal, charmMaxDurability, enemyTypes, items, lootTables, merchantBuys, merchantOfferUnitPrice, merchantRestock, RAID_SECONDS, STASH_CAPACITY, vendors, weapons } from '../src/data.ts';
import { burdenLoadScale, charmEffectText, charmLifeText, charmRules, eyeWearPerSecond, healScale, moveSpeedScale, reloadTimeScale, searchTimeScale, sprintDrainScale, sprintSpeedScale, staminaRegenScale } from '../src/charms.ts';
import { characterKit, equip, equipmentMove, hearingFor, insert, inventoryCount, kitEntries, kitWeight, protectedDamage, quickGrids, reloadLoose, rollLoot, salvagerKit, salvagerLoadouts, scavKit, sellPrice, splitStack, stack, storeInContainer, takeValue, transfer, transferAcross, usedSpace, wornProtectionModifiers } from '../src/inventory.ts';
import { Player } from '../src/player.ts';
import { Injuries } from '../src/injuries.ts';
import { isGlutSac, sacContents, sacLoot, sacThreshold, sacValue, sacVerdict, swallow } from '../src/glut-sac.ts';
import { canPlaceItem, containerType, findAvailablePosition, gridOf, movePlaced, place, registerInventory } from '../src/grid-inventory.ts';
import { keyMaxUses, keyUsesMax } from '../src/key-durability.ts';
import { applyStashLayout, compactStash, stashSnapshot } from '../src/stash-arrangement.ts';
import { Collision, Navigator, surfaceNormal } from '../src/collision.ts';
import { ThrowableController } from '../src/throwables/controller.ts';
import { throwables } from '../src/throwables/definitions.ts';
import { SmokeZone } from '../src/throwables/smoke-zone.ts';
import { ThrowableWorld } from '../src/throwables/world.ts';
import { moveThrowable, previewVertices, sampleTrajectory, throwOrigin, throwVelocity } from '../src/throwables/physics.ts';
import { hostile, rivalPhase, rivalSpawns, RIVAL_CONFIRM_SECONDS, RIVAL_EXTRACT_LEAD } from '../src/rivals.ts';
import { HumanClothing } from '../src/human-clothing.ts';
import { playerArmPalette } from '../src/human-outfits.ts';
import { humanVariant } from '../src/human-model.ts';
import { FACE_LOOKS, CartoonFaces, cartoonFaceConcepts, facePreset } from '../src/cartoon-face.ts';
import { appearanceOptions, appearanceParts, defaultAppearance, matchingFacePreset, randomAppearance, readAppearance } from '../src/appearance.ts';
import { areaAt, bounds, buildingAt, buildings, containerSites, containerSpecs, enemySites, exits, flightFor, floorHeight, reservedExits, sectorSolids, starts, towers, zones } from '../src/sector.ts';
import { stationCollision, stationContainers, stationScenery } from '../src/sector-authored.ts';
import { industrialAreas, industrialSurfaceAt } from '../src/sector-industrial.ts';
import { campusSurfaceAt } from '../src/sector-campus.ts';
import { stationEntries, StationReinforcements } from '../src/station-reinforcements.ts';
import { primaryRoadPaths, connectorProps, perimeterProps } from '../src/sector-connectors.ts';
import { assembleOutdoors } from '../src/outdoor-models.ts';
import { brickPurchaseBlock, decode, needsRelief, newProfile, SAVE_KEY, Saves, stashHasRoom, supplyRelief } from '../src/save.ts';
import { RaidClock, readTimeState, simulationStep, TimeManager, timeText, worldTimeText } from '../src/game-time.ts';
import { daylightAt, lightPeriod } from '../src/daylight.ts';
import { refreshMerchantStock, requiredMerchantQuest, reserveMerchantStock, stockLimit } from '../src/merchant-stock.ts';
import { Melee, meleeAttacks, sweepMelee } from '../src/melee.ts';
import { Gunplay, RECOIL } from '../src/gunplay.ts';
import { Combat } from '../src/combat.ts';
import { LootSearch, opening, searchSeconds } from '../src/loot-search.ts';
import { effectiveWeapon, gunAppearanceKey } from '../src/weapon-stats.ts';
import { acceptsMod, attachmentIds, weaponSlots } from '../src/weapon-stats.ts';
import { canCustomizeWeapon, installInventoryAttachment, modifyWeapon, removeInventoryAttachment } from '../src/weapon-mods.ts';
import { activeStorageLayout, defaultStorageLayout, layoutCapacity, layoutExtent, layoutMatchesTypes, storageIds, validStorageLayout } from '../src/storage-layout.ts';
import { MarketExtraction } from '../src/market-extraction.ts';
import { ammunition, armorIds, armorMaterials, ballisticArmor, caliberMatches, defaultAmmo, normalizeAmmoId } from '../src/ballistics-data.ts';
import { armorRepairQuote } from '../src/armor-service.ts';
import { changeGunAmmo, fillFromReserve } from '../src/ammo-handling.ts';
import { addAmmo, applyBallistic, armorImpact, effectiveProtection, fireAmmo, resolveBallistic, setAmmo } from '../src/ballistics.ts';
import { actorVolumes, playerVolumes, traceHuman } from '../src/human-hit.ts';
import { CombatLog, PlayerDamageReview } from '../src/combat-log.ts';
import { raidCompensationMail } from '../src/raid-compensation.ts';
import { isNewLootContainer } from '../src/models/loot-containers.ts';
import { checkoutRegisterOffset, marketArea, marketAuthoredLayout, marketBounds, marketContainers, marketDistance, marketEnemies, marketExits, marketFixtures, marketRoomDoors, marketSolids, marketStarts, rooms, warehouseDoor } from '../src/supermarket.ts';
import { RoomDoor } from '../src/room-doors.ts';
import { Raid } from '../src/raid.ts';
import { RaidExperience } from '../src/recycler-experience.ts';

const memory = () => {
  const data=new Map();
  return {getItem:key => data.get(key) ?? null,setItem:(key,value) => data.set(key,value)};
};

test('universal stocks replace the original silhouette and trade recoil for aim speed',()=>{
  const assets=new AssetFactory();
  try {
    for (const id of ['akm','ar56','g36c','mk47','mp5','scar','uzi']) {
      const base=effectiveWeapon(id);
      const stockNodes=id==='mp5'?['stock-collar','stock-shell','stock-inset','stock-pad']:['stock-assembly'];
      const original=assets.gun(id).root;
      const bounds=new Box3();
      for (const name of stockNodes) bounds.expandByObject(original.getObjectByName(name));
      for (const [part,ergonomics] of [['stock_test_01',92],['stock_test_02',112]]) {
        assert.ok(acceptsMod(id,'stock',part));
        const entry=stack(id);
        entry.attachments={stock:stack(part)};
        const stats=effectiveWeapon(id,entry.attachments);
        assert.equal(stats.ergonomics,ergonomics);
        assert.equal(stats.capacity,base.capacity);
        assert.equal(stats.recoil<base.recoil,ergonomics<100);
        assert.equal(stats.horizontalRecoil<base.horizontalRecoil,ergonomics<100);
        const model=assets.gun(id,true,entry).root;
        assert.equal(model.getObjectByName(id==='mp5'?'stock-pad':'stock-assembly'),undefined);
        assert.ok(model.getObjectByName('firing-hand'));
        const fitted=new Box3().setFromObject(model.getObjectByName(part));
        assert.ok(bounds.min.distanceTo(fitted.min)<.001&&bounds.max.distanceTo(fitted.max)<.001);
      }
    }
    const sideRay=new Raycaster(new Vector3(1,.041,.34),new Vector3(-1,0,0));
    const stableStock=assets.attachment('stock_test_01'),lightStock=assets.attachment('stock_test_02');
    stableStock.updateMatrixWorld(true);
    lightStock.updateMatrixWorld(true);
    assert.ok(sideRay.intersectObject(stableStock,true).length>0);
    assert.equal(sideRay.intersectObject(lightStock,true).length,0);
    sideRay.ray.origin.y=.105;
    assert.ok(sideRay.intersectObject(lightStock,true).length>0);
    assert.equal(acceptsMod('k9','stock','stock_test_01'),false);
    const collision=new Collision([]),input={aim:true,down:new Set(),pop:()=>false};
    const levels=[.92,1,1.12].map(speed=>{
      const player=new Player({x:0,z:0,heading:0},characterKit('stock-test'));
      player.update(.05,input,collision,true,true,{aimRaiseTime:.22/speed,aimSettleTime:.16,aimMovement:1});
      return player.ads;
    });
    assert.ok(levels[0]<levels[1]&&levels[1]<levels[2]);
  } finally { assets.dispose(); }
});

test('the five new stocks fit the shared mount and apply their planned tradeoffs',()=>{
  const assets=new AssetFactory();
  const edgar=vendors.find(vendor=>vendor.id==='edgar');
  const options=[
    ['stock_reinforced',3,-4,-2,-5,.10],
    ['stock_compact',3,0,0,15,-.15],
    ['stock_heavy',4,-5,-5,-12,.25],
    ['stock_race',4,1,2,22,-.20],
    ['stock_hybrid',5,-2,-2,12,0],
  ];
  try {
    const base=effectiveWeapon('akm');
    for (const [id,rarity,vertical,horizontal,ergonomics,weight] of options) {
      const stock=stack(id),stats=effectiveWeapon('akm',{stock});
      assert.equal(items[id].r,rarity);
      assert.ok(edgar.offers.some(([part,qty])=>part===id && qty===1));
      assert.equal(Math.round((stats.recoil-base.recoil)*1000),vertical);
      assert.equal(Math.round((stats.horizontalRecoil-base.horizontalRecoil)*1000),horizontal);
      assert.equal(stats.ergonomics,100+ergonomics);
      assert.ok(Math.abs(stats.weight-base.weight-weight)<1e-9);
      assert.equal(stats.aimSettleTime,base.aimSettleTime);
      assert.equal(stats.aimMovement,base.aimMovement);
      const model=assets.attachment(id);
      const bounds=new Box3().setFromObject(model);
      const pad=new Box3().setFromObject(model.getObjectByName('stock-shoulder-pad'));
      assert.ok(pad.min.z>bounds.getCenter(new Vector3()).z);
      assert.equal(pad.max.z,bounds.max.z);
      let triangles=0;
      model.traverse(node=>{
        if (node.isMesh) triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
      });
      assert.ok(triangles>=100 && triangles<=400,id);
    }
    for (const weapon of ['akm','ar56','g36c','mk47','mp5','scar','uzi']) {
      const factory=assets.gun(weapon).root;
      const names=weapon==='mp5'?['stock-collar','stock-shell','stock-inset','stock-pad']:['stock-assembly'];
      const original=new Box3();
      for (const name of names) original.expandByObject(factory.getObjectByName(name));
      for (const [id] of options) {
        const entry=stack(weapon);
        entry.attachments={stock:stack(id)};
        assert.ok(acceptsMod(weapon,'stock',id));
        const {root}=assets.gun(weapon,true,entry);
        const fitted=new Box3().setFromObject(root.getObjectByName(id));
        assert.ok(fitted.min.distanceTo(original.min)<.001);
        const length=original.max.z-original.min.z;
        const expected=original.min.z+length*(id==='stock_compact'?.84:1);
        assert.ok(Math.abs(fitted.max.z-expected)<.001);
        assert.equal(root.getObjectByName(weapon==='mp5'?'stock-pad':'stock-assembly'),undefined);
      }
    }
    const hybrid=assets.attachment('stock_hybrid');
    hybrid.updateMatrixWorld(true);
    const cast=(y,z)=>new Raycaster(new Vector3(1,y,z),new Vector3(-1,0,0)).intersectObject(hybrid,true).length;
    assert.equal(cast(.005,.365),0);
    assert.ok(cast(.096,.388)>0);
  } finally {assets.dispose();}
});

test('shared mods install and round-trip on each new platform without changing its original magazine',()=>{
  const assets=new AssetFactory();
  try {
    for (const id of ['g36c','scar','mk47','mp5','uzi']) {
      const expectedSlots=['optic','muzzle','stock'];
      if (id==='g36c') expectedSlots.push('handguard');
      if (id==='g36c'||id==='scar'||id==='mk47') expectedSlots.push('reargrip');
      if (id==='scar'||id==='mk47') expectedSlots.push('foregrip');
      assert.deepEqual(weaponSlots(id),expectedSlots);
      const profile=newProfile();
      const gun=stack(id),sight=stack('optic_test_01'),muzzle=stack('muzzle_test_01'),stock=stack('stock_test_02');
      for (const part of [gun,sight,muzzle,stock]) assert.equal(insert(profile.stash,part),1);
      const result=modifyWeapon(profile.stash,gun.key,{optic:sight.key,muzzle:muzzle.key,stock:stock.key},true);
      assert.ok(result.ok);
      const restored=decode(JSON.parse(JSON.stringify(profile))).stash.find(item=>item.key===gun.key);
      assert.equal(restored.rounds,gun.rounds);
      assert.equal(restored.attachments.stock.key,stock.key);
      assert.equal(effectiveWeapon(id,restored.attachments).aimSpeed,1.12);
      const built=assets.gun(id,true,restored);
      for (const part of [sight,muzzle,stock]) assert.ok(built.root.getObjectByName(part.id));
      assert.equal(built.root.getObjectByName(id==='mp5'?'stock-shell':'stock-assembly'),undefined);
      assert.ok(built.root.getObjectByName(id==='mp5'?'magazine-body':'magazine-assembly'));
      assert.ok(built.root.getObjectByName('support-hand'));
      assert.ok(built.sightHeight>weaponRecipes[id].sightHeight);
      assert.ok(built.flash.position.z<built.root.getObjectByName(muzzle.id).position.z);
      assert.ok(!acceptsMod(id,'magazine','magazine_test_01'));
    }
    for (const id of ['sks','k9']) assert.deepEqual(weaponSlots(id),[]);
    assert.deepEqual(weaponSlots('p12'),['muzzle']);
  } finally {assets.dispose();}
});

test('modular handguards match their own platforms and replace only the factory guard',()=>{
  const assets=new AssetFactory();
  try {
    for (const [weapon,part] of [['ar56','handguard_ar56_modular'],['g36c','handguard_g36c_modular'],['akm','handguard_akm_modular']]) {
      const profile=newProfile(),gun=stack(weapon),guard=stack(part);
      insert(profile.stash,gun);insert(profile.stash,guard);
      const preview=modifyWeapon(profile.stash,gun.key,{handguard:guard.key});
      assert.ok(preview.ok);
      assert.ok(profile.stash.some(item=>item.key===guard.key));
      assert.ok(modifyWeapon(profile.stash,gun.key,{handguard:guard.key},true).ok);
      const restored=decode(JSON.parse(JSON.stringify(profile)));
      const equipped=restored.stash.find(item=>item.key===gun.key);
      assert.equal(equipped.attachments.handguard.key,guard.key);
      assert.deepEqual(effectiveWeapon(weapon,equipped.attachments),effectiveWeapon(weapon));
      const model=assets.gun(weapon,true,equipped).root;
      assert.ok(model.getObjectByName(part).getObjectByName('foregrip-mount'));
      assert.equal(model.getObjectByName(weapon==='akm'?'upper-handguard':'handguard-assembly'),undefined);
      /* AKM 改成数据驱动的 akm.json 后枪管组件叫 front-assembly（skin-zones 里已同时认这两个名字），
         ar56/g36c 仍是程序化的 barrel-assembly */
      assert.ok(model.getObjectByName('barrel-assembly') ?? model.getObjectByName('front-assembly'));
      assert.ok(model.getObjectByName('support-hand'));
      if (weapon==='akm') assert.ok(model.getObjectByName('rear-sight-leaf'));
      assert.equal(acceptsMod('mp5','handguard',part),false);
      assert.equal(acceptsMod(weapon==='ar56'?'akm':'ar56','handguard',part),false);
      assert.ok(modifyWeapon(restored.stash,gun.key,{handguard:''},true).ok);
      assert.ok(restored.stash.some(item=>item.key===guard.key));
      assert.equal(restored.stash.find(item=>item.key===gun.key).attachments,undefined);
    }
  } finally { assets.dispose(); }
});

test('foregrips depend on the fitted rail, transfer atomically and face the right way',()=>{
  const assets=new AssetFactory(), profile=newProfile();
  try {
    const gun=stack('ar56'), guard=stack('handguard_ar56_modular'), grip=stack('foregrip_test_02');
    for (const item of [gun,guard,grip]) insert(profile.stash,item);
    assert.equal(modifyWeapon(profile.stash,gun.key,{foregrip:grip.key},true).ok,false);
    const selection={handguard:guard.key,foregrip:grip.key};
    assert.ok(modifyWeapon(profile.stash,gun.key,selection).ok);
    assert.equal(gun.attachments,undefined);
    assert.ok(modifyWeapon(profile.stash,gun.key,selection,true).ok);
    const restored=decode(JSON.parse(JSON.stringify(profile)));
    const fitted=restored.stash.find(item=>item.key===gun.key);
    assert.equal(fitted.attachments.foregrip.key,grip.key);
    assert.equal(effectiveWeapon('ar56',fitted.attachments).aimSpeed,1.06);
    assert.equal(effectiveWeapon('ar56',fitted.attachments).aimMovement,1.05);
    const vertical={...fitted.attachments,foregrip:stack('foregrip_test_01')};
    assert.equal(effectiveWeapon('ar56',vertical).aimSpeed,.95);
    assert.ok(effectiveWeapon('ar56',vertical).recoil<effectiveWeapon('ar56',fitted.attachments).recoil);
    for (const id of ['ar56','akm','g36c']) {
      const entry=stack(id);
      entry.attachments={handguard:stack(`handguard_${id}_modular`),foregrip:grip};
      const {root}=assets.gun(id,false,entry);
      const mount=root.getObjectByName('foregrip-mount').getWorldPosition(new Vector3());
      const mounted=root.getObjectByName(grip.id);
      assert.ok(mounted.getWorldPosition(new Vector3()).distanceTo(mount)<1e-6);
      const front=new Box3().setFromObject(mounted.getObjectByName('foregrip-rail-extension'));
      const rear=new Box3().setFromObject(mounted.getObjectByName('foregrip-rear-triangle'));
      assert.ok(front.min.z<rear.min.z && rear.max.z>front.max.z && rear.min.y<front.min.y);
      for (const [forward,y] of [[-.093,-.052],[-.074,-.057],[-.028,-.034],[.002,-.028]]) {
        const ray=new Raycaster(mount.clone().add(new Vector3(1,y,-forward)),new Vector3(-1,0,0));
        assert.equal(ray.intersectObject(mounted,true).length,0);
      }
    }
    const handle=assets.attachment('foregrip_test_01').getObjectByName('foregrip-handle');
    const points=handle.geometry.getAttribute('position');
    for (const y of [-.019,-.170]) {
      const endZ=[];
      for (let i=0;i<points.count;i++) if (Math.abs(points.getY(i)-y)<1e-6) endZ.push(points.getZ(i));
      assert.ok(Math.min(...endZ)<0 && Math.max(...endZ)>0);
      assert.ok(Math.abs(Math.min(...endZ)+Math.max(...endZ))<1e-6);
    }
    const malformed=JSON.parse(JSON.stringify(restored));
    delete malformed.stash.find(item=>item.key===gun.key).attachments.handguard;
    const recovered=decode(malformed);
    assert.ok(recovered.overflow.some(item=>item.key===grip.key));
    const grid=gridOf(restored.stash);
    const dimensions=[grid.columns,grid.rows];
    Object.assign(grid,{columns:1,rows:1});
    assert.equal(modifyWeapon(restored.stash,gun.key,{handguard:''},true).ok,false);
    assert.equal(fitted.attachments.foregrip.key,grip.key);
    [grid.columns,grid.rows]=dimensions;
    assert.ok(modifyWeapon(restored.stash,gun.key,{handguard:''},true).ok);
    assert.equal(restored.stash.find(item=>item.key===gun.key).attachments,undefined);
    for (const part of [grip,guard]) assert.ok(restored.stash.some(item=>item.key===part.key));
  } finally {assets.dispose();}
});

test('S12K requires its modular handguard and keeps its magazine and muzzle fit separate',()=>{
  const gun=stack('s12k'),guard=stack('handguard_s12k_modular'),grip=stack('foregrip_compact');
  const stash=newProfile().stash;
  for (const entry of [gun,guard,grip]) assert.equal(insert(stash,entry),1);
  const entry=stash.find(item=>item.key===gun.key),grid=gridOf(stash);
  const owned=part=>stash.find(item=>item.key===part.key);
  const assets=new AssetFactory();
  try {
    assert.equal(weaponSlots(gun.id).includes('foregrip'),false);
    assert.equal(installInventoryAttachment(grid,owned(grip),entry,undefined,true).ok,false);
    assert.ok(installInventoryAttachment(grid,owned(guard),entry,'handguard',true).ok);
    assert.ok(installInventoryAttachment(grid,owned(grip),entry,undefined,true).ok);
    const equipped=assets.gun('s12k',false,entry).root;
    const mount=equipped.getObjectByName('foregrip-mount').getWorldPosition(new Vector3());
    assert.ok(mount.distanceTo(equipped.getObjectByName(grip.id).position)<1e-8);
    assert.ok(removeInventoryAttachment(entry,'handguard',[grid]).ok);
    assert.ok(owned(grip));
    assert.equal(entry.attachments,undefined);

    for (const [id,capacity] of [['s12k_extended_magazine',8],['s12k_drum',12]]) {
      const attached={magazine:stack(id)};
      const model=assets.gun('s12k',false,{...gun,attachments:attached}).root;
      assert.equal(effectiveWeapon('s12k',attached).capacity,capacity);
      assert.equal(acceptsMod('p12','magazine',id),false);
      assert.equal(model.getObjectByName('magazine-assembly'),undefined);
      const part=model.getObjectByName(id);
      if (id==='s12k_drum') {
        model.updateMatrixWorld(true);
        const normal=new Vector3(1,0,0).transformDirection(part.getObjectByName('round-body').matrixWorld);
        assert.ok(Math.abs(normal.x)<1e-8&&Math.abs(normal.z)>.94);
        assert.equal(part.position.y,.012);
        assert.equal(assets.attachment(id).position.y,0);
      }
      assert.ok(new Box3().setFromObject(part.getObjectByName('neck'))
        .intersectsBox(new Box3().setFromObject(model.getObjectByName('receiver'))));
    }
    for (const id of ['shotgun_choke','shotgun_precision_choke','shotgun_heavy_brake','shotgun_tactical_muzzle','shotgun_suppressor']) {
      assert.equal(acceptsMod('ar56','muzzle',id),false);
      for (const platform of ['s12k','p12']) {
        assert.ok(acceptsMod(platform,'muzzle',id));
        assert.equal(acceptsMod(platform,'muzzle','muzzle_test_01'),false);
        const model=assets.gun(platform,false,{...stack(platform),attachments:{muzzle:stack(id)}});
        const nose=model.root.getObjectByName(id).getObjectByName('muzzle-effect-origin');
        assert.ok(nose.getWorldPosition(new Vector3()).distanceTo(model.flash.position)<1e-8);
      }
    }
    const play=new Gunplay(),base=effectiveWeapon('s12k');
    const choked=effectiveWeapon('s12k',{muzzle:stack('shotgun_precision_choke')});
    const stance={ads:0,settle:0,move:0,sprint:0,crouch:false};
    assert.equal(play.currentSpread(choked,stance,1),play.currentSpread(base,stance,1));
    assert.ok(Math.abs(play.currentSpread(choked,stance,8)/play.currentSpread(base,stance,8)-.78)<1e-8);
  } finally {
    assets.dispose();
  }
});

test('SCAR-L and MK47 mount all foregrips directly to their factory rails',()=>{
  const assets=new AssetFactory();
  try {
    for (const [id,railName] of [['scar','handguard-rail'],['mk47','handguard-bottom-rail']]) {
      assert.ok(weaponSlots(id).includes('foregrip'));
      assert.ok(!weaponSlots(id).includes('handguard'));
      for (const gripId of attachmentIds.filter(part=>acceptsMod(id,'foregrip',part))) {
        const profile=newProfile(), gun=stack(id), grip=stack(gripId);
        assert.equal(insert(profile.stash,gun),1);
        assert.equal(insert(profile.stash,grip),1);
        const selection={foregrip:grip.key};
        const preview=modifyWeapon(profile.stash,gun.key,selection);
        assert.ok(preview.ok);
        assert.equal(preview.gun.attachments.foregrip.key,grip.key);
        assert.equal(gun.attachments,undefined);
        assert.ok(modifyWeapon(profile.stash,gun.key,selection,true).ok);
        const restored=decode(JSON.parse(JSON.stringify(profile)));
        const fitted=restored.stash.find(item=>item.key===gun.key);
        assert.deepEqual(Object.keys(fitted.attachments),['foregrip']);
        assert.equal(fitted.attachments.foregrip.key,grip.key);
        assert.notEqual(effectiveWeapon(id,fitted.attachments).ergonomics,effectiveWeapon(id).ergonomics);
        for (const firstPerson of [false,true]) {
          const {root}=assets.gun(id,firstPerson,fitted);
          const guard=root.getObjectByName('handguard-assembly');
          const mount=guard.getObjectByName('foregrip-mount');
          const mounted=root.getObjectByName(gripId);
          assert.ok(mounted.getWorldPosition(new Vector3()).distanceTo(mount.getWorldPosition(new Vector3()))<1e-6);
          const rail=new Box3().setFromObject(guard.getObjectByName(railName));
          const gripBounds=new Box3().setFromObject(mounted);
          assert.ok(rail.intersectsBox(gripBounds));
          assert.ok(gripBounds.min.z>=rail.min.z && gripBounds.max.z<=rail.max.z);
        }
        assert.ok(modifyWeapon(restored.stash,gun.key,{foregrip:''},true).ok);
        assert.ok(restored.stash.some(item=>item.key===grip.key));
      }
    }
  } finally {assets.dispose();}
});

test('M4A1 fits the left hand to each installed foregrip',()=>{
  const assets=new AssetFactory();
  const handguard=stack('handguard_ar56_modular');
  const checkWrist=(hand,id)=>{
    const sleeve=hand.parts.find(part=>part.name==='support-sleeve');
    const wrist=hand.parts.find(part=>part.name==='support-wrist-pivot');
    const centers=sleeve.sections.map(([x,y,z])=>new Vector3(x,y,z));
    const palm=new Vector3(0,0,-1).applyEuler(new Euler(...wrist.rotation));
    for (const index of [-2,-5]) {
      const forearm=centers.at(-1).clone().sub(centers.at(index));
      assert.ok(forearm.angleTo(palm)<25.025*Math.PI/180,id);
    }
  };
  try {
    checkWrist(ar56Model.parts.find(part=>part.name==='support-hand'),'factory handguard');
    checkWrist(ar56ModularModel.parts.find(part=>part.name==='support-hand'),'bare modular rail');
    const entry={...stack('ar56'),attachments:{handguard}};
    const ungripped=assets.gun('ar56',true,entry).root;
    const rest=ungripped.getObjectByName('support-wrist-pivot').position;
    const firing=ungripped.getObjectByName('grip-wrist-pivot').position;
    const fitted=new Set();
    for (const id of attachmentIds.filter(part=>acceptsMod('ar56','foregrip',part,entry.attachments))) {
      const armed={...entry,attachments:{handguard,foregrip:stack(id)}};
      const {root}=assets.gun('ar56',true,armed);
      root.updateMatrixWorld(true);
      const grip=root.getObjectByName(id);
      const frame=grip.getObjectByName('foregrip-canted-handle')??grip;
      const placement=root.matrixWorld.clone().invert().multiply(frame.matrixWorld);
      checkWrist(ar56ForegripHand(id,placement),id);
      const hand=root.getObjectByName('support-hand');
      const wrist=hand.getObjectByName('support-wrist-pivot').position;
      assert.notDeepEqual(wrist,rest,id);
      fitted.add(wrist.toArray().join(','));
      assert.deepEqual(root.getObjectByName('grip-wrist-pivot').position,firing,id);
      const bounds=new Box3().setFromObject(grip,true);
      const palm=new Box3().setFromObject(hand.getObjectByName('support-glove'),true);
      palm.expandByObject(hand.getObjectByName('support-palm-pad'),true);
      assert.ok(palm.intersectsBox(bounds.clone().expandByScalar(.006)),id);
      for (const digit of ['thumb','index','middle','ring','little']) {
        const tip=new Box3().setFromObject(hand.getObjectByName('support-'+digit+'-tip'),true);
        assert.ok(bounds.clone().expandByScalar(.035).intersectsBox(tip),id+' '+digit);
      }
      assert.equal(assets.gun('ar56',false,armed).root.getObjectByName('support-hand'),undefined,id);
    }
    assert.equal(fitted.size,8);
    const invalid=assets.gun('ar56',true,{...entry,attachments:{foregrip:stack('foregrip_test_01')}}).root;
    assert.deepEqual(invalid.getObjectByName('support-wrist-pivot').position,assets.gun('ar56').root
      .getObjectByName('support-wrist-pivot').position);
  } finally { assets.dispose(); }
});

test('the new foregrips use the planned tradeoffs and distinct low-poly silhouettes',()=>{
  const assets=new AssetFactory();
  const edgar=vendors.find(vendor=>vendor.id==='edgar');
  const options=[
    ['foregrip_reinforced',3,-5,0,-4,0],
    ['foregrip_compact',3,-2,-1,10,.08],
    ['foregrip_heavy',4,-7,-2,-8,-.03],
    ['foregrip_canted',4,-1,-7,2,0],
    ['foregrip_ergonomic',5,-5,-5,6,.04],
  ];
  try {
    const base=effectiveWeapon('mk47');
    for (const [part,rarity,vertical,horizontal,ergonomics,movement] of options) {
      const foregrip=stack(part);
      assert.equal(items[part].r,rarity);
      assert.ok(edgar.offers.some(([id,qty])=>id===part && qty===1));
      assert.equal(acceptsMod('akm','foregrip',part),false);
      const fitted=effectiveWeapon('mk47',{foregrip});
      assert.equal(Math.round((fitted.recoil-base.recoil)*1000),vertical);
      assert.equal(Math.round((fitted.horizontalRecoil-base.horizontalRecoil)*1000),horizontal);
      assert.equal(fitted.ergonomics,100+ergonomics);
      assert.equal(fitted.aimMovement,1+movement);
      assert.equal(fitted.aimSettleTime,base.aimSettleTime);
      let triangles=0;
      assets.attachment(part).traverse(node=>{
        if (node.isMesh) triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
      });
      assert.ok(triangles>=100 && triangles<=400,part);
      for (const weapon of ['ar56','akm','g36c']) {
        const entry=stack(weapon);
        entry.attachments={handguard:stack(`handguard_${weapon}_modular`),foregrip};
        const {root}=assets.gun(weapon,true,entry);
        const mount=root.getObjectByName('foregrip-mount');
        const mounted=root.getObjectByName(part);
        assert.ok(mounted.getWorldPosition(new Vector3()).distanceTo(mount.getWorldPosition(new Vector3()))<1e-6);
      }
    }
    const canted=assets.attachment('foregrip_canted');
    const tilt=canted.getObjectByName('foregrip-canted-handle').rotation;
    const clamp=canted.getObjectByName('foregrip-clamp');
    assert.equal(tilt.z,-Math.PI/4);
    assert.equal(clamp.rotation.z,0);
    const frame=assets.attachment('foregrip_ergonomic');
    frame.updateMatrixWorld(true);
    const cast=(y,z)=>new Raycaster(new Vector3(1,y,z),new Vector3(-1,0,0)).intersectObject(frame,true).length;
    assert.equal(cast(-.065,.052),0);
    assert.ok(cast(-.015,.052)>0);
    assert.equal(effectiveWeapon('scar',{foregrip:stack('foregrip_canted')}).horizontalRecoil,.005);
  } finally {assets.dispose();}
});

test('rear grips replace just the handle on five rifles and round-trip as a separate slot',()=>{
  const assets=new AssetFactory();
  const rifles=['ar56','akm','g36c','scar','mk47'];
  const options=[
    ['reargrip_polymer',2,3000,0,0,4,0],
    ['reargrip_light',3,8800,0,0,8,-.04],
    ['reargrip_textured',3,9800,0,2,3,.06],
    ['reargrip_palm_rest',4,19800,1,1,7,.07],
  ];
  try {
    for (const [part,rarity,price,vertical,horizontal,ergonomics,weight] of options) {
      const reargrip=stack(part),profile=newProfile(),gun=stack('mk47');
      assert.deepEqual([items[part].r,items[part].price],[rarity,price]);
      assert.ok(vendors.find(vendor=>vendor.id==='edgar').offers.some(([id])=>id===part));
      insert(profile.stash,gun);
      insert(profile.stash,reargrip);
      assert.ok(modifyWeapon(profile.stash,gun.key,{reargrip:reargrip.key},true).ok);
      const restored=decode(JSON.parse(JSON.stringify(profile)));
      const fitted=restored.stash.find(item=>item.key===gun.key);
      assert.equal(fitted.attachments.reargrip.key,reargrip.key);
      const base=effectiveWeapon('mk47'),stats=effectiveWeapon('mk47',fitted.attachments);
      assert.ok(Math.abs((base.recoil-stats.recoil)*1000-vertical)<1e-9);
      assert.ok(Math.abs((base.horizontalRecoil-stats.horizontalRecoil)*1000-horizontal)<1e-9);
      assert.equal(stats.ergonomics,100+ergonomics);
      assert.ok(Math.abs(stats.weight-base.weight-weight)<1e-9);
      assert.equal(stats.aimSettleTime,base.aimSettleTime);
      assert.equal(stats.aimMovement,base.aimMovement);
      assert.ok(modifyWeapon(restored.stash,gun.key,{reargrip:''},true).ok);
      assert.ok(restored.stash.some(item=>item.key===reargrip.key));
      assert.ok(!restored.stash.find(item=>item.key===gun.key).attachments?.reargrip);

      let triangles=0;
      assets.attachment(part).traverse(node=>{
        if (node.isMesh) triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
      });
      assert.ok(triangles>=100 && triangles<=400,part);
      for (const id of rifles) {
        assert.ok(acceptsMod(id,'reargrip',part));
        assert.ok(!acceptsMod(id,'foregrip',part));
        const entry=stack(id);
        entry.attachments={reargrip};
        for (const firstPerson of [true,false]) {
          const root=assets.gun(id,firstPerson,entry).root;
          root.updateMatrixWorld(true);
          const body=root.getObjectByName(part).getObjectByName('rear-grip-body');
          assert.ok(body);
          assert.equal(root.getObjectByName('grip'),undefined);
          assert.ok(root.getObjectByName('trigger-guard') && root.getObjectByName('trigger'));
          assert.equal(root.getObjectByName('grip-palm-panel'),undefined);
          if (firstPerson)
            assert.ok(new Box3().setFromObject(body).intersectsBox(new Box3().setFromObject(root.getObjectByName('grip-glove'))));
        }
      }
      for (const id of ['mp5','uzi','sks','p12','k9']) assert.ok(!acceptsMod(id,'reargrip',part));
    }
    const capped=effectiveWeapon('mk47',{
      stock:stack('stock_race'),foregrip:stack('foregrip_compact'),reargrip:stack('reargrip_light'),
    });
    assert.equal(capped.ergonomics,140);
    assert.equal(capped.aimRaiseTime,.220/1.4);
  } finally {assets.dispose();}
});

test('skeleton foregrip leaves the vertical recoil alone and keeps an open frame',()=>{
  const assets=new AssetFactory();
  try {
    const grip=stack('foregrip_skeleton');
    assert.equal(items[grip.id].price,8400);
    assert.equal(items[grip.id].r,3);
    assert.equal(items[grip.id].w,.10);
    assert.equal(acceptsMod('ar56','foregrip',grip.id),false);
    for (const id of ['ar56','akm','g36c']) {
      const entry=stack(id);
      entry.attachments={handguard:stack(`handguard_${id}_modular`),foregrip:grip};
      const base=effectiveWeapon(id),fitted=effectiveWeapon(id,entry.attachments);
      assert.equal(fitted.recoil,base.recoil);
      assert.ok(Math.abs(base.horizontalRecoil-fitted.horizontalRecoil-.003)<1e-9);
      assert.equal(fitted.ergonomics,103);
      const model=assets.gun(id,false,entry).root.getObjectByName(grip.id);
      model.updateWorldMatrix(true,true);
      const cast=(y,z)=>new Raycaster(model.localToWorld(new Vector3(1,y,z)),new Vector3(-1,0,0))
        .intersectObject(model,true).length;
      assert.equal(cast(-.056,.075),0);
      assert.equal(cast(-.056,-.012),0);
      assert.ok(cast(-.107,.039)>0,'The hooked heel stays behind the forward brace.');
      assert.equal(cast(-.107,-.039),0);
    }
  } finally {assets.dispose();}
});

test('muzzle options split recoil roles, align their effects and preserve old items',()=>{
  const assets=new AssetFactory();
  const options=[
    ['muzzle_test_01',2,1,0,900,1,false,1,.08],
    ['muzzle_test_02',1,2,0,1100,1,false,2,.12],
    ['muzzle_dual_chamber',5,0,0,5200,1,false,3,.16],
    ['muzzle_square_compensator',0,5,0,5600,1,false,3,.18],
    ['muzzle_trident',2,2,0,6200,.4,false,3,.13],
    ['muzzle_short_suppressor',3,2,8,12800,1,true,4,.24],
    ['muzzle_heavy_brake',7,3,7,21800,1,false,4,.22],
    ['muzzle_enclosed_flash_hider',2,3,0,18800,.15,false,4,.15],
    ['muzzle_hybrid_suppressor',4,3,5,49800,.25,true,5,.30],
  ];
  try {
    const base=effectiveWeapon('ar56');
    for (const [id,v,h,handling,price,flash,suppressed,rarity,weight] of options) {
      assert.equal(items[id].price,price);
      assert.equal(items[id].r,rarity);
      assert.ok(vendors.find(vendor=>vendor.id==='edgar').offers.some(([offer])=>offer===id));
      assert.equal(acceptsMod('sks','muzzle',id),false);
      const part=stack(id),profile=newProfile(),gun=stack('ar56');
      for (const item of [gun,part]) insert(profile.stash,item);
      assert.ok(modifyWeapon(profile.stash,gun.key,{muzzle:part.key},true).ok);
      const restored=decode(JSON.parse(JSON.stringify(profile))).stash.find(item=>item.key===gun.key);
      assert.equal(restored.attachments.muzzle.key,part.key);
      const fitted=effectiveWeapon('ar56',restored.attachments);
      assert.ok(Math.abs((base.recoil-fitted.recoil)*1000-v)<1e-9);
      assert.ok(Math.abs((base.horizontalRecoil-fitted.horizontalRecoil)*1000-h)<1e-9);
      assert.equal(fitted.ergonomics,100-handling);
      assert.equal(fitted.suppressed,suppressed);
      assert.ok(Math.abs(fitted.weight-base.weight-weight)<1e-9);
      for (const platform of ['ar56','akm','g36c','scar','mk47','mp5','uzi']) {
        const entry=stack(platform);entry.attachments=restored.attachments;
        const model=assets.gun(platform,true,entry);
        const device=model.root.getObjectByName(id);
        const origin=device.getObjectByName('muzzle-effect-origin');
        assert.ok(Math.abs(model.flash.position.z-device.position.z-origin.position.z)<1e-9);
        assert.ok(Math.abs(new Box3().setFromObject(device).min.z-origin.getWorldPosition(new Vector3()).z)<1e-5);
        assert.ok(Math.abs(model.flash.scale.z-.44*flash)<1e-9);
      }
    }
    const proportions={};
    for (const id of ['muzzle_heavy_brake','muzzle_enclosed_flash_hider','muzzle_hybrid_suppressor']) {
      const model=assets.attachment(id);
      const size=new Box3().setFromObject(model).getSize(new Vector3());
      proportions[id]=size.z/size.x;
      let triangles=0;
      model.traverse(node=>{
        if (node.isMesh) triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
      });
      assert.ok(triangles>=100 && triangles<=400,id);
    }
    assert.ok(proportions.muzzle_enclosed_flash_hider>proportions.muzzle_hybrid_suppressor*1.5);
  } finally {assets.dispose();}
});

test('Director only deploys complete companies at separated indoor positions',()=>{
  const collision=new Collision(sectorSolids()),nav=new Navigator(collision);
  assert.equal(chooseDirectorDeployment(collision,nav,starts[0],enemySites,()=>.3),undefined);
  assert.ok(chooseDirectorDeployment(collision,nav,starts[0],enemySites,()=>.29));
  for (const area of ['broadcast','security']) for (const start of starts) {
    for (const [company,[,roles]] of director.companies.entries()) {
      const deployment=chooseDirectorDeployment(collision,nav,start,enemySites,()=>.5,{area,company});
      assert.equal(deployment.home.id,area);
      assert.deepEqual(deployment.members.map(member=>member.role),roles);
      assert.ok(deployment.replaced.length<=2&&deployment.replaced.every(member=>member.kind==='scav'));
      for (const [i,{site}] of deployment.members.entries()) {
        assert.ok(insideLegendHome(deployment.home,site));
        assert.equal(collision.blocked(site.x,site.z,.55),false);
        assert.equal(collision.visible(start.x,1.55,start.z,site.x,1.55,site.z),false);
        assert.ok(deployment.members.slice(0,i).every(other=>Math.hypot(site.x-other.site.x,site.z-other.site.z)>=1.5));
      }
    }
  }
  const blocked=collision.blocked.bind(collision);
  collision.blocked=(x,z,...args)=>z<0||blocked(x,z,...args);
  assert.equal(chooseDirectorDeployment(collision,nav,starts[0],enemySites,()=>.5,{area:'broadcast'}).home.id,'security');
  collision.blocked=()=>true;
  assert.equal(chooseDirectorDeployment(collision,nav,starts[0],enemySites,()=>.5,{area:'broadcast'}),undefined);
});

test('Director companies carry finite compatible ammo, wearable gear and exclusive loot',()=>{
  const boss=directorKit('leader','boss',()=>0);
  const primary=boss.gear.primary;
  assert.equal(primary.id,'akm');
  assert.equal(primary.rounds,30);
  assert.equal(primary.loadedAmmo[0].id,'ammo_76239_ps');
  assert.equal(boss.gear.helmet,undefined);
  assert.equal(boss.gear.armor.id,'plate');
  assert.equal(boss.gear.armor.integrity,boss.gear.armor.maxDurability*.75);
  assert.deepEqual(Object.values(primary.attachments).map(part=>part.id).sort(),['muzzle_test_01','optic_test_01']);
  assert.equal(inventoryCount(quickGrids(boss).flat(),'ammo_76239_ps'),24);
  assert.deepEqual(boss.bag.map(item=>item.id),['director_badge','director_receiver','intel']);
  assert.deepEqual(directorKit('leader','boss-dry',()=>.99).bag.map(item=>item.id),['director_badge']);
  const [rifle,shotgun,smg]=['rifle','shotgun','smg'].map(role=>directorKit(role,role,()=>.99));
  assert.equal(rifle.gear.primary.loadedAmmo[0].id,'ammo_556_m856a1');
  assert.equal(shotgun.gear.primary.loadedAmmo[0].id,'ammo_1270_flechette');
  assert.equal(smg.gear.primary.loadedAmmo[0].id,'ammo_919_ap63');
  for (const kit of [rifle,shotgun,smg]) assert.ok(kitEntries(kit).every(item=>!item.id.startsWith('director_')));
  /* 回收不再打折：员工证 30,000、接收机 100,000 都按原价回收 */
  assert.equal(sellPrice(boss.bag[0]),30000);
  assert.equal(sellPrice(boss.bag[1]),100000);
});

test('shared legend alert loses targets, survives a leader death and expires',()=>{
  const squad=new LegendSquad('test','boss_director',buildings[0],45);
  squad.leaderId='leader';squad.memberIds.add('leader').add('guard');
  squad.update(1,false,false);
  assert.equal(squad.state,'calm');
  squad.remove('leader',2);
  assert.equal(squad.state,'alert');
  assert.equal(squad.leaderId,undefined);
  assert.deepEqual([...squad.memberIds],['guard']);
  squad.update(3,true,false);
  squad.update(4,false,false);
  assert.equal(squad.state,'search');
  squad.update(48,false,false);
  assert.equal(squad.state,'recover');
  squad.update(49,false,true);
  assert.equal(squad.state,'calm');
});

test('new loot containers share physical models, searches and fitting loot pools',()=>{
  const kinds=Object.keys(containerSpecs).filter(isNewLootContainer);
  assert.equal(kinds.length,10);
  const assets=new AssetFactory();
  try {
    for (const kind of kinds) {
      const {w,d,h}=containerSpecs[kind];
      const model=assets.placedContainer(kind,false);
      const box=new Box3().setFromObject(model);
      assert.ok(model.children.length>3,kind);
      assert.ok(Math.abs(box.min.y)<.01,kind);
      assert.ok(box.max.y<=h+.01,kind);
      /* 门把手、转盘、锁舌这类正面五金件按设计凸出碰撞盒 4–5cm，
         碰撞用的是柜体；老 vault 的把手也凸出 9.8cm，这里给同样量级的余量 */
      assert.ok(Math.max(-box.min.x,box.max.x)<=w/2+.06,kind);
      assert.ok(Math.max(-box.min.z,box.max.z)<=d/2+.06,kind);
      assert.ok(opening[kind].seconds>0,kind);
      for (const row of lootTables[kind].pool) {
        const entries=rollLoot(kind,()=>.5,undefined,{count:[1,1],pool:[row]});
        const [id,,low=1,high=low]=row;
        assert.deepEqual([...new Set(entries.map(entry=>entry.id))],[id],kind);
        assert.equal(inventoryCount(entries,id),low+Math.floor(.5*(high-low+1)),kind);
      }
      assert.ok(rollLoot(kind,()=>.999).length>=lootTables[kind].count[0],kind);
    }
    assert.ok(opening.workwear.seconds<opening.smallSafe.seconds);
  } finally {
    assets.dispose();
  }
});

test('human prototype keeps the elbow bind position and fits the worn helmet',()=>{
  const assets=new AssetFactory();
  try {
    const kit=characterKit('human-test');
    const base=assets.humanPrototype(kit);
    const bounds=new Box3().setFromObject(base.root);
    assert.ok(Math.abs(bounds.min.y)<.002);
    assert.ok(bounds.max.y>1.73 && bounds.max.y<1.77);
    assert.deepEqual(base.limbs.map(({position})=>position.y),[.32,.87,.32,.87]);
    for (const arm of [base.limbs[0],base.limbs[2]]) {
      const elbow=arm.getObjectByName('forearm joint');
      assert.ok(Math.abs(arm.position.x)<.30);
      assert.ok(Math.abs(Math.abs(arm.position.x+elbow.position.x)-.316)<.00001);
    }
    assert.equal(base.torso.position.y,.94);
    assert.equal(base.head.position.y,.57);
    assert.equal(base.head.getObjectByName('head visuals').position.y,-.007);
    const head=base.head.getObjectByName('faceted skull');
    const skull=new Box3().setFromObject(head);
    const ratio=bounds.max.y/(skull.max.y-skull.min.y);
    assert.ok(ratio>=6 && ratio<=6.6);
    kit.gear.helmet=stack('helmetHeavy');
    kit.gear.headset=stack('headsetQuiet');
    kit.gear.armor=stack('vest');
    kit.gear.rig=stack('rigUtility');
    kit.gear.backpack=stack('packTactical');
    const dressed=assets.humanPrototype(kit);
    dressed.root.updateMatrixWorld(true);
    const shell=dressed.head.getObjectByName('continuous shell');
    const lining=dressed.head.getObjectByName('inner liner');
    const headVisual=dressed.head.getObjectByName('head visuals');
    assert.equal(dressed.head.getObjectByName('helmetHeavy').parent,headVisual);
    assert.ok(new Box3().setFromObject(shell).max.y>skull.max.y);
    const ray=new Raycaster(new Vector3(0,skull.max.y-.04,0),new Vector3(0,0,-1));
    const [inside]=ray.intersectObject(lining);
    const [forehead]=new Raycaster(new Vector3(0,skull.max.y-.04,-1),new Vector3(0,0,1))
      .intersectObject(dressed.head.getObjectByName('faceted skull'));
    assert.ok(inside && forehead && inside.point.z<forehead.point.z && inside.point.z>forehead.point.z-.016);
    const pack=dressed.torso.getObjectByName('packTactical');
    const wornPack=new Box3().setFromObject(pack.getObjectByName('main fabric body'));
    const loosePack=new Box3().setFromObject(assets.prop('packTactical').getObjectByName('main fabric body'));
    assert.ok(wornPack.min.z>loosePack.min.z+.025);
    const rig=dressed.torso.getObjectByName('rigUtility');
    const mountedBib=new Box3().setFromObject(rig.getObjectByName('chest bib'));
    const looseBib=new Box3().setFromObject(assets.prop('rigUtility').getObjectByName('chest bib'));
    assert.ok(mountedBib.min.z<looseBib.min.z-.015);
    assert.ok(base.root.getObjectByName('trouser seat'));
  } finally {assets.dispose();}
});

test('shoulder trials share the short neck, keep the rig, and raise a descending shoulder line',()=>{
  const assets=new AssetFactory(),kit=characterKit('shoulder-trials');
  kit.gear.helmet=stack('helmetLight');
  kit.gear.rig=stack('rigStandard');
  try {
    const models=[undefined,'a','b','c'].map(profile=>assets.humanMotionPreview(kit,'uniform',0,'v2',profile));
    const [baseline,...trials]=models;
    const part=(model,name)=>model.root.getObjectByName(name);
    const bounds=node=>new Box3().setFromObject(node,true);
    const collarGap=model=>bounds(part(model,'faceted skull')).min.y-bounds(part(model,'collar')).max.y;
    const joints=model=>[model.torso,model.head,...model.limbs,
      ...model.limbs.map(limb=>limb.getObjectByName('forearm joint')??limb.getObjectByName('shin joint'))];
    for (const model of models) {
      model.pose('stand',0);
      model.root.updateMatrixWorld(true);
    }
    const baselineWidth=bounds(part(baseline,'jacket')).getSize(new Vector3()).x;
    const outerHeights=[];
    for (const trial of trials) {
      assert.equal(bounds(part(trial,'jacket')).getSize(new Vector3()).x,baselineWidth);
      assert.ok(collarGap(trial)>0 && collarGap(trial)<collarGap(baseline)*.65);
      assert.equal(part(trial,'neck').geometry,part(trials[0],'neck').geometry);
      assert.equal(part(trial,'collar').geometry.getAttribute('position').count,part(trials[0],'collar').geometry.getAttribute('position').count);
      assert.equal(part(trial,'faceted skull').geometry,part(baseline,'faceted skull').geometry);
      assert.equal(part(trial,'helmetLight').parent,part(trial,'head visuals'));
      assert.equal(part(trial,'rigStandard').parent,trial.torso);
      assert.deepEqual(joints(trial).map(node=>node.position.toArray()),joints(baseline).map(node=>node.position.toArray()));
      const coverings=[part(trial,'jacket'),...trial.limbs.filter((_,i)=>i%2===0).map(arm=>arm.getObjectByName('sleeve'))];
      const height=x=>new Raycaster(new Vector3(x,2,0),new Vector3(0,-1,0)).intersectObjects(coverings,false)[0].point.y;
      const shoulder=[.105,.15,.19,.23,.27,.30,.325].map(height);
      assert.ok(shoulder.every((y,i)=>i===0||y<=shoulder[i-1]+.001));
      outerHeights.push(shoulder.at(-1));
    }
    assert.ok(outerHeights[0]>outerHeights[1]&&outerHeights[1]>outerHeights[2]);
    for (const pose of ['raised45','raised90','ready','run','crouch']) {
      baseline.pose(pose,.6);
      for (const trial of trials) {
        trial.pose(pose,.6);
        assert.deepEqual(joints(trial).map(node=>node.quaternion.toArray()),
          joints(baseline).map(node=>node.quaternion.toArray()));
      }
    }
    for (const model of models) model.disposeSleeves();
  } finally {assets.dispose();}
});

test('separate body components meet at the chest, elbow and knee through the existing poses',()=>{
  const assets=new AssetFactory();
  try {
    const body=assets.humanMotionPreview(characterKit('join-test'));
    const node=name=>body.root.getObjectByName(name);
    const chest=node('jacket'),abdomen=node('abdomen');
    assert.notEqual(chest.parent,abdomen.parent);
    const vertex=(mesh,index)=>new Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'),index)
      .applyMatrix4(mesh.matrixWorld);
    function matchingRings(upper,lower,name) {
      const lowerRings=lower.geometry.getAttribute('position').count/9;
      for (let i=0;i<8;i++) {
        assert.ok(vertex(upper,i).distanceTo(vertex(lower,(lowerRings-1)*8+i))<.00001,name);
      }
    }
    for (const pose of ['stand','ready','run','crouch','raised90']) {
      body.pose(pose,.9);
      body.root.updateMatrixWorld(true);
      matchingRings(chest,abdomen,pose+': chest');
      for (const [index,limb] of body.limbs.entries()) {
        const arm=index%2===0;
        const upper=limb.getObjectByName(arm?'sleeve':'thigh');
        const lower=limb.getObjectByName(arm?'forearm sleeve':'trouser leg');
        const joint=limb.getObjectByName(arm?'forearm joint':'shin joint');
        assert.notEqual(upper.geometry,lower.geometry);
        assert.equal(arm?lower.parent:lower.parent.parent,joint);
        matchingRings(upper,lower,pose+': '+joint.name);
        if (arm) {
          const elbow=new Vector3();
          for (let i=0;i<8;i++) elbow.add(vertex(upper,i));
          assert.ok(elbow.multiplyScalar(1/8).distanceTo(joint.getWorldPosition(new Vector3()))<.002);
        }
      }
    }
    body.disposeSleeves();
  } finally {assets.dispose();}
});

test('human appearance modules keep their rig, animation and equipment in place',()=>{
  const assets=new AssetFactory();
  try {
    const kit=characterKit('modular-human');
    const body=assets.humanMotionPreview(kit);
    const other=assets.humanPrototype(characterKit('other-human'));
    const mesh=name=>body.root.getObjectByName(name);
    const head=mesh('faceted skull'),hair=mesh('hair'),hairMaterial=hair.material;
    const standardSkull=head.geometry;
    const torso=body.torso,arm=body.limbs[0],hand=mesh('hand wear'),shoe=mesh('footwear');
    const sleeve=mesh('sleeve');
    body.pose('ready',0);
    const armPose=arm.quaternion.clone();
    kit.gear.headset=stack('headsetScout');body.updateGear();
    const headset=mesh('headsetScout');
    assert.equal(hair.visible,true);
    kit.gear.helmet=stack('helmetLight');kit.gear.armor=stack('vest');body.updateGear();
    assert.equal(hair.visible,false);
    assert.equal(mesh('covered chest details').visible,false);
    const helmet=mesh('helmetLight');
    const customized={...defaultAppearance,head:2,hair:8,hairColor:5,skin:5,upper:1,lower:1,gloves:1,boots:1};
    body.updateAppearance(customized);
    assert.equal(mesh('hair'),hair);
    assert.equal(hair.visible,false);
    assert.notEqual(hair.material,hairMaterial);
    assert.equal(mesh('helmetLight'),helmet);
    assert.notEqual(mesh('headsetScout'),headset); // The helmet changed headset fit.
    assert.equal(body.torso,torso);
    assert.equal(mesh('faceted skull'),head);
    const leanSkull=head.geometry;
    assert.notEqual(leanSkull,standardSkull);
    assert.equal(other.head.getObjectByName('faceted skull').geometry,standardSkull);
    const leanMaterial=head.material,hairGeometry=hair.geometry;
    body.updateAppearance({...customized,head:1});
    assert.notEqual(head.geometry,leanSkull);
    assert.notEqual(head.geometry,standardSkull);
    assert.equal(head.material,leanMaterial);
    assert.equal(hair.geometry,hairGeometry);
    assert.equal(mesh('helmetLight'),helmet);
    assert.equal(mesh('hand wear'),hand);
    assert.equal(mesh('footwear'),shoe);
    assert.notEqual(mesh('sleeve'),sleeve);
    assert.ok(arm.quaternion.equals(armPose));
    assert.equal(mesh('gloved hand').material.color.getHex(),0x624632);
    assert.equal(other.head.getObjectByName('hair').material[0],hairMaterial[0]);
    delete kit.gear.helmet;delete kit.gear.armor;body.updateGear();
    assert.equal(hair.visible,true);
    assert.equal(mesh('covered chest details').visible,true);
    body.updateAppearance({...customized,hair:6});
    assert.equal(mesh('hair'),undefined);
    assert.equal(mesh('faceted skull'),head);
    body.pose('crouch',0);assert.ok(torso.position.y<.84);
    body.pose('stand',0);assert.equal(torso.position.y,.94);
  } finally {assets.dispose();}
});

test('wearable models leave open body space and share equipment geometry with the character preview',()=>{
  const assets=new AssetFactory();
  try {
    for (const [id,definition] of Object.entries(ballisticArmor)) {
      if (definition.slot!=='armor') continue;
      const armor=assets.prop(id);
      armor.updateMatrixWorld(true);
      const center=new Raycaster(new Vector3(0,-1,0),new Vector3(0,1,0));
      assert.equal(center.intersectObject(armor,true).length,0,id);
      assert.ok(new Box3().setFromObject(armor.getObjectByName('front armor panel')).max.z<0,id);
      assert.ok(new Box3().setFromObject(armor.getObjectByName('back armor panel')).min.z>0,id);
    }
    const pockets=(id,name)=>assets.prop(id).children.filter(node=>node.name===name).length;
    assert.equal(pockets('rigLight','magazine pouch'),4);
    assert.equal(pockets('rigStandard','utility pocket'),4);
    assert.equal(pockets('rigUtility','magazine pouch'),2);
    assert.equal(pockets('rigUtility','wide utility pouch'),2);
    assert.equal(pockets('rigUtility','utility pocket'),4);
    const helmet=assets.prop('helmetHeavy');
    helmet.updateMatrixWorld(true);
    const downOpening=new Raycaster(new Vector3(0,-1,0),new Vector3(0,1,0));
    const [ceiling]=downOpening.intersectObject(helmet,true);
    assert.equal(ceiling.object.name,'inner liner');
    const kit=characterKit('preview');
    kit.gear.helmet=stack('helmetHeavy');
    const actor=assets.actor('scav',kit);
    actor.root.updateMatrixWorld(true);
    const crown=new Box3().setFromObject(actor.head.getObjectByName('faceted skull')).max.y-
      actor.head.getObjectByName('head visuals').getWorldPosition(new Vector3()).y;
    assert.ok(ceiling.point.y>crown && ceiling.point.y<crown+.016);
    assert.equal(actor.head.getObjectByName('continuous shell').geometry,helmet.getObjectByName('continuous shell').geometry);
  } finally {assets.dispose();}
});

test('chest rigs model every storage pocket and keep clearance over the shirt and armor',()=>{
  const assets=new AssetFactory();
  try {
    for (const id of ['rigLight','rigStandard','rigUtility','rigTactical']) {
      const layout=defaultStorageLayout(id);
      const model=assets.prop(id);
      const pockets=model.children.filter(part=>part.userData.storagePart)
        .sort((a,b)=>a.userData.storagePart.index-b.userData.storagePart.index);
      assert.deepEqual(pockets.map(part=>part.userData.storagePart),
        layout.map(({columns,rows},index)=>({index,columns,rows})),id);
      for (const [i,first] of layout.entries()) for (const [j,last] of layout.entries()) {
        if (first.x+first.columns<=last.x) assert.ok(pockets[i].position.x<pockets[j].position.x,id);
        if (first.y+first.rows<=last.y) assert.ok(pockets[i].position.y>pockets[j].position.y,id);
      }
      for (const revision of ['v1','v2']) for (const armor of [undefined,'vest','armor_heavy_assault']) {
        const kit=characterKit('rig-fit');
        kit.gear.rig=stack(id);
        if (armor) kit.gear.armor=stack(armor);
        const actor=assets.humanMotionPreview(kit,'uniform',0,revision);
        try {
          actor.pose('stand',0);
          actor.root.updateMatrixWorld(true);
          const rig=actor.torso.getObjectByName(id);
          const bib=rig.getObjectByName('chest bib');
          const below=(armor?[armor]:['jacket','abdomen']).map(name=>actor.root.getObjectByName(name)).filter(Boolean);
          for (const h of [.045,.103,.143]) for (const x of [-.045,0,.045]) {
            const y=actor.torso.position.y+h;
            const [inner]=new Raycaster(new Vector3(x,y,0),new Vector3(0,0,-1)).intersectObject(bib);
            const [surface]=new Raycaster(new Vector3(x,y,-1),new Vector3(0,0,1)).intersectObjects(below,true);
            assert.ok(inner&&surface,id);
            const gap=surface.point.z-inner.point.z;
            assert.ok(gap>.001 && gap<.032,`${id} ${revision} ${armor??'shirt'}: ${gap}`);
          }
        } finally {actor.disposeSleeves();}
      }
    }
  } finally {assets.dispose();}
});

test('backpack pockets match their storage and the padding fits both uniform bodies with and without layers',()=>{
  const assets=new AssetFactory();
  try {
    for (const id of ['packSmall','packTactical','packLegacy','packPatrol','packExpedition']) {
      const layout=defaultStorageLayout(id);
      const prop=assets.prop(id);
      const sections=prop.children.filter(part=>part.userData.storagePart)
        .sort((a,b)=>a.userData.storagePart.index-b.userData.storagePart.index);
      assert.deepEqual(sections.map(part=>part.userData.storagePart),
        layout.map(({columns,rows},index)=>({index,columns,rows})),id);
      for (const revision of ['v1','v2']) for (const layered of [false,true]) {
        const kit=characterKit('pack-fit');
        kit.gear.backpack=stack(id);
        if (layered) {
          kit.gear.armor=stack('armor_heavy_assault');
          kit.gear.rig=stack('rigUtility');
        }
        const actor=assets.humanMotionPreview(kit,'uniform',0,revision);
        try {
          actor.pose('stand',0);
          actor.root.updateMatrixWorld(true);
          const mounted=actor.torso.getObjectByName(id);
          const below=['jacket','abdomen','armor_heavy_assault','rigUtility']
            .map(name=>actor.root.getObjectByName(name)).filter(Boolean);
          const pads=mounted.children.filter(part=>part.name==='contoured back pad');
          assert.equal(pads.length,2,id);
          for (const pad of pads) {
            const center=new Box3().setFromObject(pad,true).getCenter(new Vector3());
            const [inside]=new Raycaster(center.clone().setZ(0),new Vector3(0,0,1)).intersectObject(pad);
            const [layer]=new Raycaster(center.clone().setZ(1),new Vector3(0,0,-1)).intersectObjects(below,true);
            assert.ok(inside&&layer,id);
            const gap=inside.point.z-layer.point.z;
            assert.ok(gap>=0 && gap<.009,`${id} ${revision} ${layered}: ${gap}`);
          }
        } finally {actor.disposeSleeves();}
      }
    }
  } finally {assets.dispose();}
});

test('vest liners follow both uniform bodies and the heavy skirt folds out in crouch',()=>{
  const assets=new AssetFactory();
  try {
    for (const [id,definition] of Object.entries(ballisticArmor)) {
      if (definition.slot!=='armor') continue;
      for (const revision of ['v1','v2']) {
        const kit=characterKit('vest-fit');
        kit.gear.armor=stack(id);
        const actor=assets.humanMotionPreview(kit,'uniform',0,revision);
        try {
          actor.pose('stand',0);
          actor.root.updateMatrixWorld(true);
          const shirt=actor.root.getObjectByName('jacket');
          for (const side of [-1,1]) {
            const liner=actor.root.getObjectByName(side<0?'front armor panel':'back armor panel');
            const axis=new Vector3(0,0,side);
            for (const height of [.140,.185,.220]) for (const x of [-.065,0,.065]) {
              const y=actor.torso.position.y+height;
              const [inside]=new Raycaster(new Vector3(x,y,0),axis).intersectObject(liner);
              const [uniform]=new Raycaster(new Vector3(x,y,side),axis.clone().negate()).intersectObject(shirt);
              assert.ok(inside&&uniform,`${id} ${revision} panel covers ${x}, ${height}`);
              const gap=(inside.point.z-uniform.point.z)*side;
              assert.ok(gap>.002&&gap<.027,`${id} ${revision} liner gap: ${gap}`);
            }
          }
          if (id==='armor_heavy_assault') {
            const flap=actor.root.getObjectByName('armor front flap');
            assert.equal(flap.rotation.x,0);
            actor.pose('crouch',0);
            assert.ok(flap.rotation.x>.46);
            actor.pose('stand',0);
            assert.equal(flap.rotation.x,0);
          }
        } finally {actor.disposeSleeves();}
      }
    }
  } finally {assets.dispose();}
});

test('helmet crowns cover both head revisions and headset cushions sit over the ears',()=>{
  const assets=new AssetFactory(),kit=characterKit('headgear-fit');
  kit.appearance={...defaultAppearance};
  try {
    const helmets=['helmet_soft','helmet_legacy_steel','helmetLight','helmet_patrol',
      'helmet_highcut','helmetHeavy','helmet_composite','helmet_heavy_assault'];
    const down=new Vector3(0,-1,0);
    for (const revision of ['v2','v1']) for (const id of helmets) {
      kit.gear.helmet=stack(id);
      const model=assets.humanMotionPreview(kit,'uniform',0,revision);
      model.root.updateMatrixWorld(true);
      const head=model.head.getObjectByName('head visuals');
      const center=head.getWorldPosition(new Vector3());
      const skull=head.getObjectByName('faceted skull'),shell=head.getObjectByName('continuous shell');
      for (let x=-.12;x<=.12;x+=.008) for (let z=-.12;z<=.12;z+=.008) {
        const ray=new Raycaster(center.clone().add(new Vector3(x,.4,z)),down);
        const [scalp]=ray.intersectObject(skull);
        if (!scalp||scalp.point.y<center.y+.16) continue;
        const [outer]=ray.intersectObject(shell);
        assert.ok(outer&&outer.distance<scalp.distance,`${revision} ${id} exposes the scalp`);
      }
    }
    kit.gear.helmet=undefined;
    for (const id of ['headsetScout','headsetQuiet']) {
      kit.gear.headset=stack(id);
      const model=assets.humanPrototype(kit);
      const band=model.head.getObjectByName('headset headband');
      const sweptHeight=band.scale.y;
      model.updateAppearance({...kit.appearance,hair:1});
      assert.ok(band.visible&&band.scale.y<sweptHeight);
      model.root.updateMatrixWorld(true);
      const ears=[],cushions=[];
      model.head.traverse(part=>{
        if (part.name==='ear') ears.push(new Box3().setFromObject(part));
        if (part.name==='ear cushion') cushions.push(new Box3().setFromObject(part));
      });
      assert.equal(cushions.length,2);
      for (const ear of ears) assert.ok(cushions.some(cushion=>cushion.intersectsBox(ear)));

      kit.gear.helmet=stack('helmet_highcut');
      model.updateGear();
      assert.equal(model.head.getObjectByName('headset headband').visible,false);
      kit.gear.helmet=stack('helmetHeavy');
      model.updateGear();
      assert.equal(model.head.getObjectByName(id),undefined);
      kit.gear.helmet=undefined;
    }
  } finally {assets.dispose();}
});

test('helmet meshes clear the head and compatible headset meshes when worn',()=>{
  const assets=new AssetFactory(),kit=characterKit('helmet-intersections');
  const ray=new Ray(),hit=new Vector3();
  function faces(root) {
    const triangles=[];
    root.traverseVisible(mesh=>{
      if (!mesh.isMesh) return;
      const {index}=mesh.geometry,position=mesh.geometry.getAttribute('position');
      for (let i=0;i<(index?.count??position.count);i+=3) {
        const corners=[i,i+1,i+2].map(j=>new Vector3().fromBufferAttribute(position,index?.getX(j)??j)
          .applyMatrix4(mesh.matrixWorld));
        triangles.push({corners,bounds:new Box3().setFromPoints(corners),name:mesh.name});
      }
    });
    return triangles;
  }
  function cuts(from,to) {
    return from.some((point,index)=>{
      ray.origin.copy(point);
      ray.direction.subVectors(from[(index+1)%3],point);
      const length=ray.direction.length();
      if (!length) return false;
      ray.direction.divideScalar(length);
      return ray.intersectTriangle(...to,false,hit) && hit.distanceTo(point)<length;
    });
  }
  const collision=(left,right)=>left.find(a=>right.some(b=>a.bounds.intersectsBox(b.bounds)
    &&(cuts(a.corners,b.corners)||cuts(b.corners,a.corners))));
  try {
    for (const [id,definition] of Object.entries(ballisticArmor)) {
      if (definition.slot!=='helmet') continue;
      for (const revision of ['v1','v2']) for (const head of revision==='v1'?[0]:[0,1,2]) {
        kit.appearance={...defaultAppearance,head,hair:3};
        kit.gear.helmet=stack(id);
        delete kit.gear.headset;
        const actor=assets.humanPrototype(kit,'uniform',0,revision);
        try {
          actor.root.updateMatrixWorld(true);
          const helmet=faces(actor.head.getObjectByName(id));
          const scalp=faces(actor.head.getObjectByName('head geometry'));
          assert.equal(collision(helmet,scalp)?.name,undefined,`${id} ${revision} head ${head}`);
          if (!definition.headsetCompatible) continue;
          for (const model of ['headsetScout','headsetQuiet']) {
            kit.gear.headset=stack(model);
            actor.updateGear();
            actor.root.updateMatrixWorld(true);
            const headset=faces(actor.head.getObjectByName(model));
            assert.equal(collision(helmet,headset)?.name,undefined,`${id} ${revision} ${model}`);
          }
        } finally {actor.disposeSleeves();}
      }
    }
  } finally {assets.dispose();}
});

test('scavenger caps occupy a single head slot and the worn model follows the corpse gear',()=>{
  const assets=new AssetFactory();
  try {
    for (const [roll,id] of [[.30,'knitCap'],[.50,'workCap']]) {
      const kit=scavKit('scav-hat-test',()=>roll);
      assert.equal(kit.gear.helmet?.id,id);
      assert.equal(kit.gear.helmet.integrity,undefined);
      assert.equal(protectedDamage(kit,30,'head'),30);
      assert.equal(hearingFor(kit).range,1);
      assert.deepEqual([items[id].width,items[id].height],[1,1]);
      const actor=assets.actor('scav',kit);
      assert.ok(actor.head.getObjectByName(id));
      assert.ok(actor.root.getObjectByName('jacket').geometry.hasAttribute('uv'));
      kit.gear.helmet=stack('helmetHeavy');actor.updateGear();
      assert.equal(actor.head.getObjectByName(id),undefined);
      assert.ok(actor.head.getObjectByName('helmetHeavy'));
      delete kit.gear.helmet;actor.updateGear();
      assert.equal(actor.head.getObjectByName('helmetHeavy'),undefined);
    }
    const bare=scavKit('scav-bare-test',()=>.79);
    assert.equal(bare.gear.helmet,undefined);
  } finally {assets.dispose();}
});

test('knife blade tapers from its faces to the lower edge and tip',() => {
  const assets=new AssetFactory();
  try {
    const knife=assets.knife(false);
    const blade=knife.getObjectByName('blade');
    const vertices=blade.geometry.getAttribute('position');
    let faceHalfDepth=0, edgeHalfDepth=0, tipHalfDepth=0;
    for (let i=0;i<vertices.count;i++) {
      const halfDepth=Math.abs(vertices.getX(i));
      faceHalfDepth=Math.max(faceHalfDepth,halfDepth);
      if (vertices.getY(i)<-.0439) edgeHalfDepth=Math.max(edgeHalfDepth,halfDepth);
      if (vertices.getZ(i)<-.2119) tipHalfDepth=Math.max(tipHalfDepth,halfDepth);
    }
    assert.ok(faceHalfDepth>.007);
    assert.ok(edgeHalfDepth>0 && edgeHalfDepth<faceHalfDepth/10);
    assert.equal(tipHalfDepth,edgeHalfDepth);
    for (const detail of ['blade-channel','handle-pin','tail-mark']) {
      const [left,right]=knife.getObjectByName(detail).children;
      assert.equal(left.geometry,right.geometry);
      assert.equal(left.position.x,-right.position.x);
    }
  } finally {
    assets.dispose();
  }
});

test('first-person grips keep the wrist, palm and separate finger segments connected',() => {
  const assets=new AssetFactory();
  try {
    const check=(root,prefix,sleeve,palm,thumb)=>{
      root.updateMatrixWorld(true);
      const wrist=prefix+'-wrist';
      const join=(a,b)=>{
        const first=root.getObjectByName(a),second=root.getObjectByName(b);
        assert.ok(first?.isMesh && second?.isMesh,`${a} / ${b}`);
        assert.ok(new Box3().setFromObject(first,true).intersectsBox(new Box3().setFromObject(second,true)),`${a} / ${b}`);
      };
      assert.equal(root.getObjectByName(sleeve)?.geometry.groups.length,2);
      join(sleeve,wrist);
      join(wrist,palm);
      join(palm,thumb+'-base');
      join(thumb+'-base',thumb+'-tip');
      for (const digit of ['index','middle','ring','little']) {
        const [base,middle,tip]=['base','middle','tip'].map(stage=>prefix==='right'
          ? `fingers-${stage}-${digit}` : `${prefix}-${digit}-${stage}`);
        join(palm,base);
        join(base,middle);
        join(middle,tip);
      }
    };
    const knife=assets.knife();
    check(knife,'right','sleeve','mitt','thumb');
    check(knife,'left','left-sleeve','left-mitt','left-thumb');
    const rig=new KnifeViewModel(assets.knife());
    check(rig.root,'right','sleeve','mitt','thumb');
    rig.dispose();
    assert.equal(assets.knife(false).getObjectByName('right-hand'),undefined);
    for (const id of Object.keys(weapons)) {
      const held=assets.gun(id).root;
      check(held,'grip','grip-sleeve','grip-glove','grip-thumb');
      check(held,'support','support-sleeve','support-glove','support-thumb');
      assert.equal(assets.gun(id,false).root.getObjectByName('firing-hand'),undefined);
    }
    const factory=assets.gun('ar56').root;
    const modular=assets.gun('ar56',true,{...stack('ar56'),attachments:{
      handguard:stack('handguard_ar56_modular'),foregrip:stack('foregrip_skeleton'),
    }}).root;
    for (const rifle of [factory,modular]) {
      assert.ok(rifle.getObjectByName('grip-back-panel')?.isMesh);
      assert.ok(rifle.getObjectByName('support-palm-pad')?.isMesh);
      check(rifle,'support','support-sleeve','support-glove','support-thumb');
    }
    assert.deepEqual(modular.getObjectByName('grip-wrist-pivot').position,factory.getObjectByName('grip-wrist-pivot').position);
    assert.notDeepEqual(modular.getObjectByName('support-wrist-pivot').position,factory.getObjectByName('support-wrist-pivot').position);
  } finally {
    assets.dispose();
  }
});

test('the player and first-person hands share sleeve, cuff, glove and skin materials',()=>{
  const assets=new AssetFactory();
  try {
    const kit=characterKit('player-arm-palette');
    const body=assets.humanPrototype(kit);
    const guns=Object.keys(weapons).map(id=>assets.gun(id).root);
    const knife=new KnifeViewModel(assets.knife());
    const throwableArm=assets.gun('k9').root.getObjectByName('firing-hand').clone();
    const gunParts=guns.map(root=>{
      const protectedParts=[];
      root.traverse(part=>{
        if (part.isMesh&&!part.userData.armMaterialSlots) protectedParts.push([part,part.material]);
      });
      return protectedParts;
    });
    const outfits=[defaultAppearance,{...defaultAppearance,upper:1,gloves:1,skin:4},defaultAppearance];
    for (const appearance of outfits) {
      body.updateAppearance(appearance);
      const palette=playerArmPalette(appearance);
      const sleeve=body.root.getObjectByName('sleeve').material;
      const cuff=body.root.getObjectByName('sleeve cuff').material;
      const hand=body.root.getObjectByName('gloved hand').material;
      assert.equal(sleeve.color.getHex(),palette.sleeve);
      assert.equal(cuff.color.getHex(),palette.cuff);
      assert.equal(hand.color.getHex(),palette.glove);
      for (const model of [...guns,knife.root,throwableArm]) {
        assets.applyArmPalette(model,palette);
        let slotsSeen=0;
        model.traverse(part=>{
          const slots=part.userData.armMaterialSlots;
          if (!slots) return;
          assert.deepEqual(Array.isArray(part.material)?part.material:[part.material],
            slots.map(slot=>({sleeve,cuff,glove:hand,palm:hand})[slot]));
          slotsSeen+=slots.length;
        });
        assert.ok(slotsSeen>=4);
      }
    }
    for (const parts of gunParts) for (const [part,material] of parts) assert.equal(part.material,material);
    knife.dispose();
    body.disposeSleeves();
  } finally {assets.dispose();}
});

test('weapon paint UVs are baked onto every part without touching shared primitives',() => {
  const assets=new AssetFactory();
  try {
    const shared=assets.geometry.barrel;
    for (const id of ['p12','ar56','akm','k9','mp5','g36c','sks','uzi','scar']) {
      let parts=0;
      assets.gun(id,false).root.traverse(part=>{
        if (!part.isMesh || !part.geometry.attributes.position) return;
        const uv=part.geometry.attributes.uv;
        assert.ok(uv,`uv missing on ${id}:${part.name}`);
        assert.equal(uv.count,part.geometry.attributes.position.count);
        for (let i=0;i<uv.count;i++) {
          const u=uv.getX(i),v=uv.getY(i);
          assert.ok(Number.isFinite(u)&&Number.isFinite(v),`non-finite uv on ${id}:${part.name}`);
          assert.ok(Math.abs(u)<4&&Math.abs(v)<4,`uv out of range on ${id}:${part.name}`);
        }
        parts++;
      });
      assert.ok(parts>=28,`${id} should expose a full set of parts`);
    }
    /* 共享图元仍要留着 0–1 的原始 UV，否则整张地图的圆柱都会被改成米制。 */
    const uv=shared.attributes.uv;
    for (let i=0;i<uv.count;i++) {
      assert.ok(uv.getX(i)>=-.001&&uv.getX(i)<=1.001,'shared cylinder uv was mutated');
      assert.ok(uv.getY(i)>=-.001&&uv.getY(i)<=1.001,'shared cylinder uv was mutated');
    }
  } finally {
    assets.dispose();
  }
});

test('paint falls back to factory colours until a texture is registered',() => {
  const assets=new AssetFactory();
  try {
    const painted=assets.gun('akm',false,{id:'akm',key:'paint',qty:1,finish:'city'}).root;
    let meshes=0;
    painted.traverse(part=>{
      if (!part.isMesh || !part.geometry.attributes.position) return;
      const materials=Array.isArray(part.material) ? part.material : [part.material];
      for (const material of materials) assert.equal(material.map??null,null);
      meshes++;
    });
    assert.ok(meshes>=28);
  } finally {
    assets.dispose();
  }
});

test('Zero Frequency keeps tailored AKM parts and uses solid colors on the other compatible attachments',()=>{
  const assets=new AssetFactory();
  const color=(root,name)=>root.getObjectByName(name).material.color.getHex();
  const mounted=(id,attachments,finish)=>assets.gun(id,false,{...stack(id),attachments,finish}).root;
  try {
    for (const [id,body] of [['stock_test_01','stock-shell'],['stock_test_02','stock-frame']]) {
      const attachments={stock:stack(id)};
      const painted=mounted('akm',attachments,'zero-frequency').getObjectByName(id);
      const standalone=assets.attachment(id);
      assert.equal(color(painted,body),zeroFrequencyPalette.ice);
      assert.equal(color(painted,'stock-collar'),zeroFrequencyPalette.graphite);
      assert.equal(color(painted,'stock-shoulder-pad'),color(standalone,'stock-shoulder-pad'));
      assert.equal(color(mounted('akm',attachments,'city').getObjectByName(id),body),skins.city.attachmentColors.stock);
      for (const root of [mounted('akm',attachments),mounted('ar56',attachments,'zero-frequency')]) {
        assert.equal(color(root.getObjectByName(id),body),color(standalone,body));
      }
    }
    const id='handguard_akm_modular';
    const attachments={handguard:stack(id),foregrip:stack('foregrip_test_01'),optic:stack('optic_test_01')};
    const painted=mounted('akm',attachments,'zero-frequency');
    const plain=mounted('akm',attachments);
    const guardColors=root=>root.getObjectByName(id).children.filter(part=>part.isMesh)
      .map(part=>part.material.color.getHex());
    assert.equal(guardColors(painted).filter(hex=>hex===zeroFrequencyPalette.cyan).length,2);
    assert.ok(guardColors(painted).includes(zeroFrequencyPalette.ice));
    assert.ok(!guardColors(plain).includes(zeroFrequencyPalette.ice));
    const fallback=skins['zero-frequency'].attachmentColors;
    assert.equal(color(painted,'foregrip-handle'),fallback.foregrip);
    assert.notEqual(painted.getObjectByName('reflex-housing').material,plain.getObjectByName('reflex-housing').material);
    assert.equal(painted.getObjectByName('reflex-dot').material,plain.getObjectByName('reflex-dot').material);
    painted.updateMatrixWorld(true);
    plain.updateMatrixWorld(true);
    assert.deepEqual(painted.getObjectByName('foregrip-mount').getWorldPosition(new Vector3()),
      plain.getObjectByName('foregrip-mount').getWorldPosition(new Vector3()));
  } finally { assets.dispose(); }
});

test('standard AKM skin uses one theme color per replacement shell and preserves stock hardware',()=>{
  const assets=new AssetFactory();
  try {
    const theme=skins.city.attachmentColors;
    const entry={...stack('akm'),attachments:{
      handguard:stack('handguard_akm_modular'),foregrip:stack('foregrip_test_01'),stock:stack('stock_heavy'),reargrip:stack('reargrip_light'),
    }};
    const plain=assets.gun('akm',false,entry).root;
    const city=assets.gun('akm',false,{...entry,finish:'city'}).root;
    const guard=city.getObjectByName('handguard_akm_modular');
    assert.equal(guard.children.length,plain.getObjectByName(guard.name).children.length);
    assert.equal(guard.children[0].material.color.getHex(),theme.handguard);
    assert.equal(guard.children[1].material.color.getHex(),theme.handguard);
    for (const [part,expected] of [['stock-shell',theme.stock],['foregrip-handle',theme.foregrip],['rear-grip-body',theme.reargrip]]) {
      const material=[city.getObjectByName(part).material].flat()[0];
      assert.equal(material.color.getHex(),expected);
      assert.equal(material.map,null);
    }
    assert.equal(city.getObjectByName('stock-shoulder-pad').material,plain.getObjectByName('stock-shoulder-pad').material);
  } finally {assets.dispose();}
});

test('paint leaves the hands on factory colours',() => {
  const parts=new ModelParts({box:new BoxGeometry(),barrel:new CylinderGeometry(.5,.5,1,8)},()=>({tag:'factory'}));
  try {
    const {root}=parts.build(weaponRecipes.akm,true,{material:()=>({tag:'skin'})});
    for (const name of ['firing-hand','support-hand']) {
      const hand=root.getObjectByName(name);
      assert.ok(hand);
      let count=0;
      hand.traverse(mesh=>{
        if (!mesh.isMesh) return;
        const materials=Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) assert.equal(material.tag,'factory',`${mesh.name} was painted`);
        count++;
      });
      assert.ok(count>=17);
    }
    for (const name of ['stock','receiver']) {
      const mesh=root.getObjectByName(name);
      if (!mesh) continue;
      const materials=Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) assert.equal(material.tag,'skin',`${name} should be painted`);
    }
  } finally {
    parts.dispose();
  }
});

test('every weapon part lands in a paint zone',() => {
  const assets=new AssetFactory();
  try {
    for (const id of ['p12','k9','ar56','akm','sks','mp5','uzi','g36c','scar']) {
      const seen=new Set();
      assets.gun(id,false).root.traverse(part=>{
        if (!part.isMesh || !part.geometry.attributes.position || part.name==='flash') return;
        assert.ok(isZone(part.userData.zone),`${id}:${part.name} 没有分区`);
        seen.add(part.userData.zone);
      });
      /* 长枪至少有托／身／匣／管四个区；手枪缺托缺匣，用 4 个区当底线。 */
      assert.ok(seen.size>=4,`${id} 只用到 ${seen.size} 个分区`);
    }
  } finally {
    assets.dispose();
  }
});

test('paint zones follow assembly groups and keep sights off the paint',() => {
  const assets=new AssetFactory();
  try {
    const zoneOf=(id,name)=>{
      const mesh=assets.gun(id,false).root.getObjectByName(name);
      assert.ok(mesh,`${id} 缺少 ${name}`);
      return mesh.userData.zone;
    };
    assert.equal(zoneOf('akm','stock'),'stock');
    assert.equal(zoneOf('akm','receiver'),'body');
    assert.equal(zoneOf('akm','magazine'),'magazine');
    assert.equal(zoneOf('akm','lower-handguard'),'handguard');
    assert.equal(zoneOf('akm','barrel'),'barrel');
    assert.equal(zoneOf('akm','rear-sight-left'),'hardware');
    /* 平铺结构靠名字和 overrides 认区 */
    assert.equal(zoneOf('p12','forward-tube'),'barrel');
    assert.equal(zoneOf('p12','lower-tube'),'barrel');
    assert.equal(zoneOf('mp5','side-stamping'),'body');
    /* 导轨类无论在哪个组里都是五金 */
    assert.equal(zoneOf('scar','handguard-rail'),'hardware');
    assert.equal(zoneOf('k9','front-sight-post'),'hardware');
  } finally {
    assets.dispose();
  }
});

test('hands carry no paint zone',() => {
  const assets=new AssetFactory();
  try {
    const held=assets.gun('akm',true).root;
    for (const name of ['grip-glove','support-sleeve']) {
      const mesh=held.getObjectByName(name);
      assert.ok(mesh,`missing ${name}`);
      assert.equal(mesh.userData.zone,undefined,`${name} 不该有分区`);
    }
  } finally {
    assets.dispose();
  }
});

test('zone styles decide what gets painted, tinted or left alone',() => {
  const assets=new AssetFactory();
  try {
    const painted=assets.gun('akm',false,{id:'akm',key:'city',qty:1,finish:'city'}).root;
    const plain=assets.gun('akm',false).root;
    const part=(root,name)=>{
      const node=root.getObjectByName(name);
      assert.ok(node,`缺少 ${name}`);
      return (Array.isArray(node.material) ? node.material[0] : node.material);
    };
    /* 枪管与五金保持原厂材质本身，连实例都复用 */
    assert.equal(part(painted,'barrel'),part(plain,'barrel'),'枪管应是原厂');
    assert.equal(part(painted,'front-sight-post'),part(plain,'front-sight-post'),'准星应是原厂');
    /* 枪托压纯色但不贴图，尾垫靠 keep 留在原厂 */
    const stock=part(painted,'stock'), plainStock=part(plain,'stock');
    assert.notEqual(stock,plainStock,'枪托应换成涂装材质');
    assert.equal(stock.map??null,null,'纯色区不该贴图');
    assert.notEqual(stock.color.getHexString(),plainStock.color.getHexString());
    assert.equal(part(painted,'stock-buttpad'),part(plain,'stock-buttpad'),'尾垫应保留原厂');
    /* 握把弹匣压得比枪托深 */
    const luma=color=>color.r*.2126+color.g*.7152+color.b*.0722;
    assert.ok(luma(part(painted,'magazine').color)<luma(stock.color),'弹匣应比枪托深');
    assert.ok(luma(part(painted,'grip').color)<luma(stock.color),'握把应比枪托深');
    /* 纯色区的每个部件仍各自独立着色，不会塌成一块同色 */
    assert.notEqual(part(painted,'stock').color.getHexString(),part(painted,'lower-handguard').color.getHexString());
  } finally {
    assets.dispose();
  }
});

test('Every standard skin series sells one separate finish per supported firearm',()=>{
  const def=items.skin_akm_city;
  assert.equal(def.skin,'city');
  assert.equal(new Set(seriesSkinVariants.map(variant=>variant.skin)).size,seriesSkinVariants.length);
  for (const series of Object.keys(skinSeriesInfo))
    assert.deepEqual(seriesSkinVariants.filter(variant=>variant.series===series).map(variant=>variant.weapon).sort(),Object.keys(cityFinishByWeapon).sort());
  for (const {weapon,skin,item,series} of seriesSkinVariants) {
    const offer=items[item];
    assert.ok(offer.name.endsWith(items[weapon].name));
    assert.equal(offer.price,40000);
    assert.equal(offer.kind,'skin');
    assert.equal(offer.stack,1);
    assert.equal(offer.width,1);
    assert.equal(offer.height,1);
    assert.equal(offer.skin,skin);
    assert.ok(isSkin(skin));
    assert.equal(skins[skin].tier,'standard');
    assert.equal(skins[skin].artwork,series);
    assert.deepEqual(Object.keys(weapons).filter(id=>supportsSkin(skin,id)),[weapon]);
  }
  assert.deepEqual(Object.keys(weapons).filter(id=>supportsSkin('zero-frequency',id)),['akm']);
  assert.deepEqual(Object.keys(weapons).filter(id=>supportsSkin('violet-protocol',id)),['scar']);
  assert.equal(supportsSkin('city','knife'),false);
  assert.deepEqual(new Set(Object.values(skins).map(skin=>skin.tier)),new Set(['standard','premium','refined']));
  const elena=vendors.find(vendor=>vendor.id==='elena');
  /* 伊莲娜的货架还挂了异常饰品，这里只锁定涂装部分 */
  assert.deepEqual(elena.offers.filter(([id])=>items[id].kind==='skin'),[
    ...seriesSkinVariants.map(({item})=>[item,1]),['skin_akm_zero_frequency',1],['skin_scar_violet_protocol',1],['skin_ar56_candy_riot',1],
  ]);
  /* 异常饰品第一轮的唯一获取途径：伊莲娜限量出售 */
  assert.ok(elena.offers.some(([id])=>id==='charm_thief_hand'),'窃财之手应在伊莲娜货架上');
  assert.equal(merchantRestock.elena?.limits.charm_thief_hand,1,'饰品按轮限购');
  /* 不能反过来卖给她：否则买入再卖出会绕成一条无意义但会误导的路径 */
  assert.equal(merchantBuys('elena','skin_akm_city'),false);
});

test('All standard skin series paint each firearm while retaining barrel hardware',()=>{
  const surfaces={
    akm:['receiver','receiver'], ar56:['receiver','graphite'], g36c:['receiver','graphite'],
    k9:['slide','slide'], sks:['receiver-cover','gunmetal'], mp5:['upper-shell','steel'],
    uzi:['receiver','steel'], p12:['receiver','iron'], scar:['receiver','sand'], mk47:['upper-receiver','black'],
  };
  const hardware=root=>{
    const materials=[];
    root.traverse(part=>{
      if (part.isMesh && ['barrel','hardware'].includes(part.userData.zone)) materials.push(...[part.material].flat());
    });
    return materials;
  };
  const assets=new AssetFactory();
  try {
    for (const [id,[name,slot]] of Object.entries(surfaces)) {
      const plain=assets.gun(id,false).root;
      for (const {skin:finish} of seriesSkinVariants.filter(variant=>variant.weapon===id)) {
        const painted=assets.gun(id,false,{...stack(id),finish}).root;
        const main=painted.getObjectByName(name);
        assert.equal(skinZoneStyle(finish,id,main.userData.zone,slot,name).mode,'paint',finish);
        const before=hardware(plain),after=hardware(painted);
        assert.equal(before.length,after.length,finish);
        assert.ok(after.every((material,index)=>material===before[index]),finish);
      }
    }
  } finally { assets.dispose(); }
});

test('firearms without optic slots can change their appearance in the workbench',()=>{
  for (const id of ['k9','p12','sks']) {
    const profile=newProfile();
    const item=stack(id);
    assert.equal(insert(profile.stash,item),1);
    assert.ok(canCustomizeWeapon(id));
    assert.deepEqual(weaponSlots(id),id==='p12'?['muzzle']:[]);
    const result=modifyWeapon(profile.stash,item.key,{},true);
    assert.ok(result.ok);
    assert.equal(result.gun.rounds,item.rounds);
    assert.equal(modifyWeapon(profile.stash,item.key,{optic:{id:'optic_test_01'}}).ok,false);
  }
});

test('Violet Protocol colors SCAR-L furniture without changing its geometry or hardware',()=>{
  const def=items.skin_scar_violet_protocol;
  assert.equal(skins[def.skin].previewWeapon,'scar');
  assert.match(def.name,/SCAR-L/);
  const assets=new AssetFactory();
  const finish=def.skin;
  try {
    const plain=assets.gun('scar',false).root;
    const painted=assets.gun('scar',false,undefined,finish).root;
    for (const name of ['receiver','receiver-lower','stock-body','magazine','grip']) {
      const original=plain.getObjectByName(name), surface=painted.getObjectByName(name);
      assert.equal(surface.geometry,original.geometry,name);
      assert.ok(surface.position.equals(original.position),name);
      assert.notEqual(surface.material,original.material,name);
    }
    for (const name of ['barrel','muzzle-device','top-rail','front-sight-post','butt-pad','vent-1']) {
      assert.equal(painted.getObjectByName(name).material,plain.getObjectByName(name).material,name);
    }
    const other=assets.gun('akm',false,undefined,finish).root;
    assert.deepEqual(other.getObjectByName('receiver').material,assets.gun('akm',false).root.getObjectByName('receiver').material);
  } finally {
    assets.dispose();
  }
});

test('Candy Riot has artwork for every compatible M4A1 accessory',()=>{
  const assets=new AssetFactory();
  const finish=items.skin_ar56_candy_riot.skin;
  const guard=stack('handguard_ar56_modular');
  const base={handguard:guard};
  try {
    assert.equal(skins[finish].tier,'refined');
    assert.deepEqual(Object.keys(weapons).filter(id=>supportsSkin(finish,id)),['ar56']);
    const original=assets.gun('ar56',false).root;
    const painted=assets.gun('ar56',false,undefined,finish).root;
    for (const part of ['receiver','handguard','magazine','stock-top','grip']) {
      const before=original.getObjectByName(part),after=painted.getObjectByName(part);
      assert.equal(after.geometry,before.geometry,part);
      assert.ok([after.material].flat()[0].name.startsWith('candy-riot:'),part);
    }
    for (const {id,slot} of attachmentIds.flatMap(id=>weaponSlots('ar56',base)
      .filter(slot=>acceptsMod('ar56',slot,id,base)).map(slot=>({id,slot})))) {
      const raw=assets.attachment(id),skinned=assets.attachment(id,finish);
      let count=0;
      skinned.traverse(node=>{
        if (node.isMesh && [node.material].flat()[0].name.startsWith('candy-riot:')) count++;
      });
      assert.ok(count>0,id);
      assert.ok(new Box3().setFromObject(raw).equals(new Box3().setFromObject(skinned)),id);
      if (slot==='optic') {
        const reticle=raw.getObjectByName(id==='optic_test_01'?'reflex-dot':id==='optic_test_02'?'holographic-dot':'optic-reticle');
        assert.equal(skinned.getObjectByName(reticle.name).material,reticle.material,id);
      }
    }
  } finally { assets.dispose(); }
});

test('Violet Protocol follows each compatible SCAR-L attachment and preserves its fit',()=>{
  const assets=new AssetFactory();
  try {
    for (const slot of weaponSlots('scar')) {
      for (const id of attachmentIds.filter(id=>acceptsMod('scar',slot,id))) {
        const entry={...stack('scar'),attachments:{[slot]:stack(id)}};
        const plain=assets.gun('scar',true,entry);
        const painted=assets.gun('scar',true,{...entry,finish:'violet-protocol'});
        const before=plain.root.getObjectByName(id),after=painted.root.getObjectByName(id);
        assert.ok(before && after,id);
        assert.ok(before.position.equals(after.position),id);
        assert.ok(before.scale.equals(after.scale),id);
        assert.ok(before.quaternion.equals(after.quaternion),id);
        assert.equal(plain.sightHeight,painted.sightHeight,id);
        assert.ok(plain.flash.position.equals(painted.flash.position),id);
        const parts=[];
        before.traverse(node=>{if (node.isMesh) parts.push(node);});
        let index=0,colored=false;
        after.traverse(node=>{
          if (!node.isMesh) return;
          const original=parts[index++];
          assert.equal(node.name,original.name,id);
          assert.equal(node.geometry,original.geometry,id);
          const material=[node.material].flat()[0], base=[original.material].flat()[0];
          if (material.isMeshBasicMaterial || /lens|glass|dot|reticle|shoulder-pad|mount-collar/.test(node.name))
            assert.equal(material,base,`${id}:${node.name}`);
          if (material!==base) colored=true;
        });
        assert.ok(colored,`${id} should inherit the skin`);
      }
    }
    const mk47={...stack('mk47'),finish:'violet-protocol',attachments:{stock:stack('stock_test_01')}};
    const shell=assets.gun('mk47',false,mk47).root.getObjectByName('stock-shell');
    assert.equal(shell.material,assets.attachment('stock_test_01').getObjectByName('stock-shell').material);
  } finally {
    assets.dispose();
  }
});

test('stamina charms: one slot, three wear models',()=>{
  const ids=['charm_restless_heart','charm_craven_tail','charm_borrowed_lung'];
  for (const id of ids) {
    const def=items[id];
    assert.equal(def.kind,'charm',id+' 必须是饰品');
    assert.equal(def.cat,'occult',id+' 归类为神秘学，伊莲娜才收');
    assert.equal(def.stack,1);
    assert.ok(charmRules[id],id+' 需要有消耗规则');
    assert.ok(vendors.find(v=>v.id==='elena').offers.some(([key])=>key===id),id+' 应在伊莲娜货架');
    assert.equal(merchantRestock.elena?.limits[id],1,id+' 按轮限购一件');
  }
  /* 持续型按分钟磨损，触发型与主动型按次扣 */
  assert.deepEqual(charmRules.charm_restless_heart,{meter:'drain',drainPerMinute:charmDrainPerMinute});
  assert.equal(charmDrainPerMinute,5,'持续型每分钟磨 5 点');
  assert.equal(charmLifeText(charmMaxDurability,'charm_thief_hand'),'约 20 分钟','满耐久 20 分钟');
  assert.equal(charmRules.charm_craven_tail.meter,'charge');
  assert.equal(charmRules.charm_craven_tail.cost,50);
  assert.equal(charmRules.charm_craven_tail.cooldown,90);
  assert.equal(charmLifeText(charmMaxDurability,'charm_craven_tail'),'约 2 次','尾巴满耐久 2 次');
  assert.equal(charmRules.charm_borrowed_lung.cost,12);
  assert.equal(charmRules.charm_borrowed_lung.cooldown,60);
  /* 主动型共用同一个键位（V），同时只该装备一件 */
  assert.deepEqual(Object.keys(charmRules).filter(id=>charmRules[id].active),['charm_borrowed_lung','charm_molt'],'借来的肺与蜕壳共用 V 键');

  const kit=characterKit('charm-heart');
  kit.gear.charm=stack('charm_restless_heart');
  assert.equal(sprintSpeedScale(kit),1.05,'冲刺速度 +5%');
  assert.equal(sprintDrainScale(kit),.9,'冲刺体力消耗 -10%');
  assert.equal(staminaRegenScale(kit),.85,'体力自然恢复 -15%');
  assert.equal(searchTimeScale(kit),1,'不能把窃财之手的效果串过来');
  assert.equal(reloadTimeScale(kit),1);

  const plain=characterKit('charm-none');
  for (const scale of [sprintSpeedScale,sprintDrainScale,staminaRegenScale,searchTimeScale,reloadTimeScale])
    assert.equal(scale(plain),1,'没装备饰品时所有倍率都是 1');
});

test('third batch charms: load stone, blood leech and sleepless eye',()=>{
  const ids=['charm_burden_stone','charm_blood_leech','charm_sleepless_eye'];
  const prices={'charm_burden_stone':12000,'charm_blood_leech':10000,'charm_sleepless_eye':160000};
  for (const id of ids) {
    const def=items[id];
    assert.equal(def.kind,'charm',id+' 必须是饰品');
    assert.equal(def.cat,'occult',id+' 归类为神秘学，伊莲娜才收');
    assert.equal(def.stack,1);
    assert.equal(def.price,prices[id],id+' 价格');
    assert.ok(charmRules[id],id+' 需要有消耗规则');
    assert.ok(vendors.find(v=>v.id==='elena').offers.some(([key])=>key===id),id+' 应在伊莲娜货架');
    assert.equal(merchantRestock.elena?.limits[id],1,id+' 按轮限购一件');
  }
  /* 驮罪石：持续型，负重上限抬高、移速下调 */
  assert.deepEqual(charmRules.charm_burden_stone,{meter:'drain',drainPerMinute:charmDrainPerMinute});
  /* 饥血蛭：按次扣，无冷却 */
  assert.equal(charmRules.charm_blood_leech.meter,'charge');
  assert.equal(charmRules.charm_blood_leech.cost,12);
  assert.equal(charmRules.charm_blood_leech.cooldown,undefined);
  /* 不眠之眼：按标记数动态扣 */
  assert.equal(charmRules.charm_sleepless_eye.meter,'mark');
  assert.equal(charmLifeText(100,'charm_sleepless_eye'),'按标记数消耗');

  const stone=characterKit('charm-stone');
  stone.gear.charm=stack('charm_burden_stone');
  assert.equal(burdenLoadScale(stone),1.15,'驮罪石负重上限 +15%');
  assert.equal(moveSpeedScale(stone),.95,'驮罪石移速 -5%');
  assert.equal(burdenLoadScale(characterKit('charm-none')),1);

  const leech=characterKit('charm-leech');
  leech.gear.charm=stack('charm_blood_leech');
  assert.equal(healScale(leech),1.20,'饥血蛭治疗量 +20%');
  assert.equal(healScale(characterKit('charm-none')),1);

  /* 不眠之眼：0 个不耗，N 个按 0.1×2^(N−1) 每秒扣 */
  assert.equal(charmEyeWearBase,.1);
  assert.equal(eyeWearPerSecond(0),0,'没有标记不耗耐久');
  assert.equal(eyeWearPerSecond(1),.1);
  assert.equal(eyeWearPerSecond(2),.2);
  assert.equal(eyeWearPerSecond(5),1.6);
  assert.equal(eyeWearPerSecond(10),51.2);
});

test('every charm carries an effect line built from the live constants',()=>{
  const charms=Object.entries(items).filter(([,def])=>def.kind==='charm').map(([id])=>id);
  assert.equal(charms.length,11,'十一件饰品都要有效果说明');
  for (const id of charms) {
    const text=charmEffectText[id];
    assert.ok(text,id+' 缺少效果说明');
    assert.ok(!/\d{5,}/.test(text),id+' 的效果说明不像是由常量拼出来的');
  }
  /* 文案里的关键数字必须与平衡常量一致，避免改了数值忘了改说明 */
  assert.match(charmEffectText.charm_thief_hand,/×0\.80/);
  assert.match(charmEffectText.charm_thief_hand,/×1\.20/);
  assert.match(charmEffectText.charm_craven_tail,/30%/);
  assert.match(charmEffectText.charm_craven_tail,/90 秒/);
  assert.match(charmEffectText.charm_borrowed_lung,/8 秒/);
  assert.match(charmEffectText.charm_burden_stone,/×1\.15/);
  assert.match(charmEffectText.charm_blood_leech,/×1\.20/);
  assert.match(charmEffectText.charm_blood_leech,/12 点耐久/);
  assert.match(charmEffectText.charm_sleepless_eye,/55 米/);
  assert.match(charmEffectText.charm_scapegoat,/60 秒/);
  assert.match(charmEffectText.charm_molt,/45 秒/);
  assert.match(charmEffectText.charm_silent_tongue,/生命上限 −20%/);
  assert.match(charmEffectText.charm_glut_sac,/首件需 1200 CR 以上/);
  assert.match(charmEffectText.charm_glut_sac,/死亡则全部丢失/);
});

test('injury charms: scapegoat, molt and silent tongue',()=>{
  const prices={'charm_scapegoat':64000,'charm_molt':48000,'charm_silent_tongue':40000};
  for (const [id,price] of Object.entries(prices)) {
    const def=items[id];
    assert.equal(def.kind,'charm',id+' 必须是饰品');
    assert.equal(def.cat,'occult',id+' 归入神秘学');
    assert.equal(def.stack,1);
    assert.equal(def.price,price,id+' 价格');
    assert.ok(charmRules[id],id+' 需要有消耗规则');
    assert.ok(vendors.find(v=>v.id==='elena').offers.some(([key])=>key===id),id+' 应在伊莲娜货架');
    assert.equal(merchantRestock.elena?.limits[id],1,id+' 按轮限购一件');
  }
  /* 替罪人偶：只拦骨折，拦到才扣 20，CD 60 */
  assert.deepEqual(charmRules.charm_scapegoat,{meter:'charge',cost:20,cooldown:60});
  assert.equal(charmLifeText(charmMaxDurability,'charm_scapegoat'),'约 5 次');
  /* 蜕壳：主动清流血，25 点/次，CD 45 */
  assert.deepEqual(charmRules.charm_molt,{meter:'charge',cost:25,cooldown:45,active:true});
  assert.equal(charmLifeText(charmMaxDurability,'charm_molt'),'约 4 次');
  /* 缄默之舌：压重伤操控惩罚，20 点/次，CD 90 */
  assert.deepEqual(charmRules.charm_silent_tongue,{meter:'charge',cost:20,cooldown:90});
  assert.equal(charmLifeText(charmMaxDurability,'charm_silent_tongue'),'约 5 次');
});

test('injury state supports clear and suppression for charms',()=>{
  const injuries=new Injuries();
  assert.equal(injuries.clear('fracture'),false,'没骨折时清理应返回 false');
  injuries.add('fracture');
  assert.equal(injuries.fractured,true);
  assert.equal(injuries.clear('fracture'),true,'替罪人偶能撤掉刚施加的骨折');
  assert.equal(injuries.fractured,false);

  injuries.add('bleeding');
  assert.equal(injuries.bleeding,true);
  assert.equal(injuries.clear('bleeding'),true,'蜕壳能清掉流血');
  assert.equal(injuries.update(1),0,'清掉流血后不再持续扣血');

  injuries.add('severe');
  assert.equal(injuries.impaired,true);
  assert.equal(injuries.healthFactor,.8);
  injuries.suppress('severe',60);
  assert.equal(injuries.impaired,false,'缄默之舌压住操控惩罚');
  assert.equal(injuries.healthFactor,.8,'生命上限惩罚不受压制影响');
  assert.equal(injuries.readings().find(reading=>reading.kind==='severe').suppressedFor,60,'HUD 显示压制剩余秒数');
});

test('gluttonous sac only accepts increasingly valuable single collectibles',()=>{
  const sac=stack('charm_glut_sac');
  assert.equal(isGlutSac(sac.id),true);
  assert.equal(sacThreshold(sac),1200,'首件门槛 1,200 CR');
  const verdict=(id,qty=1)=>sacVerdict(sac,stack(id,qty));

  assert.equal(verdict('k9').reason,'insult','武器不入口');
  assert.equal(verdict('junkCase').reason,'insult','容器不入口');
  assert.equal(verdict('bandage',2).reason,'insult','整叠不收');
  const bored=verdict('relay');
  assert.equal(bored.reason,'bored','回收价太低');
  assert.equal(bored.message,'它对此毫无兴趣。');

  const first=stack('elec01'),firstValue=sacValue(first);
  assert.equal(sacVerdict(sac,first).ok,true);
  assert.equal(swallow(sac,first),true);
  assert.equal(sacContents(sac).length,1);
  assert.equal(first.x,undefined,'入囊后不再占格子坐标');
  assert.equal(sacThreshold(sac),firstValue+1,'下一件必须严格更贵');

  const equal=sacVerdict(sac,stack('elec01'));
  assert.equal(equal.reason,'tasted');
  assert.equal(equal.message,'它已经尝过更好的东西。');

  swallow(sac,stack('antiq02'));
  swallow(sac,stack('med06'));
  swallow(sac,stack('lux02'));
  assert.equal(sacContents(sac).length,4,'四个槽');
  assert.equal(sacVerdict(sac,stack('odd02')).reason,'full','满了不能再吃');
  assert.equal(sacLoot(sac).length,4);
  assert.equal(sacContents(sac).length,0,'结算后清空');

  /* 存档保留吞下的内容与顺序 */
  const profile=newProfile();
  profile.kit.gear.charm=stack('charm_glut_sac');
  swallow(profile.kit.gear.charm,stack('elec01'));
  swallow(profile.kit.gear.charm,stack('antiq02'));
  const restored=decode(JSON.parse(JSON.stringify(profile)));
  assert.deepEqual(sacContents(restored.kit.gear.charm).map(item=>item.id),['elec01','antiq02']);
});

test('gluttonous sac settles loot into stash, mails overflow and clears on death',()=>{
  const data=memory(),saves=new Saves(data);
  let kit=saves.deploy();
  const sac=stack('charm_glut_sac');
  swallow(sac,stack('med06'));
  kit.gear.charm=sac;
  saves.finish({outcome:'escaped',elapsed:60,kills:0,searched:0,found:0,haul:0,lost:0},kit);
  assert.ok(saves.profile.stash.some(entry=>entry.id==='med06'),'撤离后内容归仓');
  assert.equal(saves.profile.mailbox.length,0,'仓库放得下就不发邮件');
  const settled=saves.profile.kit.gear.charm;
  assert.equal(settled.integrity,90,'每个终局扣 10 耐久');
  assert.equal(sacContents(settled).length,0,'结算清空');

  /* 死亡：内容丢失，囊与剩余耐久保留 */
  const death=new Saves(memory());
  const lostSac=stack('charm_glut_sac');
  swallow(lostSac,stack('med06'));
  const deathKit=death.deploy();
  deathKit.gear.charm=lostSac;
  death.finish({outcome:'dead',elapsed:60,kills:0,searched:0,found:0,haul:0,lost:0},deathKit);
  assert.equal(death.profile.stash.some(entry=>entry.id==='med06'),false,'死亡不归仓');
  assert.equal(death.profile.kit.gear.charm.integrity,90);
  assert.equal(sacContents(death.profile.kit.gear.charm).length,0);

  /* 仓库塞满：内容改寄邮件，耐久耗尽时连囊一起销毁 */
  const full=new Saves(memory());
  while (insert(full.profile.stash,stack('packExpedition'))===1) {}
  while (insert(full.profile.stash,stack('relay'))===1) {}
  const fullSac=stack('charm_glut_sac');
  fullSac.integrity=10;
  swallow(fullSac,stack('med06'));
  const fullKit=full.deploy();
  fullKit.gear.charm=fullSac;
  full.finish({outcome:'escaped',elapsed:60,kills:0,searched:0,found:0,haul:0,lost:0},fullKit);
  assert.equal(full.profile.stash.some(entry=>entry.id==='med06'),false,'仓库放不下时不硬塞');
  const mail=full.profile.mailbox.find(message=>message.sender==='无餍之囊');
  assert.ok(mail,'溢出的东西应进邮箱');
  assert.deepEqual(mail.attachments.map(entry=>entry.id),['med06']);
  assert.equal(full.profile.kit.gear.charm,undefined,'耐久归零后囊被销毁');
});

test('resale pays the full listed value and only scales with real wear',()=>{
  /* 不再有任何折扣系数：标价多少，回收就是多少（salvage 也一样） */
  for (const id of ['relay','life01','mat_canvas','director_badge','director_receiver'])
    assert.equal(sellPrice(stack(id)),items[id].price,id+' 应按标价全额回收');

  /* 消耗品用掉一半只值一半：这是剩余量变少，不是折扣 */
  assert.equal(sellPrice(stack('med06')),items.med06.price);
  const charm=stack('charm_thief_hand');
  assert.equal(sellPrice(charm),items.charm_thief_hand.price,'满耐久按全价');
  charm.integrity=50;
  assert.equal(sellPrice(charm),items.charm_thief_hand.price/2,'剩一半耐久就值一半，不再额外砍半');

  /* 开过几次的钥匙按剩余次数折算 */
  const key=stack('managerCollectionKey');
  const fullKey=sellPrice(key),maximum=keyUsesMax(key);
  key.integrity=1;
  assert.ok(sellPrice(key)<fullKey,'用过的钥匙不值原价');
  assert.equal(sellPrice(key),Math.max(1,Math.floor(items.managerCollectionKey.price*(1/maximum))));

  /* 配件按原价计入，不跟主机一起折旧 */
  const rifle=stack('akm'),optic=stack('optic_test_01');
  rifle.attachments={optic};
  assert.equal(sellPrice(rifle),items.akm.price+items.optic_test_01.price);
});

test('legacy skin samples and existing finishes migrate to unique permanent unlocks',()=>{
  const profile=newProfile();
  profile.version=10;
  profile.kit.gear.primary={...stack('akm'),finish:'zero-frequency'};
  insert(profile.stash,stack('skin_akm_city',2));
  insert(profile.kit.secure,stack('skin_akm_city'));
  const migrated=decode(profile);
  assert.deepEqual(migrated.unlockedSkins,['city','zero-frequency',...Object.values(cityFinishByWeapon).filter(id=>id!=='city')]);
  assert.equal(migrated.credits,profile.credits);
  assert.equal(migrated.kit.gear.primary.finish,'zero-frequency');
  assert.ok(![...migrated.stash,...kitEntries(migrated.kit)].some(item=>items[item.id].kind==='skin'));
  delete migrated.kit.gear.primary;
  assert.deepEqual(decode(JSON.parse(JSON.stringify(migrated))).unlockedSkins,migrated.unlockedSkins);
  assert.notEqual(gunAppearanceKey('akm',undefined,'city'),gunAppearanceKey('akm',undefined,undefined));
});

test('old City series ownership and equipped finishes survive the split, while new purchases stay local',()=>{
  const old=newProfile();
  old.version=28;
  old.unlockedSkins=['city'];
  old.kit.gear.primary={...stack('scar'),finish:'city'};
  old.kit.gear.secondary={...stack('k9'),finish:'city'};
  insert(old.stash,{...stack('g36c'),finish:'city'});
  const migrated=decode(old);
  assert.deepEqual(migrated.unlockedSkins,Object.values(cityFinishByWeapon));
  assert.equal(migrated.kit.gear.primary.finish,'city-scar');
  assert.equal(migrated.kit.gear.secondary.finish,'city-k9');
  assert.equal(migrated.stash.find(item=>item.id==='g36c').finish,'city-g36c');
  const current=newProfile();
  current.unlockedSkins=['city','red-tiger-scar'];
  assert.deepEqual(decode(current).unlockedSkins,current.unlockedSkins);
});

test('knife ViewModel restores its preset and keeps the item attached through wrist edits',() => {
  const assets=new AssetFactory();
  try {
    const rig=new KnifeViewModel(assets.knife());
    const wrist=rig.root.getObjectByName('WristPivot');
    const hand=rig.root.getObjectByName('RightHand');
    const socket=rig.root.getObjectByName('ItemSocket');
    const blade=rig.root.getObjectByName('blade');
    assert.equal(wrist.parent.name,'Forearm');
    assert.equal(hand.parent.name,'PalmPivot');
    assert.equal(hand.parent.parent.parent.parent,wrist);
    assert.equal(socket.parent,hand);
    const preset=structuredClone(rig.config);
    rig.freezeRest();
    const atRest=blade.getWorldPosition(new Vector3());
    rig.update(1,4,1);
    rig.update(1.05,7,1);
    assert.deepEqual(blade.getWorldPosition(new Vector3()),atRest);
    rig.config.wrist.rotation[1]=18;
    rig.apply();
    const attached=socket.worldToLocal(blade.getWorldPosition(new Vector3()));
    assert.ok(attached.distanceTo(blade.position)<1e-6);
    assert.ok(blade.getWorldPosition(new Vector3()).distanceTo(atRest)>.01);
    rig.reset();
    assert.deepEqual(rig.config,preset);
    assert.deepEqual(blade.getWorldPosition(new Vector3()),atRest);
    const tip=rig.root.getObjectByName('fingers-tip-pivot');
    const initial=tip.getWorldPosition(new Vector3());
    rig.config.joints.fingerMiddle=20;
    rig.apply();
    assert.equal(tip.parent.name,'fingers-middle-pivot');
    assert.ok(tip.getWorldPosition(new Vector3()).distanceTo(initial)>.001);
    assert.deepEqual(blade.getWorldPosition(new Vector3()),atRest);
    rig.dispose();
  } finally {
    assets.dispose();
  }
});

test('knife attacks layer over the saved stance while keeping the blade in the socket',() => {
  const assets=new AssetFactory();
  const rig=new KnifeViewModel(assets.knife());
  try {
    const right=rig.root.getObjectByName('KnifeAttack'),left=rig.root.getObjectByName('SupportAttack');
    const blade=rig.root.getObjectByName('blade'),socket=rig.root.getObjectByName('ItemSocket');
    const preset=structuredClone(rig.config);
    rig.update(1,0,0,{kind:'light',side:-1,elapsed:meleeAttacks.light.windup});
    assert.ok(right.position.x>0);
    rig.update(1.016,0,0,{kind:'light',side:1,elapsed:meleeAttacks.light.windup});
    assert.ok(right.position.x<0);
    rig.update(1.032,0,0,{kind:'heavy',side:1,elapsed:.33});
    assert.ok(right.position.z>0);
    rig.update(1.048,0,0,{kind:'heavy',side:1,elapsed:meleeAttacks.heavy.windup});
    const direction=new Vector3(0,0,-1).applyQuaternion(blade.getWorldQuaternion(new Quaternion()));
    assert.ok(direction.z<-.8 && right.position.z<-.25 && left.position.z>0);
    assert.ok(socket.worldToLocal(blade.getWorldPosition(new Vector3())).distanceTo(blade.position)<1e-6);
    rig.update(1.064,0,0);
    assert.equal(right.position.length(),0);
    assert.equal(left.position.length(),0);
    assert.deepEqual(rig.config,preset);
  } finally {
    rig.dispose();
    assets.dispose();
  }
});

test('M4A1 carry handle leaves a clear sight line to the front post',() => {
  const assets=new AssetFactory();
  try {
    const rifle=assets.gun('ar56',false);
    rifle.root.updateMatrixWorld(true);
    const origin=new Vector3(0,rifle.sightHeight-.004,1);
    const ray=new Raycaster(origin,new Vector3(0,0,-1));
    const hits=ray.intersectObject(rifle.root,true).filter(hit=>hit.object!==rifle.flash);
    assert.equal(hits[0]?.object.name,'front-sight-post');
  } finally {
    assets.dispose();
  }
});

test('hired salvagers are hostile to scavengers, echoes and the player',() => {
  assert.equal(hostile('salvager','player'),true);
  assert.equal(hostile('salvager','scav'),true);
  assert.equal(hostile('salvager','echo'),true);
  assert.equal(hostile('scav','player'),true,'拾荒者照旧敌视玩家');
  assert.equal(hostile('scav','echo'),true);
  assert.equal(hostile('echo','scav'),true);
  assert.equal(hostile('echo','echo'),false);
  assert.equal(hostile('salvager','salvager'),false,'同类不相残');
  assert.equal(hostile('salvager','salvager','S01','S01'),false);
  assert.equal(hostile('salvager','salvager','S01','S02'),true);
});

test('salvagers enter from the start points the player did not use',() => {
  const collision=new Collision(stationCollision);
  for (const start of starts) {
    for (const [roll,size] of [[0,1],[.5,2],[.99,3]]) {
      const spawns=rivalSpawns({...start},undefined,undefined,()=>roll,point=>!collision.blocked(point.x,point.z,.5));
      assert.equal(spawns.length,3*size);
      const teams=Object.groupBy(spawns,spawn=>spawn.squadId);
      assert.deepEqual(Object.keys(teams).sort(),starts.map(site=>site.id).filter(id=>id!==start.id).sort());
      for (const team of Object.values(teams)) {
        assert.equal(team.length,size);
        assert.ok(team.every(spawn=>spawn.exit===team[0].exit&&reservedExits.includes(spawn.exit)));
        assert.equal(new Set(team.map(spawn=>[spawn.x,spawn.z].join(','))).size,size);
      }
    }
  }
});

test('station reinforcements respect the half-time quota, anomaly cadence and live cap',()=>{
  const collision=new Collision(stationCollision),nav=new Navigator(collision);
  assert.deepEqual(Object.groupBy(enemySites,site=>site.kind).scav.length,15);
  assert.equal(enemySites.filter(site=>site.kind==='echo').length,3);
  assert.equal(enemySites.filter(site=>site.kind==='drifter').length,2);
  for (const {entry,rally} of stationEntries) assert.ok(nav.path(entry,rally).length>0);
  const waves=new StationReinforcements(),arrivals=[],batches=[];
  let scavs=5,anomalies=5;
  const tick=time=>waves.advance(time,()=>scavs,()=>anomalies,
    limit=>{batches.push([time,limit]);scavs+=limit;return limit;},
    strength=>{arrivals.push([time,strength]);});
  for (const time of [299,300,329,330,899,900,919,920,1199,1200,1214,1215]) tick(time);
  assert.deepEqual(arrivals.map(([time])=>time),[300,330,899,900,920,1199,1200,1215]);
  assert.deepEqual(arrivals[0][1],{health:1.5,damage:1.2,speed:1.1,attackRate:1.15});
  assert.deepEqual(arrivals[3][1],{health:2,damage:1.35,speed:1.2,attackRate:1.25});
  assert.deepEqual(arrivals[6][1],{health:3,damage:1.5,speed:1.3,attackRate:1.4});
  assert.deepEqual(batches,[[900,3],[919,3],[1199,3],[1214,1]]);
  assert.equal(scavs,15);
  scavs=0;
  anomalies=12;
  tick(1230);
  anomalies=11;
  tick(1231);
  assert.equal(arrivals.length,8);
  tick(1245);
  assert.equal(arrivals.at(-1)[0],1245);
  assert.equal(batches.length,4);
  tick(1800);
  assert.equal(arrivals.length,9);
});

test('salvagers only head for extraction in the closing minutes', () => {
  const opens=RAID_SECONDS-RIVAL_EXTRACT_LEAD;
  assert.equal(rivalPhase(0),'raid');
  assert.equal(rivalPhase(opens-1),'raid');
  assert.equal(rivalPhase(opens),'extract');
  assert.equal(rivalPhase(RAID_SECONDS),'extract');
  assert.ok(RIVAL_CONFIRM_SECONDS>=5,'确认撤离要站够时间，玩家才有机会截住他');
});

test('station rifle patrols cover the main road from more than one direction',()=>{
  const assets=new AssetFactory(),dynamic=new Group(),collision=new Collision(stationCollision);
  const patrols=enemySites.filter(site=>site.weapon==='sks');
  const shots=[];
  const enemies=new Enemies({assets,dynamic,tracer(x,_y,z){shots.push({x,z});},bulletHole(){}},
    collision,new Navigator(collision),{play(){},gun(){}},()=>undefined,()=>{},()=>{},patrols);
  try {
    const player=new Player({x:4.75,z:0,heading:0},characterKit('road'));
    assert.equal(collision.blocked(player.x,player.z,.34),false);
    for (const unit of enemies.units) {
      Object.assign(unit,{x:unit.site.x,z:unit.site.z,yaw:unit.site.heading});
      assert.equal(unit.hp,100);
      assert.ok(Math.hypot(unit.x-player.x,unit.z-player.z)>25);
    }
    for (let frame=1;frame<=75;frame++) enemies.update(1/60,frame/60,player);
    assert.ok(shots.some(shot=>shot.x<player.x-25));
    assert.ok(shots.some(shot=>shot.x>player.x+22));
    assert.ok(shots.some(shot=>shot.z<player.z-25));
  } finally {
    enemies.dispose();assets.dispose();
  }
});

test('human AI aim errors miss laterally on either map axis',()=>{
  const assets=new AssetFactory(),dynamic=new Group(),collision=new Collision([]);
  const shots=[];
  const enemies=new Enemies({assets,dynamic,tracer(...ray){shots.push(ray);},bulletHole(){}},
    collision,new Navigator(collision),{play(){},gun(){}},()=>undefined,()=>assert.fail('deliberate miss hit the player'),
    ()=>{},[{kind:'scav',x:0,z:0,heading:0,weapon:'sks'}]);
  const [unit]=enemies.units;
  const originalRandom=Math.random;
  try {
    for (const [x,z,face] of [[0,-12,0],[12,0,-Math.PI/2]]) {
      const player=new Player({x,z,heading:face},characterKit('aim-error'));
      Object.assign(unit,{x:0,z:0,yaw:face,state:'attack',aimTarget:player,aimTime:0,cooldown:0,burst:2});
      setAmmo(unit.kit.gear.primary,[{id:'ammo_76239_hp',count:2}]);
      const random=[.99,.75,.50,.50,.25,.50,.50,.50];
      Math.random=()=>random.shift()??.5;
      enemies.engage(unit,{kind:'player',x,z,eyeY:player.eyeY,speed:0,crouched:false,dist:12,face},1/60,player,0);
    }
    assert.equal(shots.length,2);
    assert.ok(Math.abs(shots[0][3])>.5);
    assert.ok(Math.abs(shots[1][5])>.5);
  } finally {Math.random=originalRandom;enemies.dispose();assets.dispose();}
});

test('roadside sandbags and drums stop low shots while leaving room to move around them',()=>{
  const cover=stationScenery.filter(({item})=>item.id.startsWith('junction-cover-')||item.id.startsWith('junction-drums-'));
  assert.equal(cover.filter(({module})=>module.id==='sandbagWall').length,4);
  assert.equal(cover.filter(({module})=>module.id==='oilDrum').length,8);
  const collision=new Collision(stationCollision);
  for (const {item,position:[x,y,z],module} of cover) {
    const angle=(item.yaw+(module.id==='oilDrum'?90:0))*Math.PI/180;
    const dx=Math.sin(angle),dz=Math.cos(angle);
    assert.ok(collision.blocked(x,z,.31,y));
    assert.equal(collision.blocked(x-dx*1.15,z-dz*1.15,.31,y),false);
    assert.equal(collision.cast(x-dx*1.15,y+1.05,z-dz*1.15,dx,0,dz,2.3).hit?.surface,
      module.id==='sandbagWall'?'sand':'steel');
    assert.equal(collision.cast(x-dx*1.15,y+1.42,z-dz*1.15,dx,0,dz,2.3).hit,null);
  }
});

test('industrial yard surfaces and routes connect all five new outdoor areas',()=>{
  assert.deepEqual(industrialAreas.map(area=>industrialSurfaceAt(area.labelX,area.labelZ)),
    ['concrete','concrete','gravel','grass','concrete']);
  const collision=new Collision(stationCollision),nav=new Navigator(collision);
  const points=[
    ['集装箱堆场',-127,59],['装卸场',-91,90],['堆料区',-159,118],['维修棚',-91,146],
    ['设备区入口',-46,97],['设备区内侧',-39,96],['维修车间北门',-133,134.5],
    ['配电站北门',-51,139],['货运仓库东门',-98,80],['货运仓库北门',-129,67],
  ];
  for (const [name,x,z] of points) {
    assert.equal(collision.blocked(x,z,.48),false,name);
    assert.ok(nav.path(starts[0],{x,z}).length,name);
  }
  for (const unit of enemySites) assert.equal(collision.blocked(unit.x,unit.z,.46),false,unit.kind);
  const openBox=stationScenery.find(({module,item})=>module.id==='openContainer'&&item.id.startsWith('industrial-'));
  assert.ok(openBox);
  const [x,,z]=openBox.position;
  const player=new Player({x:x+5.6,z,heading:Math.PI/2},characterKit('yard'));
  const input={down:new Set(['KeyW']),aim:false,pop:()=>false};
  for (let frame=0;frame<78;frame++) player.update(1/60,input,collision);
  assert.ok(player.x<x+2&&Math.abs(player.feet-.14)<.01,'玩家应能从东面迈上集装箱地板');
  assert.equal(collision.cast(-153,7,43,0,-1,0,7).hit?.y,2.57,'上层箱应叠在下层箱上');
});

test('campus phase one keeps the exits and building doors usable and distinguishes fences from cover',()=>{
  const collision=new Collision(stationCollision),nav=new Navigator(collision);
  const spawn=starts.find(start=>start.id==='S02');
  const exit=exits.find(exit=>exit.id==='B');
  assert.ok(nav.path(spawn,exit).length>0);
  assert.ok(collision.clearPath(174,108,190,108,.44),'east vehicle gate');
  assert.ok(collision.clearPath(16,108,31,108,.44),'west vehicle gate');
  assert.equal(campusSurfaceAt(125,108),'asphalt');
  assert.equal(campusSurfaceAt(74,117),'asphalt');
  assert.equal(campusSurfaceAt(125,121),'pavers');
  assert.equal(campusSurfaceAt(114,150),'grass');

  for (const building of buildings.filter(b=>['security','medical','dorm','canteen'].includes(b.id))) {
    for (const [side,doors] of Object.entries(building.doors)) for (const [offset] of doors) {
      const {x,z,w,d}=building;
      const dx=side==='w'?-1:side==='e'?1:0,dz=side==='n'?-1:side==='s'?1:0;
      const wallX=dx?x+dx*w/2:offset,wallZ=dz?z+dz*d/2:offset;
      const approach={x:wallX+dx*1.5,z:wallZ+dz*1.5};
      const name=`${building.id} ${side} ${offset}`;
      assert.ok(nav.path(spawn,approach).length>0,name);
      assert.ok(collision.clearPath(approach.x,approach.z,wallX-dx*1.5,wallZ-dz*1.5,.34),name);
    }
  }
  assert.ok(collision.blocked(184,80,.31));
  assert.equal(collision.cast(181,1.4,80,1,0,0,6).hit,null);
  assert.equal(collision.cast(137.6,1.08,119.8,1,0,0,6).hit?.h,1.24);
  assert.equal(collision.cast(137.6,1.64,119.8,1,0,0,6).hit,null);
  const plants=assembleOutdoors([
    {kind:'broadleafTree',x:0,z:0,quarter:0,scale:1},
    {kind:'gardenShrub',x:4,z:0,quarter:0,scale:1},
  ]).solids;
  const garden=new Collision(plants);
  assert.equal(garden.blocked(0,0,.31),true);
  assert.equal(garden.blocked(.9,0,.31),false);
  assert.equal(garden.blocked(4,0,.31),false);
});

test('humans remember hostile gunfire and investigate a limited distance',()=>{
  const assets=new AssetFactory(),dynamic=new Group(),collision=new Collision([]);
  const enemies=new Enemies({assets,dynamic},collision,new Navigator(collision),{play(){}},()=>undefined,()=>{},()=>{},
    [{kind:'scav',x:0,z:0,heading:0}],[{x:0,z:9,heading:0,exit:reservedExits[0],squadId:'S02',member:0}]);
  try {
    const [scav,salvager]=enemies.units;
    assert.equal(salvager.hp,100);
    const player=new Player({x:100,z:100,heading:0},characterKit('hearing'));
    player.hp=0;
    const origin={x:0,z:-47};
    Object.assign(scav,{x:0,z:0});
    Object.assign(salvager,{x:0,z:9});
    enemies.gunfire(origin,'ar56',true,0,'player');
    assert.equal(scav.gunInvestigation,undefined);
    assert.equal(salvager.gunInvestigation,undefined);
    enemies.gunfire(origin,'ar56',false,1,'player');
    assert.equal(scav.gunInvestigation?.remaining,16);
    assert.equal(salvager.gunInvestigation?.remaining,22);
    // Isolate the scavenger's movement from the enemy on the other faction.
    salvager.gone=true;
    for (let frame=1;frame<=510;frame++) {
      const time=1+frame/60;
      if (frame===25) enemies.alert(10,12,5,time);
      if (frame===400) enemies.gunfire(origin,'ar56',false,time,'player');
      enemies.update(1/60,time,player);
    }
    assert.ok(scav.z<=-15.8&&scav.z>=-16.02,'one burst should send the scavenger about 16 m, even with other noise');
    assert.equal(scav.state,'investigate');
  } finally {
    enemies.dispose();assets.dispose();
  }
});

test('salvagers spawn with matching protection, ammunition, mods, medicine and haul for all three grades', () => {
  let seed=20261128;
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const weaponsSeen=new Set(),lootCategories=new Set(),lootDestinations=new Set(),lootCounts=new Set();
  const reserveCounts=new Set();
  const gradeCounts=[0,0,0],injuredSupplies=[0,0,0];
  let tierFourAmmo=0,purpleMods=0;
  for (let i=0;i<1500;i++) {
    const kit=salvagerKit('rival-test',random);
    assert.ok(kit.gear.helmet && kit.gear.armor && kit.gear.rig && kit.gear.backpack);
    const {primary:gun,helmet,armor,rig,backpack}=kit.gear;
    const level=ballisticArmor[armor.id].level,grade=level-1;
    const config=salvagerLoadouts[grade-1];
    gradeCounts[grade-1]++;
    assert.equal(ballisticArmor[helmet.id].level,level);
    assert.ok(config.primary.includes(gun.id));
    weaponsSeen.add(gun.id);
    const stats=effectiveWeapon(gun.id,gun.attachments),ammo=gun.preferredAmmo;
    assert.ok(caliberMatches(stats.ammo,ammo));
    assert.ok(config.ammoTiers.includes(ammunition[ammo].tier));
    assert.deepEqual(gun.loadedAmmo,[{id:ammo,count:stats.capacity,provenance:'found'}]);
    if (ammunition[ammo].tier===4) tierFourAmmo++;
    const entries=kitEntries(kit),rounds=entries.filter(entry=>ammunition[entry.id]);
    assert.ok(rounds.length>0&&rounds.every(entry=>entry.id===ammo&&entry.found));
    const reserve=rounds.reduce((total,entry)=>total+entry.qty,0);
    assert.ok(reserve>=15&&reserve<=45);
    reserveCounts.add(reserve);
    assert.equal(fireAmmo(gun,stats.ammo),ammo);
    setAmmo(gun,[]);
    assert.equal(reloadLoose(kit,gun,stats.ammo,stats.capacity),Math.min(reserve,stats.capacity));
    assert.equal(fireAmmo(gun,stats.ammo),ammo);
    const mods=Object.entries(gun.attachments??{});
    assert.ok(mods.every(([slot,part])=>part.found&&acceptsMod(gun.id,slot,part.id,gun.attachments)));
    if (grade===1) assert.equal(mods.length,0);
    if (grade===2) assert.ok(mods.length>=1&&mods.length<=2&&mods.every(([,part])=>items[part.id].r<=2));
    if (grade===3) {
      const parts=mods.filter(([slot])=>slot!=='optic').map(([,part])=>items[part.id].r);
      assert.ok(parts.filter(rarity=>rarity===3).length>parts.length/2);
      assert.ok(parts.every(rarity=>rarity>=2&&rarity<=4));
      const purple=parts.filter(rarity=>rarity===4).length;
      assert.ok(purple<=1);
      purpleMods+=purple;
    }
    const meds=entries.filter(entry=>items[entry.id].kind==='medical');
    assert.equal(meds.filter(entry=>config.healing.includes(entry.id)).length,1);
    assert.ok(meds.every(entry=>entry.found&&(config.healing.includes(entry.id)||config.injuries.includes(entry.id))));
    const treatment=meds.filter(entry=>config.injuries.includes(entry.id));
    assert.ok(treatment.length<=1);
    injuredSupplies[grade-1]+=treatment.length;
    const loot=entries.filter(entry=>items[entry.id].kind==='salvage');
    assert.ok(loot.length===1||loot.length===2);
    lootCounts.add(loot.length);
    for (const entry of loot) {
      assert.ok(entry.found&&config.lootWeights[items[entry.id].r-1]>0);
      assert.ok(!['station_duty_record','director_badge','director_receiver','marketStockKey','managerCollectionKey'].includes(entry.id));
      const inRig=rig.contents.some(grid=>grid.includes(entry)),inBag=backpack.contents.some(grid=>grid.includes(entry));
      assert.notEqual(inRig,inBag);
      lootDestinations.add(inRig?'rig':'backpack');
      lootCategories.add(items[entry.id].cat);
    }
  }
  assert.equal(weaponsSeen.size,7);
  assert.equal(reserveCounts.size,31);
  assert.deepEqual([...lootCounts].sort(),[1,2]);
  assert.deepEqual([...lootDestinations].sort(),['backpack','rig']);
  assert.deepEqual([...lootCategories].sort(),['collect','elec','ind','intel','life','med','mil','occult','odd']);
  assert.ok(tierFourAmmo>0&&tierFourAmmo<gradeCounts[2]*.2);
  assert.ok(purpleMods>0&&purpleMods<gradeCounts[2]*.2);
  for (const [index,count] of injuredSupplies.entries()) assert.ok(count>0&&count<gradeCounts[index]);
  assert.equal(enemyTypes.salvager.hp,enemyTypes.scav.hp,'共享人类基础生命值');
  assert.ok(enemyTypes.salvager.view>enemyTypes.scav.view,'看得更远');
  assert.ok(enemyTypes.salvager.damage>enemyTypes.scav.damage,'火力更强');
});

test('salvager gunfire records the actual loadout ammo before and after reloading',()=>{
  const assets=new AssetFactory(),dynamic=new Group(),collision=new Collision([]);
  const hits=[];
  const enemies=new Enemies({assets,dynamic,tracer(){},bulletHole(){}},collision,new Navigator(collision),
    {play(){},gun(){}},()=>undefined,(_damage,_label,_region,_result,source)=>hits.push(source.ammoId),
    ()=>{},[{kind:'salvager',x:0,z:0,heading:0}]);
  const [unit]=enemies.units,originalRandom=Math.random;
  try {
    Math.random=()=>.25;
    for (const [rank,gun,ammoRoll,expected] of [
      [.2,.1,.5,'ammo_919_pst'],[.7,.4,.5,'ammo_556_m856a1'],[.95,.1,.01,'ammo_76239_bp'],
    ]) {
      const rolls=[rank,gun,ammoRoll];
      unit.kit=salvagerKit(unit.id,()=>rolls.shift()??.45);
      const player=new Player({x:0,z:-8,heading:0},characterKit('ammo-test'));
      const target={kind:'player',x:0,z:-8,eyeY:player.eyeY,speed:0,crouched:false,dist:8,face:0};
      Object.assign(unit,{x:0,z:0,yaw:0,state:'attack',aimTarget:player,aimTime:0,cooldown:0,burst:10});
      enemies.engage(unit,target,1/60,player,0);
      assert.equal(hits.at(-1),expected);
      setAmmo(unit.kit.gear.primary,[]);
      unit.cooldown=0;
      enemies.engage(unit,target,1/60,player,0);
      unit.cooldown=0;
      enemies.engage(unit,target,1/60,player,0);
      assert.deepEqual(hits.splice(0),[expected,expected]);
    }
  } finally {Math.random=originalRandom;enemies.dispose();assets.dispose();}
});

test('human uniforms share one template with a small salvager variation',()=>{
  const clothing=new HumanClothing();
  const player=clothing.palette('player'), salvager=clothing.palette('salvager');
  /* 同一套制服的两种调色：主色必须能分开，玩家不带阵营色，回收员必须带。 */
  assert.notEqual(player.base,salvager.base,'玩家与回收员的制服主色不能相同');
  assert.equal(player.accent,null,'玩家制服不应有阵营色');
  assert.ok(salvager.accent && /^#[0-9a-f]{6}$/i.test(salvager.accent),'回收员需要臂章用的阵营色');
  /* 五种部件都能取到材质（node 里没有 canvas，应回落成纯色而不是抛错）。 */
  for (const look of ['player','salvager'])
    for (const part of ['jacket','sleeve','trousers','boots','gloves']) {
      const material=clothing.material(look,part,0);
      assert.ok(material,'取不到制服材质');
      assert.equal(material.flatShading,true,'制服要保持平直着色');
    }
  clothing.dispose();
});

test('unit ids pick a stable appearance variant between 0 and 2',()=>{
  for (const id of ['salvager-0','salvager-1','salvager-2','salvager-7']) {
    const variant=humanVariant(id);
    assert.ok(Number.isInteger(variant) && variant>=0 && variant<3,`${id} 的变体号越界：${variant}`);
    assert.equal(humanVariant(id),variant,`${id} 的变体号每次都要一样`);
  }
});

test('face components mix independently and remain on the player after a failed raid',()=>{
  assert.equal(cartoonFaceConcepts.length,8);
  const rolls=[.99,.25,.51,.9,.17,.38,.22,.81];
  const selected=randomAppearance(()=>rolls.shift());
  assert.deepEqual(selected,{...defaultAppearance,hair:8,brows:2,eyes:4,beard:3,mouth:1,head:2});
  assert.deepEqual(readAppearance({hair:7}),{...defaultAppearance,hair:7,hairColor:5});
  assert.deepEqual(readAppearance({brows:2,eyes:1}),{...defaultAppearance,brows:2,eyes:1,eyeStyle:0});
  assert.equal(matchingFacePreset(readAppearance({brows:2,eyes:1,eyeStyle:1})).id,'serious');
  assert.deepEqual(readAppearance({hair:999,brows:2,eyes:'3',beard:-1,mouth:3.5}),{...defaultAppearance,brows:2});
  for (let i=0;i<cartoonFaceConcepts.length;i++) {
    const preset=facePreset(i);
    for (const part of appearanceParts) assert.ok(preset[part]>=0 && preset[part]<appearanceOptions[part].length);
  }
  selected.eyeStyle=1;
  const data=memory(),saves=new Saves(data);
  saves.profile.kit.appearance=selected;saves.write();
  assert.deepEqual(new Saves(data).profile.kit.appearance,selected);
  const kit=saves.deploy();
  assert.deepEqual(kit.appearance,selected);
  assert.deepEqual(new Saves(data).profile.kit.appearance,selected);
  saves.finish({outcome:'dead',elapsed:15,kills:0,searched:0,found:0,haul:0,lost:0},kit);
  assert.deepEqual(new Saves(data).profile.kit.appearance,selected);
});

test('buzz cut covers the scalp while staying close to the crown',()=>{
  const assets=new AssetFactory();
  try {
    for (const head of [0,1,2]) {
      const portrait=assets.humanHead({...defaultAppearance,head,hair:1});
      portrait.root.updateMatrixWorld(true);
      const skull=portrait.root.getObjectByName('faceted skull');
      const hair=portrait.root.getObjectByName('hair');
      const down=new Raycaster(new Vector3(0,.6,0),new Vector3(0,-1,0));
      let samples=0;
      for (let i=-4;i<=4;i++) for (let j=-4;j<=4;j++) {
        down.ray.origin.set(i*.022,.6,.006+j*.022);
        const scalp=down.intersectObject(skull)[0];
        if (!scalp||scalp.point.y<.198) continue;
        const cut=down.intersectObject(hair)[0];
        assert.ok(cut && cut.point.y>scalp.point.y && cut.point.y-scalp.point.y<.012,
          'short hair should cover the upper scalp without adding a bulky cap');
        samples++;
      }
      assert.ok(samples>=50);
      portrait.dispose();
    }
  } finally {assets.dispose();}
});

test('face materials keep flat shading and fall back without canvas',()=>{
  const faces=new CartoonFaces();
  for (const look of Object.keys(FACE_LOOKS)) {
    for (let index=0;index<cartoonFaceConcepts.length;index++) {
      const preset=facePreset(index);
      const {material,dispose}=faces.acquire(look,preset);
      const second=faces.acquire(look,preset);
      assert.equal(material,second.material);
      assert.equal(material.flatShading,true,'面部要保持平直着色');
      assert.equal(material.color.getHex(),FACE_LOOKS[look]);
      dispose();second.dispose();
    }
  }
  faces.dispose();
});

test('hired salvagers reuse the player human rig',() => {
  const assets=new AssetFactory();
  try {
    let seed=7;
    const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const actor=assets.actor('salvager',salvagerKit('rival-actor',random));
    assert.equal(actor.limbs.length,4,'人形四肢齐全，先沿用玩家模型');
    assert.equal(actor.flash.material.color.getHex(),FIRE_COLOR,'开火同样用统一橙黄');
    assert.equal(typeof actor.holdRifle,'function','持枪姿势与玩家一致');
  } finally {
    assets.dispose();
  }
});

test('muzzle flash and tracer share the same orange-yellow fire color',() => {
  const assets=new AssetFactory();
  try {
    const rifle=assets.gun('ar56');
    const scav=assets.actor('scav');
    const orange=hex=>{
      const r=hex>>16&255,g=hex>>8&255,b=hex&255;
      return r>200 && g>100 && g<200 && b<100 && r-b>140;
    };
    assert.ok(orange(FIRE_COLOR),'统一色是橙黄而不是白黄');
    assert.equal(fxColors.tracer,FIRE_COLOR,'曳光弹道用统一橙黄');
    assert.equal(rifle.flash.material.color.getHex(),FIRE_COLOR,'玩家枪口焰用统一橙黄');
    assert.equal(rifle.flash.material.blending,NormalBlending,'开火特效不再用加色混合冲白');
    assert.notEqual(rifle.flash.material,assets.impact,'枪口焰不再复用受击白闪材质');
    assert.equal(scav.flash.material.color.getHex(),FIRE_COLOR,'拾荒者开火同色');
    assert.equal(scav.hit.material.color.getHex(),0xffffff,'受击高亮板仍为白色');
  } finally {
    assets.dispose();
  }
});

test('hitting an enemy keeps hit sparks but no longer spawns a bullet hole',() => {
  /* 纯 Node 环境起不了 WebGL，直接锁定 shoot() 命中分支与弹孔接口的形态，
     防止「贴花挂在角色模型上」被改回来。 */
  const combat=readFileSync(new URL('../src/combat.ts',import.meta.url),'utf8');
  const shoot=combat.slice(combat.indexOf('private shoot('));
  const hitBranch=shoot.slice(shoot.indexOf('if (target) {'),shoot.indexOf('} else if (world.hit'));
  assert.ok(hitBranch.includes('view.impact'),'命中火花仍保留');
  assert.ok(!hitBranch.includes('bulletHole'),'命中角色不再生成弹孔');
  const view=readFileSync(new URL('../src/view.ts',import.meta.url),'utf8');
  assert.ok(!view.includes("'flesh'"),'弹孔材质表不再有血肉色');
  assert.ok(!view.includes('follow?:T.Object3D'),'弹孔不再挂到角色模型');
});

test('G36C uses the standard rifle hands and leaves its sights and stock apertures open',()=>{
  const recipe=id=>JSON.parse(readFileSync(new URL('../src/models/'+id+'.json',import.meta.url),'utf8'));
  const hands=model=>model.parts.filter(part=>part.hand).map(part=>part.parts);
  assert.deepEqual(hands(recipe('g36c')),hands(recipe('ar56')));
  const assets=new AssetFactory();
  try {
    const {root,sightHeight}=assets.gun('g36c',false);
    root.updateMatrixWorld(true);
    const crosses=(origin,direction)=>new Raycaster(new Vector3(...origin),new Vector3(...direction))
      .intersectObject(root,true);
    assert.equal(crosses([0,sightHeight+.005,.65],[0,0,-1]).length,0);
    for (const [height,depth] of [[.005,-.12],[.003,-.32],[.15,-.98]])
      assert.equal(crosses([1,height,depth],[-1,0,0]).length,0);
  } finally {assets.dispose();}
});

test('G36C closes the receiver seam with either handguard installed',()=>{
  const assets=new AssetFactory();
  try {
    const factory=stack('g36c');
    const modular={...factory,attachments:{handguard:stack('handguard_g36c_modular')}};
    for (const gun of [factory,modular]) {
      const {root}=assets.gun('g36c',false,gun);
      root.updateMatrixWorld(true);
      for (const side of [-1,1]) {
        for (const [height,depth] of [[.012,-.98],[-.012,-.98],[-.059,-1]]) {
          const ray=new Raycaster(new Vector3(side,height,depth),new Vector3(-side,0,0));
          assert.equal(ray.intersectObject(root,true)[0]?.object.name,'receiver-front-seat');
        }
      }
    }
  } finally {assets.dispose();}
});

test('Glock 17 model matches the requested normalized slide and grip proportions',() => {
  const assets=new AssetFactory();
  try {
    const pistol=assets.gun('k9',false);
    pistol.flash.removeFromParent();
    const size=part=>new Box3().setFromObject(part).getSize(new Vector3());
    const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,`${actual} ≈ ${expected}`);
    const length=size(pistol.root).z;
    const slide=size(pistol.root.getObjectByName('slide-assembly'));
    close(length,1);
    close(slide.x/length,.158);
    close(slide.y/length,.144);
    pistol.root.updateMatrixWorld(true);
    const grip=pistol.root.getObjectByName('grip');
    const edge=(fromZ,dirZ)=>new Raycaster(new Vector3(0,-.27,fromZ),new Vector3(0,0,dirZ))
      .intersectObject(grip)[0].point.z;
    close((edge(1,-1)-edge(-1,1))/length,.2);
  } finally {
    assets.dispose();
  }
});

test('knife alternates light attacks, buffers one follow-up and commits to heavy timing',() => {
  const melee=new Melee(), hits=[];
  const step=(dt,light=false,heavy=false)=>melee.step(dt,light,heavy,kind=>hits.push(kind));
  const {windup,recovery}=meleeAttacks.light;
  step(0,true);
  assert.equal(melee.active.side,-1);
  step(windup-.01);
  assert.deepEqual(hits,[]);
  step(.01);
  assert.deepEqual(hits,['light']);
  step(recovery-.08);
  step(.02,true);
  step(.06);
  assert.equal(melee.active.side,1);
  step(windup);
  step(recovery,false,true);
  assert.equal(melee.active,null);
  assert.deepEqual(hits,['light','light']);
  step(0,false,true);
  step(.41);
  assert.equal(melee.label,'重击蓄势');
  step(.01);
  assert.deepEqual(hits,['light','light','heavy']);
  step(.49,true);
  assert.equal(melee.label,'重刺收势');
  step(.01);
  assert.equal(melee.active,null);
  assert.equal(meleeAttacks.light.damage,20);
  assert.equal(meleeAttacks.heavy.damage,46);
});

test('holding light attacks repeats at the recovery boundary and releasing does not buffer a repeat',()=>{
  const melee=new Melee(),hits=[];
  const {windup,recovery}=meleeAttacks.light;
  const step=(dt,held)=>melee.step(dt,false,false,kind=>hits.push(kind),held);
  step(0,true);
  assert.equal(melee.active.side,-1);
  step(windup,true);
  step(recovery-.02,true);
  assert.deepEqual(hits,['light']);
  step(.02,true);
  assert.equal(melee.active.side,1);
  step(windup,true);
  step(recovery-.01,true);
  step(.01,false);
  assert.equal(melee.active,null);
  step(1,false);
  assert.deepEqual(hits,['light','light']);
});

test('knife sweep respects attack reach and cannot hit a visible enemy through cover',() => {
  const origin={x:0,y:1.45,z:0,yaw:0,pitch:0};
  const open=new Collision([]);
  const wall=new Collision([{x:0,z:-.7,w:3,d:.25,y:0,h:3,surface:'concrete'}]);
  const target=(_x,_y,_z,_dx,_dy,_dz,limit)=>limit>1.6 ? {victim:'echo',length:1.6} : null;
  assert.equal(sweepMelee('light',origin,open,target),null);
  assert.equal(sweepMelee('heavy',origin,open,target).victim,'echo');
  assert.equal(sweepMelee('heavy',origin,wall,target),null);
});

test('partially filling a stack never duplicates or exceeds capacity',() => {
  const bag=[];
  registerInventory(bag,'drawer');
  insert(bag,stack('ammo_919_rip',29));
  for (let i=0;i<7;i++) insert(bag,stack('life01'));
  const source=[stack('ammo_919_rip',10)];
  assert.equal(usedSpace(bag),8);
  assert.equal(transfer(source,bag,source[0]),1);
  assert.equal(inventoryCount(bag,'ammo_919_rip'),30);
  assert.equal(source[0].qty,9);
  assert.equal(transfer(source,bag,source[0]),0);
});

test('grid placement rotates, checks fragmentation and rolls back illegal moves',() => {
  const source=registerInventory([],'largeBag','source');
  const target=registerInventory([],'smallBag','target');
  const board=stack('board');
  insert(source.items,board);
  const entry=source.items[0];
  for (const [x,y] of [[1,0],[1,1],[1,2],[1,3]]) {
    const blocker=stack('life01');
    place(target,blocker,{x,y,rotation:0});target.items.push(blocker);
  }
  assert.deepEqual(findAvailablePosition(target,entry),{x:0,y:0,rotation:90});
  const snapshot=JSON.stringify([source.items,target.items]);
  assert.equal(movePlaced(source,target,entry,{x:3,y:0,rotation:0}),false);
  assert.equal(movePlaced(source,target,entry,{x:0,y:0,rotation:0}),false);
  assert.equal(JSON.stringify([source.items,target.items]),snapshot);
  assert.equal(movePlaced(source,target,entry,{x:0,y:0,rotation:90}),true);
  assert.equal(movePlaced(target,target,entry,{x:0,y:1,rotation:90}),true);
  const holes=registerInventory([],'toolbox');
  for (const [x,y] of [[1,0],[0,1],[2,1],[1,2]]) {
    const item=stack('life01');place(holes,item,{x,y,rotation:0});holes.items.push(item);
  }
  assert.equal(findAvailablePosition(holes,stack('medkit')),undefined);
  assert.equal(canPlaceItem(target,entry,0,1,90,entry.key),true);
});

test('targeted stack merge preserves the source position of leftovers',() => {
  const source=registerInventory([],'drawer','from');
  const target=registerInventory([],'drawer','to');
  insert(source.items,stack('ammo_919_rip',8));insert(target.items,stack('ammo_919_rip',28));
  const entry=source.items[0];
  assert.equal(movePlaced(source,target,entry,{x:-1,y:0,rotation:0},{x:0,y:0}),true);
  assert.equal(target.items[0].qty,30);
  assert.deepEqual([entry.qty,entry.x,entry.y,entry.inventoryId],[6,0,0,'from']);
});

test('only ammunition stacks, and the revised inventory sizes are used for placement',()=>{
  for (const [id,width,height] of [['k9',1,2],['signalAnalyzer',2,3],['medkit',1,2]]) {
    assert.deepEqual([items[id].width,items[id].height],[width,height]);
  }
  for (const item of Object.values(items)) {
    if (item.kind==='ammo') assert.ok(item.maxStack>1);
    else assert.equal(item.maxStack,1,item.id);
    assert.equal(item.stack,item.maxStack,item.id);
  }
  const source=registerInventory([],'drawer'),target=registerInventory([],'drawer');
  insert(source.items,stack('relay',2));
  insert(target.items,stack('relay'));
  assert.deepEqual(source.items.map(item=>item.qty),[1,1]);
  assert.equal(movePlaced(source,target,source.items[0],{x:0,y:0,rotation:0}),false);
  assert.equal(target.items[0].qty,1);
  assert.equal(transfer(source.items,target.items,source.items[0]),1);
  assert.deepEqual(target.items.map(item=>item.qty),[1,1]);
});

test('version 9 saves unstack supplies and collectibles without losing items or quick bindings',()=>{
  const profile=newProfile();
  profile.version=9;
  const relay={...stack('relay',3),x:7,y:9,rotation:0};
  const analyzer={...stack('signalAnalyzer'),x:7,y:17,rotation:0};
  const ammo={...stack('ammo_919_rip',15),x:0,y:0,rotation:0};
  const medical={...stack('medkit',2,true),x:4,y:4,rotation:0};
  const bandage={...stack('bandage',2),x:0,y:0,rotation:0};
  profile.stash=[relay,analyzer,ammo];
  profile.kit.gear.backpack.contents=[[medical]];
  profile.kit.pockets=[[],[bandage],[],[]];
  profile.kit.quick={'5':bandage.key};
  const migrated=decode(profile);
  assert.equal(migrated.version,newProfile().version);
  assert.deepEqual(migrated.stash.filter(item=>item.id==='relay').map(item=>item.qty),[1,1,1]);
  assert.deepEqual([migrated.stash[0].key,migrated.stash[0].x,migrated.stash[0].y],[relay.key,7,9]);
  assert.deepEqual([migrated.stash[1].x,migrated.stash[1].y],[7,17]);
  assert.equal(migrated.stash.find(item=>item.key===ammo.key).qty,15);
  assert.deepEqual(migrated.kit.bag.map(item=>[item.qty,item.found]),[[1,true],[1,true]]);
  assert.deepEqual([migrated.kit.bag[0].key,migrated.kit.bag[0].x,migrated.kit.bag[0].y],[medical.key,4,4]);
  assert.equal(migrated.kit.pockets[1][0].key,bandage.key);
  assert.equal(migrated.kit.quick['5'],bandage.key);
  assert.deepEqual(migrated.overflow.map(item=>[item.id,item.qty]),[['bandage',1]]);
  const migratedItems=[...migrated.stash,...migrated.kit.bag,...migrated.kit.pockets.flat(),...migrated.overflow];
  assert.equal(new Set(migratedItems.map(item=>item.key)).size,migratedItems.length);
  assert.deepEqual(decode(JSON.parse(JSON.stringify(migrated))),migrated);
});

test('legacy migration retains overflow and preserves V3 coordinates in the 6×6 backpack',() => {
  const original=newProfile();
  const oldKit={gear:{secondary:original.kit.gear.secondary},bag:Array.from({length:5},()=>stack('vest'))};
  const migrated=decode({...original,kit:oldKit,version:2});
  assert.equal(inventoryCount(migrated.kit.bag,'vest'),4);
  assert.equal(inventoryCount(migrated.overflow,'vest'),1);
  const shotgun={...stack('p12'),x:5,y:0,rotation:90,inventoryId:'bag'};
  const fromV3=decode({...original,version:3,kit:{...oldKit,bag:[shotgun]}});
  const restored=decode(JSON.parse(JSON.stringify(fromV3)));
  const item=restored.kit.bag[0];
  assert.equal(restored.kit.gear.backpack.id,'packLegacy');
  assert.deepEqual([item.x,item.y,item.rotation,item.inventoryId],[5,0,90,restored.kit.gear.backpack.key+':0']);
  assert.equal(item.key,shotgun.key);
});

test('equipment swaps preserve ammo and reject incompatible or oversized items',() => {
  const rifle=stack('ar56');
  rifle.rounds=4;
  const kit={gear:{primary:rifle},bag:[]};
  registerInventory(kit.bag,'smallBag');
  insert(kit.bag,stack('k9'));
  const hand=kit.bag[0];
  assert.equal(equip(kit,kit.bag,'primary',hand),false);
  assert.equal(equip(kit,kit.bag,'armor',hand),false);
  assert.equal(equip(kit,kit.bag,'secondary',hand),true);
  assert.equal(kit.gear.primary.rounds,4);
  assert.equal(kit.gear.secondary.id,'k9');
});

test('swapping loaded backpacks preserves both item trees, and invalid destinations are atomic',() => {
  const profile=newProfile(), kit=profile.kit, old=kit.gear.backpack;
  insert(old.contents[0],stack('core'));
  const replacement=stack('packSmall');
  insert(replacement.contents[0],stack('tape'));
  insert(profile.stash,replacement);
  const next=profile.stash.find(item=>item.key===replacement.key);
  const stash=gridOf(profile.stash), slot={kit,slot:'backpack'}, at={x:0,y:0,rotation:0};
  const snapshot=JSON.stringify(profile);
  assert.equal(equipmentMove(stash,slot,next,at,[],false),true);
  assert.equal(JSON.stringify(profile),snapshot);
  assert.equal(equipmentMove(stash,slot,next,at,[],true),true);
  assert.equal(profile.stash.find(item=>item.key===old.key).contents[0][0].id,'core');
  assert.equal(kit.bag[0].id,'tape');
  assert.equal(insert(kit.bag,old),0);
  assert.equal(equipmentMove(slot,gridOf(kit.bag),next,{x:2,y:2,rotation:0},[],true),false);
  const restored=decode(JSON.parse(JSON.stringify(profile)));
  assert.equal(restored.kit.bag[0].inventoryId,replacement.key+':0');
  assert.equal(restored.stash.find(item=>item.key===old.key).contents[0][0].inventoryId,old.key+':0');
});

test('every item carries a grid label of at most three characters',()=>{
  for (const def of Object.values(items)) {
    assert.ok(def.short,`${def.id} 缺少格子简称`);
    /* 中文按 3 字、拉丁与数字按 4 符（视觉宽度接近）；
       格子宽度由 --inventory-cell 统一定义，再长就会被省略号吃掉。 */
    const cjk=[...def.short].every(char=>/[\u3000-\u9fff]/.test(char));
    const limit=def.kind==='ammo'?7:cjk?3:4;
    assert.ok([...def.short].length<=limit,`${def.id} 的简称「${def.short}」超过 ${limit} 字`);
  }
});

test('every storage equipment uses one integer mother grid with non-overlapping compartments',()=>{
  for (const id of storageIds) {
    const layout=activeStorageLayout(id);
    assert.ok(validStorageLayout(id,layout),`${id} 分区重叠、越界或尺寸非法`);
    /* 布局坐标就是分区网格尺寸的唯一来源，两者不一致说明配置漂移 */
    assert.ok(layoutMatchesTypes(id,layout),`${id} 的分区尺寸与 storageTypes 不一致`);
    assert.equal(layout.length,activeStorageLayout(id).length);
  }
});

test('compartment areas sum to capacity and the mother grid may leave blanks',()=>{
  const patrol=defaultStorageLayout('packPatrol'), expedition=defaultStorageLayout('packExpedition'), tactical=defaultStorageLayout('rigTactical');
  /* 容量来自分区面积之和，不是母网格面积 */
  assert.equal(layoutCapacity(patrol),14);
  assert.equal(layoutCapacity(expedition),30);
  assert.equal(layoutCapacity(tactical),16);
  assert.deepEqual(layoutExtent(patrol),{columns:4,rows:5});
  assert.deepEqual(layoutExtent(expedition),{columns:5,rows:6});
  assert.deepEqual(layoutExtent(tactical),{columns:6,rows:3});
  /* 巡逻包 4×5=20 格里只有 14 格可用，其余是不得放置的空白 */
  const extent=layoutExtent(patrol);
  assert.equal(extent.columns*extent.rows-layoutCapacity(patrol),6);
  assert.equal(layoutCapacity(defaultStorageLayout('packExpedition')),
    layoutExtent(expedition).columns*layoutExtent(expedition).rows);
  /* 旧装备的容量保持原样 */
  assert.equal(layoutCapacity(defaultStorageLayout('packLegacy')),36);
  assert.equal(layoutCapacity(defaultStorageLayout('rigUtility')),16);
});

test('items cannot span two adjacent compartments even when they look contiguous',()=>{
  const pack=stack('packPatrol'),[first,second,wide]=pack.contents;
  const tall=stack('elec02'); /* 1×2 */
  assert.equal(canPlaceItem(gridOf(first),tall,0,0,0),false,'1×2 物品放不进 1×1 分区');
  assert.equal(canPlaceItem(gridOf(wide),tall,0,0,0),true,'1×2 物品能放进 1×2 分区');
  /* 巡逻包 A(1,0) 与 B(2,0) 相邻，但属于不同分区，不能合并成 2×1 */
  const broad=stack('med06'); /* 2×1 */
  assert.equal(canPlaceItem(gridOf(first),broad,0,0,0),false);
  assert.equal(canPlaceItem(gridOf(second),broad,0,0,0),false);
  const rig=stack('rigTactical'),[rigA,rigB]=rig.contents;
  assert.equal(canPlaceItem(gridOf(rigA),tall,0,0,0),false);
  assert.equal(canPlaceItem(gridOf(rigB),tall,0,0,0),false);
});

test('pockets and rig partitions are separate and quick grids exclude the backpack',() => {
  const kit=characterKit('test');
  kit.gear.rig=stack('rigStandard');
  kit.gear.backpack=stack('packTactical');
  assert.equal(new Set(kit.pockets.map(grid=>gridOf(grid).inventoryId)).size,4);
  assert.equal(quickGrids(kit).length,12);
  assert.ok(kit.pockets.every(grid=>insert(grid,stack('medkit'))===0));
  assert.ok(kit.gear.rig.contents.some(grid=>canPlaceItem(gridOf(grid),stack('medkit'),0,0,0)));
  assert.equal(insert(kit.bag,stack('bandage')),1);
  assert.ok(quickGrids(kit).every(grid=>!grid.some(entry=>entry.id==='bandage')));
  insert(kit.pockets[2],stack('bandage'));
  assert.ok(quickGrids(kit).flat().includes(kit.pockets[2][0]));
  assert.equal(kit.bag[0].qty,1);
  kit.gear.rig=stack('rigUtility');
  const medkit=stack('medkit');
  assert.ok(quickGrids(kit).some(grid=>insert(grid,medkit)===1));
  assert.ok(quickGrids(kit).flat().some(entry=>entry.key===medkit.key));
});

test('quick transfer merges before occupying an empty partition and splitting preserves the source on failure',()=>{
  const kit=characterKit('split');
  const origin=[];registerInventory(origin,'toolbox');
  insert(origin,stack('ammo_919_rip',10));
  insert(kit.pockets[2],stack('ammo_919_rip',28));
  assert.equal(transferAcross(origin,kit.pockets,origin[0]),10);
  assert.deepEqual(kit.pockets.map(grid=>inventoryCount(grid,'ammo_919_rip')),[8,0,30,0]);
  const one=kit.pockets[0][0];
  assert.equal(splitStack(kit.pockets[0],one,2),false);
  assert.equal(one.qty,8);
  transfer(kit.pockets[0],origin,one);
  const key=origin[0].key;
  assert.equal(splitStack(origin,origin[0],2),true);
  assert.deepEqual(origin.map(item=>item.qty),[6,2]);
  assert.equal(origin[0].key,key);
  assert.notEqual(origin[1].key,key);
});

test('enemy kits are populated once, share armor rules, and retain exact gear during corpse transfers',() => {
  const sequence=[.98,.1,.1,.1,.1]; let index=0;
  const corpse=scavKit('scav:test',()=>sequence[index++] ?? .4);
  assert.equal(corpse.gear.helmet.id,'helmetHeavy');
  assert.ok(corpse.gear.rig.contents.flat().some(item=>item.id===weapons[corpse.gear.primary.id].ammo));
  assert.ok(corpse.bag.length>0);
  for (const row of kitEntries(corpse).filter(item=>item.inventoryId)) {
    const grid=[...corpse.pockets,...corpse.gear.rig.contents,corpse.bag].map(gridOf).find(g=>g.inventoryId===row.inventoryId);
    assert.equal(canPlaceItem(grid,row,row.x,row.y,row.rotation,row.key),true);
  }
  const helmet=corpse.gear.helmet, armorBefore=corpse.gear.armor.integrity;
  assert.ok(protectedDamage(corpse,20,'head')<20);
  assert.equal(corpse.gear.armor.integrity,armorBefore);
  assert.ok(helmet.integrity<62);
  assert.ok(hearingFor(corpse).range<1);
  const player=characterKit('player');
  player.gear.backpack=stack('packLegacy');
  const old=player.gear.backpack;
  const found=corpse.gear.backpack;
  assert.equal(equipmentMove({kit:corpse,slot:'backpack'},{kit:player,slot:'backpack'},found,{x:0,y:0,rotation:0},[],true),true);
  assert.equal(corpse.gear.backpack,old);
  assert.equal(player.gear.backpack,found);
  assert.equal(player.bag,found.contents[0]);
});

test('all four entries reach both active exits and ground loot on the rebuilt sector',() => {
  const collision=new Collision(sectorSolids()), nav=new Navigator(collision);
  assert.equal(bounds*2,400);
  assert.equal(zones.length,4);
  assert.equal(starts.length,4);
  assert.deepEqual([...exits,...reservedExits].map(exit=>exit.id),['A','B','C','D']);
  assert.ok(starts[2].x>140 && starts[2].z<-160);
  assert.ok(enemySites.every(enemy=>!collision.blocked(enemy.x,enemy.z,.36)));
  for (const start of starts) {
    assert.equal(collision.blocked(start.x,start.z,.31),false);
    assert.ok(enemySites.every(enemy=>Math.hypot(start.x-enemy.x,start.z-enemy.z)>24));
    assert.ok(starts.filter(other=>other!==start).every(other=>!collision.visible(start.x,1.64,start.z,other.x,1.64,other.z)));
    const departures=[[7,0],[-7,0],[0,7],[0,-7]];
    assert.ok(departures.filter(([dx,dz])=>collision.clearPath(start.x,start.z,start.x+dx,start.z+dz,.34)).length>=2);
    for (const exit of exits) {
      const path=nav.path(start,exit);
      assert.ok(path.length>2);
      for (let i=1;i<path.length;i++) assert.ok(collision.clearPath(path[i-1].x,path[i-1].z,path[i].x,path[i].z,.31));
    }
    for (const cache of containerSites.filter(site=>!site.y)) {
      const approaches=[[1.5,0],[-1.5,0],[0,1.5],[0,-1.5],[1,1],[1,-1],[-1,1],[-1,-1]]
        .map(([dx,dz])=>({x:cache.x+dx,z:cache.z+dz}));
      assert.ok(approaches.some(p => !collision.blocked(p.x,p.z,.34) && nav.path(start,p).length>0),cache.name);
    }
  }
  for (const b of buildings) {
    assert.ok(buildings.length && nav.path(starts[0],b).length>0,b.name);
  }
});

test('the new cross roads and plaza connect all four districts',()=>{
  const collision=new Collision(sectorSolids()),nav=new Navigator(collision);
  assert.equal(areaAt(0,0),'中央广场');
  for (const {from,to} of primaryRoadPaths) {
    assert.ok(collision.clearPath(from.x,from.z,to.x,to.z,.40));
    assert.ok(nav.path(from,to).length>=2);
  }
  for (const exit of reservedExits) assert.ok(nav.path(starts[0],exit).length>0);
});

test('outdoor vehicle and barrier geometry blocks travel and the berm shares its collision profile',()=>{
  const vehicle=connectorProps.find(prop=>prop.kind==='car');
  const collision=new Collision(sectorSolids());
  assert.ok(collision.blocked(vehicle.x,vehicle.z,.30));
  assert.ok(collision.cast(vehicle.x,1,vehicle.z-5,0,0,1,5).hit?.decorated);
  const terrain=perimeterProps.find(prop=>prop.kind==='berm');
  const {solids}=assembleOutdoors([terrain]);
  const berm=new Collision(solids);
  const p=new Player({x:terrain.x,z:terrain.z+10,heading:0},characterKit('berm'));
  const input={down:new Set(['KeyW']),pop:()=>false};
  for (let i=0;i<420 && p.z>terrain.z;i++) p.update(1/120,input,berm);
  assert.ok(p.feet>1 && p.feet<1.3);
});

test('exterior walls block movement and shots while warehouse doors remain usable',() => {
  const collision = new Collision(sectorSolids());
  const b=buildings.find(building=>building.id==='warehouse');
  const south=b.z+b.d/2;
  const wall={x:b.x,z:south+2},door={x:b.doors.s[0][0],z:south+2};
  for (let i=0;i<55;i++) {collision.slide(wall,0,-.09,.31);collision.slide(door,0,-.09,.31);}
  assert.ok(wall.z>south);
  assert.ok(door.z<south-1);
  assert.equal(collision.visible(wall.x,1.61,south+1,wall.x,1.61,south-1),false);
});

test('the player can ascend and descend every core flight and the floors block inter-level rays',()=>{
  const collision=new Collision(sectorSolids());
  for (const b of buildings.filter(building=>building.stair)) {
    for (let level=0;level<b.floors.length-1;level++) {
      const route=flightFor(b,level);
      const player=new Player({x:route.x,z:route.low-route.direction*1.25,heading:route.direction<0?0:Math.PI},characterKit('stairs'));
      player.feet=route.y;
      const input={down:new Set(['KeyW']),pop:()=>false};
      for (let i=0;i<420&&route.direction*(player.z-route.high)<1.6;i++) player.update(1/120,input,collision);
      assert.ok(route.direction*(player.z-route.high)>=1.6,b.name);
      assert.ok(Math.abs(player.feet-route.y-floorHeight)<.001,b.name);
      player.yaw+=Math.PI;
      for (let i=0;i<420&&route.direction*(player.z-route.low)>-.65;i++) player.update(1/120,input,collision);
      assert.ok(Math.abs(player.feet-route.y)<.001,b.name);
      const floorHit=collision.cast(b.x,route.y+2.6,b.z,0,1,0,1.8);
      assert.ok(floorHit.hit && floorHit.distance<.9,b.name);
    }
  }
});

test('loot tables place marked stacks within each container without overlaps',() => {
  for (const [kind,def] of Object.entries(lootTables)) {
    for (let i=0;i<12;i++) {
      const loot=rollLoot(kind);
      assert.ok(new Set(loot.map(item=>item.id)).size<=def.count[1]);
      for (const row of loot) {
        assert.ok(row.found);
        assert.ok(row.qty>0 && row.qty<=items[row.id].stack);
        assert.ok(canPlaceItem(gridOf(loot),row,row.x,row.y,row.rotation,row.key));
      }
    }
  }
});

test('every pool item fits its own container, so no draw is silently discarded',() => {
  /* 掉落表里的每件物品都必须能在该容器的空网格里放下。
     这条断言挡住「6 格宽的霰弹枪塞进 5 列补给箱」那类静默丢失。 */
  for (const [kind,def] of Object.entries(lootTables)) {
    const entries=[];
    const grid=registerInventory(entries,containerType[kind],kind);
    for (const [id] of def.pool) {
      const probe=stack(id,1,true);
      assert.ok(findAvailablePosition(grid,probe),`${kind} 的网格放不下 ${id}`);
    }
  }
});

test('rollLoot never drops a draw because the grid filled up',() => {
  /* 一次抽取可以产出多件独立物品，按抽中的物品种类验证次数。 */
  for (const [kind,def] of Object.entries(lootTables)) {
    const loot=rollLoot(kind,()=>.999);
    assert.equal(new Set(loot.map(item=>item.id)).size,def.count[1],`${kind} 在最大抽数下少抽到了物品`);
    for (const row of loot) assert.ok(row.x!==undefined && row.y!==undefined,`${kind} 有物品未落格`);
  }
});

test('imported collectibles fit their source container and share a model with the inspection view',()=>{
  const batch={med06:'medical',life04:'tool',elec05:'sealed',ind01:'tool',antiq02:'file',
    mil02:'supply',intel06:'file',occ14:'anomaly',odd02:'sealed',lux02:'sealed'};
  const assets=new AssetFactory();
  try {
    for (const [id,container] of Object.entries(batch)) {
      const {pool}=lootTables[container];
      const index=pool.findIndex(([item])=>item===id);
      assert.ok(index>=0,id);
      const prior=pool.slice(0,index).reduce((sum,[,weight])=>sum+weight,0);
      const total=pool.reduce((sum,[,weight])=>sum+weight,0);
      const draws=[0,(prior+pool[index][1]/2)/total];
      const entries=rollLoot(container,()=>draws.shift()??0);
      const item=entries.find(row=>row.id===id);
      assert.ok(item?.found,id);
      assert.ok(canPlaceItem(gridOf(entries),item,item.x,item.y,item.rotation,item.key),id);
      assert.ok(!new Box3().setFromObject(assets.prop(id)).isEmpty(),id);
    }
    const defs=Object.keys(batch).map(id=>items[id]);
    assert.equal(new Set(defs.map(def=>def.cat)).size,9);
    assert.deepEqual([...new Set(defs.map(def=>def.r))].sort(),[1,2,3,4,5]);
  } finally {assets.dispose();}
});

test('save round trips, migrates v1, recovers corrupt values, and protects newer versions',() => {
  const storage=memory();
  const initial=newProfile();
  const version=initial.version;
  initial.version=1;
  initial.kit.gear.armor.integrity=0;
  initial.kit.gear.secondary.rounds=3;
  storage.setItem(SAVE_KEY,JSON.stringify(initial));
  const migrated=new Saves(storage);
  assert.equal(migrated.profile.version,version);
  assert.equal(migrated.profile.kit.gear.armor.integrity,0);
  assert.equal(migrated.profile.kit.gear.secondary.rounds,3);
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).version,version);
  storage.setItem(SAVE_KEY,'{broken');
  const recovered=new Saves(storage);
  assert.equal(recovered.profile.credits,45000);
  assert.equal(storage.getItem(SAVE_KEY+'.recovery'),'{broken');
  storage.setItem(SAVE_KEY,'{"version":999}');
  const newer=new Saves(storage);
  newer.write();
  assert.equal(storage.getItem(SAVE_KEY),'{"version":999}');
  newer.reset();
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).credits,45000);
  initial.kit.gear.armor.integrity=999;
  assert.equal(decode(initial).kit.gear.armor.integrity,armor.vest.durability);
});

test('time manager advances separate clocks and never catches up across overlapping pauses',()=>{
  let now=0;
  let state;
  const time=new TimeManager(()=>state,()=>now);
  const pass=milliseconds=>{now+=milliseconds;time.update();};
  pass(300_000);
  state=readTimeState();
  pass(60_000);
  assert.deepEqual(state,{worldTime:22_800,playTime:60});
  assert.equal(worldTimeText(state.worldTime),'第1日 06:20');
  assert.equal(worldTimeText(86_435),'第2日 00:00');
  assert.equal(timeText(64.9),'01:04');

  const raid=time.startRaid(new RaidClock('sector07:1',600));
  pass(35_500);
  assert.equal(raid.elapsed,35.5);
  time.pause('raid-pause');
  time.pause('raid-pause');
  time.pause('loading');
  pass(500_000);
  time.resume('raid-pause');
  pass(1000);
  assert.equal(raid.remaining,564.5);
  assert.equal(state.playTime,95.5);
  time.resume('loading');
  raid.advance(10);
  assert.equal(state.playTime,95.5,'raid debug advances only the action clock');
  pass(500);
  assert.equal(raid.elapsed,46);
  time.endRaid();
  const next=time.startRaid(new RaidClock('supermarket:2',10));
  assert.equal(next.elapsed,0);
  assert.equal(state.worldTime,23_520);
  pass(21_000);
  assert.equal(next.elapsed,10);
  assert.equal(next.remaining,0);
  assert.equal(state.playTime,117);
});

test('world waiting crosses midnight with no play-time or merchant progress',()=>{
  const profile=newProfile();
  profile.time={worldTime:23*3600,playTime:60};
  const clock=new TimeManager(()=>profile.time,()=>0);
  assert.equal(clock.skipWorldTime(2*3600),true);
  assert.equal(worldTimeText(profile.time.worldTime),'第2日 01:00');
  assert.equal(clock.skipWorldTime(86401),false);
  assert.equal(clock.skipWorldTime(-60),false);
  assert.equal(clock.skipWorldTime(Infinity),false);
  assert.equal(profile.time.playTime,60);
  assert.equal(refreshMerchantStock(profile.merchantStock,profile.time.playTime),false);
  clock.startRaid(new RaidClock('supermarket',600));
  assert.equal(clock.skipWorldTime(3600),false);
});

test('daylight and night enemy ranges interpolate through dawn, dusk and midnight',()=>{
  const at=hour=>daylightAt(hour*3600);
  const day=at(12), night=at(22), dusk=at(18.5);
  assert.deepEqual([day.sight,day.fireRange],[1,1]);
  assert.deepEqual([night.sight,night.fireRange],[.6,.65]);
  assert.ok(day.ambient>dusk.ambient&&dusk.ambient>night.ambient);
  assert.ok(day.fireRange>dusk.fireRange&&dusk.fireRange>night.fireRange);
  assert.ok(at(7).sight>at(6).sight);
  assert.deepEqual([4,5,8,17,20].map(hour=>lightPeriod(hour*3600)),['夜晚','清晨','白昼','黄昏','夜晚']);
  for (const hour of [0,5,8,17,20,24]) {
    const before=at(hour+24-1/3600),after=at(hour+24+1/3600);
    assert.ok(Math.abs(after.directional-before.directional)<1e-4);
    assert.ok(Math.abs(after.lightX-before.lightX)<.02);
  }
});

test('night limits affect enemy target acquisition and firing, including the Drifter charge',()=>{
  const assets=new AssetFactory(),dynamic=new Group(),collision=new Collision([]);
  const enemies=new Enemies({assets,dynamic,impact(){}},collision,new Navigator(collision),{play(){}},
    ()=>undefined,()=>{},()=>{},[{kind:'scav',x:0,z:0,heading:0},{kind:'drifter',x:0,z:0,heading:0}]);
  const [human,drifter]=enemies.units;
  const player={x:0,z:-48,eyeY:1.64,hp:100,speed:0,crouched:false};
  Object.assign(human,{x:0,z:0,yaw:0});
  Object.assign(drifter,{x:0,z:0,yaw:0,gone:true});
  assert.equal(enemies.acquire(human,player)?.kind,'player');
  const baseRange=Math.min(enemyTypes.scav.range,weapons[human.kit.gear.primary.id].range);
  assert.equal(enemies.canEngage(human,{dist:baseRange*.8}),true);
  enemies.setDaylight(.6,.65);
  assert.equal(enemies.acquire(human,player),undefined);
  assert.equal(enemies.canEngage(human,{dist:baseRange*.8}),false);
  assert.equal(enemies.canEngage(human,{dist:baseRange*.6}),true);
  human.gone=true;drifter.gone=false;
  player.z=-11.5;
  const target=enemies.acquire(drifter,player);
  assert.equal(target?.kind,'player');
  enemies.rangedAnomaly(drifter,target,player,0);
  assert.equal(drifter.chargeTarget,undefined);
  enemies.setDaylight(1,1);
  enemies.rangedAnomaly(drifter,target,player,0);
  assert.equal(drifter.chargeTarget,player);
  enemies.dispose();assets.dispose();
});

test('old time saves preserve belongings, and time checkpoints preserve the inventory version',()=>{
  const storage=memory();
  const legacy=newProfile();
  legacy.version=14;
  delete legacy.time;
  legacy.stats.kills=10;
  legacy.credits=123_000;
  storage.setItem(SAVE_KEY,JSON.stringify(legacy));
  const migrated=new Saves(storage);
  const profile=migrated.profile;
  assert.deepEqual(profile.time,{worldTime:21_600,playTime:0});
  assert.equal(profile.credits,123_000);
  assert.equal(profile.stats.kills,10);
  assert.deepEqual(profile.stash,legacy.stash);
  assert.deepEqual(profile.kit,legacy.kit);
  const revision=migrated.inventoryRevision;
  profile.time={worldTime:85_900.5,playTime:560.125};
  migrated.checkpointTime();
  assert.equal(migrated.inventoryRevision,revision);
  assert.deepEqual(new Saves(storage).profile.time,profile.time);
  assert.deepEqual(readTimeState({worldTime:-8,playTime:Infinity}),readTimeState());

  const external=JSON.parse(storage.getItem(SAVE_KEY));
  external.credits=88;
  storage.setItem(SAVE_KEY,JSON.stringify(external));
  profile.time.playTime+=10;
  migrated.checkpointTime();
  assert.deepEqual(JSON.parse(storage.getItem(SAVE_KEY)),external);
});

test('shared merchant offers keep staples at one price and give advanced supplies separate quotes and limits',()=>{
  const price=(vendor,id)=>merchantOfferUnitPrice(vendors.find(entry=>entry.id===vendor).offers.find(([item])=>item===id));
  for (const [id,shops] of [
    ['bandage',['lin','mara','viktor']],['packSmall',['mara','viktor']],
    ['k9',['mara','edgar']],['uzi',['mara','edgar']],['sks',['edgar','viktor']],
  ]) {
    for (const shop of shops) assert.equal(price(shop,id),items[id].price);
  }
  const profile=newProfile(),stock=profile.merchantStock;
  for (const [vendorId,id,unit,maximum] of [
    ['lin','medkit_blue',8500,1],['mara','medkit_blue',10200,3],
    ['edgar','ammo_556_m856a1',225,60],['viktor','ammo_556_m856a1',270,120],
  ]) {
    assert.equal(price(vendorId,id),unit);
    assert.deepEqual(stockLimit(stock,vendorId,id),{maximum,remaining:maximum});
    assert.ok(sellPrice(stack(id))<unit);
  }
  const medicine=stack('medkit_blue');
  assert.equal(sellPrice(medicine),7650);
  medicine.integrity/=2;
  assert.equal(sellPrice(medicine),3825);
  assert.equal(sellPrice(stack('ammo_556_m856a1')),202);
  assert.ok(reserveMerchantStock(stock,[{vendorId:'lin',id:'medkit_blue',qty:1},
    {vendorId:'edgar',id:'ammo_556_m856a1',qty:60}]).ok);
  assert.equal(stockLimit(stock,'mara','medkit_blue').remaining,3);
  assert.equal(stockLimit(stock,'viktor','ammo_556_m856a1').remaining,120);
  stock.lin.nextRestockAt+=30;
  assert.ok(refreshMerchantStock(stock,1200));
  assert.equal(stockLimit(stock,'edgar','ammo_556_m856a1').remaining,60);
  assert.equal(stockLimit(stock,'lin','medkit_blue').remaining,0);
  assert.ok(refreshMerchantStock(stock,1230));
  assert.equal(stockLimit(stock,'lin','medkit_blue').remaining,1);
});

test('merchant limits survive reload, use play time, and refill on fixed independent cycles',()=>{
  const storage=memory();
  const legacy=newProfile();
  legacy.version=15;
  legacy.time={worldTime:30_000,playTime:400};
  delete legacy.merchantStock;
  storage.setItem(SAVE_KEY,JSON.stringify(legacy));
  const saves=new Saves(storage);
  const profile=saves.profile, stock=profile.merchantStock;
  const buy=(vendorId,id,qty)=>({vendorId,id,qty});
  assert.equal(stock.edgar.nextRestockAt,1600);
  assert.equal(stock.mara.nextRestockAt,1600);
  assert.deepEqual(stockLimit(stock,'mara','plate'),{maximum:1,remaining:1});
  assert.deepEqual(stockLimit(stock,'mara','armor_heavy_assault'),{maximum:1,remaining:1});
  assert.equal(stockLimit(stock,'mara','helmet_composite'),undefined);
  const three=buy('edgar','ammo_556_m856a1',60), four=buy('edgar','ammo_919_7n39',30);
  assert.ok(reserveMerchantStock(stock,[three,four,buy('mara','plate',1)]).ok);
  assert.equal(reserveMerchantStock(stock,[buy('mara','armor_heavy_assault',1),three]).ok,false);
  assert.equal(stock.mara.remaining.armor_heavy_assault,1);
  assert.equal(reserveMerchantStock(stock,[buy('edgar','ammo_76239_ps',40),buy('edgar','ammo_76239_ps',30)]).ok,false);
  assert.equal(stock.edgar.remaining.ammo_76239_ps,60);
  const reservation=reserveMerchantStock(stock,[buy('edgar','ammo_76239_bp',30)]);
  assert.ok(reservation.ok);
  reservation.undo();
  assert.equal(stock.edgar.remaining.ammo_76239_bp,30);

  profile.time.worldTime+=24*3600;
  assert.equal(refreshMerchantStock(stock,profile.time.playTime),false);
  assert.equal(saves.writeMerchantPurchase(),true);
  const reloaded=new Saves(storage).profile;
  assert.equal(reloaded.merchantStock.edgar.remaining[three.id],0);
  assert.equal(reloaded.merchantStock.edgar.remaining[four.id],0);
  assert.equal(reloaded.merchantStock.mara.remaining.plate,0);
  assert.equal(refreshMerchantStock(stock,1599.99),false);
  stock.mara.nextRestockAt+=20;
  assert.equal(refreshMerchantStock(stock,1600),true);
  assert.equal(stock.edgar.remaining[three.id],60);
  assert.equal(stock.edgar.remaining[four.id],30);
  assert.equal(stock.mara.remaining.plate,0);
  assert.equal(refreshMerchantStock(stock,4090),true);
  assert.equal(stock.edgar.nextRestockAt,5200);
  assert.equal(stock.mara.nextRestockAt,5220);
  assert.equal(stock.mara.remaining.plate,1);
  assert.equal(stock.edgar.remaining[four.id],30);

  storage.setItem(SAVE_KEY,JSON.stringify({...reloaded,credits:88}));
  assert.equal(saves.writeMerchantPurchase(),false);
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).credits,88);
});

test('ballistic protection uses the covered region and pre-impact durability',()=>{
  const kit=characterKit('ballistic'),vest=stack('vest'),helmet=stack('helmetLight');
  assert.equal(resolveBallistic('ammo_556_m193','abdomen',100,stack('armor_light_aramid')).healthDamage,37*.9);
  assert.equal(resolveBallistic('ammo_556_m193','abdomen',100,vest).protection,20);
  kit.gear.armor=vest;kit.gear.helmet=helmet;
  assert.equal(applyBallistic('ammo_556_m193','leftArm',100,kit).healthDamage,37*.65);
  assert.equal(vest.integrity,60);
  const blocked=applyBallistic('ammo_556_m193','chest',100,kit);
  assert.equal(blocked.healthDamage,37*.08*1.25);
  assert.equal(blocked.protection,20);
  assert.deepEqual(armorImpact(blocked),{label:'护甲挡弹',sound:'armorBlock'});
  assert.equal(armorImpact(resolveBallistic('ammo_919_rip','head',100,helmet)).label,'头盔挡弹');
  assert.ok(blocked.durabilityLoss>0);
  vest.integrity=36;
  const equal=applyBallistic('ammo_556_m193','chest',100,kit);
  assert.equal(equal.protection,16);
  assert.equal(equal.penetrated,true);
  assert.equal(equal.healthDamage,37);
  assert.equal(vest.integrity,36);
  helmet.integrity=0;
  assert.equal(applyBallistic('ammo_919_rip','head',100,kit).healthDamage,31*2.5);
  const other=stack('vest');
  assert.equal(other.integrity,60);
  assert.equal(effectiveProtection({...other,maxDurability:0}),0);
  vest.integrity=1;
  kit.gear.armor=stack('plate');
  kit.gear.armor.integrity=1;
  const first=applyBallistic('ammo_1270_00buck','chest',100,kit);
  const second=applyBallistic('ammo_1270_00buck','chest',100,kit);
  assert.equal(first.armorBroken,true);
  assert.equal(second.healthDamage,18);
  assert.equal(resolveBallistic('ammo_1270_00buck','leftLeg',100).healthDamage,resolveBallistic('ammo_1270_00buck','rightLeg',100).healthDamage);
});

test('mixed ammunition in the second primary round trips and version 6 migration preserves wear and empty guns',()=>{
  const profile=newProfile(),gun=stack('p12');
  setAmmo(gun,[]);
  addAmmo(gun,'ammo_1270_00buck','ammo_1270_00buck',2);
  addAmmo(gun,'ammo_1270_00buck','ammo_1270_ftx',2);
  addAmmo(gun,'ammo_1270_00buck','ammo_919_rip',1);
  profile.kit.gear.primary=stack('ar56');
  profile.kit.gear.primary2=gun;
  const {kit}=decode(JSON.parse(JSON.stringify(profile)));
  assert.equal(kit.gear.primary.id,'ar56');
  assert.equal(kit.gear.secondary.id,'k9');
  const restored=kit.gear.primary2;
  assert.deepEqual(Array.from({length:5},()=>fireAmmo(restored,'ammo_1270_00buck')),['ammo_1270_ftx','ammo_1270_ftx','ammo_1270_00buck','ammo_1270_00buck',undefined]);
  const legacy=newProfile();
  legacy.version=6;
  legacy.kit.gear.armor.integrity=32.5;
  legacy.kit.gear.secondary.rounds=0;
  const migrated=decode(legacy);
  assert.equal(migrated.kit.gear.armor.integrity,30);
  assert.equal(migrated.kit.gear.armor.maxDurability,60);
  assert.deepEqual(migrated.kit.gear.secondary.loadedAmmo,[]);
});

test('the armor catalog preserves old retail prices and provides two items per slot and tier',()=>{
  assert.equal(armorIds.length,16);
  for (const slot of ['armor','helmet']) for (const tier of [1,2,3,4])
    assert.equal(armorIds.filter(id=>ballisticArmor[id].slot===slot&&ballisticArmor[id].level===tier).length,2);
  const assets=new AssetFactory();
  try {
    for (const id of armorIds) {
      const def=ballisticArmor[id],item=items[id],entry=stack(id);
      assert.ok(Object.hasOwn(armorMaterials,def.material));
      assert.deepEqual([item.width,item.height],def.size);
      assert.equal(entry.integrity,def.max);
      assert.equal(sellPrice(entry),def.baseSellPrice);
      assert.ok(lootTables.gear.pool.some(([itemId])=>itemId===id));
      const icon=readFileSync(new URL(`../assets/icons/${id}.png`,import.meta.url));
      assert.equal(icon[25],6);
      assert.ok(!new Box3().setFromObject(assets.prop(id)).isEmpty(),id);
      const kit=characterKit(id);
      kit.gear[def.slot]=entry;
      const actor=assets.humanMotionPreview(kit);
      for (const pose of ['stand','armed','raised90','run']) {
        actor.pose(pose,.8);
        assert.ok(actor.root.getObjectByName(id));
      }
      actor.disposeSleeves?.();
    }
  } finally {assets.dispose();}
  for (const [id,price] of [['vest',15500],['plate',42500],['helmetLight',9500],['helmetHeavy',19500]])
    assert.equal(items[id].price,price);
});

test('repair loses permanent durability and always costs more than it adds to resale',()=>{
  for (const id of armorIds) {
    const pristine=stack(id);
    assert.equal(armorRepairQuote(pristine),undefined);
    for (const maxRatio of [.12,.45,.9,1]) for (const currentRatio of [0,.2,.65,.99]) {
      const max=pristine.maxDurability*maxRatio,current=max*currentRatio;
      const damaged={...pristine,integrity:current,maxDurability:max};
      const quote=armorRepairQuote(damaged);
      if (!quote) continue;
      const repaired={...damaged,integrity:quote.repaired,maxDurability:quote.repaired};
      assert.ok(current<quote.repaired&&quote.repaired<max);
      assert.ok(sellPrice(damaged)>0&&sellPrice(repaired)<sellPrice(pristine));
      assert.ok(quote.fee>sellPrice(repaired)-sellPrice(damaged));
      assert.equal(damaged.integrity,current);
    }
  }
});

test('armor V8 migration preserves wear ratios, old ids and repaired states',()=>{
  const profile=newProfile();
  profile.version=8;
  Object.assign(profile.kit.gear.armor,{maxDurability:40,integrity:20});
  profile.stash=[{...stack('helmet_composite'),id:'helmetTactical',maxDurability:40,integrity:0}];
  const migrated=decode(profile);
  assert.deepEqual([migrated.kit.gear.armor.id,migrated.kit.gear.armor.maxDurability,migrated.kit.gear.armor.integrity],['vest',48,24]);
  assert.deepEqual([migrated.stash[0].id,migrated.stash[0].maxDurability,migrated.stash[0].integrity],['helmet_composite',44,0]);
  assert.deepEqual(decode(JSON.parse(JSON.stringify(migrated))).stash,migrated.stash);
});

test('carried armor has only weight and incompatible headgear cannot evict an equipped item',()=>{
  const kit=characterKit('wearing'),bag=[];
  registerInventory(bag,'largeBag');
  kit.gear.backpack=stack('packLegacy');
  kit.gear.headset=stack('headsetScout');
  const heavy=stack('armor_heavy_assault');
  heavy.integrity=0;
  assert.equal(insert(kit.bag,heavy),1);
  assert.equal(insert(bag,stack('helmet_heavy_assault')),1);
  const helmet=bag[0];
  const weight=kitWeight(kit);
  assert.equal(wornProtectionModifiers(kit).moveSpeed,1);
  assert.ok(equip(kit,kit.bag,'armor',kit.bag[0]));
  assert.equal(kitWeight(kit),weight);
  assert.equal(wornProtectionModifiers(kit).moveSpeed,.91);
  assert.equal(kit.gear.armor.integrity,0);
  assert.equal(equipmentMove(gridOf(bag),{kit,slot:'helmet'},helmet,{x:0,y:0,rotation:0},[],true),false);
  assert.equal(bag[0],helmet);
  delete kit.gear.headset;
  assert.ok(equipmentMove(gridOf(bag),{kit,slot:'helmet'},helmet,{x:0,y:0,rotation:0},[],true));
  assert.equal(hearingFor(kit).range,.75);
});

test('quick reloading consumes the selected compatible ammo and keeps older rounds below it',()=>{
  const kit=characterKit('quick-load'),gun=stack('k9');
  setAmmo(gun,[{id:'ammo_919_rip',count:1}]);
  gun.preferredAmmo='ammo_919_ap63';
  insert(kit.pockets[0],stack('ammo_919_rip',4));
  insert(kit.pockets[1],stack('ammo_556_m855a1',4));
  insert(kit.pockets[2],stack('ammo_919_ap63',2));
  assert.equal(reloadLoose(kit,gun,'ammo_919_rip',11),2);
  assert.equal(gun.rounds,3);
  assert.equal(kit.pockets[0][0].qty,4);
  assert.equal(kit.pockets[1][0].qty,4);
  assert.equal(kit.pockets[2].length,0);
  assert.deepEqual(Array.from({length:4},()=>fireAmmo(gun,'ammo_919_rip')),['ammo_919_ap63','ammo_919_ap63','ammo_919_rip',undefined]);
});

test('ammo actions preserve every round and fail atomically when space or reserve is short',()=>{
  const gun=stack('k9'),stash=[],bag=[],pocket=[];
  registerInventory(stash,'stash');registerInventory(bag,'smallBag');registerInventory(pocket,'pocket');
  setAmmo(gun,[{id:'ammo_919_rip',count:2},{id:'ammo_919_ap63',count:3}]);
  const before=JSON.stringify(gun);
  assert.equal(changeGunAmmo(gun,{type:'unload'},[],[pocket]).ok,false);
  assert.equal(pocket.length,0);
  insert(bag,stack('ammo_919_ap63',8));
  assert.equal(changeGunAmmo(gun,{type:'fill',ammo:'ammo_919_ap63'},[stash,bag],[stash]).ok,false);
  assert.equal(JSON.stringify(gun),before);
  assert.equal(inventoryCount(bag,'ammo_919_ap63'),8);
  insert(bag,stack('ammo_919_ap63',1));
  assert.deepEqual(changeGunAmmo(gun,{type:'fill',ammo:'ammo_919_ap63'},[stash,bag],[stash]),{ok:true,count:12});
  assert.equal(inventoryCount(stash,'ammo_919_rip'),2);
  assert.deepEqual(gun.loadedAmmo,[{id:'ammo_919_ap63',count:12}]);
  assert.equal(changeGunAmmo(gun,{type:'unload'},[],[bag]).ok,true);
  assert.equal(inventoryCount(bag,'ammo_919_ap63'),12);
  insert(bag,stack('ammo_919_7n39',2));
  fillFromReserve(gun,'ammo_919_rip',[bag],5,'ammo_919_7n39');
  assert.deepEqual(Array.from({length:5},()=>fireAmmo(gun,'ammo_919_rip')),['ammo_919_7n39','ammo_919_7n39','ammo_919_ap63','ammo_919_ap63','ammo_919_ap63']);
});

test('named rounds cover every caliber with separate inventory, shops, drops and icons',()=>{
  const keys=Object.keys(ammunition);
  assert.equal(keys.length,31);
  assert.deepEqual(Object.keys(items).filter(id=>items[id].kind==='ammo').sort(),[...keys].sort());
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(Object.values(ammunition),round=>round.caliber))
    .map(([id,list])=>[id,list.length])),{'545x39':5,'556x45':5,'762x39':5,'762x51':4,'762x54r':4,'9x19':5,'12x70':3});
  for (const id of keys) {
    const def=items[id],round=ammunition[id];
    const gated=round.caliber==='762x51'||round.caliber==='762x54r';
    assert.deepEqual([def.width,def.height,def.r,def.price],[1,1,round.tier,round.price],id);
    assert.ok(lootTables.ammoBox.pool.some(([item,w,min,max])=>item===id&&w>0&&max>=min),id);
    assert.equal(vendors.find(vendor=>vendor.id==='edgar').offers.some(([offer])=>offer===id),round.tier<=4||gated,id);
    if ((round.tier===3 || round.tier===4)&&!gated) {
      const max=round.tier===3 ? 60 : 30;
      assert.deepEqual(stockLimit(newProfile().merchantStock,'edgar',id),{maximum:max,remaining:max});
    }
    const png=readFileSync(new URL(`../assets/icons/${id}.png`,import.meta.url));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[25]],[512,512,6],id);
  }
  const bag=[];
  registerInventory(bag,'smallBag');
  insert(bag,stack('ammo_919_rip',2));
  insert(bag,stack('ammo_919_pst',2));
  assert.equal(bag.length,2);
  assert.equal(ammunition.ammo_76239_hp.damage,47);
  assert.equal(ammunition.ammo_1270_ftx.projectileCount,1);
  assert.equal(caliberMatches(weapons.k9.ammo,'ammo_76239_hp'),false);
});

test('5.45 ammo crosses separate armor breakpoints and has its own caliber',()=>{
  const ids=['ammo_54539_prs','ammo_54539_t','ammo_54539_ps','ammo_54539_bt','ammo_54539_bs'];
  const protection=['armor_civilian','vest','armor_steel_plate','armor_heavy_assault'];
  assert.equal(defaultAmmo['545x39'],ids[0]);
  for (const [index,id] of ids.entries()) {
    assert.equal(caliberMatches(ids[0],id),true);
    assert.equal(caliberMatches(weapons.akm.ammo,id),false);
    assert.equal(caliberMatches(weapons.ar56.ammo,id),false);
    assert.deepEqual(protection.map(armor=>resolveBallistic(id,'chest',100,stack(armor)).penetrated),
      protection.map((_,level)=>level<=index&&level<3||index===4));
  }
  const worn=stack('armor_heavy_assault');
  worn.integrity*=.8;
  assert.equal(resolveBallistic(ids[3],'chest',100,worn).penetrated,true);
  assert.ok(ids.slice(2).every(id=>lootTables.weapon.pool.some(([item])=>item===id)));
  const stock=vendors.find(vendor=>vendor.id==='edgar').offers;
  assert.deepEqual(stock.filter(([id])=>ids.includes(id)).map(([,quantity])=>quantity),[15,10,10,10]);
});

test('7.62×51mm uses separate ammo and retains distinct armor breakpoints',()=>{
  const rounds=['ammo_76251_t2','ammo_76251_t3','ammo_76251_t4','ammo_76251_t5'];
  const armor=['vest','armor_steel_plate','armor_heavy_assault'];
  for (const [i,id] of rounds.entries()) {
    assert.equal(ammunition[id].tier,i+2);
    assert.equal(caliberMatches(weapons.akm.ammo,id),false);
    assert.deepEqual(armor.map(armorId=>resolveBallistic(id,'chest',100,stack(armorId)).penetrated),
      [true,i>=1,i===3]);
    const worn=stack('armor_heavy_assault');
    worn.integrity*=.8;
    assert.equal(resolveBallistic(id,'chest',100,worn).penetrated,i>=2);
    assert.equal(Math.ceil(100/resolveBallistic(id,'chest',100).healthDamage),3);
    assert.ok(lootTables.weapon.pool.some(([item,weight])=>item===id&&weight>0));
  }
  const platforms=['fal','scarh','ak308'];
  assert.deepEqual(platforms.map(id=>effectiveWeapon(id).ergonomics),[78,87,91]);
  for (const id of platforms) {
    const gun=stack(id);
    assert.equal(gun.rounds,20);
    assert.equal(fireAmmo(gun,weapons[id].ammo),rounds[0]);
    assert.ok(rounds.every(round=>caliberMatches(weapons[id].ammo,round)));
    assert.ok(lootTables.weapon.pool.some(([item,weight])=>item===id&&weight>0));
    assert.equal(acceptsMod(id,'magazine','magazine_test_01'),false);
  }
});

test('7.62×51mm rifle recipes keep the visible parts and weapon mounts aligned',()=>{
  const assets=new AssetFactory();
  try {
    for (const id of ['fal','scarh','ak308']) {
      const gun=stack(id),base=assets.gun(id,false,gun);
      const bounds=name=>new Box3().setFromObject(base.root.getObjectByName(name));
      const receiver=bounds('receiver'),magazine=bounds('magazine'),stock=bounds('stock-assembly');
      assert.ok(magazine.min.z>receiver.min.z&&magazine.max.z<receiver.max.z,id);
      assert.ok(stock.min.z<receiver.max.z,id);
      assert.ok(base.flash.position.z<bounds('handguard-assembly').min.z,id);

      const attachments={optic:stack('optic_test_02'),muzzle:stack('muzzle_dual_chamber'),
        stock:stack('stock_reinforced'),reargrip:stack('reargrip_textured')};
      if (id!=='fal') attachments.foregrip=stack('foregrip_skeleton');
      const fitted=assets.gun(id,true,{...gun,attachments});
      for (const entry of Object.values(attachments)) assert.ok(fitted.root.getObjectByName(entry.id),entry.id);
      const muzzle=fitted.root.getObjectByName('muzzle-effect-origin').getWorldPosition(new Vector3());
      assert.ok(muzzle.distanceTo(fitted.flash.getWorldPosition(new Vector3()))<1e-7,id);
    }
  } finally {assets.dispose();}
});

test('Edgar opens 7.62×51mm supplies as quests are submitted and refills on the stock timer',()=>{
  const phases=['survey','relays','records','complete'];
  const itemsByStage=[['fal','ammo_76251_t2','ammo_76251_t3'],['scarh','ammo_76251_t4'],['ak308','ammo_76251_t5']];
  for (const [i,recovery] of phases.entries()) {
    const quests={tutorial:'complete',recovery,ready:recovery};
    for (const [stage,offers] of itemsByStage.entries())
      for (const id of offers) assert.equal(Boolean(requiredMerchantQuest('edgar',id,quests)),i<=stage,id);
  }
  assert.equal(requiredMerchantQuest('edgar','ammo_556_m855',{tutorial:'offer',recovery:'survey'}),undefined);
  const {merchantStock}=newProfile();
  const id='ammo_76251_t5';
  const order={vendorId:'edgar',id,qty:5};
  assert.deepEqual(stockLimit(merchantStock,'edgar',id),{maximum:10,remaining:10});
  assert.equal(reserveMerchantStock(merchantStock,[order,order]).ok,true);
  assert.equal(reserveMerchantStock(merchantStock,[order]).ok,false);
  assert.equal(refreshMerchantStock(merchantStock,1199),false);
  assert.equal(refreshMerchantStock(merchantStock,1200),true);
  assert.equal(stockLimit(merchantStock,'edgar',id).remaining,10);
});

test('7.62×54mm R loads independently and applies its own fire and supply progression',()=>{
  const rounds=['ammo_76254_t2','ammo_76254_t3','ammo_76254_t4','ammo_76254_t5'];
  const armor=['vest','armor_steel_plate','armor_heavy_assault'];
  const {merchantStock}=newProfile();
  for (const [i,id] of rounds.entries()) {
    assert.equal(caliberMatches(weapons.akm.ammo,id),false);
    assert.equal(caliberMatches(weapons.fal.ammo,id),false);
    assert.equal(Math.ceil(100/resolveBallistic(id,'chest',100).healthDamage),2);
    assert.deepEqual(armor.map(item=>resolveBallistic(id,'chest',100,stack(item)).penetrated),[true,i>=1,i>=2]);
    assert.equal(stockLimit(merchantStock,'edgar',id).maximum,[60,30,10,4][i]);
  }
  for (const [index,recovery] of ['survey','relays','records','complete'].entries()) {
    const stages=[['mosin',...rounds.slice(0,2)],['sv98','svd',rounds[2]],[rounds[3]]];
    for (const [stage,offers] of stages.entries())
      for (const id of offers) assert.equal(Boolean(requiredMerchantQuest('edgar',id,{tutorial:'complete',recovery})),index<=stage,id);
  }

  for (const [id,capacity,bolt] of [['mosin',5,true],['sv98',10,true],['svd',10,false]]) {
    const {kit}=newProfile();
    const gun=kit.gear.primary=stack(id);
    assert.equal(gun.rounds,capacity,id);
    assert.ok(rounds.every(ammo=>caliberMatches(weapons[id].ammo,ammo)),id);
    assert.ok(lootTables.weapon.pool.some(([item,weight])=>item===id&&weight>0),id);
    assert.equal(acceptsMod(id,'optic','optic_test_02'),true,id);

    const cues=[];
    const player=new Player({x:0,z:0,heading:0},kit);
    const view={playerTracer(){},impact(){},bulletHole(){}};
    const collision={cast:(x,y,z,dx,dy,dz,distance)=>({distance})};
    const enemies={hitRay(){},gunfire(){}};
    const combat=new Combat(player,view,collision,enemies,{gun(){},play:cue=>cues.push(cue)},()=>{});
    const fire=(tick,shot)=>combat.update(simulationStep,tick*simulationStep,{shot,altShot:false,fire:true});
    fire(0,true);
    assert.equal(combat.cycling,bolt,id);
    assert.equal(gun.rounds,capacity-1,id);
    fire(1,true);
    for (let tick=2;tick<=120;tick++) fire(tick,false);
    assert.equal(gun.rounds,capacity-1,id);
    assert.equal(combat.cycling,false,id);
    assert.deepEqual(cues,bolt?['bolt']:[],id);
    fire(121,true);
    assert.equal(gun.rounds,capacity-2,id);
  }
});

test('version 7 migrates reserve stacks, mixed shots, preferred ammo and unknown items without loss',()=>{
  const saved=newProfile();
  saved.version=7;
  saved.stash=[{id:'556_iii',key:'old-556',qty:59},{id:'unknown-item',key:'unknown',qty:4},
    {id:'762x39sp',key:'old-762',qty:13}];
  saved.kit.gear.primary=stack('p12');
  Object.assign(saved.kit.gear.primary,{rounds:4,preferredAmmo:'12g_slug',loadedAmmo:[
    {id:'12g',count:2},{id:'12g_slug',count:1},{id:'unrecognized-round',count:1},
  ]});
  const result=decode(saved);
  assert.equal(inventoryCount(result.stash,'ammo_556_m856a1'),59);
  assert.equal(inventoryCount(result.stash,'ammo_76239_hp'),13);
  assert.ok(result.stash.every(entry=>entry.qty<=items[entry.id].maxStack));
  assert.equal(result.kit.gear.primary.preferredAmmo,'ammo_1270_ftx');
  assert.equal(result.kit.gear.primary.rounds,3);
  assert.deepEqual(result.kit.gear.primary.loadedAmmo,[{id:'ammo_1270_00buck',count:2},{id:'ammo_1270_ftx',count:1}]);
  assert.equal(normalizeAmmoId('9mm_iv'),'ammo_919_7n39');
  const preserved=[['unknown-item',4],['unrecognized-round',1]];
  assert.deepEqual(result.unrecognizedItems.map(row=>[row.id,row.qty]).sort(),preserved);
  assert.deepEqual(decode(JSON.parse(JSON.stringify(result))).unrecognizedItems.map(row=>[row.id,row.qty]).sort(),preserved);
});

test('human volumes report one nearest region and follow animation transforms',()=>{
  const aim=(x,y)=>new Ray(new Vector3(x,y,-2),new Vector3(0,0,1));
  const pose={x:0,z:0,feet:0,yaw:0,bodyHeight:1.76,phase:0,speed:0};
  const standing=playerVolumes(pose);
  for (const [x,y,expected] of [[0,1.61,'head'],[0,1.23,'chest'],[0,.92,'abdomen'],
    [-.3,1.07,'leftArm'],[.3,1.07,'rightArm'],[-.14,.27,'leftLeg'],[.14,.27,'rightLeg']])
    assert.equal(traceHuman(aim(x,y),4,standing)?.region,expected);
  assert.equal(traceHuman(aim(0,1.61),4,playerVolumes({...pose,bodyHeight:1.2})),undefined);
  const assets=new AssetFactory();
  try {
    const model=assets.actor('scav',characterKit('actor-hits'));
    assert.equal(traceHuman(aim(0,1.6),4,actorVolumes(model))?.region,'head');
    model.root.position.x=1;
    assert.equal(traceHuman(aim(0,1.6),4,actorVolumes(model)),undefined);
    assert.equal(traceHuman(aim(1,1.6),4,actorVolumes(model))?.region,'head');
    model.disposeSleeves?.();
  } finally {assets.dispose();}
});

test('combat log distinguishes first detection from first damage and preserves overkill',()=>{
  let time=1;
  const log=new CombatLog(()=>time);
  const hit=(attackerId,ammoId,hitZone,hp,armor)=>{
    const result=resolveBallistic(ammoId,hitZone,hp,armor);
    const after=Math.max(0,hp-result.healthDamage);
    log.damage('player',hp,after,result.healthDamage,result.healthDamage,
      {attackerId,label:attackerId,damageType:'ballistic',ammoId,hitZone},result);
    return after;
  };
  log.detected('bystander');
  time=2;log.detected('guard-1');
  time=2.5;log.detected('guard-2');
  time=3;log.detected('guard-1');
  let hp=hit('guard-1','ammo_556_m193','chest',100,stack('vest'));
  assert.equal(log.death(),undefined);
  assert.equal(log.records[0].baseDamage,37);
  assert.equal(log.records[0].armorDamageReduction,37-37*.08*1.25);
  time=3.25;hp=hit('guard-2','ammo_76239_hp','head',hp);
  assert.equal(hp,0);
  const death=log.death();
  assert.equal(death.survival,1.25);
  assert.equal(death.ttk,.25);
  assert.equal(death.attackers,2);
  assert.equal(death.total,37*.08*1.25+47*2.5);
});

test('death review keeps each hit from the latest encounter in order',()=>{
  const review=new PlayerDamageReview(),scav={label:'拾荒者',weaponId:'sks'};
  review.record(1,9,scav);
  review.record(16,12,scav);
  review.record(16,3.6,scav);
  review.record(25,0,{label:'零伤害'});
  review.record(29,102.5,{label:'总监',weaponId:'akm'});
  assert.deepEqual(review.entries,[
    {...scav,damage:12},{...scav,damage:3.6},{label:'总监',weaponId:'akm',damage:102.5},
  ]);
  review.record(44,8,{label:'火焰'});
  assert.deepEqual(review.entries,[{label:'火焰',weaponId:undefined,damage:8}]);
});

test('escaping keeps carried loot in place, while death and interruption forfeit the kit',() => {
  const storage=memory(), saves=new Saves(storage);
  const kit=saves.deploy();
  const core=stack('core',1,true);
  insert(kit.bag,core);
  const ids=kitEntries(kit).map(entry=>entry.key);
  const result={outcome:'escaped',kills:2,elapsed:72,haul:1200,lost:0,found:1,searched:1};
  saves.finish(result,kit);
  saves.finish(result,kit);
  assert.equal(saves.profile.stats.escapes,1);
  assert.equal(saves.profile.stats.kills,2);
  assert.equal(inventoryCount(saves.profile.stash,'core'),0);
  assert.deepEqual(kitEntries(saves.profile.kit).map(entry=>entry.key),ids);
  const extracted=new Saves(storage).profile.kit.bag[0];
  assert.equal(extracted.found,undefined);
  assert.equal(extracted.extracted,true);
  assert.ok(saves.profile.kit.gear.secondary);
  const next=saves.deploy();
  assert.equal(next.bag[0].extracted,undefined);
  const interrupted=new Saves(storage);
  assert.equal(interrupted.profile.active,false);
  assert.deepEqual(kitEntries(interrupted.profile.kit).map(item=>item.id),['secureAtom']);
  assert.equal(interrupted.profile.kit.pockets.length,4);
  saves.finish({...result,outcome:'dead'},next);
  assert.deepEqual(kitEntries(new Saves(storage).profile.kit).map(item=>item.id),['secureAtom']);
  assert.equal(saves.profile.stats.raids,2);
});

test('only the secure grid survives a failed or interrupted raid',() => {
  const legacy=JSON.parse(JSON.stringify(newProfile()));
  legacy.version=4;
  delete legacy.kit.gear.secure;
  delete legacy.kit.gear.backpack;
  const storage=memory();
  storage.setItem(SAVE_KEY,JSON.stringify(legacy));
  const saves=new Saves(storage);
  assert.equal(saves.profile.kit.gear.backpack,undefined);
  const kit=saves.deploy(), secure=kit.secure;
  assert.equal(characterKit('scav').secure,undefined);
  assert.ok(!quickGrids(kit).includes(secure));
  assert.equal(insert(secure,stack('core')),0);
  const note=stack('intel',1,true);
  assert.equal(insert(secure,note),1);
  assert.equal(secure[0].rotation,90);
  assert.equal(insert(secure,stack('relay')),0);
  saves.checkpointSecure(kit);
  const interruptedNote=new Saves(storage).profile.kit.secure[0];
  assert.equal(interruptedNote.key,note.key);
  assert.equal(interruptedNote.extracted,undefined);
  assert.equal(interruptedNote.found,undefined);
  const buffer=[];
  assert.equal(transfer(secure,buffer,secure[0]),1);
  saves.checkpointSecure(kit);
  assert.deepEqual(new Saves(storage).profile.kit.secure,[]);
  assert.equal(insert(secure,stack('relay',2,true)),2);
  for (const outcome of ['dead','timeout','abandoned']) {
    const active=outcome==='dead' ? kit : saves.deploy();
    active.gear.secondary=stack('k9');
    saves.finish({outcome,elapsed:30,kills:0,searched:0,found:0,haul:0,lost:0},active);
    const retained=new Saves(storage).profile.kit;
    assert.deepEqual(kitEntries(retained).map(item=>[item.id,item.qty,item.x,item.y,item.found,item.extracted]),
      [['secureAtom',1,undefined,undefined,undefined,undefined],['relay',1,0,0,undefined,undefined],['relay',1,0,1,undefined,undefined]]);
  }
});

test('raid marks distinguish carried items, extracted loot, attachments and individual ammo runs',()=>{
  const storage=memory(),saves=new Saves(storage);
  const {profile}=saves;
  const warehouse=stack('relay');warehouse.extracted=true;
  insert(profile.stash,warehouse);
  profile.kit.gear.armor.extracted=true;
  const kit=saves.deploy();
  assert.equal(kit.gear.armor.extracted,undefined);
  const gun=stack('ar56',1,true),ammo='ammo_556_m193';
  kit.gear.primary=gun;
  gun.attachments={optic:stack('optic_test_01',1,true),muzzle:stack('muzzle_test_01')};
  setAmmo(gun,[]);
  insert(kit.bag,stack(ammo,4));
  insert(kit.bag,stack(ammo,8,true));
  fillFromReserve(gun,ammo,[kit.bag],10);
  assert.deepEqual(gun.loadedAmmo,[{id:ammo,count:6,provenance:'found'},{id:ammo,count:4}]);
  insert(kit.secure,stack('relay',1,true));
  saves.finish({outcome:'escaped',elapsed:50,kills:0,searched:1,haul:1200,lost:0,found:2},kit);
  const loaded=new Saves(storage),returned=loaded.profile.kit;
  assert.equal(returned.gear.primary.extracted,true);
  assert.equal(returned.gear.primary.attachments.optic.extracted,true);
  assert.equal(returned.gear.primary.attachments.muzzle.extracted,undefined);
  assert.equal(returned.secure[0].extracted,true);
  assert.deepEqual(returned.gear.primary.loadedAmmo,[{id:ammo,count:6,provenance:'extracted'},{id:ammo,count:4}]);
  assert.equal(changeGunAmmo(returned.gear.primary,{type:'unload'},[],[returned.bag]).ok,true);
  assert.deepEqual(returned.bag.filter(item=>item.id===ammo).map(item=>[item.extracted,item.qty]),[[true,8],[undefined,4]]);
  assert.equal(changeGunAmmo(returned.gear.primary,{type:'fill',ammo},[returned.bag],[returned.bag]).ok,false);
  const bought=stack(ammo,16);
  insert(returned.bag,bought);
  assert.equal(changeGunAmmo(returned.gear.primary,{type:'fill',ammo},[returned.bag],[returned.bag]).ok,true);
  assert.ok(returned.gear.primary.loadedAmmo.some(run=>run.provenance==='extracted'));
  const deployed=loaded.deploy();
  assert.equal(deployed.gear.primary.extracted,undefined);
  assert.deepEqual(deployed.gear.primary.loadedAmmo,[{id:ammo,count:weapons.ar56.capacity}]);
  assert.equal(deployed.gear.primary.attachments.optic.extracted,undefined);
  assert.equal(deployed.secure[0].extracted,undefined);
  assert.ok(loaded.profile.stash.find(item=>item.key===warehouse.key).extracted);
});

test('loot search reveals one item at a time, honors priority and locks hidden stacks',() => {
  const entries=[], pocket=[];
  const grid=registerInventory(entries,'safe'), target=registerInventory(pocket,'pocket');
  insert(entries,stack('ammo_919_rip',5,true));
  insert(entries,stack('core',1,true));
  insert(pocket,stack('ammo_919_rip',3,true));
  const [ammo,rare]=entries;
  const search=new LootSearch([entries]);
  assert.ok(opening.vault.seconds>opening.tool.seconds && opening.tool.seconds>opening.trash.seconds);
  search.start();
  assert.equal(search.active,ammo);
  assert.equal(transfer(entries,pocket,ammo),0);
  assert.equal(movePlaced(grid,target,ammo,{x:0,y:0,rotation:0}),false);
  assert.equal(transfer(pocket,entries,pocket[0]),3);
  assert.equal(ammo.qty,5);
  search.start(rare);
  assert.equal(search.update(.45),undefined);
  assert.ok(search.progress>0 && search.progress<1);
  search.stop();
  assert.equal(search.update(30),undefined);
  search.start();
  assert.equal(search.update(searchSeconds[0]),ammo);
  assert.equal(search.active,rare);
  assert.equal(search.update(searchSeconds[4]),rare);
  assert.equal(search.remaining,0);
  assert.equal(search.active,undefined);
  assert.equal(transfer(entries,pocket,ammo),5);
});

test('Echo applies melee at the swing, respects cover and dissolves once before releasing loot',()=>{
  const assets=new AssetFactory(),dynamic=new Group();
  const wall={x:0,y:3,z:-.65,w:1,d:.1,h:2,surface:'concrete'};
  const collision=new Collision([wall]);
  const audio={play(){},enemyDeath(){},enemyHurt(){}};
  let hits=0,damage=0,released=0;
  const enemies=new Enemies({assets,dynamic},collision,new Navigator(collision),audio,
    ()=>()=>released++,amount=>{hits++;damage+=amount;},()=>{},[{kind:'echo',x:0,z:0,heading:0}]);
  const unit=enemies.units[0],player={x:0,z:-1.3,eyeY:1.62,hp:100,speed:0,crouched:false};
  Object.assign(unit,{x:0,z:0,yaw:0});
  const dt=.01;
  let clock=0;
  const ticks=amount=>{for (let i=0;i<amount;i++) enemies.update(dt,clock+=dt,player);};
  ticks(5);
  assert.equal(enemies.hitRay(0,.18,-2,0,0,1,4),null);
  assert.equal(enemies.hitRay(-2,1.16,.22,1,0,0,4),null);
  assert.ok(enemies.hitRay(0,1.52,-2,0,0,1,4)?.headshot);
  assert.equal(hits,0);
  ticks(Math.ceil(echoAttack.impact/dt)-6);
  assert.equal(hits,0);
  ticks(2);
  assert.equal(hits,1);
  assert.equal(damage,enemyTypes.echo.damage);
  for (let i=0;i<120 && (unit.swing===undefined || unit.swing>.09);i++) ticks(1);
  assert.ok(unit.swing!==undefined && unit.swing<=.09);
  wall.y=0;
  ticks(35);
  assert.equal(hits,1);
  enemies.damage(unit,100,{x:0,z:-2});
  assert.equal(enemies.hitRay(0,1.52,-2,0,0,1,4),null);
  ticks(Math.floor(echoDissolve/dt)-1);
  assert.equal(released,0);
  ticks(10);
  assert.equal(released,1);
  assert.equal(dynamic.children.length,0);
  assert.ok(unit.gone);
  enemies.dispose();assets.dispose();
});

test('resonance cores roll only existing anomaly artifacts in a 3 by 3 inventory',()=>{
  for (let i=0;i<18;i++) {
    const entries=rollLoot('echo_core',()=>i/18);
    const grid=gridOf(entries);
    assert.deepEqual([grid.columns,grid.rows],[3,3]);
    assert.ok(entries.length>=1 && entries.length<=2);
    for (const item of entries) assert.ok(['odd','occult'].includes(items[item.id].cat));
  }
});

test('Drifter bolts are swept, avoid the vacated lane, stop at cover and expire',()=>{
  const scene=new Group(),wall={x:0,y:3,z:-2,w:2,d:.025,h:2,surface:'concrete'};
  const events=[],bolts=new DrifterBolts(scene,new Collision([wall]),p=>events.push(p.clone()));
  let hits=0;
  let received=0;
  const target={x:0,z:-4,feet:0,height:1.72,radius:.31,hit:(_,damage)=>{hits++;received=damage;}};
  const launch=()=>bolts.launch(0,1.25,0,{x:0,y:1.25,z:-4},27);
  launch();bolts.update(.25,[target]);assert.equal(hits,0);
  assert.equal(scene.children[0].position.z,-2);
  bolts.update(.7,[{...target,x:1.1}]);assert.equal(hits,0);assert.equal(bolts.count,1);
  bolts.update(2,[]);assert.equal(bolts.count,0);
  launch();bolts.update(.8,[target,{...target,z:-5}]);assert.equal(hits,1);assert.equal(bolts.count,0);
  assert.equal(received,27);
  wall.y=0;launch();bolts.update(.8,[target]);assert.equal(hits,1);
  assert.ok(Math.abs(events.at(-1).z+1.8875)<1e-6);
  bolts.dispose();assert.equal(scene.children.length,0);
});

test('Drifter charge needs an unbroken target and reuses delayed anomaly remains',()=>{
  const assets=new AssetFactory(),dynamic=new Group();
  const wall={x:0,y:3,z:-3,w:1.5,d:.2,h:2,surface:'concrete'};
  const collision=new Collision([wall]),events=[];
  let hits=0,remains=0;
  const audio={play(cue){events.push(cue);},enemyDeath(){},enemyHurt(){}};
  const enemies=new Enemies({assets,dynamic,impact(){}},collision,new Navigator(collision),audio,
    ()=>()=>remains++,(damage)=>hits+=damage,()=>{},[{kind:'drifter',x:0,z:0,heading:0}]);
  const unit=enemies.units[0],player={x:0,z:-8,eyeY:1.64,feet:0,bodyHeight:1.72,hp:100,speed:0,crouched:false};
  Object.assign(unit,{x:0,z:0,yaw:0});
  let clock=0;
  const ticks=n=>{for (let i=0;i<n;i++) enemies.update(.01,clock+=.01,player);};
  ticks(35);assert.equal(unit.chargeTarget,player);assert.equal(events.filter(c=>c==='drifterFire').length,0);
  wall.y=0;ticks(40);assert.equal(unit.chargeTarget,undefined);assert.equal(events.filter(c=>c==='drifterFire').length,0);
  wall.y=3;ticks(110);assert.equal(events.filter(c=>c==='drifterFire').length,1);
  assert.equal(hits,0);assert.ok(dynamic.children.some(model=>model.name==='drifter-bolt'));
  ticks(130);assert.equal(hits,18);
  enemies.damage(unit,100,player);ticks(60);assert.equal(remains,0);
  ticks(40);assert.equal(remains,1);assert.ok(unit.gone);
  enemies.dispose();assets.dispose();
});

test('Drifter ray hits track crystal geometry and keep the central weak point distinct from a headshot',()=>{
  const assets=new AssetFactory(),rig=assets.drifter();
  rig.root.updateWorldMatrix(true,true);
  const head=rig.trace(0,rig.coreY,-3,0,0,1,6);
  assert.equal(head?.weakpoint,true);
  const shard=rig.root.getObjectByName('drifter-shard-1').getWorldPosition(new Vector3());
  assert.equal(rig.trace(shard.x,shard.y,-3,0,0,1,6)?.weakpoint,false);
  assert.equal(rig.trace(.22,rig.coreY-.08,-3,0,0,1,6),undefined);
  rig.pose(1,1,{moving:.9,charge:.6});
  rig.root.updateWorldMatrix(true,true);
  const shifted=rig.root.getObjectByName('drifter-shard-1').getWorldPosition(new Vector3());
  assert.ok(shifted.distanceTo(shard)>.05);
  assert.equal(rig.trace(shifted.x,shifted.y,-3,0,0,1,6)?.weakpoint,false);
  assert.equal(drifterRules.weakpoint,1.5);
  for (const human of ['player','scav','salvager']) {
    assert.ok(hostile('drifter',human));assert.ok(hostile(human,'drifter'));
  }
  assert.equal(hostile('drifter','echo'),false);
  rig.dispose();assets.dispose();
});

test('Drifters acquire visible members of both human AI factions and ignore other anomalies',()=>{
  const assets=new AssetFactory(),dynamic=new Group(),collision=new Collision([]),audio={};
  const enemies=new Enemies({assets,dynamic},collision,new Navigator(collision),audio,()=>undefined,()=>{},()=>{},
    [{kind:'drifter',x:0,z:0,heading:0},{kind:'echo',x:0,z:-2,heading:0},
      {kind:'scav',x:0,z:-7,heading:0},{kind:'salvager',x:0,z:-11,heading:0}]);
  const [drifter,echo,scav,salvager]=enemies.units;
  const player={x:0,z:-5,eyeY:1.64,hp:100,speed:0,crouched:false};
  assert.equal(enemies.acquire(drifter,player)?.kind,'player');
  player.hp=0;assert.equal(enemies.acquire(drifter,player)?.unit,scav);
  scav.state='dead';assert.equal(enemies.acquire(drifter,player)?.unit,salvager);
  salvager.state='dead';assert.equal(enemies.acquire(drifter,player),undefined);
  assert.equal(echo.state,'patrol');
  enemies.dispose();assets.dispose();
});

test('weapon modifications preview and commit independently, preserve ammo and survive saves and transfers',() => {
  const profile=newProfile(), {stash}=profile;
  for (const id of ['ar56','ar56','akm','optic_test_01','muzzle_test_01','magazine_test_01'])
    assert.equal(insert(stash,stack(id)),1);
  const [one,two]=stash.filter(item=>item.id==='ar56');
  const part=id=>stash.find(item=>item.id===id).key;
  const mods={optic:part('optic_test_01'),muzzle:part('muzzle_test_01'),magazine:part('magazine_test_01')};
  const before=JSON.stringify(stash);
  const preview=modifyWeapon(stash,one.key,mods);
  assert.equal(preview.ok,true);
  assert.equal(JSON.stringify(stash),before);
  assert.equal(modifyWeapon(stash,part('akm'),mods,true).ok,false);
  assert.equal(JSON.stringify(stash),before);
  const result=modifyWeapon(stash,one.key,mods,true);
  assert.equal(result.ok,true);
  assert.equal(result.gun.attachments.magazine.key,mods.magazine);
  assert.equal(stash.find(item=>item.key===two.key).attachments,undefined);
  const effective=effectiveWeapon('ar56',result.gun.attachments),factory=effectiveWeapon('ar56');
  assert.equal(effective.capacity,30);
  assert.ok(Math.abs(effective.recoil-(factory.recoil-.002))<1e-9);
  assert.ok(Math.abs(effective.horizontalRecoil-(factory.horizontalRecoil-.001))<1e-9);
  assert.equal(effective.zoom,1.2);
  const equipped=characterKit('scav');
  equipped.gear.primary=result.gun;
  const assets=new AssetFactory();
  const actor=assets.actor('scav',equipped);
  const held=actor.root.getObjectByName('weapon');
  assert.ok(held.getObjectByName('optic_test_01'));
  assert.ok(held.getObjectByName('muzzle_test_01'));
  actor.disposeSleeves?.();
  assets.dispose();
  setAmmo(result.gun,[{id:'ammo_556_m193',count:24},{id:'ammo_556_m995',count:6}]);
  const restored=decode(JSON.parse(JSON.stringify(profile)));
  const saved=restored.stash.find(item=>item.key===one.key);
  assert.equal(saved.rounds,30);
  assert.deepEqual(saved.loadedAmmo,[{id:'ammo_556_m193',count:24},{id:'ammo_556_m995',count:6}]);
  const carried=[];
  registerInventory(carried,'storage');
  assert.equal(transfer(restored.stash,carried,saved),1);
  assert.equal(carried[0].attachments.optic.key,mods.optic);
  assert.equal(transfer(carried,restored.stash,carried[0]),1);
  const ammoBefore=inventoryCount(restored.stash,'ammo_556_m193');
  const premiumBefore=inventoryCount(restored.stash,'ammo_556_m995');
  const removed=modifyWeapon(restored.stash,one.key,{magazine:''},true);
  assert.equal(removed.gun.rounds,24);
  assert.equal(inventoryCount(restored.stash,'ammo_556_m193'),ammoBefore);
  assert.equal(inventoryCount(restored.stash,'ammo_556_m995'),premiumBefore+6);
  assert.ok(restored.stash.some(item=>item.key===mods.magazine));
  const light=stack('magazine_test_02');
  assert.equal(insert(restored.stash,light),1);
  const replaced=modifyWeapon(restored.stash,one.key,{magazine:light.key},true);
  assert.equal(replaced.gun.rounds,20);
  assert.equal(inventoryCount(restored.stash,'ammo_556_m193'),ammoBefore+4);
});

test('a full stash rolls back both magazine replacement and returned rounds',()=>{
  const stash=[],grid=registerInventory(stash,'storage');
  grid.columns=5;grid.rows=2;
  const gun=stack('ar56');
  gun.attachments={magazine:stack('magazine_test_01')};
  gun.rounds=30;
  assert.equal(insert(stash,gun),1);
  const before=JSON.stringify(stash);
  assert.equal(modifyWeapon(stash,gun.key,{magazine:''},true).ok,false);
  assert.equal(JSON.stringify(stash),before);
  grid.rows=4;
  const incoming=stack('magazine_test_02');
  assert.equal(insert(stash,incoming),1);
  while (insert(stash,stack('relay'))) {} // Occupy all remaining cells.
  const packed=JSON.stringify(stash);
  assert.equal(modifyWeapon(stash,gun.key,{magazine:incoming.key},true).ok,false);
  assert.equal(JSON.stringify(stash),packed);
});

test('modification checkout requires the current quote and installs purchased parts directly',()=>{
  const stash=[],grid=registerInventory(stash,'storage');
  grid.columns=5;grid.rows=2;
  const gun=stack('ar56');
  assert.equal(insert(stash,gun),1);
  const selection={optic:{id:'optic_test_01'},magazine:{id:'magazine_test_01'}};
  const before=JSON.stringify(stash);
  const quote=modifyWeapon(stash,gun.key,selection);
  assert.ok(quote.ok);
  assert.equal(quote.total,2100);
  assert.equal(JSON.stringify(stash),before);
  assert.equal(modifyWeapon(stash,gun.key,selection,true).ok,false);
  assert.equal(modifyWeapon(stash,gun.key,selection,true,{credits:2099,purchases:quote.purchases}).ok,false);
  assert.equal(modifyWeapon(stash,gun.key,selection,true,{credits:2100,purchases:quote.purchases.slice(1)}).ok,false);
  assert.equal(JSON.stringify(stash),before);
  const confirmed=modifyWeapon(stash,gun.key,selection,true,{credits:2100,purchases:quote.purchases});
  assert.ok(confirmed.ok);
  assert.equal(stash.length,1);
  assert.equal(confirmed.gun.attachments.optic.id,'optic_test_01');
  assert.ok(!confirmed.gun.attachments.optic.key.startsWith('catalog:'));
  assert.equal(confirmed.gun.attachments.magazine.id,'magazine_test_01');
});

test('supermarket rooms and spawns are reachable with the gates closed and no spawn sees an enemy',() => {
  const solids=[...marketSolids(),...marketExits.map(site=>({...site.gate}))];
  const collision=new Collision(solids,marketBounds),nav=new Navigator(collision,marketBounds);
  const point=(x,z)=>({x:marketDistance(x),z:marketDistance(z)});
  const hall=point(0,1);
  assert.equal(marketContainers.length,43);
  assert.equal(marketEnemies.length,7);
  for (const start of marketStarts) {
    assert.equal(collision.blocked(start.x,start.z,.48),false,start.id);
    assert.ok(nav.path(start,hall).length,start.id);
    for (const unit of marketEnemies) {
      assert.equal(collision.blocked(unit.x,unit.z,.48),false);
      assert.equal(collision.visible(start.x,1.6,start.z,unit.x,1.45,unit.z),false,start.id);
    }
  }
  for (const r of rooms) assert.ok(nav.path(hall,{x:(r.x1+r.x2)/2,z:(r.z1+r.z2)/2}).length,r.name);
  const clear=(x,z,tx,tz)=>collision.clearPath(...[x,z,tx,tz].map(marketDistance),.38);
  assert.equal(clear(18,18,0,18),false);
  assert.equal(clear(-19,18,0,18),false);
  const seal=(x,z,w,d)=>({x,z,w,d,y:0,h:2.55,surface:'steel'});
  assert.equal(marketBounds.maxX-marketBounds.minX,90);
  assert.equal(marketBounds.maxZ-marketBounds.minZ,90);
  assert.equal(marketArea(0,marketDistance(-31)),'仓储大厅');
  assert.equal(marketArea(0,marketDistance(-16)),'南北连接通道');
  assert.equal(clear(0,-24,0,-12),true);
  for (const x of [-20,-7,7,20]) assert.equal(clear(x,-21,x,-19),false);
  const checkouts=marketFixtures.filter(fixture=>fixture.style==='checkout');
  assert.equal(checkouts.length,6);
  for (const register of marketContainers.filter(site=>site.register)) {
    const counter=checkouts.find(fixture=>fixture.x===register.x);
    assert.equal(register.z,counter.z+checkoutRegisterOffset);
  }
  assert.equal(clear(18,2.75,21,2.75),false,'service window is not a doorway');
  const planSeal=(x,z,w,d)=>seal(...[x,z,w,d].map(marketDistance));
  for (const [blocked,target] of [
    [seal(0,warehouseDoor.z,warehouseDoor.width,.24),point(0,-31)],
    [planSeal(-13,-17.6,.24,2.2),point(-6,-16)],
    [planSeal(24.9,10,2.2,.24),point(25,17)],
    [planSeal(-.5,15.7,34,.24),point(-.5,18.5)],
  ]) {
    const shut=new Navigator(new Collision([...solids,blocked],marketBounds),marketBounds);
    assert.deepEqual(shut.path(hall,target),[]);
  }
  const freight=marketExits[0];
  assert.equal(collision.cast(freight.x,1.5,freight.z,0,0,-1,marketDistance(1.5)).hit,solids.at(-2));
  solids.at(-2).y=2;
  assert.equal(collision.cast(freight.x,1.5,freight.z,0,0,-1,marketDistance(1.5)).hit,null);
  assert.equal(collision.blocked(freight.x,marketBounds.minZ-.1,.35),true);
});

test('market layout imports each authored transform and seeds the key outside its locked room',() => {
  const furniture=marketFixtures.filter(fixture=>fixture.placement||fixture.outdoor);
  assert.equal(furniture.length+marketContainers.length,marketAuthoredLayout.placements.length);
  const smallSafe=marketContainers.find(site=>site.kind==='smallSafe');
  assert.deepEqual([smallSafe.x,smallSafe.y,smallSafe.z,smallSafe.yaw],[-11.3,.7,-18.1,-Math.PI]);
  assert.equal(furniture.filter(fixture=>fixture.outdoor?.module==='foldTable').length,2);
  /* 两把钥匙都改由维克托出售，局内不再有任何固定产出 */
  assert.equal(marketContainers.some(site=>site.guaranteed?.includes('marketStockKey')),false);
  const viktor=vendors.find(vendor=>vendor.id==='viktor');
  for (const [id,price,rarity] of [['marketStockKey',1500000,5],['managerCollectionKey',2750000,6]]) {
    assert.ok(viktor.offers.some(([offer])=>offer===id),id);
    assert.equal(items[id].price,price,id);
    assert.equal(items[id].r,rarity,id);
    assert.equal(items[id].maxStack,1,id);
    assert.equal(keyMaxUses[id],10,id);
    assert.deepEqual([stack(id).integrity,stack(id).maxDurability],[10,10],id);
  }
});

test('market interior doors enforce the lock and kick side, then move their collision with the leaves',()=>{
  assert.equal(marketRoomDoors.filter(site=>site.hinge!==undefined).length,8);
  for (const site of marketRoomDoors) {
    const door=new RoomDoor(site);
    assert.equal(door.leafSides.length,site.hinge===undefined?2:1);
    const collision=new Collision([...marketSolids(),...door.colliders],marketBounds);
    const point=side=>({x:site.x+(site.alongX?0:side*1.8),z:site.z+(site.alongX?side*1.8:0)});
    const actor=point(site.mode.kind==='jammed'?site.mode.side:1), opposite=point(-door.side(actor));
    const step=()=>{
      for(let i=0;i<60;i++) if (door.update(1/60,[])) door.sync((solid,shape)=>collision.moveSolid(solid,shape));
    };
    const clear=()=>collision.clearPath(actor.x,actor.z,opposite.x,opposite.z,.36);
    assert.equal(clear(),false,site.id);
    if (site.mode.kind==='locked') assert.equal(door.use(actor,false,[]),'locked');
    if (site.mode.kind==='jammed') assert.equal(door.use(opposite,false,[]),'wrongSide');
    assert.equal(door.use(actor,true,[]),site.mode.kind==='jammed'?'kick':site.mode.kind==='locked'?'unlock':'open');
    assert.equal(door.mode.kind,'normal');
    step();
    assert.equal(clear(),true,site.id);
    assert.equal(door.use(actor,false,[{...site,feet:0,radius:.34}]),'blocked');
    assert.equal(door.use(opposite,false,[]),'close');
    step();
    assert.equal(clear(),false,site.id);
    assert.equal(door.use(opposite,false,[]),'open');
  }
});

test('the market navigation grid can fit open single doors swung either way',()=>{
  for (const side of [-1,1]) {
    const leaves=marketRoomDoors.flatMap(site=>{
      const door=new RoomDoor(site),approach=site.mode.kind==='jammed'?site.mode.side:side;
      const actor={x:site.x+(site.alongX?0:approach*1.8),z:site.z+(site.alongX?approach*1.8:0)};
      door.use(actor,true,[]);
      door.update(.5,[]);
      door.sync((solid,shape)=>Object.assign(solid,shape));
      return door.colliders;
    });
    const nav=new Navigator(new Collision([...marketSolids(),...marketExits.map(site=>site.gate),...leaves],marketBounds),marketBounds);
    for (const room of rooms) {
      assert.ok(nav.path({x:0,z:1.5},{x:(room.x1+room.x2)/2,z:(room.z1+room.z2)/2}).length,room.name);
    }
  }
});

test('market withdrawal gates select once and follow independent timings',() => {
  for (const id of ['A','B']) {
    const run=new MarketExtraction();
    assert.equal(run.activate(299.99,()=>.4),undefined);
    assert.equal(run.state(id,299.99),'LOCKED');
    assert.equal(run.start(id,299.99),false);
    const random=()=>id==='A'?.49:.5;
    assert.equal(run.activate(300,random).id,id);
    assert.equal(run.activate(310,()=>{throw new Error('Second draw');}),undefined);
    const other=id==='A'?'B':'A';
    assert.equal(run.state(other,600),'UNAVAILABLE');
    assert.equal(run.start(other,300),false);
    assert.equal(run.state(id,300),'READY');
    assert.equal(run.start(id,301),true);
    assert.equal(run.start(id,301),false);
    assert.equal(run.state(id,301),id==='A'?'OPENING':'OPEN');
    assert.equal(run.fraction(id,308.5),id==='A'?.5:1);
    if (id==='A') assert.equal(run.state(id,315.99),'OPENING');
    assert.equal(run.state(id,316),'OPEN');
  }
});

test('free relief restores a weapon and supplies when funds and weapons are exhausted',() => {
  const profile=newProfile();
  profile.credits=0;
  profile.stash=[];
  profile.kit={gear:{},bag:[]};
  assert.equal(needsRelief(profile),true);
  assert.equal(supplyRelief(profile),true);
  assert.equal(profile.kit.gear.secondary.id,'k9');
  assert.equal(inventoryCount(profile.stash,'ammo_919_rip'),18);
  assert.equal(supplyRelief(profile),false);
});

test('established station container tiers have at least two sites',() => {
  const counts={};
  for (const site of containerSites) counts[site.kind]=(counts[site.kind]||0)+1;
  /* vaultPrivate 是钥匙房专用件，只在超市经理收藏室里成对出现，不进站点图的固定点位 */
  const mapOnly=new Set(['vaultPrivate']);
  for (const kind of Object.keys(containerSpecs).filter(kind=>kind==='tool'||!isNewLootContainer(kind)&&!mapOnly.has(kind))) {
    assert.ok((counts[kind]||0)>=2,`${kind} 只有 ${counts[kind]||0} 个容器`);
  }
});

test('every building, named floor and outdoor destination has two loot sites',()=>{
  const inside=(site,area)=>Math.abs(site.x-area.x)<area.w/2 && Math.abs(site.z-area.z)<area.d/2;
  const outdoor=containerSites.filter(site=>!buildingAt(site.x,site.z));
  for (const building of buildings) {
    const sites=containerSites.filter(site=>buildingAt(site.x,site.z)===building);
    assert.ok(sites.length>=2,building.name);
    for (const [level,name] of (building.floors??[]).entries())
      assert.ok(sites.filter(site=>(site.y??0)===level*floorHeight).length>=2,name);
  }
  for (const zone of zones) assert.ok(containerSites.filter(site=>inside(site,zone)).length>=2,zone.name);
  for (const destination of [...starts,...exits,...reservedExits,{...towers[0],name:'主发射塔'}]) {
    assert.ok(outdoor.filter(site=>Math.hypot(site.x-destination.x,site.z-destination.z)<=14).length>=2,destination.name??destination.text);
  }
  assert.ok(outdoor.filter(site=>areaAt(site.x,site.z)==='外围维护道路').length>=2);
  for (const exit of exits) assert.ok(outdoor.every(site=>Math.hypot(site.x-exit.x,site.z-exit.z)>exit.radius));
});

test('the authored station has searchable containers and paths from every spawn to the exits',()=>{
  assert.equal(stationContainers.length,122);
  assert.equal(buildingAt(60,-143)?.id,'transmitter');
  assert.equal(buildingAt(43,-143),undefined);
  assert.deepEqual(stationContainers.find(site=>site.placementId==='module-8').y,4.5);
  assert.ok(!stationContainers.some(site=>site.placementId==='reference-container-sector07-12'));
  const collision=new Collision(stationCollision);
  const placed=stationCollision.slice(-stationContainers.length);
  for (const [i,site] of stationContainers.entries()) {
    const targetY=site.y+Math.max(.23,site.h*.76);
    const directions=Array.from({length:16},(_,direction)=>direction*Math.PI/8);
    assert.ok([.75,1.2,1.8,2.4,2.85].some(radius=>directions.some(angle=>{
      const x=site.x+Math.cos(angle)*radius,z=site.z+Math.sin(angle)*radius;
      const feet=collision.floor(x,z,.31,site.y+.12);
      if (collision.blocked(x,z,.34,feet)) return false;
      const y=feet+1.64, distance=Math.hypot(site.x-x,targetY-y,site.z-z);
      if (distance>3.06) return false;
      const hit=collision.cast(x,y,z,(site.x-x)/distance,(targetY-y)/distance,(site.z-z)/distance,distance-.03).hit;
      return !hit||hit===placed[i];
    })),site.placementId+' has no searchable side');
  }
  const nav=new Navigator(collision);
  for (const start of starts) for (const exit of exits) assert.ok(nav.path(start,exit)?.length,start.id+' → '+exit.id);
});

test('container kinds reuse one representative name and size',() => {
  /* 同类容器必须是同一个名字、同一个尺寸：玩家只需认代表作，
     建模（caseParts）、碰撞与描边也全部读这份规格，避免再次分叉。 */
  for (const site of containerSites) {
    const spec=containerSpecs[site.kind];
    assert.equal(site.name,spec.name,`${site.kind} 名称应与规格一致`);
    assert.equal(site.h,spec.h,`${site.kind} 高度应与规格一致`);
  }
  for (const kind of new Set(containerSites.map(site=>site.kind))) {
    const names=new Set(containerSites.filter(site=>site.kind===kind).map(site=>site.name));
    assert.equal(names.size,1,`${kind} 同类应只有一个名字`);
  }
});

test('weapon names and calibers follow the tide arsenal',() => {
  /* 型号必须和潮汐线军械库一致，别再出现自造编号 */
  assert.equal(items.k9.name,'Glock 17');
  assert.equal(items.ar56.name,'M4A1');
  assert.equal(items.p12.name,'Remington 870');
  assert.equal(items.akm.name,'AKM');
  assert.equal(items['ammo_919_rip'].name,'9×19mm RIP');
  assert.equal(items['ammo_556_m193'].name,'5.56×45mm M193');
  assert.equal(items['ammo_1270_00buck'].name,'12×70mm 00 Buckshot');
  assert.equal(weapons.k9.caliber,'9x19');
  assert.equal(weapons.ar56.caliber,'556x45');
  assert.equal(weapons.p12.caliber,'12x70');
  const sp='ammo_76239_hp';
  assert.equal(Object.keys(items).filter(id=>id.startsWith('ammo_76239_')).length,5);
  assert.equal(weapons.akm.ammo,sp);
  assert.equal(items[sp].r,1);
  assert.deepEqual([items[sp].width,items[sp].height,items[sp].maxStack],[1,1,30]);
  assert.equal(weapons.akm.damage,ammunition['ammo_76239_hp'].damage);
  assert.ok(weapons.akm.interval>weapons.ar56.interval);
  assert.equal(weapons.akm.automatic,true);
  assert.equal(stack('akm').rounds,30);
  assert.ok(vendors.some(v=>['akm',sp].every(id=>v.offers.some(([offer])=>offer===id))));
  assert.ok(lootTables.weapon.pool.some(([id])=>id==='akm'));
  assert.ok(lootTables.supply.pool.some(([id])=>id===sp));
});

test('UZI is the cheap 9mm full-auto that sits below the MP5',()=>{
  const weapon=weapons.uzi, entry=stack('uzi');
  assert.equal(weapon.ammo,'ammo_919_rip');
  assert.equal(weapon.automatic,true);
  /* 真枪 600 发/分 —— 比 MP5 慢，这是它"低端"的一部分 */
  assert.equal(60/weapon.interval,600);
  assert.ok(weapon.interval>weapons.mp5.interval);
  assert.equal(entry.rounds,25);
  assert.equal(weapon.capacity,25);
  /* 冲压件 + 自由枪机：后坐、散布、瞄具精度全面劣于 MP5 */
  assert.ok(weapon.recoil>weapons.mp5.recoil);
  assert.ok(weapon.horizontalRecoil>weapons.mp5.horizontalRecoil);
  assert.ok(weapon.spread>weapons.mp5.spread);
  assert.ok(weapon.adsPrecision>weapons.mp5.adsPrecision);
  assert.equal(weapon.damage,weapons.mp5.damage);
  assert.ok(weapon.range<weapons.mp5.range);
  /* 最便宜的连发枪，和 SKS 一个价位段 */
  assert.ok(items.uzi.price<items.mp5.price&&items.uzi.price<items.sks.price,'比 MP5 和 SKS 都便宜');
  assert.ok(items.uzi.price<items.g36c.price);
  assert.equal(items.uzi.r,2);
  assert.ok(caliberMatches(weapon.ammo,'ammo_919_7n39'));
  assert.deepEqual([items.uzi.width,items.uzi.height],[4,2]);
  assert.ok(vendors.some(v=>v.offers.some(([id])=>id==='uzi')));
  assert.ok(lootTables.weapon.pool.some(([id])=>id==='uzi'));
});

test('MP5 is a 30-round 9mm primary and preserves ammunition through saves',()=>{
  const weapon=weapons.mp5;
  const profile=newProfile(), entry=stack('mp5');
  assert.equal(entry.rounds,30);
  assert.equal(weapon.ammo,'ammo_919_rip');
  assert.equal(60/weapon.interval,800);
  assert.ok(weapon.automatic&&weapon.recoil<weapons.ar56.recoil);
  assert.deepEqual([items.mp5.width,items.mp5.height],[4,2]);
  assert.ok(vendors.some(v=>v.offers.some(([id])=>id==='mp5')));
  assert.ok(lootTables.weapon.pool.some(([id])=>id==='mp5'));
  setAmmo(entry,[{id:'ammo_919_rip',count:17}]);
  profile.kit.gear.primary=entry;
  assert.equal(decode(JSON.parse(JSON.stringify(profile))).kit.gear.primary?.rounds,17);
});

test('SKS is the cheap 10-round 7.62 semi-auto that loads one round at a time',()=>{
  const weapon=weapons.sks, sp='ammo_76239_hp';
  assert.equal(items.sks.name,'SKS');
  assert.equal(weapon.ammo,sp);
  /* 同口径同伤害：7.62 的单发伤害由口径决定，两把枪必须一致 */
  assert.equal(weapon.damage,weapons.akm.damage);
  assert.equal(weapon.automatic,false);
  assert.ok(weapon.interval>weapons.akm.interval,'半自动的射速上限比 AKM 慢');
  assert.equal(weapon.capacity,10);
  /* 逐发装填：reload 是「压一发」的耗时，且与 R870 共用同一条机制 */
  assert.equal(weapon.singleLoad,true);
  assert.equal(weapons.p12.singleLoad,true);
  assert.ok(weapon.reload<1,'装一发不该按整次换弹计时');
  /* 廉价、好捡：比所有长枪都便宜，价位贴着格洛克 */
  assert.ok(['mp5','p12','g36c','akm','ar56'].every(id=>items.sks.price<items[id].price),'比其它长枪都便宜');
  assert.ok(items.sks.price<items.k9.price*1.3,'和手枪一个价位段');
  assert.equal(items.sks.r,2);
  assert.ok(caliberMatches(weapon.ammo,'ammo_76239_ps'));
  assert.deepEqual([items.sks.width,items.sks.height],[5,2]);
  assert.equal(stack('sks').rounds,10);
  assert.ok(vendors.some(v=>v.offers.some(([id])=>id==='sks')));
  const drop=lootTables.weapon.pool.find(([id])=>id==='sks');
  assert.ok(drop && drop[1]>=230,'武器箱里出得比其它步枪勤');
});

test('scavengers can carry either rifle or the uzi and generate ammunition for it',()=>{
  for (const [draw,expected] of [[0,'sks'],[.5,'uzi'],[.85,'ar56']]) {
    let calls=0;
    const kit=scavKit('scav-weapon-test',()=>++calls===2 ? draw : .1);
    assert.equal(kit.gear.primary.id,expected);
    const ammo=kitEntries(kit).filter(entry=>items[entry.id].kind==='ammo');
    assert.ok(ammo.length>0);
    assert.ok(ammo.every(entry=>entry.id===weapons[expected].ammo));
  }
});

test('5.56 rifles retain their stock recoil and sustained automatic cadence at the game simulation step',()=>{
  const profiles=[
    ['g36c',750,17,15],['ar56',800,15,14],['aug',700,11.5,10.5],
    ['scar',650,13,12],['hk416',850,18,16],
  ];
  for (const [id,rpm,vertical,horizontal] of profiles) {
    const stats=effectiveWeapon(id);
    assert.ok(Math.abs(60/stats.interval-rpm)<1e-9,id);
    assert.deepEqual([stats.recoil,stats.horizontalRecoil],[vertical/1000,horizontal/1000],id);

    const profile=newProfile();
    const gun=profile.kit.gear.primary=stack(id);
    const player=new Player({x:0,z:0,heading:0},profile.kit);
    const shots=[];
    const view={playerTracer(){},impact(){},bulletHole(){}};
    const collision={cast:(x,y,z,dx,dy,dz,distance)=>({distance})};
    const enemies={hitRay(){},gunfire:(player,id,suppressed,time)=>shots.push(time)};
    const combat=new Combat(player,view,collision,enemies,{gun(){}},()=>{});
    const input={shot:true,altShot:false,fire:true};
    for (let tick=0;tick<240 && gun.rounds;tick++) combat.update(simulationStep,tick*simulationStep,input);
    assert.equal(shots.length,stats.capacity,id);
    assert.equal(shots[0],0,id);
    for (let index=1;index<shots.length;index++) {
      assert.ok(Math.abs(shots[index]-index*stats.interval)<=simulationStep+1e-9,
        `${id} shot ${index+1} drifted from its configured cadence`);
    }
  }
});

test('SCAR-L trades M4A1 cadence for lower recoil and longer range',()=>{
  const gun=weapons.scar;
  assert.equal(gun.ammo,'ammo_556_m193');
  assert.equal(gun.automatic,true);
  assert.equal(gun.damage,weapons.ar56.damage);
  assert.ok(gun.interval>weapons.ar56.interval,'比 M4A1 开火间隔更长');
  assert.equal(gun.capacity,30);
  assert.ok(gun.recoil<weapons.ar56.recoil,'后坐比 M4A1 小');
  assert.ok(gun.horizontalRecoil<(weapons.ar56.horizontalRecoil??weapons.ar56.recoil),'横向后坐更小');
  assert.ok(gun.spread<weapons.ar56.spread,'散布更小');
  assert.ok(gun.adsPrecision<weapons.ar56.adsPrecision,'机瞄更准');
  assert.ok(gun.range>weapons.ar56.range,'射程更远');
  assert.ok(items.scar.price>items.ar56.price);
  assert.equal(items.scar.r,5);
  assert.ok(caliberMatches(gun.ammo,'ammo_556_m855a1'));
  assert.deepEqual([items.scar.width,items.scar.height],[5,2]);
  assert.equal(stack('scar').rounds,30);
  assert.ok(vendors.some(v=>v.id==='edgar' && v.offers.some(([id])=>id==='scar')),'军火商有货');
  const drop=lootTables.weapon.pool.find(([id])=>id==='scar');
  assert.ok(drop && drop[1]<=20,'武器箱里是最稀有的那把');
  assert.ok(!salvagerLoadouts.some(entry=>entry.primary.includes('scar')));
});

test('MK47 Mutant is the high-end 7.62 AR that pairs AKM punch with AR control',()=>{
  const gun=weapons.mk47, sp='ammo_76239_hp';
  assert.equal(items.mk47.name,'MK47 Mutant');
  assert.equal(gun.ammo,sp);
  /* 同口径同伤害：7.62 的单发伤害由口径决定，和 AKM/SKS 一致 */
  assert.equal(gun.damage,weapons.akm.damage);
  assert.equal(gun.automatic,true);
  /* 射速与手感都夹在 AKM 和 M4A1 之间：比 AKM 快，也比 AKM 好压 */
  assert.ok(gun.interval<weapons.akm.interval,'比 AKM 打得快');
  assert.ok(gun.recoil<weapons.akm.recoil,'后坐比 AKM 小');
  assert.ok(gun.horizontalRecoil<(weapons.akm.horizontalRecoil??weapons.akm.recoil),'横向后坐更小');
  assert.ok(gun.spread<weapons.akm.spread,'散布比 AKM 小');
  assert.ok(gun.adsPrecision<weapons.akm.adsPrecision,'机瞄比 AKM 准');
  assert.ok(gun.range>weapons.akm.range,'射程比 AKM 远');
  /* 高端：比 AKM 贵、比 SCAR-L 便宜，同一档稀有度 */
  assert.ok(items.mk47.price>items.akm.price,'比 AKM 贵');
  assert.ok(items.mk47.price<items.scar.price,'比 SCAR-L 便宜一档');
  assert.equal(items.mk47.r,5);
  assert.ok(caliberMatches(gun.ammo,'ammo_76239_mai_ap'));
  assert.deepEqual([items.mk47.width,items.mk47.height],[5,2]);
  assert.equal(stack('mk47').rounds,30);
  assert.ok(vendors.some(v=>v.id==='edgar' && v.offers.some(([id])=>id==='mk47')),'军火商有货');
  const drop=lootTables.weapon.pool.find(([id])=>id==='mk47');
  assert.ok(drop && drop[1]<=20,'只在稀有武器箱里');
  assert.ok(salvagerLoadouts.find(entry=>entry.tier===3).primary.includes('mk47'),'三级回收员会用');
});
test('compact stash packs large items first and changes only positions',()=>{
  const stash=[],grid=registerInventory(stash,'stash');
  const add=(id,key,x,y)=>{
    const entry=stack(id);
    entry.key=key;
    assert.ok(canPlaceItem(grid,entry,x,y,0));
    place(grid,entry,{x,y,rotation:0});
    stash.push(entry);
    return entry;
  };
  const vest=add('vest','a',4,13);
  vest.integrity=17;
  add('medkit','b',0,15);
  add('p12','c',4,8);
  const backpack=add('packPatrol','d',0,9);
  insert(backpack.contents[0],stack('ammo_919_rip',7));
  add('bandage','e',8,9);
  add('bandage','f',2,5);
  const before=stashSnapshot(grid),plan=compactStash(grid);
  assert.ok(plan);
  assert.equal(plan.after[0].key,'a');
  assert.deepEqual(compactStash({...grid,items:[...stash].reverse()}).after,plan.after);
  assert.equal(stashSnapshot(grid),before);
  const invalid=plan.after.map((position,index)=>index===1?{...position,x:100}:position);
  assert.equal(applyStashLayout(grid,plan.snapshot,invalid),false);
  assert.equal(stashSnapshot(grid),before);
  assert.ok(applyStashLayout(grid,plan.snapshot,plan.after));
  assert.equal(stash[0],vest);
  assert.equal(vest.integrity,17);
  assert.equal(backpack.contents[0][0].qty,7);
  assert.equal(compactStash(grid),undefined);
  assert.ok(applyStashLayout(grid,stashSnapshot(grid),plan.before));
  assert.equal(stashSnapshot(grid),before);
  backpack.contents[0][0].qty--;
  assert.equal(applyStashLayout(grid,plan.snapshot,plan.after),false);
});

test('compact stash can increase contiguous space without changing the number of empty bottom rows',()=>{
  const stash=[],grid=registerInventory(stash,'stash');
  grid.columns=5;
  grid.rows=4;
  const vest=stack('vest');
  place(grid,vest,{x:1,y:0,rotation:0});
  stash.push(vest);
  const plan=compactStash(grid);
  assert.deepEqual(plan?.after,[{key:vest.key,x:0,y:0,rotation:0}]);
});

test('compact stash leaves a full inventory unchanged and rejects invalid layouts',()=>{
  const stash=[],grid=registerInventory(stash,'stash');
  for (let y=0;y<grid.rows;y++) {
    for (let x=0;x<grid.columns;x++) {
      const entry=stack('bandage');
      entry.key=`${y}:${x}`;
      place(grid,entry,{x,y,rotation:0});
      stash.push(entry);
    }
  }
  const before=stashSnapshot(grid);
  assert.equal(compactStash(grid),undefined);
  assert.equal(stashSnapshot(grid),before);
  stash[0].x=-1;
  assert.equal(compactStash(grid),undefined);
});

test('stash capacity blocks new stacks but still accepts merges',() => {
  const profile=newProfile();
  profile.stash.length=0;
  const grid=gridOf(profile.stash);
  for (let i=0;i<STASH_CAPACITY;i++) {
    const entry=stack(i===0?'ammo_919_rip':'relay');
    place(grid,entry,{x:i%grid.columns,y:Math.floor(i/grid.columns),rotation:0});
    profile.stash.push(entry);
  }
  assert.equal(profile.stash.length,STASH_CAPACITY);
  /* 满仓仍可补入同型弹药堆 */
  assert.equal(stashHasRoom(profile,'ammo_919_rip'),true);
  assert.equal(stashHasRoom(profile,'relay'),false);
  /* 没有同类堆的新物资进不来 */
  assert.equal(stashHasRoom(profile,'bandage'),false);
  /* 不可堆叠的装备即使同款也放不进 */
  assert.equal(stashHasRoom(profile,'vest'),false);
  profile.stash.pop();
  assert.equal(stashHasRoom(profile,'bandage'),true);
});

test('warehouse cases accept only their contents and cannot be carried or found in loot',()=>{
  const profile=newProfile(),{stash,kit}=profile;
  const junk=stack('junkCase'),ammo=stack('ammoCase');
  const [junkGrid]=junk.contents,[ammoGrid]=ammo.contents;
  assert.deepEqual([gridOf(junkGrid).columns,gridOf(junkGrid).rows],[8,8]);
  assert.deepEqual([gridOf(ammoGrid).columns,gridOf(ammoGrid).rows],[5,5]);
  assert.equal(insert(stash,junk),1);
  assert.equal(insert(stash,ammo),1);
  assert.equal(insert(junkGrid,stack('relay')),1);
  assert.equal(insert(junkGrid,stack('marketStockKey')),0);
  assert.equal(insert(junkGrid,stack('ammo_919_rip',20)),0);
  assert.equal(insert(ammoGrid,stack('ammo_919_rip',20)),20);
  assert.equal(insert(ammoGrid,stack('relay')),0);
  assert.equal(insert(ammoGrid,junk),0);
  assert.equal(insert(kit.bag,ammo),0);
  assert.equal(transfer(stash,kit.bag,stash.find(item=>item.key===junk.key)),0);
  assert.equal(movePlaced(gridOf(stash),gridOf(kit.bag),stash.find(item=>item.key===junk.key),{x:0,y:0,rotation:0}),false);
  assert.ok(Object.values(lootTables).every(table=>table.pool.every(([id])=>!items[id].stashOnly)));
  const loaded=decode(JSON.parse(JSON.stringify(profile)));
  assert.deepEqual(loaded.stash.find(item=>item.id==='junkCase').contents[0].map(item=>item.id),['relay']);
  assert.deepEqual(loaded.stash.find(item=>item.id==='ammoCase').contents[0].map(item=>item.qty),[20]);
});

test('the gold document bag is confined to rare safe rolls',()=>{
  assert.equal(items.documentBag.r,5);
  assert.equal(items.documentBag.price,500_000);
  const sources=Object.entries(lootTables).filter(([,table])=>table.pool.some(([id])=>id==='documentBag'));
  assert.deepEqual(sources.map(([kind])=>kind),['safeElectronic','vaultPrivate']);
  for (const [kind,table] of sources) {
    const index=table.pool.findIndex(([id])=>id==='documentBag');
    const before=table.pool.slice(0,index).reduce((sum,[,weight])=>sum+weight,0);
    const weight=table.pool[index][1],total=table.pool.reduce((sum,[,weight])=>sum+weight,0);
    assert.ok(weight/total<.004);
    const rolls=[0,(before+weight/2)/total];
    const bag=rollLoot(kind,()=>rolls.shift()??0).find(item=>item.id==='documentBag');
    assert.ok(bag?.found);
    assert.equal(bag.qty,1);
  }
});

test('the document bag travels with its papers and working keys, with its own filter and weight',()=>{
  const storage=memory(),saves=new Saves(storage),kit=saves.profile.kit;
  const bag=stack('documentBag'),[contents]=bag.contents;
  assert.deepEqual([items.documentBag.width,items.documentBag.height],[2,1]);
  assert.deepEqual([gridOf(contents).columns,gridOf(contents).rows],[3,3]);
  const baseline=kitWeight(kit);
  assert.equal(insert(kit.bag,bag),1);
  for (const id of ['tape','bandage','ammo_919_rip','documentBag','junkCase'])
    assert.equal(insert(contents,stack(id)),0,id);
  assert.equal(insert(contents,stack('marketStockKey')),1);
  assert.equal(insert(contents,stack('intel')),1);
  assert.equal(insert(contents,stack('codex')),1);
  assert.ok(Math.abs(kitWeight(kit)-baseline-items.documentBag.w-items.marketStockKey.w-items.intel.w-items.codex.w)<1e-8);
  const experience=new RaidExperience();
  const deployed=saves.deploy({id:experience.id,map:'sector07'});
  assert.equal(deployed.bag[0].id,'documentBag');
  const notes=stack('station_duty_record',1,true);
  assert.equal(insert(contents,notes),1);
  const raid=Object.assign(Object.create(Raid.prototype),{
    player:{kit:deployed},running:true,kills:0,searched:0,stationSearches:new Set(),
    map:{id:'sector07'},experience,
  });
  Object.defineProperty(raid,'elapsed',{value:15});
  let outcome;
  raid.events={notice(){},finish(result){outcome=result;saves.finish(result,deployed);}};
  const door={mode:{kind:'locked',key:'marketStockKey'}};
  assert.equal(raid.hasDoorKey(door),true);
  raid.spendDoorKey('marketStockKey');
  assert.equal(contents.find(item=>item.id==='marketStockKey').integrity,9);
  raid.finish('escaped');
  assert.equal(outcome.found,1);
  const restored=new Saves(storage);
  const stored=restored.profile.kit.bag[0].contents[0];
  assert.equal(stored.find(item=>item.id==='marketStockKey').integrity,9);
  assert.ok(stored.find(item=>item.key===notes.key).extracted);
  const second=restored.deploy();
  const broken=second.bag[0].contents[0].find(item=>item.id==='marketStockKey');
  broken.integrity=1;
  raid.player.kit=second;
  raid.spendDoorKey('marketStockKey');
  assert.equal(raid.hasDoorKey(door),false);
  assert.equal(second.bag[0].contents[0].some(item=>item.key===broken.key),false);
});

test('a document bag in the secure case protects its contents and checkpoints key use',()=>{
  const storage=memory(),saves=new Saves(storage);
  const bag=stack('documentBag'),[contents]=bag.contents;
  assert.equal(insert(contents,stack('marketStockKey')),1);
  const secure=saves.profile.kit.secure;
  assert.equal(insert(secure,bag),1);
  assert.equal(secure[0].rotation,90);
  assert.equal(insert(secure,stack('life02')),0);
  const expanded=characterKit('player',4).secure;
  assert.equal(insert(expanded,stack('documentBag')),1);
  assert.equal(expanded[0].rotation,0);
  assert.equal(insert(expanded,stack('life02')),1);

  const experience=new RaidExperience();
  const kit=saves.deploy({id:experience.id,map:'sector07'});
  const cloned=saves.profile.kit.secure[0].contents[0];
  assert.notEqual(cloned,contents);
  assert.deepEqual([gridOf(cloned).columns,gridOf(cloned).rows],[3,3]);
  const note=stack('station_duty_record',1,true);
  assert.equal(insert(contents,note),1);
  assert.equal(insert(kit.bag,stack('life02',1,true)),1);
  const raid=Object.assign(Object.create(Raid.prototype),{
    player:{kit},running:true,kills:0,searched:0,stationSearches:new Set(),
    map:{id:'sector07'},experience,
  });
  Object.defineProperty(raid,'elapsed',{value:15});
  let outcome;
  raid.events={
    notice(){},inventoryChanged(){saves.checkpointSecure(kit);},
    finish(result){outcome=result;saves.finish(result,kit);},
  };
  raid.spendDoorKey('marketStockKey');
  const interrupted=memory();
  interrupted.setItem(SAVE_KEY,storage.getItem(SAVE_KEY));
  const recovered=new Saves(interrupted).profile.kit.secure[0].contents[0];
  assert.equal(recovered.find(item=>item.id==='marketStockKey').integrity,9);
  assert.ok(recovered.some(item=>item.key===note.key));

  const expectedLoss=kitEntries(kit).filter(item=>item.key!==bag.key&&item!==kit.gear.secure).reduce((sum,item)=>sum+takeValue(item),0);
  raid.finish('dead');
  assert.equal(outcome.lost,expectedLoss);
  assert.equal(outcome.secured,3);
  const saved=saves.profile.kit.secure[0].contents[0];
  assert.deepEqual(saved.map(item=>item.id),['marketStockKey','station_duty_record']);
  assert.equal(insert(saved,stack('tape')),0);
  assert.equal(insert(saved,stack('life02')),1);
  const continued=saves.deploy();
  assert.equal(gridOf(continued.secure[0].contents[0]).columns,3);
});

test('container put-away previews without moving, then uses the earliest free cell across partitions',()=>{
  const rig=stack('rigUtility'),stash=newProfile().stash;
  const relay=stack('relay');
  insert(stash,relay);
  insert(rig.contents[0],stack('bandage'));
  const item=stash.find(entry=>entry.key===relay.key),source=gridOf(stash);
  assert.equal(storeInContainer(source,rig,item,0,false),true);
  assert.ok(stash.includes(item));
  assert.equal(rig.contents[1].length,0);
  assert.equal(storeInContainer(source,rig,item),true);
  assert.ok(!stash.includes(item));
  assert.equal(rig.contents[0].length,1);
  assert.deepEqual(rig.contents[1].map(({key,x,y})=>[key,x,y]),[[relay.key,0,0]]);
  assert.equal(storeInContainer(gridOf(rig.contents[1]),rig,rig.contents[1][0]),false);
});

test('facility construction migrates old saves, rolls back failed payments and appends stash rows',()=>{
  const data=memory();
  let failWrite=false;
  const storage={...data,setItem:(key,value)=>{
    if (failWrite) throw new Error('storage unavailable');
    data.setItem(key,value);
  }};
  const old=newProfile();
  old.version=11;
  delete old.stashLevel;
  delete old.facilities;
  old.credits=150_000;
  old.stash.length=0;
  const materials=['mat_angle_steel','mat_angle_steel','mat_fasteners','mat_fasteners',
    'loot_adhesive_roll','loot_adhesive_roll','ind02'];
  for (const id of materials) assert.equal(insert(old.stash,stack(id)),1);
  const materialSpace=usedSpace(old.stash);
  for (let i=materialSpace;i<STASH_CAPACITY;i++) assert.equal(insert(old.stash,stack('relay')),1);
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const saves=new Saves(storage),profile=saves.profile,grid=gridOf(profile.stash);
  const retained=profile.stash[materials.length];
  const before=data.getItem(SAVE_KEY),revision=saves.inventoryRevision;
  assert.equal(profile.facilities.stash.level,1);
  assert.equal(profile.facilities.rest.level,0);
  assert.equal(grid.rows,20);
  assert.match(saves.buildFacility('training'),/需要 医疗站/);
  profile.credits--;
  assert.match(saves.buildFacility('stash'),/信用点/);
  profile.credits++;
  const outside=JSON.parse(before);
  outside.credits++;
  data.setItem(SAVE_KEY,JSON.stringify(outside));
  assert.match(saves.buildFacility('stash'),/存档已变动/);
  data.setItem(SAVE_KEY,before);
  failWrite=true;
  assert.match(saves.buildFacility('stash'),/写入失败/);
  assert.equal(JSON.stringify(profile),before);
  assert.equal(data.getItem(SAVE_KEY),before);
  assert.equal(grid.rows,20);
  assert.equal(saves.inventoryRevision,revision);

  failWrite=false;
  assert.equal(saves.buildFacility('stash'),undefined);
  assert.equal(profile.credits,0);
  assert.equal(profile.stash[0],retained);
  assert.equal(grid.rows,20);
  assert.match(saves.buildFacility('stash'),/施工中/);
  let elapsed=0;
  const manager=new TimeManager(()=>profile.time,()=>elapsed);
  assert.equal(manager.skipWorldTime(3600),true);
  assert.deepEqual(saves.advanceFacilities(),[]);
  elapsed=450_000;
  manager.update();
  saves.checkpointTime();
  const reloaded=new Saves(storage);
  assert.equal(reloaded.profile.facilities.stash.construction.doneAt-reloaded.profile.time.playTime,450);
  const resumedGrid=gridOf(reloaded.profile.stash);
  const resumedClock=new TimeManager(()=>reloaded.profile.time,()=>elapsed);
  elapsed=900_000;
  resumedClock.update();
  assert.deepEqual(reloaded.advanceFacilities(),['stash']);
  assert.equal(resumedGrid.rows,30);
  assert.ok(reloaded.inventoryRevision>0);
  for (let i=0;i<materialSpace;i++) assert.equal(insert(reloaded.profile.stash,stack('relay')),1);
  assert.ok(stashHasRoom(reloaded.profile,'relay'));
  const newRow=stack('relay');
  assert.ok(canPlaceItem(resumedGrid,newRow,8,29,0));
  place(resumedGrid,newRow,{x:8,y:29,rotation:0});
  reloaded.profile.stash.push(newRow);
  reloaded.write();
  const final=new Saves(storage).profile;
  assert.equal(gridOf(final.stash).rows,30);
  assert.deepEqual(final.stash.at(-1),newRow);
  assert.deepEqual(final.overflow,[]);
});

test('legacy warehouse levels retain extra capacity and do not require repurchasing',()=>{
  const storage=memory(),old=newProfile();
  old.version=12;
  old.stashLevel=4;
  delete old.facilities;
  old.credits=45_000_000;
  const retained={...stack('relay'),x:9,y:55,rotation:0,inventoryId:'stash'};
  old.stash=[retained];
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const saves=new Saves(storage),profile=saves.profile;
  assert.equal(profile.stashBonusRows,10);
  assert.equal(gridOf(profile.stash).rows,56);
  assert.equal(profile.facilities.stash.level,3);
  assert.deepEqual(profile.stash,[retained]);
  assert.deepEqual(profile.overflow,[]);
  assert.match(saves.buildFacility('stash'),/已满级/);
  const reloaded=new Saves(storage).profile;
  assert.equal(reloaded.credits,45_000_000);
  assert.equal(gridOf(reloaded.stash).rows,56);
  assert.deepEqual(reloaded.stash,[retained]);
});

test('parallel production retains tools and claims batches exactly once after space is available',()=>{
  const storage=memory(),saves=new Saves(storage),profile=saves.profile;
  profile.facilities.workbench.level=2;
  profile.facilities.living.level=1;
  profile.facilities.medical.level=1;
  profile.stash.length=0;
  for (const id of ['mat_canvas','mat_canvas','loot_adhesive_roll','mil02','mat_medical_supplies'])
    assert.equal(insert(profile.stash,stack(id)),1);
  saves.write();
  assert.match(saves.startProduction('bench_canvas'),/需要工具/);
  assert.equal(insert(profile.stash,stack('tool_repair_kit')),1);
  saves.write();
  assert.equal(saves.startProduction('bench_canvas'),undefined);
  assert.equal(saves.startProduction('living_water'),undefined);
  assert.equal(saves.startProduction('medical_dressing'),undefined);
  assert.equal(inventoryCount(profile.stash,'tool_repair_kit'),1);
  assert.match(saves.startProduction('living_water'),/槽已占用/);
  assert.match(saves.collectProduction('living'),/尚未完成/);
  profile.time.playTime=360;
  while (insert(profile.stash,stack('relay'))) {}
  saves.write();
  const reloaded=new Saves(storage);
  const current=reloaded.profile;
  assert.match(reloaded.collectProduction('living'),/仓库空间不足/);
  assert.equal(inventoryCount(current.stash,'loot_bottled_water'),0);
  assert.ok(current.facilities.living.production);
  current.stash.splice(-30);
  reloaded.write();
  const stale=new Saves(storage);
  assert.equal(reloaded.collectProduction('living'),undefined);
  assert.equal(inventoryCount(current.stash,'loot_bottled_water'),2);
  assert.match(stale.collectProduction('living'),/存档已变动/);
  assert.match(reloaded.collectProduction('living'),/尚未完成/);
  assert.equal(reloaded.collectProduction('medical'),undefined);
  assert.equal(reloaded.collectProduction('workbench'),undefined);
  assert.equal(inventoryCount(current.stash,'tool_repair_kit'),1);
  assert.deepEqual(new Saves(storage).profile.facilities,current.facilities);
});

test('tutorial keeps search progress on death and requires successful extraction',()=>{
  const storage=memory(),old=newProfile();
  old.version=19;
  delete old.quests;
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const saves=new Saves(storage),profile=saves.profile;
  assert.equal(profile.quests.tutorial,'offer');
  assert.equal(saves.tutorialAction('accept'),undefined);
  assert.equal(saves.tutorialAction('prepare'),undefined);
  const recovered=stack('tape',1,true);
  const run={elapsed:1,kills:0,searched:1,found:1,haul:0,lost:0};

  const failed=saves.deploy();
  assert.equal(insert(failed.secure,recovered),1);
  saves.finish({...run,outcome:'dead'},failed);
  assert.equal(profile.quests.tutorial,'extract');
  assert.equal(profile.kit.secure[0].extracted,undefined);

  const escapedWithoutLoot=saves.deploy();
  saves.finish({...run,outcome:'escaped'},escapedWithoutLoot);
  assert.equal(profile.quests.tutorial,'extract');

  const escaped=saves.deploy();
  assert.equal(insert(escaped.secure,stack('relay',1,true)),1);
  saves.finish({...run,outcome:'escaped'},escaped);
  assert.equal(profile.quests.tutorial,'sell');
  assert.equal(profile.kit.secure.find(item=>item.id==='relay').extracted,true);
  assert.deepEqual(profile.mailbox,[]);
});

test('legacy tutorial rewards wait for completion and mail claims are atomic',()=>{
  const storage=memory(),old=newProfile();
  old.version=20;
  old.quests.tutorial='reward';
  delete old.mailbox;
  const alreadyClaimed=decode({...old,quests:{tutorial:'complete'}});
  assert.deepEqual(alreadyClaimed.mailbox,[]);
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const saves=new Saves(storage),profile=saves.profile;
  assert.equal(profile.quests.tutorial,'sell');
  assert.equal(profile.quests.ready,'tutorial');
  assert.deepEqual(profile.mailbox,[]);
  assert.equal(saves.completeQuest('tutorial'),undefined);
  assert.equal(profile.quests.tutorial,'complete');
  assert.equal(profile.mailbox.length,1);
  assert.match(saves.completeQuest('tutorial'),/无法完成/);
  const mail=profile.mailbox[0];
  while (insert(profile.stash,stack('relay'))) {}
  saves.write();
  const credits=profile.credits;
  const snapshot=JSON.stringify(profile.stash);
  assert.match(saves.claimMail(mail.id),/仓库空间不足/);
  assert.equal(profile.credits,credits);
  assert.equal(JSON.stringify(profile.stash),snapshot);
  assert.equal(profile.mailbox[0],mail);

  const gun=stack('k9');
  setAmmo(gun,[{id:'ammo_919_rip',count:3,provenance:'extracted'}]);
  const delivery={id:'overflow-test',title:'存放物资',sender:'系统',body:'',credits:0,attachments:[gun]};
  assert.equal(saves.deliverMail(delivery),undefined);
  assert.match(saves.deliverMail(delivery),/已寄送/);
  assert.equal(JSON.stringify(profile.stash),snapshot);
  profile.stash.splice(-10);
  saves.write();
  const stale=new Saves(storage);
  const current=new Saves(storage);
  assert.equal(current.claimMail(mail.id),undefined);
  assert.match(stale.claimMail(mail.id),/存档已变动/);
  assert.equal(stale.profile.credits,credits);
  const restored=new Saves(storage);
  assert.equal(restored.profile.quests.tutorial,'complete');
  assert.equal(restored.profile.credits,credits+8000);
  assert.equal(inventoryCount(restored.profile.stash,'medkit'),1);
  assert.equal(restored.profile.mailbox.find(entry=>entry.id===mail.id).claimed,true);
  assert.match(restored.claimMail(mail.id),/没有可领取/);
  restored.profile.stash.splice(-10);
  restored.write();
  assert.equal(restored.claimMail(delivery.id),undefined);
  const received=restored.profile.stash.find(entry=>entry.key===gun.key);
  assert.equal(received.rounds,3);
  assert.deepEqual(received.loadedAmmo,gun.loadedAmmo);
});

test('raid compensation needs consecutive deaths and a full twenty minutes of play between letters',()=>{
  const storage=memory(),old=newProfile();
  old.version=21;
  delete old.raidCompensation;
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  let saves=new Saves(storage);
  const result=outcome=>({outcome,elapsed:0,kills:0,searched:0,found:0,haul:0,lost:0});
  const finish=outcome=>saves.finish(result(outcome),saves.deploy());
  for (const outcome of ['escaped','abandoned','timeout']) {
    assert.equal(finish('dead'),false);
    assert.equal(finish(outcome),false);
    assert.equal(saves.profile.raidCompensation.consecutiveDeaths,0);
  }
  assert.equal(finish('dead'),false);
  saves.deploy();
  saves=new Saves(storage);
  assert.equal(saves.profile.raidCompensation.consecutiveDeaths,0);
  assert.equal(finish('dead'),false);

  saves=new Saves(storage);
  assert.equal(saves.profile.raidCompensation.consecutiveDeaths,1);
  saves.profile.time.playTime=60.25;
  assert.equal(finish('dead'),true);
  const first=saves.profile.mailbox[0];
  assert.equal(saves.profile.raidCompensation.availableAt,1260.25);
  assert.equal(saves.finish(result('dead'),saves.profile.kit),false);
  assert.equal(saves.profile.mailbox.length,1);

  assert.equal(finish('dead'),false);
  assert.equal(finish('dead'),false);
  const clock=new TimeManager(()=>saves.profile.time,()=>0);
  assert.ok(clock.skipWorldTime(24*60*60));
  assert.equal(finish('dead'),false);

  saves=new Saves(storage);
  assert.equal(saves.profile.raidCompensation.availableAt,1260.25);
  saves.profile.time.playTime=1260.24;
  assert.equal(finish('dead'),false);
  saves.profile.time.playTime=1260.25;
  assert.equal(finish('dead'),true);
  assert.equal(saves.profile.mailbox.length,2);
  assert.notEqual(saves.profile.mailbox[0].id,first.id);
  assert.equal(saves.profile.raidCompensation.consecutiveDeaths,0);
});

test('the recovery chain awards mail and unlocks Brick as an equippable shop item',()=>{
  const storage=memory(),old=JSON.parse(JSON.stringify(newProfile()));
  old.version=22;old.quests={tutorial:'complete'};
  delete old.kit.gear.secure;
  old.kit.secure=[stack('tape')];
  storage.setItem(SAVE_KEY,JSON.stringify(old));
  const saves=new Saves(storage),profile=saves.profile;
  const original=profile.kit.secure[0];
  const run={outcome:'escaped',elapsed:1,kills:0,searched:1,found:0,haul:0,lost:0};
  const settle=(fields,loot)=>{
    const kit=saves.deploy();
    if (loot) assert.equal(insert(kit.secure,loot),1);
    saves.finish({...run,...fields},kit);
  };
  assert.equal(profile.kit.gear.secure.id,'secureAtom');
  assert.equal(profile.quests.recovery,'survey');
  assert.equal(brickPurchaseBlock(profile),'任务未完成');
  settle({stationSearches:['security']});
  settle({outcome:'dead',stationSearches:['warehouse']});
  assert.equal(profile.quests.recovery,'survey');
  settle({stationSearches:['workshop']});
  assert.deepEqual(profile.quests,{tutorial:'complete',recovery:'survey',ready:'survey'});
  assert.deepEqual(profile.mailbox,[]);
  const stale=new Saves(storage);
  assert.equal(saves.completeQuest('survey'),undefined);
  assert.match(stale.completeQuest('survey'),/存档已变动/);
  assert.equal(stale.profile.quests.ready,'survey');
  assert.deepEqual(stale.profile.mailbox,[]);
  assert.equal(profile.quests.recovery,'relays');

  const unmarked=stack('relay');
  insert(profile.stash,unmarked);
  insert(profile.stash,{...stack('relay'),extracted:true});
  assert.match(saves.completeQuest('relays'),/无法完成/);
  insert(profile.stash,{...stack('relay'),extracted:true});
  assert.equal(saves.completeQuest('relays'),undefined);
  assert.equal(profile.quests.recovery,'records');
  assert.equal(profile.stash.find(item=>item.id==='relay').key,unmarked.key);
  assert.deepEqual(profile.mailbox.map(mail=>mail.id),['recovery-relays','recovery-survey']);

  settle({outcome:'dead'},stack('station_duty_record',1,true));
  settle({});
  assert.equal(profile.quests.recovery,'records');
  profile.kit.secure.pop();
  settle({},stack('station_duty_record',1,true));
  assert.equal(profile.quests.ready,'records');
  assert.equal(profile.mailbox.length,2);
  assert.equal(brickPurchaseBlock(profile),'任务未完成');
  assert.equal(saves.completeQuest('records'),undefined);
  assert.equal(profile.quests.recovery,'complete');
  assert.equal(profile.mailbox[0].id,'recovery-records');
  assert.equal(brickPurchaseBlock(profile),undefined);
  assert.ok(vendors.find(vendor=>vendor.id==='mara').offers.some(([id,qty])=>id==='secureBrick'&&qty===1));
  assert.equal(items.secureBrick.price,120_000);
  const atom=profile.kit.gear.secure,brick=stack('secureBrick');
  assert.equal(insert(profile.stash,brick),1);
  assert.equal(brickPurchaseBlock(profile),'已拥有');
  const listed=profile.stash.find(item=>item.key===brick.key);
  assert.ok(equipmentMove(gridOf(profile.stash),{kit:profile.kit,slot:'secure'},listed,{x:0,y:0,rotation:0},[],true));
  assert.deepEqual([gridOf(profile.kit.secure).columns,gridOf(profile.kit.secure).rows],[2,2]);
  assert.equal(profile.stash.find(item=>item.key===atom.key).contents[0][0].key,original.key);
  const wide=stack('intel');
  assert.equal(insert(profile.kit.secure,wide),1);
  settle({outcome:'dead'});
  const reloaded=new Saves(storage).profile;
  assert.equal(reloaded.kit.gear.secure.id,'secureBrick');
  assert.equal(gridOf(reloaded.kit.secure).columns,2);
  assert.ok(reloaded.kit.secure.some(entry=>entry.key===wide.key));
});

test('legacy four-cell upgrades and a nested document bag migrate to an equipped Brick',()=>{
  const legacy=JSON.parse(JSON.stringify(newProfile())),caseKit=characterKit('player',4);
  const documents=stack('documentBag'),note=stack('intel'),key=stack('marketStockKey');
  insert(documents.contents[0],key);
  insert(caseKit.secure,documents);
  insert(caseKit.secure,note);
  legacy.version=26;
  legacy.secureCapacity=4;
  delete legacy.kit.gear.secure;
  legacy.kit.secure=caseKit.secure;
  const modern=decode(legacy);
  assert.equal(modern.kit.gear.secure.id,'secureBrick');
  assert.deepEqual(modern.kit.secure.map(item=>item.key),[documents.key,note.key]);
  assert.equal(modern.kit.secure[0].contents[0][0].key,key.key);
  assert.equal(gridOf(modern.kit.secure[0].contents[0]).columns,3);
  const json=JSON.parse(JSON.stringify(modern));
  assert.equal(json.kit.secure,undefined);
  assert.equal(json.secureCapacity,undefined);
  delete json.kit.gear.secure;
  assert.equal(decode(json).kit.secure,undefined,'empty slots are preserved in current saves');
});

test('both compensation kits contain matching head and body protection, basic gear and tier-one ammunition',()=>{
  for (const [roll,weapon,level] of [[.1,'k9',3],[.9,'sks',2]]) {
    const mail=raidCompensationMail(10,()=>roll);
    const gear=kind=>mail.attachments.find(entry=>items[entry.id].kind===kind);
    const gun=gear('weapon'),helmet=gear('helmet'),armor=gear('armor'),ammo=gear('ammo');
    assert.equal(gun.id,weapon);
    assert.equal(ballisticArmor[helmet.id].level,level);
    assert.equal(ballisticArmor[armor.id].level,level);
    assert.equal(ballisticArmor[helmet.id].headsetCompatible,true);
    assert.ok(gear('headset')&&gear('rig')&&gear('backpack')&&gear('medical'));
    assert.equal(ammo.id,weapons[weapon].ammo);
    assert.equal(ammo.qty,30);
    assert.equal(ammunition[ammo.id].tier,1);
    assert.deepEqual(gun.loadedAmmo,[{id:ammo.id,count:weapons[weapon].capacity}]);
    assert.equal(mail.credits,0);
    assert.ok(mail.attachments.every(entry=>!entry.found&&!entry.extracted));
  }
});

test('training and crafted provisions respect the same stamina and carry limits',()=>{
  const kit=characterKit('player');
  const stats={stamina:20,carry:10};
  const player=new Player({x:0,z:0,heading:0},kit,stats);
  assert.equal(player.stamina,120);
  assert.equal(player.carryLimit,54);
  const pouch=kit.pockets[0];
  assert.equal(insert(pouch,stack('hideout_ration')),1);
  const [ration]=pouch;
  assert.equal(player.useProvision(ration),false);
  player.stamina=90;
  player.applyTraining(stats);
  assert.equal(player.staminaMax,120);
  assert.equal(player.carryLimit,54);
  assert.equal(player.useProvision(ration),true);
  assert.equal(player.stamina,120);
  assert.equal(pouch.length,0);
});

test('Remington 870 pumps without entering the receiver collar and carries only the support hand',() => {
  const assets=new AssetFactory();
  try {
    const studio=assets.gun('p12',false), held=assets.gun('p12');
    const pump=studio.root.getObjectByName('pump');
    const collar=studio.root.getObjectByName('fore-collar');
    const hand=held.root.getObjectByName('support-hand');
    const receiver=held.root.getObjectByName('receiver');
    assert.ok(pump && collar && hand && receiver);
    assert.equal(hand.parent.name,'pump');
    assert.equal(studio.root.getObjectByName('support-hand'),undefined);
    assert.ok(studio.root.getObjectByName('stock') && held.root.getObjectByName('heel'));
    assert.equal(held.root.getObjectByName('stock-neck'),undefined);
    studio.root.traverse(part=>{
      if (!part.isMesh) return;
      const inHand=held.root.getObjectByName(part.name);
      assert.equal(inHand.geometry,part.geometry,part.name);
      assert.deepEqual(inHand.position,part.position,part.name);
      assert.deepEqual(inHand.rotation.toArray(),part.rotation.toArray(),part.name);
    });
    const sight=studio.root.getObjectByName('sight-marker');
    const tube=studio.root.getObjectByName('forward-tube');
    assert.ok(new Box3().setFromObject(sight).intersectsBox(new Box3().setFromObject(tube)));
    const initial=hand.getWorldPosition(new Vector3());
    const muzzle=held.flash.getWorldPosition(new Vector3());
    for (const fraction of [0,.25,.5,.75,1]) {
      studio.posePump(fraction);
      held.posePump(fraction);
      assert.ok(new Box3().setFromObject(pump).max.z < new Box3().setFromObject(collar).min.z);
      assert.deepEqual(held.flash.getWorldPosition(new Vector3()),muzzle);
    }
    assert.ok(hand.getWorldPosition(new Vector3()).z>initial.z);
    held.posePump(0);
    assert.deepEqual(hand.getWorldPosition(new Vector3()),initial);
  } finally {
    assets.dispose();
  }
});

/* ---- 准星扩散与后坐力（机制移植自 tide 的 CFG.RECOIL / Firearms） ---- */
const gunDef={recoil:.015,spread:.010,adsPrecision:.24};
const still={ads:0,settle:0,move:0,sprint:0,crouch:false};

test('optic timing separates raising from settling and ergonomics only changes the raise',()=>{
  const collision=new Collision([]), input={aim:true,down:new Set(),pop:()=>false};
  const options=[[null,.220,.160,1],['optic_test_01',.230,.090,1.20],['optic_test_02',.245,.130,1.25],
    ['optic_micro',.225,.080,1.10],['optic_tube',.238,.105,1.35],['optic_prism',.260,.150,2],
    ['optic_3x',.290,.175,3],['optic_4x',.325,.205,4],['optic_6x',.370,.270,6]];
  for (const [optic,raise,settle,zoom] of options) {
    const mods=optic ? {optic:stack(optic)} : {};
    const stats=effectiveWeapon('ar56',mods);
    assert.ok(Math.abs(stats.aimRaiseTime-raise)<1e-9);
    assert.equal(stats.aimSettleTime,settle);
    assert.equal(stats.zoom,zoom);
    const player=new Player({x:0,z:0,heading:0},characterKit('aim-test'));
    const tick=(dt,aim=true)=>player.update(dt,input,collision,aim,true,stats);
    tick(raise/2);
    assert.ok(player.ads>0 && player.ads<1);
    assert.equal(player.aimSettle,0);
    tick(raise/2+settle/2);
    assert.equal(player.ads,1);
    assert.ok(Math.abs(player.aimSettle-.5)<1e-9);
    tick(settle/2);
    assert.equal(player.aimSettle,1);
    tick(.14,false);
    assert.equal(player.ads,0);
    assert.equal(player.aimSettle,0);
    const modified=effectiveWeapon('ar56',{...mods,stock:stack('stock_test_02')});
    assert.ok(modified.aimRaiseTime<stats.aimRaiseTime);
    assert.equal(modified.aimSettleTime,stats.aimSettleTime);
  }
});

test('field optics leave a clear sightline and high magnification adds a wider lens frame',()=>{
  const assets=new AssetFactory();
  const ids=['optic_micro','optic_tube','optic_prism','optic_3x','optic_4x','optic_6x'];
  try {
    let diameter=0;
    for (const id of ids) {
      const optic=stack(id);
      const sight=assets.attachment(id);
      let triangles=0;
      sight.traverse(node=>{
        if (node.isMesh) triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
      });
      assert.ok(triangles>=100 && triangles<=(id==='optic_6x'?1000:400),id);
      assert.equal(Boolean(sight.getObjectByName('open-front-cover')),id==='optic_tube');
      const objective=sight.getObjectByName('optic-objective');
      assert.equal(Boolean(objective),id==='optic_6x');
      if (objective) {
        const ocular=sight.getObjectByName('optic-lens');
        assert.equal(ocular.position.y,objective.position.y);
        assert.ok(objective.position.z<ocular.position.z);
      }
      for (const weapon of ['ar56','akm','g36c','scar','mk47','mp5','uzi']) {
        const entry=stack(weapon);
        entry.attachments={optic};
        const model=assets.gun(weapon,true,entry);
        model.root.updateMatrixWorld(true);
        const center=model.root.getObjectByName('optic-reticle').getWorldPosition(new Vector3());
        assert.ok(Math.abs(center.y-model.sightHeight)<1e-9);
        const ray=new Raycaster(center.clone().add(new Vector3(0,0,1)),new Vector3(0,0,-1));
        assert.equal(ray.intersectObject(model.root.getObjectByName('optic-shell')).length,0);
      }
      const {scope}=assets.gun('ar56',true,{...stack('ar56'),attachments:{optic}});
      if (effectiveWeapon('ar56',{optic}).zoom>=3) {
        assert.ok(scope.diameter>diameter);
        diameter=scope.diameter;
      } else assert.equal(scope,undefined);
    }
  } finally {assets.dispose();}
});

test('the vintage three-power optic fits only the Mosin and clears its animated bolt',()=>{
  const id='optic_mosin_3x',profile=newProfile();
  const part=stack(id),gun=profile.kit.gear.primary=stack('mosin');
  const stash=gridOf(profile.stash);
  assert.deepEqual(Object.keys(weapons).filter(weapon=>acceptsMod(weapon,'optic',id)),['mosin']);
  assert.ok(acceptsMod('mosin','optic','optic_3x'));
  assert.equal(insert(profile.stash,part),1);
  const source=stash.items.find(item=>item.id===id);
  assert.equal(installInventoryAttachment(stash,source,gun,'optic',true).ok,true);
  const fitted=decode(JSON.parse(JSON.stringify(profile))).kit.gear.primary;
  assert.equal(fitted.attachments.optic.id,id);
  assert.equal(effectiveWeapon('mosin',fitted.attachments).zoom,3);
  assert.equal(effectiveWeapon('mosin',fitted.attachments).aimSettleTime,.195);
  assert.equal(requiredMerchantQuest('edgar',id,{tutorial:'complete',recovery:'survey'}),'后勤区盘点');
  assert.equal(requiredMerchantQuest('edgar',id,{tutorial:'complete',recovery:'relays'}),undefined);
  assert.ok(lootTables.weapon.pool.some(([item,weight])=>item===id&&weight>0));

  const assets=new AssetFactory();
  try {
    const model=assets.gun('mosin',true,fitted);
    const optic=model.root.getObjectByName(id),lens=optic.getObjectByName('optic-lens');
    assert.equal(model.scope.reticle,3);
    const center=lens.getWorldPosition(new Vector3());
    assert.ok(Math.abs(center.y-model.sightHeight)<1e-9);
    const ray=new Raycaster(center.clone().add(new Vector3(0,0,1)),new Vector3(0,0,-1));
    assert.equal(ray.intersectObject(optic.getObjectByName('optic-shell')).length,0);
    model.posePump(1);
    const bolt=new Box3().setFromObject(model.root.getObjectByName('bolt-action'));
    assert.ok(bolt.max.y<new Box3().setFromObject(optic.getObjectByName('optic-shell')).min.y);
    assert.ok(bolt.min.x>new Box3().setFromObject(optic.getObjectByName('mosin-side-bracket')).max.x);
  } finally {assets.dispose();}

  assert.equal(removeInventoryAttachment(gun,'optic',[stash]).ok,true);
  assert.equal(inventoryCount(stash.items,id),1);
});

test('a settled single projectile is precise at rest while movement, pellet spread and shot heat remain',()=>{
  const g=new Gunplay(),raised={...still,ads:1},settled={...raised,settle:1};
  assert.ok(Math.abs(g.currentSpread(gunDef,raised)-.0035)<1e-9);
  assert.ok(g.currentSpread(gunDef,{...raised,settle:.5})<.0035);
  assert.equal(g.currentSpread(gunDef,settled),0);
  assert.equal(g.currentSpread(gunDef,{...settled,move:2.75/4}),.002);
  assert.ok(g.currentSpread(gunDef,settled,8)>0);
  g.kick(gunDef,settled);
  assert.ok(g.currentSpread(gunDef,settled)>0);
  assert.equal(g.rV,gunDef.recoil*RECOIL.axis.v.ads);
});

test('holographic ring and dot share a sightline through an open hood',()=>{
  const assets=new AssetFactory();
  try {
    for (const id of ['ar56','akm','g36c']) {
      const entry=stack(id);
      entry.attachments={optic:stack('optic_test_02')};
      const {root,sightHeight}=assets.gun(id,false,entry);
      root.updateMatrixWorld(true);
      const ring=root.getObjectByName('holographic-ring'),dot=root.getObjectByName('holographic-dot');
      const center=dot.getWorldPosition(new Vector3());
      assert.ok(center.distanceTo(ring.getWorldPosition(new Vector3()))<1e-9);
      assert.equal(center.y,sightHeight);
      const aim=new Raycaster(center.clone().add(new Vector3(0,0,1)),new Vector3(0,0,-1));
      assert.equal(aim.intersectObject(root.getObjectByName('holographic-shroud')).length,0);
      assert.ok(aim.intersectObject(dot).length>0);
    }
  } finally {assets.dispose();}
});

test('gunplay heat accumulates per shot, caps at max and waits out the decay delay',()=>{
  const g=new Gunplay();
  for(let i=0;i<5;i++) g.kick(gunDef,still);
  assert.ok(Math.abs(g.recoil-5*RECOIL.perShot)<1e-9);
  assert.ok(g.spread>gunDef.spread);
  for(let i=0;i<40;i++) g.kick(gunDef,still);
  assert.equal(g.recoil,RECOIL.max);
  g.recover(RECOIL.decayDelay-.01,gunDef,still);
  assert.equal(g.recoil,RECOIL.max,'decay delay 内不恢复');
});

test('gunplay recoil decays by half-life, modified by movement and crouch stance',()=>{
  const g=new Gunplay();
  const halfLife=value=>{
    g.recoil=1;g.sinceShot=RECOIL.decayDelay;
    g.recover(RECOIL.decayHalfLife,gunDef,value);
    return g.recoil;
  };
  const idle=halfLife(still);
  assert.ok(Math.abs(idle-.5)<1e-9);
  assert.ok(halfLife({...still,move:1})>idle,'移动中恢复更慢');
  assert.ok(halfLife({...still,crouch:true})<idle,'蹲伏恢复更快');
});

test('gunplay dual-axis recoil stacks during a burst and returns to zero',()=>{
  const original=Math.random;
  Math.random=()=>.75;
  try {
    const g=new Gunplay();
    for(let i=0;i<8;i++){g.kick(gunDef,still);g.recover(.105,gunDef,still);}
    assert.ok(g.rV>gunDef.recoil*4,'垂直后坐在连射中累积');
    /* 水平轴 decayDelay(.10) 短于步枪间隔(.105)，每发之间都会回正一点，
       所以稳态约为单发增量，明显小于垂直轴 —— 这正是「左右抖、上下抬」的手感来源 */
    assert.ok(Math.abs(g.rH)>gunDef.recoil*.5,'水平后坐存在且带随机方向');
    assert.ok(g.rV<=gunDef.recoil*RECOIL.axis.v.maxShots+1e-9);
    assert.ok(Math.abs(g.rH)<=gunDef.recoil*RECOIL.axis.h.maxShots+1e-9);
    for(let i=0;i<100;i++) g.recover(.02,gunDef,still);
    assert.equal(g.rV,0);
    assert.equal(g.rH,0);
    assert.equal(g.recoil,0);
  } finally { Math.random=original; }
});

test('gunplay spread scales with heat, ADS, movement, sprint and crouch',()=>{
  const g=new Gunplay();
  const base=g.currentSpread(gunDef,still);
  assert.ok(Math.abs(base-gunDef.spread)<1e-12);
  g.recoil=1;
  const hot=g.currentSpread(gunDef,still);
  assert.ok(Math.abs(hot-gunDef.spread*RECOIL.spreadMaxMul)<1e-12);
  assert.ok(g.currentSpread(gunDef,{...still,ads:1,settle:1})<hot*.3);
  assert.ok(g.currentSpread(gunDef,{...still,move:1})>hot*1.3);
  assert.ok(g.currentSpread(gunDef,{...still,sprint:1})>hot*1.7);
  assert.ok(g.currentSpread(gunDef,{...still,crouch:true})<hot*.9);
});

test('gunplay crosshair opens with heat, kick is bounded and rebounds',()=>{
  const original=Math.random;
  let calls=0;Math.random=()=>{calls++;return calls%2 ? .9 : .1;};
  try {
    const g=new Gunplay();
    const calm=g.crosshair();
    assert.equal(calm.hot,0);
    for(let i=0;i<20;i++) g.kick(gunDef,still);
    const hot=g.crosshair();
    assert.ok(hot.inner>calm.inner+10,'准星随散布张开');
    assert.ok(hot.arm>calm.arm+3,'开火时准星线拉长');
    assert.ok(Math.abs(hot.x)<=16&&Math.abs(hot.y)<=16);
    for(let i=0;i<60;i++) g.recover(.02,gunDef,still);
    assert.equal(g.crossKick.x,0);
    assert.equal(g.crossKick.y,0);
    assert.ok(g.crosshair().inner<hot.inner,'停火后准星收回');
  } finally { Math.random=original; }
});

/* ---- 命中面法线：弹孔贴花靠它对齐墙面 ---- */
test('surfaceNormal picks the AABB face the projectile actually entered',()=>{
  const box={x:0,z:0,w:4,d:2,h:3,y:1,surface:'concrete'};
  assert.deepEqual(surfaceNormal(box,-2,2,0),[-1,0,0]);
  assert.deepEqual(surfaceNormal(box,2,2,0),[1,0,0]);
  assert.deepEqual(surfaceNormal(box,0,4,0),[0,1,0]);
  assert.deepEqual(surfaceNormal(box,0,1,0),[0,-1,0]);
  assert.deepEqual(surfaceNormal(box,0,2,-1),[0,0,-1]);
  assert.deepEqual(surfaceNormal(box,0,2,1),[0,0,1]);
  const hit=new Collision([box]).cast(8,2,0,-1,0,0,20);
  assert.equal(hit.hit,box);
  assert.deepEqual(surfaceNormal(box,8-hit.distance,2,0),[1,0,0]);
});

test('throwables select only quick slots, and consume once at release',()=>{
  const kit=characterKit('player');
  kit.gear.rig=stack('rigLight');
  kit.gear.backpack=stack('packSmall');
  kit.bag.push(stack('throwable_flash'));
  kit.secure.push(stack('throwable_smoke'));
  const notices=[], shots=[], rig=kit.gear.rig.contents[0];
  const controller=new ThrowableController(kit,text=>notices.push(text));
  const step=(dt,buttons=[],cycle=false)=>controller.update(dt,cycle,buttons,(...shot)=>shots.push(shot));
  assert.equal(controller.equip(),false);
  assert.equal(notices.length,1);
  assert.equal(insert(kit.pockets[0],stack('throwable_fire')),0);
  assert.equal(insert(rig,stack('throwable_fire')),1);
  assert.equal(insert(kit.pockets[0],stack('throwable_frag')),1);
  assert.equal(controller.equip(),true);
  assert.equal(controller.id,'throwable_frag');
  step(.10,[{button:0,down:true}]);
  step(1);
  assert.equal(controller.previewing,true);
  assert.equal(controller.low,false);
  controller.cancel();
  step(.01,[{button:0,down:false}]);
  assert.equal(kit.pockets[0][0].qty,1);
  assert.equal(shots.length,0);
  controller.equip();step(.01,[],true);
  assert.equal(controller.id,'throwable_fire');
  step(.10,[{button:2,down:true}]);
  step(.8,[{button:0,down:true},{button:0,down:false}]);
  assert.equal(controller.previewing,true);
  assert.equal(controller.low,true);
  assert.equal(rig[0].qty,1);
  assert.equal(shots.length,0);
  step(.01,[{button:2,down:false},{button:2,down:false}]);
  assert.equal(controller.previewing,false);
  step(.27);
  assert.deepEqual(shots,[['throwable_fire',true]]);
  assert.equal(rig.length,0);
  assert.equal(controller.active,false);
  controller.equip();step(.10,[{button:0,down:true}]);
  kit.bag.push(kit.pockets[0].pop());step(.01,[{button:0,down:false}]);
  assert.equal(shots.length,1);
  assert.equal(kit.bag.find(item=>item.id==='throwable_frag').qty,1);
  kit.pockets[0].push(kit.bag.pop());
  controller.equip();step(.01,[{button:0,down:true},{button:0,down:false}]);
  assert.deepEqual(shots,[['throwable_fire',true],['throwable_frag',false]]);
});

test('throw preview matches fixed-step flight and stops at the first surface',()=>{
  const points=new Float32Array(previewVertices*3);
  const origin={x:0,y:1.5,z:0};
  const empty=new Collision([]);
  const check=(collision,low)=>{
    const count=sampleTrajectory(collision,points,origin,low,0,.12,4);
    const position={...origin},velocity=throwVelocity(low,0,.12);
    for (let i=1;i<count;i++) {
      const contact=moveThrowable(position,velocity,1/60,collision);
      assert.deepEqual([...points.slice(i*3,i*3+3)],[position.x,position.y,position.z].map(Math.fround));
      assert.equal(Boolean(contact),i===count-1);
    }
    return position;
  };
  const normal=check(empty,false),low=check(empty,true);
  assert.ok(normal.z<low.z);
  const wall=new Collision([{x:0,y:0,z:-2,w:4,d:.12,h:4,surface:'concrete'}]);
  const stopped=check(wall,false);
  assert.ok(stopped.z>-2&&stopped.y>origin.y);
  const openOrigin=throwOrigin(empty,0,1.69,0,0);
  assert.ok(openOrigin.x>.25&&openOrigin.z<-.4);
  const closeWall=new Collision([{x:0,y:0,z:-.36,w:4,d:.12,h:4,surface:'concrete'}]);
  const clipped=throwOrigin(closeWall,0,1.69,0,0);
  assert.ok(clipped.x<openOrigin.x&&clipped.z>-.27);
});

test('smoke has exact simulation gates and clips finite sight segments to its floor',()=>{
  const zone=new SmokeZone(1,{x:0,y:3,z:0},throwables.throwable_smoke.effects[0]);
  const step=frames=>{for(let i=0;i<frames;i++) zone.advance(1/60);};
  step(119);assert.equal(zone.occlusionActive,false);
  step(1);assert.equal(zone.occlusionActive,true);
  assert.equal(zone.intersects(-8,4,0,8,4,0),true);
  assert.equal(zone.intersects(-8,4,0,0,4,0),true);
  assert.equal(zone.intersects(0,4,0,8,4,0),true);
  assert.equal(zone.intersects(0,4,0,0,4,0),true);
  assert.equal(zone.intersects(0,1,0,0,8,0),true);
  assert.equal(zone.intersects(-8,2.99,0,8,2.99,0),false);
  assert.equal(zone.intersects(-8,6.01,0,8,6.01,0),false);
  assert.equal(zone.intersects(-8,4,0,-5,4,0),false);
  assert.equal(zone.intersects(-8,4,0,8,100,0),false);
  step(1559);assert.equal(zone.occlusionActive,true);
  step(1);assert.equal(zone.occlusionActive,false);
  step(120);assert.equal(zone.age,30);
});

test('smoke interrupts AI sight while preserving visual memory and leaving noise audible',()=>{
  const assets=new AssetFactory(),dynamic=new Group(),collision=new Collision([]);
  const enemies=new Enemies({assets,dynamic},collision,new Navigator(collision),{play(){}},
    ()=>undefined,()=>{},()=>{},[{kind:'scav',x:0,z:0,heading:0},{kind:'drifter',x:0,z:0,heading:0}]);
  const [human,drifter]=enemies.units;
  Object.assign(human,{x:0,z:0,yaw:0});
  Object.assign(drifter,{x:0,z:0,yaw:0,gone:true});
  const player={x:0,z:-12,eyeY:1.64,hp:100,speed:0,crouched:false};
  assert.equal(enemies.acquire(human,player)?.kind,'player');
  assert.deepEqual(human.lastVisual,{x:0,z:-12});
  const zone=new SmokeZone(1,{x:0,y:0,z:-7},throwables.throwable_smoke.effects[0]);
  enemies.sightObstruction=(...segment)=>zone.occlusionActive&&zone.intersects(...segment);
  zone.advance(2);
  player.z=-14;
  assert.equal(enemies.acquire(human,player),undefined);
  assert.deepEqual(human.lastVisual,{x:0,z:-12});
  enemies.alert(0,-5,12,0);
  assert.equal(enemies.heard(human,0,false,enemyTypes.scav),true);
  zone.advance(26);
  assert.equal(enemies.acquire(human,player)?.kind,'player');
  drifter.gone=false;drifter.x=100;
  const [humanTarget,drifterTarget]=[...enemies.throwableActors()];
  humanTarget.flash(1,2);
  drifterTarget.flash(1,2);
  assert.equal(enemies.acquire(human,player),undefined);
  assert.equal(drifter.blind,undefined);
  assert.deepEqual(human.lastVisual,{x:0,z:-14});
  enemies.time=2;
  drifter.gone=true;
  assert.equal(enemies.acquire(human,player)?.kind,'player');
  enemies.dispose();assets.dispose();
});

test('fire, flash and blast have independent damage, cover, facing and cleanup',()=>{
  const wall={x:2,y:0,z:0,w:.15,d:8,h:2.7,surface:'concrete'};
  const build=(x,z,yaw)=>({x,y:0,z,yaw,pitch:0,eyeY:1.6,damage:0,flashes:[],
    hurt(amount){this.damage+=amount;},flash(amount){this.flashes.push(amount);}});
  const facing=build(0,1,0),back=build(0,1,Math.PI),covered=build(3,0,0),far=build(0,3,0);
  const root=new Group(),world=new ThrowableWorld(root,new Collision([wall]),()=>new Group(),()=>[facing,back,covered,far],()=>{});
  const camera={x:0,y:1.6,z:0};
  const step=frames=>{for(let i=0;i<frames;i++) world.update(1/60,camera);};
  world.launch('throwable_flash',true,0,.10,0,0,-Math.PI/2+.13);
  step(110);
  assert.equal(facing.damage,0);
  assert.ok(facing.flashes[0]>back.flashes[0]);
  assert.equal(covered.flashes.length,0);
  world.launch('throwable_frag',true,0,.10,0,0,-Math.PI/2+.13);
  step(165);
  assert.ok(facing.damage>far.damage&&far.damage>0);
  assert.equal(covered.damage,0);
  const before=facing.damage;
  world.launch('throwable_fire',true,0,.10,0,0,-Math.PI/2+.13);
  step(45);assert.equal(facing.damage,before);
  step(20);assert.equal(facing.damage,before+12);
  step(435);assert.equal(facing.damage,before+84);
  assert.equal(covered.damage,0);
  assert.equal(root.children.length,0);
  world.launch('throwable_smoke',true,0,.10,0,0,-Math.PI/2+.13);
  step(160);assert.equal(world.blocksSight(0,1,0,12,1,0),true);
  world.dispose();
  assert.equal(root.children.length,0);
  assert.equal(world.blocksSight(0,1,0,12,1,0),false);
});

test('new grenades fit one pocket cell and are sold by Edgar',()=>{
  const edgar=vendors.find(vendor=>vendor.id==='edgar');
  const kit=characterKit('player');
  const variants=[['throwable_frag_standard',3,.42,8000],['throwable_impact',4,.35,11000],['throwable_frag_heavy',4,1.15,18000]];
  for (const [index,[id,rarity,weight,price]] of variants.entries()) {
    const def=items[id],pocket=kit.pockets[index];
    assert.deepEqual([def.width,def.height,def.maxStack,def.r,def.w,def.price],[1,1,1,rarity,weight,price]);
    assert.ok(edgar.offers.some(([offer])=>offer===id));
    assert.equal(insert(pocket,stack(id)),1);
    assert.equal(insert(pocket,stack(id)),0);
  }
});

test('new grenades honor the fuse or first wall impact and report their own damage source',()=>{
  const camera={x:0,y:1.64,z:0};
  const damage=[];
  const actor={x:3,y:0,eyeY:0,z:0,yaw:0,pitch:0,hurt:(amount,label,_origin,type)=>damage.push([Math.round(amount),label,type]),flash(){}};
  const world=new ThrowableWorld(new Group(),new Collision([]),()=>new Group(),()=>[actor],()=>{});
  const step=(activeWorld,frames)=>{for (let i=0;i<frames;i++) activeWorld.update(1/60,camera);};
  for (const [id,frames,expected] of [['throwable_frag_standard',162,70],['throwable_frag_heavy',204,122]]) {
    world.launch(id,true,0,.10,0,0,-Math.PI/2+.13);
    step(world,frames-1);
    assert.equal(damage.length,0);
    step(world,1);
    assert.deepEqual(damage.splice(0),[[expected,items[id].name,'blast']]);
  }
  world.dispose();
  const wall={x:0,y:0,z:-.55,w:4,d:.12,h:3,surface:'concrete'};
  const cues=[];
  const impact=new ThrowableWorld(new Group(),new Collision([wall]),()=>new Group(),()=>[actor],(kind,origin)=>cues.push({kind,z:origin.z}));
  impact.launch('throwable_impact',true,0,1.4,0,0,.13);
  step(impact,5);
  assert.equal(cues.length,0);
  step(impact,1);
  assert.equal(cues[0].kind,'blast');
  assert.ok(cues[0].z<-.44&&cues[0].z>-.49);
  assert.deepEqual(damage[0].slice(1),['触发式手雷','blast']);
  step(impact,30);
  assert.equal(cues.length,1);
  impact.dispose();
});

test('smoke near a wall lands on the upper floor and ignores the floor below',()=>{
  const floor={x:0,y:2.7,z:0,w:12,d:12,h:.3,surface:'concrete'};
  const wall={x:2,y:3,z:0,w:.15,d:6,h:2.7,surface:'concrete'};
  const world=new ThrowableWorld(new Group(),new Collision([floor,wall]),()=>new Group(),()=>[],()=>{});
  const camera={x:1.65,y:4.6,z:0};
  world.launch('throwable_smoke',true,1.70,4.2,0,-Math.PI/2,.18);
  for (let i=0;i<175;i++) world.update(1/60,camera);
  assert.equal(world.blocksSight(0,1.6,0,4,1.6,0),false);
  assert.equal(world.blocksSight(0,4.6,0,4,4.6,0),true);
  assert.ok(world.smokeFog>.99);
  world.dispose();
});
