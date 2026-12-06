import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'market-test-game',enforce:'pre',
  transform(code,id) {
    if (id.replaceAll('\\','/').endsWith('/src/main.ts'))
      return code.replace('const game=new Game();','const game=new Game(); window.marketTestGame=game;');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1320,height:890}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa`);
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const profile=newProfile();
    profile.stash.splice(0);
    const glasses=stack('life33');glasses.key='market-glasses';
    const mug=stack('life01');mug.key='market-mug';
    insert(profile.stash,glasses);insert(profile.stash,mug);insert(profile.stash,stack('copper'));
    Object.assign(profile.market,{index:1040,previous:1048,round:4,seed:871});
    profile.recycler.totalExp=3500;
    profile.merchantLoyalty.viktor.rep=20;
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  const button=name=>page.getByRole('button',{name,exact:true});
  const enterSell=async()=>{
    await button('商人').click();
    await page.locator('[data-action="merchant-open"][data-id="viktor"]').click();
    await button('商品出售').click();
  };
  const banner=page.locator('[data-market-banner]');
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')));
  await enterSell();
  const loyalty=page.getByRole('region',{name:'忠诚等级'});
  assert.match(await loyalty.innerText(),/升至 LL2/);
  assert.equal(await loyalty.locator('.met').count(),2);
  assert.equal(await banner.locator('strong').textContent(),'1040');
  assert.equal(await banner.locator('strong').getAttribute('data-market-tone'),'up');
  assert.match(await banner.locator('b[data-market-tone="down"]').textContent(),/−0.8%/);
  assert.match(await banner.innerText(),/高于基准 4\.0%/);
  const sell=page.locator('[data-market-sale] [data-action="sell"]');
  assert.match(await sell.innerText(),/109,200 CR/);
  if (process.env.MARKET_SCREENSHOT) {
    await mkdir('.tmp/market-index',{recursive:true});
    await page.screenshot({path:'.tmp/market-index/trader.png'});
  }
  const before=await stored();
  await sell.click();
  const after=await stored();
  assert.equal(after.credits-before.credits,109200);
  assert.equal(after.stats.earnings-before.stats.earnings,109200);
  assert.deepEqual(after.merchantLoyalty.viktor,{level:2,rep:20,turnover:109200});
  assert.match(await loyalty.innerText(),/升至 LL3/);

  await button('仓库与整备').click();
  const mug=page.locator('.cell[data-key="market-mug"]');
  const row=regex=>page.locator('.ctx-row').filter({hasText:regex});
  await mug.click({button:'right'});
  await row(/^查看详情$/).click();
  const detail=page.locator('dialog [data-market-item="market-mug"]');
  await detail.waitFor();
  assert.match(await detail.innerText(),/936 CR \(\+4\.0%\)/);
  await page.locator('dialog [data-close]').click();
  await mug.click({button:'right'});
  await row(/^出售 · \+936 CR$/).waitFor();
  await page.evaluate(()=>{
    const game=window.marketTestGame,profile=game.saves.profile;
    profile.time.playTime=profile.market.nextAt+.01;
    game.updateMerchantStock(true);
  });
  await row(/^出售 · \+936 CR$/).click();
  await page.getByText('报价已更新，请确认新价格后出售',{exact:true}).waitFor();
  const updated=await stored();
  assert.equal(updated.credits,after.credits);
  assert.equal(updated.market.round,5);
  assert.ok(updated.stash.some(item=>item.key==='market-mug'));
  await mug.click({button:'right'});
  const amount=Math.floor(900*updated.market.index/1000);
  await row(new RegExp('^出售 · \\+'+amount.toLocaleString('zh-CN')+' CR$')).click();
  assert.equal((await stored()).credits,after.credits+amount);
  assert.equal((await stored()).merchantLoyalty.viktor.turnover,109200);
  await page.reload();
  await enterSell();
  assert.match(await loyalty.innerText(),/109,200/);
  assert.equal(Number(await banner.locator('strong').textContent()),updated.market.index);
  assert.equal((await stored()).market.nextAt,updated.market.nextAt);
  await button('商品购买').click();
  await page.locator('[data-action="merchant-item"][data-id="ammo_556_m856a1"]').click();
  await button('买入 · 2,700 CR').click();
  assert.deepEqual((await stored()).merchantLoyalty.viktor,{level:2,rep:20,turnover:111900});
  assert.deepEqual(errors,[]);
  console.log('Market index browser: live prices, matching payout, stale quote, and persistence passed.');
} finally {
  await browser.close();
  await server.close();
}
