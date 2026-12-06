import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1280,height:780}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const url='http://127.0.0.1:'+server.httpServer.address().port;
  await page.goto(url+'/?qa&combat-debug');
  const panel=page.locator('.ballistics-debug');
  await panel.locator('summary').click();
  await panel.getByLabel('筛选口径').selectOption('762x39');
  await panel.getByLabel('筛选等级').selectOption('5');
  await panel.getByLabel('型号或 ID').fill('mai_ap');
  assert.deepEqual(await panel.locator('select[name="ammo"] option').allTextContents(),['7.62×39mm MAI AP']);
  await panel.getByLabel('生成数量').fill('9');
  await panel.getByRole('button',{name:'生成到调试仓库'}).click();
  assert.match(await panel.getByRole('status').innerText(),/已生成 9 发/);
  await panel.getByLabel('型号或 ID').fill('');
  await panel.getByLabel('筛选口径').selectOption('');
  await panel.getByLabel('筛选等级').selectOption('');
  await panel.getByLabel('弹种').selectOption('ammo_556_m193');
  await panel.getByLabel('目标护甲').selectOption('vest');
  await panel.getByLabel('部位').selectOption('chest');
  await panel.getByRole('button',{name:'测试一发'}).click();
  assert.match(await panel.getByRole('status').innerText(),/阻挡.*伤害 3\.70.*防护 20\.00/);
  await panel.getByLabel('耐久',{exact:true}).fill('36');
  await panel.getByRole('button',{name:'测试一发'}).click();
  assert.match(await panel.getByRole('status').innerText(),/穿透.*伤害 37\.00.*磨损 0\.00/);
  await panel.getByRole('checkbox',{name:'显示局内命中体'}).check();
  await panel.locator('summary').click();
  await page.evaluate(()=>{
    const key='combat-debug:dead-frequency.profile';
    const profile=JSON.parse(sessionStorage.getItem(key));
    profile.stash=profile.stash.filter(item=>item.id!=='ammo_919_ap63');
    profile.kit.pockets[2]=[{id:'ammo_919_ap63',key:'test-ammo',qty:6,x:0,y:0}];
    sessionStorage.setItem(key,JSON.stringify(profile));
  });
  await page.reload();
  await page.getByRole('button',{name:'仓库与整备',exact:true}).click();
  const stashGun=page.locator('[data-slot="secondary"] .cell').first();
  await stashGun.click({button:'right'});
  await page.locator('.ctx-row').filter({hasText:/^退弹$/}).click();
  await page.waitForFunction(()=>document.querySelector('[data-slot="secondary"] .gear-ammo')?.textContent==='0/12');
  await stashGun.click({button:'right'});
  await page.locator('.ctx-row').filter({hasText:/^装弹$/}).click();
  assert.equal(await page.locator('dialog [data-load="ammo_919_ap63"]').isDisabled(),true);
  await page.locator('dialog [data-load="ammo_919_rip"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-slot="secondary"] .gear-ammo')?.textContent==='12/12');
  await page.evaluate(async()=>{
    const {Raid}=await import('/src/raid.ts');
    const update=Raid.prototype.update;
    Raid.prototype.update=function(dt) {
      window.ballisticsTestRaid=this;
      return update.call(this,dt);
    };
  });
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.locator('[data-action="deploy"]').click();
  const resume=page.locator('[data-action="restore-pointer"]');
  const lock=async()=>{
    await page.waitForFunction(()=>document.pointerLockElement||!document.querySelector('.pointer-prompt')?.hidden);
    if (await resume.isVisible()) await resume.click({timeout:1500}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };
  await lock();
  await page.keyboard.press('Tab');
  const gun=page.locator('[data-slot="secondary"] .cell').first();
  await gun.click({button:'right'});
  const loadChoice=page.locator('.ctx-row').filter({hasText:/装填优先.*9×19mm AP 6.3/});
  await loadChoice.click();
  const menu=page.locator('.ballistics-debug');
  await gun.click({button:'right'});
  assert.match(await loadChoice.innerText(),/✓/);
  await page.keyboard.press('Tab');
  await lock();
  await page.keyboard.down('r');
  const wheel=page.locator('[data-hud="ammo-wheel"]');
  await wheel.waitFor();
  await page.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementY:-75})));
  await wheel.locator('.active').filter({hasText:'9×19mm AP 6.3'}).waitFor();
  await page.keyboard.up('r');
  await wheel.waitFor({state:'hidden'});
  await page.waitForFunction(()=>window.deadFrequencyState().hud.ammo.includes('9×19mm AP 6.3'));
  await page.keyboard.press('Tab');
  await gun.click({button:'right'});
  await page.locator('.ctx-row').filter({hasText:/^退弹$/}).click();
  await page.waitForFunction(()=>document.querySelector('[data-slot="secondary"] .gear-ammo')?.textContent==='0/12');
  await page.keyboard.press('Tab');
  await lock();
  await page.keyboard.down('r');
  await wheel.waitFor();
  await page.keyboard.up('r');
  await wheel.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.deadFrequencyState().hud.rounds),0);
  await page.keyboard.press('r');
  await page.waitForFunction(()=>window.deadFrequencyState().hud.rounds===12);
  assert.ok(await menu.isVisible());
  assert.equal(await menu.locator('select[name="region"] option').count(),7);
  assert.ok(await page.evaluate(()=>Array.isArray(window.deadFrequencyCombatLog())));
  const log=await page.evaluate(async()=>{
    const {applyBallistic}=await import('/src/ballistics.ts');
    const raid=window.ballisticsTestRaid;
    const ammoId='ammo_76239_hp';
    raid.combatLog.records.length=0;
    raid.combatLog.detected('test-scav');
    raid.simulationTime+=1;
    const result=applyBallistic(ammoId,'head',raid.player.hp);
    raid.hurt(result.healthDamage,'拾荒者',undefined,result,
      {attackerId:'test-scav',label:'拾荒者',damageType:'ballistic',weaponId:'sks',ammoId,hitZone:'head'});
    raid.finish('dead');
    return window.deadFrequencyCombatLog();
  });
  assert.equal(log.at(-1).healthAfter,0);
  assert.equal(log.at(-1).finalDamage,117.5);
  const death=menu.locator('section');
  assert.match(await death.innerText(),/交战生存时间 1\.00 s · 实际 TTK 0\.00 s/);
  assert.match(await death.locator('tbody').innerText(),/头部/);
  assert.deepEqual(errors,[]);
  await page.goto(url);
  assert.equal(await page.locator('.ballistics-debug').count(),0);
  assert.equal(await page.evaluate(()=>typeof window.deadFrequencyCombatLog),'undefined');
  await page.evaluate(async()=>{
    const {Raid}=await import('/src/raid.ts');
    const {applyBallistic}=await import('/src/ballistics.ts');
    const {stack}=await import('/src/inventory.ts');
    for (const method of ['update','updateWhileManaging']) {
      const step=Raid.prototype[method];
      Raid.prototype[method]=function(dt) {
        // Deliver one older wound, a gap, then an encounter with two hits from the same source.
        this.player.kit.gear.armor=stack('vest');
        this.hurt(9,'上一次交战');
        this.simulationTime+=16;
        this.hurt(12,'火焰');
        this.hurt(12,'火焰');
        const ammoId='ammo_76239_hp';
        const result=applyBallistic(ammoId,'head',this.player.hp);
        this.hurt(result.healthDamage,'拾荒者',undefined,result,
          {attackerId:'test-scav',label:'拾荒者',damageType:'ballistic',weaponId:'sks',ammoId,hitZone:'head'});
        return step.call(this,dt);
      };
    }
  });
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.locator('[data-action="deploy"]').click();
  const review=page.getByRole('complementary',{name:'最近交战伤害'});
  await review.waitFor();
  const rows=review.getByRole('listitem');
  assert.equal(await rows.count(),3);
  assert.deepEqual(await rows.locator('span').allTextContents(),['火焰','火焰','拾荒者 · SKS']);
  assert.deepEqual(await rows.locator('strong').allTextContents(),['7.8 HP','7.8 HP','117.5 HP']);
  const heading=page.getByRole('heading',{name:'阵亡',exact:true});
  assert.ok((await review.boundingBox()).x>(await heading.boundingBox()).x);
  await page.setViewportSize({width:590,height:780});
  assert.ok((await review.boundingBox()).y>(await heading.boundingBox()).y);
  assert.deepEqual(errors,[]);
  console.log('Ballistics browser: ammunition handling, debug log, and regular death review passed.');
} finally {
  await browser.close();
  await server.close();
}
