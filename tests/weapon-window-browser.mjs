import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1500,height:960}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?qa&mod-debug');
  await page.getByRole('button',{name:'仓库与整备',exact:true}).click();
  const stash=page.locator('[data-grid="stash"]');
  const gun=stash.locator('.cell[title="M4A1"]').first();
  const key=await gun.getAttribute('data-key');
  const window=page.locator('.gun-window');
  const slot=name=>window.locator('[data-attachment-slot="'+name+'"]');
  const highlight=page.locator('.inventory-highlight.attachment-drop');
  const saved=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('mod-debug:dead-frequency.profile')));
  const part=name=>stash.locator('.cell[title="'+name+'"]').first();
  const drag=async (from,to,valid)=>{
    await to.scrollIntoViewIfNeeded();
    await from.scrollIntoViewIfNeeded();
    const a=await from.boundingBox(),b=await to.boundingBox();
    await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
    await page.mouse.down();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:7});
    await highlight.waitFor();
    assert.equal(await highlight.evaluate(node=>node.classList.contains('valid')),valid);
    if (valid) assert.equal(await highlight.evaluate(node=>getComputedStyle(node).borderTopColor),'rgb(154, 206, 128)');
    await page.mouse.up();
  };

  await gun.dblclick();
  await window.locator('canvas').waitFor();
  assert.ok((await window.boundingBox()).width<=450);
  assert.equal(await slot('optic').textContent().then(text=>text.includes('空槽')),true);
  assert.equal((await saved()).stash.find(entry=>entry.key===key).id,'ar56');
  await page.evaluate(async()=>{
    const {registerInventory}=await import('/src/grid-inventory.ts');
    const {stack,insert}=await import('/src/inventory.ts');
    const {installInventoryAttachment,removeInventoryAttachment}=await import('/src/weapon-mods.ts');
    const {setAmmo}=await import('/src/ballistics.ts');
    const rounds=(gun)=>gun.loadedAmmo.reduce((sum,run)=>sum+run.count,0);
    const gun=stack('ar56'),part=stack('magazine_test_02'),source=[];
    const previous=stack('magazine_test_01');
    gun.attachments={magazine:previous};
    const grid=registerInventory(source,'stash');
    grid.columns=1;grid.rows=1;
    insert(source,part);
    const incoming=source[0],before=JSON.stringify({gun,source});
    if (installInventoryAttachment(grid,incoming,gun,'magazine',true).ok || JSON.stringify({gun,source})!==before)
      throw new Error('A full source grid must leave the loaded gun and magazine intact');
    grid.rows=3;
    if (!installInventoryAttachment(grid,incoming,gun,'magazine',true).ok || rounds(gun)!==20 ||
      source.some(entry=>entry===incoming) || !source.some(entry=>entry.key===previous.key) ||
      source.filter(entry=>entry.id!==previous.id).reduce((total,entry)=>total+entry.qty,0)!==4)
      throw new Error('A smaller magazine must return excess rounds to the source grid');

    gun.attachments={magazine:previous};
    setAmmo(gun,[{id:'ammo_556_m193',count:30,provenance:'found'}]);
    const magazineGrid=registerInventory([],'storage'),ammoGrid=registerInventory([],'storage');
    magazineGrid.columns=1;magazineGrid.rows=2;
    ammoGrid.columns=ammoGrid.rows=1;
    const loaded=JSON.stringify(gun);
    if (removeInventoryAttachment(gun,'magazine',[magazineGrid]).ok || JSON.stringify(gun)!==loaded ||
      magazineGrid.items.length!==0)
      throw new Error('Removing a loaded magazine must be atomic when the returned rounds cannot fit');
    if (!removeInventoryAttachment(gun,'magazine',[magazineGrid,ammoGrid]).ok || gun.attachments ||
      rounds(gun)!==24 || magazineGrid.items[0]?.key!==previous.key ||
      ammoGrid.items[0]?.qty!==6 || !ammoGrid.items[0].found)
      throw new Error('Magazine removal must return the part and excess found rounds to available grids');
  });
  const before=await saved();
  await drag(part('简易反射瞄具'),slot('muzzle'),false);
  assert.deepEqual(await saved(),before);
  await drag(part('简易反射瞄具'),slot('optic'),true);
  assert.match(await slot('optic').innerText(),/简易反射瞄具/);
  await drag(part('全息瞄具'),window.locator('.gun-window-preview'),true);
  assert.match(await slot('optic').innerText(),/全息瞄具/);
  assert.equal((await saved()).stash.some(entry=>entry.id==='optic_test_01'),true);
  await drag(part('简易制退器'),gun,true);
  assert.match(await slot('muzzle').innerText(),/简易制退器/);
  const updated=(await saved()).stash.find(entry=>entry.key===key);
  assert.equal(updated.attachments.optic.id,'optic_test_02');
  assert.equal(updated.attachments.muzzle.id,'muzzle_test_01');

  const akm=part('AKM'),akmKey=await akm.getAttribute('data-key');
  await akm.dblclick();
  const akmWindow=window.filter({has:page.getByRole('heading',{name:'AKM',exact:true})});
  await akmWindow.locator('canvas').waitFor();
  assert.ok(await akmWindow.evaluate(node=>node.classList.contains('is-foremost')));
  await part('鸟笼型消焰器').click({modifiers:['Control']});
  assert.match(await akmWindow.locator('[data-attachment-slot="muzzle"]').innerText(),/鸟笼型消焰器/);
  const magazine=part('轻量化弹匣'),magazineKey=await magazine.getAttribute('data-key');
  await magazine.click({modifiers:['Control']});
  await page.locator('[data-carried] .cell[data-key="'+magazineKey+'"]').waitFor();
  const both=(await saved()).stash;
  assert.equal(both.find(entry=>entry.key===akmKey).attachments.muzzle.id,'muzzle_test_02');
  assert.deepEqual(both.find(entry=>entry.key===key).attachments,updated.attachments);
  await akmWindow.getByRole('button',{name:'关闭枪械详情'}).click();
  await akmWindow.waitFor({state:'hidden'});

  const start=await window.boundingBox(),header=await window.locator('header').boundingBox();
  await page.mouse.move(header.x+150,header.y+15);
  await page.mouse.down();
  await page.mouse.move(header.x+208,header.y+36,{steps:6});
  await page.mouse.up();
  const moved=await window.boundingBox();
  assert.ok(moved.x>start.x+35 && moved.y>start.y+12,'weapon details can be repositioned');
  await page.keyboard.press('Escape');
  await window.waitFor({state:'hidden'});
  await gun.click({modifiers:['Control']});
  const worn=page.locator('[data-slot="primary"] .cell[data-key="'+key+'"]');
  await worn.waitFor();
  await worn.dblclick();
  await window.locator('canvas').waitFor();
  assert.match(await slot('optic').innerText(),/全息瞄具/);
  await slot('muzzle').click();
  assert.match(await slot('muzzle').innerText(),/简易制退器/);
  await slot('muzzle').click({modifiers:['Control']});
  assert.match(await slot('muzzle').innerText(),/空槽/);
  assert.equal((await saved()).stash.some(entry=>entry.key===updated.attachments.muzzle.key),true);
  assert.equal((await saved()).kit.gear.primary.attachments.muzzle,undefined);
  await slot('muzzle').click({modifiers:['Control']});
  assert.equal((await saved()).stash.filter(entry=>entry.key===updated.attachments.muzzle.key).length,1);

  await window.getByRole('button',{name:'关闭枪械详情'}).click();
  await window.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.getByRole('button',{name:'开始出击',exact:true}).click();
  await page.waitForFunction(()=>document.pointerLockElement||!document.querySelector('.pointer-prompt')?.hidden);
  const restore=page.getByRole('button',{name:'点击继续行动',exact:true});
  if (await restore.isVisible()) await restore.click({timeout:1500}).catch(()=>{});
  await page.waitForFunction(()=>document.pointerLockElement);
  await page.keyboard.press('Tab',{delay:100});
  await worn.dblclick();
  await window.locator('canvas').waitFor();
  assert.match(await window.locator('.gun-window-hint').innerText(),/拆卸到背包/);
  await slot('optic').click({modifiers:['Control']});
  assert.match(await slot('optic').innerText(),/空槽/);
  const packed=page.locator('[data-carried="backpack"] .cell[data-key="'+updated.attachments.optic.key+'"]');
  await packed.waitFor();
  assert.equal((await saved()).stash.some(entry=>entry.key===updated.attachments.optic.key),false);
  await drag(packed,slot('optic'),true);
  assert.match(await slot('optic').innerText(),/全息瞄具/);
  await packed.waitFor({state:'detached'});
  await slot('optic').click({modifiers:['Control']});
  await packed.click({modifiers:['Control']});
  assert.match(await slot('optic').innerText(),/全息瞄具/);
  await packed.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log('Weapon windows: drag and Ctrl assembly, foremost window priority, move fallback, stash and field detachment, and magazine rollback passed.');
} finally {
  await browser?.close();
  await server.close();
}
