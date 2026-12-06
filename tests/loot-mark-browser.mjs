import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'loot-mark-test-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    Object.assign(window,{lootMarkTestRaid:this});\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa`);
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const profile=newProfile();
    const carried=stack('relay');carried.extracted=true;
    insert(profile.kit.bag,carried);
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  const button=name=>page.getByRole('button',{name,exact:true});
  const buy=async()=>{
    await button('商人').click();
    await page.getByRole('button',{name:/林岑/}).click();
    await page.locator('.merchant-shelves [data-id="medkit"]').click();
    await button('买入 · 3,500 CR').click();
  };
  const start=async()=>{
    await button('行动简报').click();
    await button('开始出击').click();
    await page.waitForFunction(()=>document.pointerLockElement || !document.querySelector('.pointer-prompt')?.hidden);
    if (await button('点击继续行动').isVisible()) await button('点击继续行动').click({timeout:2000}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };
  const packItem=name=>page.locator(`[data-carried="backpack"] .cell[title="${name}"]`);
  const secureItem=name=>page.locator(`[data-carried="secure"] .cell[title="${name}"]`);
  const mark=async(card,source)=>assert.equal(await card.locator('.loot-mark').getAttribute('title'),source);

  await buy();
  await button('仓库与整备').click();
  assert.equal(await page.locator('[data-stash-grid] .cell[title="制式野战医疗包"] .loot-mark').count(),0);
  await mark(packItem('氧化继电器'),'成功带回');
  await start();
  await page.evaluate(async()=>{
    const {insert,stack}=await import('/src/inventory.ts');
    const {kit}=window.lootMarkTestRaid.player;
    insert(kit.bag,stack('core',1,true));
    insert(kit.secure,stack('life02',1,true));
  });
  await page.keyboard.press('Tab');
  await mark(packItem('离线谐振芯'),'本局获得');
  await mark(secureItem('旧报纸'),'本局获得');
  assert.equal(await packItem('氧化继电器').locator('.loot-mark').count(),0);
  await page.evaluate(()=>window.lootMarkTestRaid.finish('escaped'));
  await button('返回藏身处').click();
  await page.reload();
  await button('仓库与整备').click();
  await mark(packItem('离线谐振芯'),'成功带回');
  await mark(secureItem('旧报纸'),'成功带回');
  assert.equal(await packItem('氧化继电器').locator('.loot-mark').count(),0);

  await start();
  await page.evaluate(async()=>{
    const {insert,stack}=await import('/src/inventory.ts');
    insert(window.lootMarkTestRaid.player.kit.secure,stack('relay',1,true));
  });
  await page.keyboard.press('Tab');
  assert.equal(await packItem('离线谐振芯').locator('.loot-mark').count(),0);
  await mark(secureItem('氧化继电器'),'本局获得');
  await page.evaluate(()=>window.lootMarkTestRaid.finish('dead'));
  await button('返回藏身处').click();
  await button('仓库与整备').click();
  await secureItem('氧化继电器').waitFor();
  assert.equal(await page.locator('[data-carried="secure"] .loot-mark').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Loot marks: purchases, field labels, extraction, reload, redeployment, and secure recovery passed.');
} finally {
  await browser.close();
  await server.close();
}
