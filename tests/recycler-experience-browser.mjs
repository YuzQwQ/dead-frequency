import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'recycler-test-raid',enforce:'pre',transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    window.recyclerTestRaid=this;\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1320,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa`);
  const button=name=>page.getByRole('button',{name,exact:true});
  const progress=page.locator('.station-header [data-recycler-exp]');
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')));
  await progress.waitFor();
  assert.match(await progress.innerText(),/Lv\.1/);
  if (process.env.RECYCLER_SCREENSHOT) {
    await mkdir('.tmp/recycler-experience',{recursive:true});
    await page.screenshot({path:'.tmp/recycler-experience/hideout.png'});
  }
  await button('行动简报').click();
  await page.locator('[data-action="deploy"]').click();
  await page.waitForFunction(()=>window.recyclerTestRaid?.running&&
    JSON.parse(localStorage.getItem('dead-frequency.profile')).active);
  assert.equal((await saved()).recycler.totalExp,150);
  await page.evaluate(()=>{
    const raid=window.recyclerTestRaid;
    raid.enemies.update=()=>{};
    const [playerTarget,aiTarget]=raid.enemies.units.filter(unit=>unit.kind==='scav'&&!unit.legend&&unit.hp>0);
    raid.enemies.damage(aiTarget,999,playerTarget,'body',true);
    raid.enemies.damage(playerTarget,999,raid.player,'body',true);
    raid.enemies.damage(playerTarget,999,raid.player,'body',true);
    const cache=raid.caches.find(item=>item.kind==='tool'&&!item.searched);
    raid.open(cache);
    raid.open(cache);
    raid.activeExit=raid.availableExits[0];
    raid.finish('escaped');
    raid.finish('escaped');
  });
  const settlement=page.getByRole('region',{name:'回收员经验'});
  await settlement.waitFor();
  assert.equal(await settlement.locator('[data-experience-gained]').textContent(),'+777 EXP');
  assert.match(await settlement.innerText(),/首次探索 \+380/);
  assert.match(await settlement.innerText(),/Lv\.1 → Lv\.3/);
  const completed=await saved();
  assert.equal(completed.recycler.totalExp,777);
  assert.equal(completed.stats.kills,1);
  assert.deepEqual(completed.recycler.discoveries,['visit:sector07','escape:sector07']);
  if (process.env.RECYCLER_SCREENSHOT)
    await page.screenshot({path:'.tmp/recycler-experience/result.png'});
  await button('返回藏身处').click();
  assert.match(await progress.innerText(),/Lv\.3/);
  await page.reload();
  await progress.waitFor();
  assert.equal(await progress.getAttribute('data-recycler-exp'),'777');
  await button('行动简报').click();
  await button('进入靶场').click();
  await page.waitForFunction(()=>window.recyclerTestRaid?.running&&window.recyclerTestRaid.map.id==='range');
  await page.evaluate(()=>window.recyclerTestRaid.finish('escaped'));
  await progress.waitFor();
  assert.equal(await settlement.count(),0);
  assert.equal((await saved()).recycler.totalExp,777);
  assert.deepEqual(errors,[]);
  console.log('Recycler EXP browser: actual raid attribution, opening deduplication, settlement, save and range passed.');
} finally {
  await browser.close();
  await server.close();
}
