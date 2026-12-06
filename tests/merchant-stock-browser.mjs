import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null}});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  await page.addInitScript(()=>{
    const now=performance.now.bind(performance);
    let offset=0;
    performance.now=()=>now()+offset;
    window.advancePlayTime=seconds=>{offset+=seconds*1000;};
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value) {
      if (window.rejectProfileWrite && key==='dead-frequency.profile') throw new Error('test write failure');
      write.call(this,key,value);
    };
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa`);
  await page.evaluate(async ()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    localStorage.setItem(SAVE_KEY,JSON.stringify({...newProfile(),credits:200_000}));
  });
  await page.reload();

  const action=(name,id)=>page.locator(`button[data-action="${name}"]${id?`[data-id="${id}"]`:''}`);
  const open=async id=>{await action('tab','trade').click();await action('merchant-open',id).click();};
  const switchTo=async id=>{await action('merchant-back').click();await action('merchant-open',id).click();};
  const details=page.locator('[data-merchant-limit]');
  const select=async (id,available)=>{await action('merchant-item',id).click();assert.equal(await details.textContent(),available);};
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')));
  const advanceToRefill=vendor=>page.evaluate(vendor=>{
    const stock=JSON.parse(localStorage.getItem('dead-frequency.profile')).merchantStock[vendor];
    const now=window.deadFrequencyState().time.playTime;
    window.advancePlayTime(stock.nextRestockAt-now+1);
  },vendor);

  await open('lin');
  await select('medkit_blue','1 / 1 件');
  assert.match(await action('merchant-item','medkit_blue').getAttribute('title'),/8,500 CR · 剩余 1 件/);
  assert.ok(await page.locator('[data-merchant-countdown]').isVisible());
  await action('buy').click();
  assert.equal((await saved()).credits,191_500);
  assert.equal(await details.textContent(),'0 / 1 件');
  await switchTo('mara');
  await select('medkit_blue','3 / 3 件');
  assert.match(await action('buy').innerText(),/10,200 CR/);
  await action('buy').click();
  assert.equal((await saved()).credits,181_300);
  assert.equal(await details.textContent(),'2 / 3 件');
  await select('armor_heavy_assault','1 / 1 件');
  await action('buy').click();
  assert.equal(await details.textContent(),'0 / 1 件');
  await select('plate','1 / 1 件');
  await switchTo('edgar');
  await select('ammo_556_m856a1','60 / 60 发');
  assert.match(await action('buy').innerText(),/2,250 CR/);
  for (let i=0;i<6;i++) await action('buy').click();
  assert.equal(await details.textContent(),'0 / 60 发');
  assert.equal(await page.getByRole('button',{name:'等待补货'}).isDisabled(),true);
  assert.equal(await action('merchant-item','ammo_556_m856a1').locator('i').textContent(),'待补货');
  await switchTo('viktor');
  await select('ammo_556_m856a1','120 / 120 发');
  assert.match(await action('buy').innerText(),/2,700 CR/);
  const beforePremium=(await saved()).credits;
  await action('buy').click();
  assert.equal((await saved()).credits,beforePremium-2700);
  assert.equal(await details.textContent(),'110 / 120 发');
  await switchTo('edgar');
  await select('ammo_556_m856a1','0 / 60 发');
  await select('ammo_556_m855a1','30 / 30 发');
  await action('buy').click();
  assert.equal(await details.textContent(),'20 / 30 发');

  const beforeFailure=await saved();
  await page.evaluate(()=>{window.rejectProfileWrite=true;});
  await action('buy').click();
  await page.evaluate(()=>{window.rejectProfileWrite=false;});
  await select('ammo_556_m855a1','20 / 30 发');
  const afterFailure=await saved();
  assert.deepEqual(afterFailure.merchantStock,beforeFailure.merchantStock);
  assert.equal(afterFailure.credits,beforeFailure.credits);
  assert.deepEqual(afterFailure.stash,beforeFailure.stash);

  await page.reload();
  await open('edgar');
  await select('ammo_556_m856a1','0 / 60 发');
  await advanceToRefill('edgar');
  await page.waitForFunction(()=>document.querySelector('[data-merchant-limit]')?.textContent==='60 / 60 发');
  assert.equal(await action('buy').isEnabled(),true);
  await select('ammo_556_m855a1','30 / 30 发');
  await action('buy').click();
  await action('tab','brief').click();
  await action('deploy').click();
  await page.waitForFunction(()=>window.deadFrequencyState().state==='raid' && !window.deadFrequencyState().time.paused);
  await advanceToRefill('edgar');
  await page.waitForFunction(()=>{
    const profile=JSON.parse(localStorage.getItem('dead-frequency.profile'));
    return profile.active && profile.merchantStock.edgar.remaining.ammo_556_m855a1===30;
  });
  console.log('Merchant stock: shop-specific pricing and limits, persisted sales, write rollback, live and raid restock passed.');
} finally {
  await browser.close();
  await server.close();
}
