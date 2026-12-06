import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null},plugins:[{
  name:'weapon-mod-test-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    Object.assign(window,{weaponModTestRaid:this});\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:870}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?qa&mod-debug');
  const button=name=>page.getByRole('button',{name,exact:true});
  const stash=page.locator('[data-grid="stash"]');
  const gun=title=>stash.locator(`.cell[title="${title}"]`);
  const dialog=page.locator('.weapon-mod-dialog:not(.weapon-mod-checkout)');
  const checkout=page.locator('.weapon-mod-checkout');
  const mod=async cell=>{
    await cell.click({button:'right'});
    await page.locator('.ctx-row').getByText('改装',{exact:true}).click();
    await dialog.locator('canvas').waitFor();
  };
  const choose=label=>dialog.locator('[data-mod-choices] button').filter({hasText:label}).click();
  const saved=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('mod-debug:dead-frequency.profile')));
  const field=()=>page.evaluate(()=>window.deadFrequencyState());
  const lock=async ()=>{
    await page.waitForFunction(()=>document.pointerLockElement||!document.querySelector('.pointer-prompt')?.hidden);
    const restore=button('点击继续行动');
    if (await restore.isVisible()) await restore.click({timeout:1500}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };

  await button('仓库与整备').click();
  assert.equal(await gun('M4A1').count(),2);
  const key=await gun('M4A1').first().getAttribute('data-key');
  const configured=stash.locator(`[data-key="${key}"]`);
  const stockIcon=await configured.locator('img').getAttribute('src');
  const before=await saved();
  await mod(configured);
  await choose('简易反射瞄具');
  await button('取消').click();
  assert.deepEqual(await saved(),before);
  await mod(configured);
  await choose('简易反射瞄具');
  await button('枪口').click();
  await choose('简易制退器');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/15\.0 mrad\s*→ 13\.0 mrad/);
  await button('弹匣').click();
  await choose('扩容弹匣');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/24 发\s*→ 30 发/);
  await button('枪托').click();
  await choose('通用稳固枪托');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/100\s*→ 92/);
  await mkdir('test-output',{recursive:true});
  await dialog.screenshot({path:'test-output/weapon-stock-m4a1.png'});
  await button('应用').click();
  const modIcon=await configured.locator('img').getAttribute('src');
  assert.match(modIcon,/^data:image\/png/);
  assert.notEqual(modIcon,stockIcon);
  const committed=await saved();
  assert.equal(Object.keys(committed.stash.find(item=>item.key===key).attachments).length,4);
  assert.equal(committed.stash.filter(item=>item.id==='ar56'&&!item.attachments).length,1);
  assert.equal(committed.credits,before.credits);

  const spare=gun('M4A1').filter({hasNot:page.locator('img[src^="data:image/png"]')});
  const spareKey=await spare.getAttribute('data-key');
  await mod(spare);
  assert.match(await dialog.locator('[data-mod-part="optic_test_02"]').innerText(),/已拥有/);
  await page.evaluate(async()=>{
    const {vendors}=await import('/src/data.ts');
    const offers=vendors.find(vendor=>vendor.id==='edgar').offers;
    const index=offers.findIndex(([id])=>id==='optic_test_01');
    window.restoreWeaponOffer=()=>offers.splice(index,0,['optic_test_01',1]);
    offers.splice(index,1);
  });
  await choose('简易反射瞄具');
  await page.waitForFunction(()=>document.querySelector('[data-mod-apply]').disabled);
  assert.match(await dialog.locator('[data-mod-status]').innerText(),/仅可预览/);
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/1\.20×/);
  await page.evaluate(()=>window.restoreWeaponOffer());
  await button('枪口').click();
  await choose('简易制退器');
  await button('弹匣').click();
  await choose('轻量化弹匣');
  await button('应用').click();
  await checkout.waitFor();
  assert.match(await checkout.locator('[data-checkout-total]').innerText(),/1,900 CR/);
  assert.equal(await checkout.locator('li').count(),2);
  assert.deepEqual(await saved(),committed);
  await button('返回改装').click();
  assert.deepEqual(await saved(),committed);
  await button('应用').click();
  await button('确认结算并安装').click();
  const bought=await saved();
  assert.equal(bought.credits,committed.credits-1900);
  assert.deepEqual(bought.merchantLoyalty.edgar,{level:1,rep:0,turnover:1900});
  assert.equal(bought.stash.find(item=>item.key===spareKey).attachments.optic.id,'optic_test_01');
  assert.equal(bought.stash.find(item=>item.key===spareKey).attachments.magazine.id,'magazine_test_02');
  assert.equal(bought.stash.some(item=>item.id==='optic_test_01'),false);

  await button('商人').click();
  await page.locator('[data-action="merchant-open"][data-id="edgar"]').click();
  await button('配件').click();
  const shop=page.locator('.merchant-shop');
  const attachmentOffers=await page.evaluate(async()=>{
    const {items,vendors}=await import('/src/data.ts');
    return vendors.find(vendor=>vendor.id==='edgar').offers.filter(([id])=>items[id].kind==='attachment').length;
  });
  assert.equal(await shop.locator('[data-action="merchant-item"]').count(),attachmentOffers);
  await shop.locator('[data-action="merchant-item"][data-id="optic_6x"]').click();
  assert.ok(await shop.getByRole('button',{name:'买入 · 62,000 CR',exact:true}).isVisible());
  await shop.locator('[data-action="merchant-item"][data-id="reargrip_palm_rest"]').click();
  assert.ok(await shop.getByRole('button',{name:'买入 · 19,800 CR',exact:true}).isVisible());
  await shop.locator('[data-action="merchant-item"][data-id="muzzle_hybrid_suppressor"]').click();
  assert.ok(await shop.getByRole('button',{name:'买入 · 49,800 CR',exact:true}).isVisible());
  await shop.locator('[data-action="merchant-item"][data-id="stock_hybrid"]').click();
  assert.ok(await shop.getByRole('button',{name:'买入 · 56,000 CR',exact:true}).isVisible());
  await shop.locator('[data-action="merchant-item"][data-id="foregrip_ergonomic"]').click();
  assert.ok(await shop.getByRole('button',{name:'买入 · 58,000 CR',exact:true}).isVisible());
  await shop.locator('[data-action="merchant-item"][data-id="foregrip_skeleton"]').click();
  assert.ok(await shop.getByRole('button',{name:'买入 · 8,400 CR',exact:true}).isVisible());
  await shop.locator('[data-action="merchant-item"][data-id="optic_test_01"]').click();
  await shop.getByRole('button',{name:'买入 · 1,000 CR',exact:true}).click();
  assert.equal((await saved()).credits,bought.credits-1000);
  assert.equal((await saved()).stash.some(item=>item.id==='optic_test_01'),true);
  const beforeSuppressor=await saved();
  await shop.locator('[data-action="merchant-item"][data-id="muzzle_short_suppressor"]').click();
  await shop.getByRole('button',{name:'买入 · 12,800 CR',exact:true}).click();
  assert.equal((await saved()).credits,beforeSuppressor.credits-12800);
  assert.equal((await saved()).stash.filter(item=>item.id==='muzzle_short_suppressor').length,
    beforeSuppressor.stash.filter(item=>item.id==='muzzle_short_suppressor').length+1);

  await page.evaluate(()=>{
    const key='mod-debug:dead-frequency.profile',profile=JSON.parse(sessionStorage.getItem(key));
    profile.stash=profile.stash.filter(({id})=>!['handguard_akm_modular','foregrip_test_02'].includes(id));
    sessionStorage.setItem(key,JSON.stringify(profile));
  });
  await page.reload();
  await button('仓库与整备').click();
  assert.equal(await configured.locator('img').getAttribute('src'),modIcon);
  await mod(gun('AKM'));
  assert.equal(await dialog.locator('[data-mod-slot="magazine"]').count(),0);
  assert.equal(await dialog.locator('[data-mod-slot="foregrip"]').count(),0);
  await button('护木').click();
  await choose('AKM 双段模块化护木');
  await button('前握把').click();
  await choose('简易垂直握把');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/100\s*→ 95/);
  await dialog.screenshot({path:'test-output/foregrip-vertical.png'});
  await choose('轻型斜角握把');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/1\.00×\s*→ 1\.05×/);
  await dialog.screenshot({path:'test-output/foregrip-angled.png'});
  await button('应用').click();
  await checkout.waitFor();
  assert.match(await checkout.locator('[data-checkout-total]').innerText(),/5,800 CR/);
  await button('确认结算并安装').click();
  await page.reload();
  await button('仓库与整备').click();
  await mod(gun('AKM'));
  await button('前握把').click();
  assert.match(await dialog.locator('[data-mod-part="foregrip_test_02"]').innerText(),/已安装/);
  await button('护木').click();
  await choose('使用原厂部件');
  assert.equal(await dialog.locator('[data-mod-slot="foregrip"]').count(),0);
  assert.match(await dialog.locator('[data-mod-status]').innerText(),/前握把也会退回仓库/);
  await button('应用').click();
  assert.ok((await saved()).stash.some(item=>item.id==='foregrip_test_02'));
  await mod(gun('AKM'));
  await choose('全息瞄具');
  await button('枪口').click();
  await choose('短型消音器');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/100\s*→ 92/);
  await choose('鸟笼型消焰器');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/18\.0 mrad\s*→ 16\.0 mrad/);
  await button('枪托').click();
  await choose('通用轻量枪托');
  assert.match(await dialog.locator('[data-mod-stats]').innerText(),/100\s*→ 112/);
  await dialog.screenshot({path:'test-output/weapon-stock-akm.png'});
  await button('应用').click();
  assert.ok(await page.evaluate(async()=>{
    const {AssetFactory}=await import('/src/assets.ts');
    const {Raycaster,Vector3}=await import('/node_modules/three/build/three.module.js');
    const assets=new AssetFactory();
    const profile=JSON.parse(sessionStorage.getItem('mod-debug:dead-frequency.profile'));
    const entry=profile.stash.find(item=>item.id==='akm');
    const root=assets.gun('akm',true,entry).root;
    const body=root.getObjectByName('weapon-body'),insert=root.getObjectByName('receiver-rear-insert');
    const closed=body && insert && [[0,.249],[.025,.267],[-.026,.280],[0,.289]].every(([x,y])=>{
      const rear=body.localToWorld(new Vector3(x,y,.4));
      return new Raycaster(rear,new Vector3(0,0,-1)).intersectObject(insert).length>0;
    });
    const valid=closed&&!root.getObjectByName('stock')&&root.getObjectByName('stock_test_02');
    assets.dispose();
    return Boolean(valid);
  }));
  await configured.click({modifiers:['Control']});
  await page.locator('[data-slot="primary"] .cell[title="M4A1"]').waitFor();
  await button('行动简报').click();
  await button('开始出击').click();
  await lock();
  await page.evaluate(()=>{window.weaponModTestRaid.enemies.units.length=0;});
  assert.equal((await field()).weaponStats.capacity,30);
  assert.equal((await field()).weaponStats.ergonomics,92);
  await page.mouse.down({button:'right'});
  await page.waitForFunction(()=>window.deadFrequencyState().cameraFov<46);
  await page.waitForFunction(()=>window.deadFrequencyState().hud.ads===1);
  const motion=await page.evaluate(async()=>{
    const {Vector3}=await import('/node_modules/three/build/three.module.js');
    const {player,combat,view}=window.weaponModTestRaid;
    const {gunplay}=combat;
    const previous=[player.speed,player.phase,player.kick,gunplay.rH,gunplay.rV,combat.near];
    try {
      player.speed=2.75;player.phase=1;player.kick=0;
      gunplay.rH=.015;gunplay.rV=.020;combat.near=.5;
      window.weaponModTestRaid.render();
      const expected=new Vector3(-Math.sin(combat.aimYaw)*Math.cos(combat.aimPitch),Math.sin(combat.aimPitch),
        -Math.cos(combat.aimYaw)*Math.cos(combat.aimPitch));
      const dot=view.mountedGun.root.getObjectByName('reflex-dot');
      const center=dot.getWorldPosition(new Vector3()).project(view.gunCamera);
      const walkSway=Math.hypot(center.x,center.y);
      const {z}=view.mount.position,{x:pitch}=view.mount.rotation;
      player.kick=.9;
      window.weaponModTestRaid.render();
      return {walkSway,slide:view.mount.position.z-z,pitch:view.mount.rotation.x-pitch,
        pullback:z-(-.77+view.mountedGun.viewDepth+.18+.5*.17),
        cameraError:view.camera.getWorldDirection(new Vector3()).distanceTo(expected),
        eyeError:Math.abs(view.camera.position.y-player.eyeY)};
    } finally {
      [player.speed,player.phase,player.kick,gunplay.rH,gunplay.rV,combat.near]=previous;
      window.weaponModTestRaid.render();
    }
  });
  assert.ok(motion.cameraError<1e-7 && motion.eyeError<1e-7,'ADS camera follows the firing direction');
  assert.ok(motion.pullback>.28 && motion.pullback<.32,'The low-power optic is closer in ADS even next to cover');
  assert.ok(motion.walkSway>.001 && motion.walkSway<.04,'The optic retains a small walking sway');
  assert.ok(Math.abs(motion.slide-.9*.18)<1e-8 && Math.abs(motion.pitch-.9*.21*.34)<1e-8,
    'The weapon follows the tuned rearward and upward motion in a live raid');
  await page.screenshot({path:'test-output/weapon-stock-ads.png'});
  await page.mouse.up({button:'right'});
  await page.mouse.click(720,430,{delay:100});
  await page.waitForFunction(()=>window.deadFrequencyState().hud.rounds===23);
  await page.keyboard.press('r',{delay:100});
  await page.waitForFunction(()=>window.deadFrequencyState().hud.rounds===30);

  await page.keyboard.press('Tab',{delay:100});
  const slot=page.locator('[data-slot="primary"] .cell[title="M4A1"]');
  await slot.click({button:'right'});
  await page.locator('.ctx-row').getByText('丢弃装备',{exact:true}).click();
  const confirm=button('确认丢弃');
  if (await confirm.isVisible()) await confirm.click();
  await slot.waitFor({state:'detached'});
  const dropped=await page.evaluate(()=>{
    const raid=window.weaponModTestRaid;
    const cache=raid.caches.find(c=>c.kind==='drop' && c.entries.some(entry=>entry.id==='ar56'));
    const sample=cache.model.getObjectByName('optic_test_01');
    const p=raid.player;
    p.pitch=Math.atan2((cache.y??0)+cache.h*.76-p.eyeY,Math.hypot(cache.x-p.x,cache.z-p.z));
    return Boolean(sample);
  });
  assert.equal(dropped,true);
  await button('返回现场').click();
  await lock();
  await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('遗落物资'));
  await page.keyboard.press('e',{delay:100});
  const pickup=page.locator('.external-column .cell[title="M4A1"]');
  await pickup.click({modifiers:['Control']});
  await slot.waitFor();
  assert.equal(await slot.locator('img').getAttribute('src'),modIcon);
  assert.match(await page.locator('[data-slot="primary"] .gear-state').innerText(),/30\/30/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('dead-frequency.profile')),null);
  assert.deepEqual(errors,[]);
  console.log('Weapon mods: shop, owned/preview-only status, checkout cancel and commit, save/reload, ADS, reload, drop and pickup passed.');
} finally {
  await browser.close();
  await server.close();
}
