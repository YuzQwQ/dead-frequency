import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const { chromium }=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const url=`http://127.0.0.1:${server.httpServer.address().port}`;
  await mkdir('test-output',{recursive:true});
  const preview=await browser.newPage({viewport:{width:1240,height:800}});
  await preview.goto(`${url}/art/character-preview.html`);
  await preview.locator('#outfits').getByRole('button',{name:'台长',exact:true}).click();
  await preview.locator('#canvas').screenshot({path:'test-output/director-outfit.png'});
  await preview.getByRole('button',{name:'台长装备',exact:true}).click();
  await preview.getByRole('button',{name:'持枪',exact:true}).click();
  await preview.locator('#canvas').screenshot({path:'test-output/director-equipped.png'});
  await preview.close();

  for (const [area,company,count] of [['broadcast',1,3],['security',4,5]]) {
    const page=await browser.newPage({viewport:{width:1240,height:800}});
    page.setDefaultTimeout(13000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(`${url}/?qa&director=${area}&company=${company}`);
    await page.evaluate(async()=>{
      const {Raid}=await import('/src/raid.ts');
      const update=Raid.prototype.update;
      Raid.prototype.update=function(dt) {
        window.testRaid=this;
        if (!window.freezeDirector) return update.call(this,dt);
      };
    });
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    await click('行动简报');
    await click('开始出击');
    await page.waitForFunction(()=>document.pointerLockElement&&window.testRaid?.enemies.legendSquad);
    const result=await page.evaluate(async()=>{
      const {kitEntries}=await import('/src/inventory.ts');
      const {fireAmmo}=await import('/src/ballistics.ts');
      const raid=window.testRaid;
      window.freezeDirector=true;
      const {enemies,player,collision}=raid;
      const squad=enemies.legendSquad;
      const units=enemies.units.filter(unit=>unit.legend);
      for (const unit of enemies.units) if (!unit.legend) {unit.gone=true;unit.model.root.visible=false;}
      const leader=units[0],guard=units[1];
      const roof=squad.home.z-squad.home.d/2-5;
      Object.assign(player,{x:leader.x,z:roof,feet:0});
      for (const unit of units) unit.yaw=Math.atan2(unit.x-player.x,unit.z-player.z);
      squad.alertUntil=0;squad.state='calm';
      enemies.update(.02,0,player);
      const hidden=units.every(unit=>!collision.visible(unit.x,1.55,unit.z,player.x,player.eyeY-.17,player.z));
      const oldLast={...leader.last};
      enemies.damage(guard,1,player,'body',true);
      const injured=squad.alertUntil;
      const throughWall=units.some(unit=>enemies.acquire(unit,player));
      const notShared=leader.last.x===oldLast.x&&leader.last.z===oldLast.z;
      enemies.update(.02,1,player);
      enemies.damage(guard,1000,player,'head',true);
      const killed=squad.alertUntil;
      enemies.alert(leader.x,leader.z,7,2);
      const footsteps=squad.alertUntil;
      enemies.alert(leader.x,leader.z,7,3,'player');
      const gunfire=squad.alertUntil;
      const unobstructed=[[-2,0],[2,0],[0,2],[0,-2]].map(([x,z])=>({x:leader.x+x,z:leader.z+z}))
        .find(point=>!collision.blocked(point.x,point.z,.35)&&collision.visible(leader.x,1.55,leader.z,point.x,1.48,point.z));
      if (!unobstructed) throw new Error('No visible test point in encounter room');
      Object.assign(player,unobstructed);
      const acquired=enemies.acquire(leader,player)?.kind==='player';
      Object.assign(player,{x:leader.x,z:roof});
      const gun=leader.kit.gear.primary;
      fireAmmo(gun,gun.loadedAmmo[0].id);
      leader.kit.gear.armor.integrity-=4;
      const integrity=leader.kit.gear.armor.integrity;
      enemies.damage(leader,1000,player,'head',true);
      const cache=raid.caches.find(entry=>entry.name==='台长');
      const badge=kitEntries(cache.character).filter(item=>item.id==='director_badge');
      const keys=kitEntries(cache.character).map(item=>item.key);
      for (const unit of units) if (unit.state!=='dead') Object.assign(unit,{x:unit.site.x,z:unit.site.z});
      enemies.update(.02,50,player);
      const after=units.filter(unit=>unit.state!=='dead').map(unit=>unit.state);
      raid.open(cache);
      raid.openLootPanel();
      raid.openLootPanel(cache);
      const duplicateFree=JSON.stringify(kitEntries(cache.character).map(item=>item.key))===JSON.stringify(keys);
      while (cache.lootSearch.active) cache.lootSearch.update(10);
      return {area:squad.home.id,count:units.length,hidden,throughWall,notShared,injured,killed,footsteps,gunfire,acquired,
        leader:squad.leaderId??null,live:squad.memberIds.size,after,duplicateFree,badges:badge.length,
        sameWeapon:cache.character.gear.primary===gun,rounds:gun.rounds,
        condition:cache.character.gear.armor.integrity===integrity,
        guardsHaveBadge:units.slice(1).some(unit=>kitEntries(unit.kit).some(item=>item.id==='director_badge'))};
    });
    assert.equal(result.area,area);
    assert.equal(result.count,count);
    assert.equal(result.hidden,true);
    assert.equal(result.throughWall,false);
    assert.equal(result.notShared,true);
    assert.deepEqual([result.injured,result.killed],[45,46]);
    assert.equal(result.footsteps,result.killed);
    assert.equal(result.gunfire,48);
    assert.ok(result.acquired&&result.duplicateFree&&result.sameWeapon&&result.condition);
    assert.equal(result.leader,null);
    assert.equal(result.live,count-2);
    assert.ok(result.after.every(state=>state==='patrol'));
    assert.equal(result.rounds,29);
    assert.equal(result.badges,1);
    assert.equal(result.guardsHaveBadge,false);
    const corpse=page.getByRole('region',{name:'台长',exact:true});
    await corpse.waitFor();
    await corpse.locator('.cell[title="台长的员工证"]').waitFor();
    await page.screenshot({path:`test-output/director-${area}-corpse.png`});
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Director: models, both actual buildings, shot and kill alerts, no wall targeting, leader death, exact corpse inventory and UI passed.');
} finally {
  await browser?.close();
  await server.close();
}
