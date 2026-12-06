import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const url=`http://127.0.0.1:${server.httpServer.address().port}/`;
  const heading=name=>page.getByRole('heading',{name,exact:true});
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const overview=page.getByRole('main',{name:'藏身处'});
  const image=page.locator('.hideout-room-art');
  const node=id=>overview.locator('[data-action="facility-select"][data-id="'+id+'"]');
  const panel=overview.locator('#hideout-facility-details');
  const home=()=>click('藏身处');
  const readSave=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')));
  const advance=async seconds=>{
    await page.evaluate(seconds=>{
      const key='dead-frequency.profile',profile=JSON.parse(localStorage.getItem(key));
      profile.time.playTime+=seconds;
      localStorage.setItem(key,JSON.stringify(profile));
    },seconds);
    await page.reload();
    await overview.waitFor();
  };
  await page.goto(url+'?qa');
  await overview.waitFor();
  assert.ok(await image.evaluate(element=>element.decode().then(()=>element.naturalWidth>1000)));
  assert.equal(await overview.locator('[data-action="facility-select"]').count(),7);
  assert.equal((await readSave()).facilities.stash.level,1);
  assert.equal((await readSave()).facilities.medical.level,0);
  assert.match(await overview.locator('[data-world-now]').innerText(),/^第1日 06:/);
  await node('medical').click();
  assert.match(await panel.innerText(),/休息室 Lv.1/);
  assert.equal(await panel.getByRole('button',{name:'建造',exact:true}).isDisabled(),true);
  await node('workbench').click();
  await click('枪械改装');
  await page.getByRole('dialog').getByText(/仓库暂无可改装/).waitFor();
  await click('前往仓库');
  await page.getByRole('region',{name:'仓库库存',exact:true}).waitFor();
  await home();
  await click('通信终端');
  await page.locator('[data-action="deploy"]').waitFor();
  await home();
  await click('商人');
  await heading('商人').waitFor();
  await home();
  await click('设置');
  await heading('设置').waitFor();
  await home();

  await page.evaluate(async()=>{
    const {decode,SAVE_KEY}=await import('/src/save.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const profile=decode(JSON.parse(localStorage.getItem(SAVE_KEY)));
    profile.credits=100_000;
    for (const id of ['mat_canvas','loot_adhesive_roll','copper','relay','loot_ceramic_fuse',
      'mat_medical_supplies','mat_medical_supplies','med02','ind01','life01','life06','mil02'])
      if (insert(profile.stash,stack(id))!==1) throw Error('Fixture did not fit');
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  await node('rest').click();
  await panel.getByRole('button',{name:'建造',exact:true}).click();
  await node('generator').click();
  await panel.getByRole('button',{name:'建造',exact:true}).click();
  let saved=await readSave();
  assert.equal(saved.credits,60_000);
  assert.equal(saved.facilities.rest.level,0);
  assert.ok(saved.facilities.rest.construction&&saved.facilities.generator.construction);
  await advance(301);
  assert.equal((await readSave()).facilities.rest.level,1);
  await node('medical').click();
  await panel.getByRole('button',{name:'建造',exact:true}).click();
  await node('living').click();
  await panel.getByRole('button',{name:'建造',exact:true}).click();
  await advance(301);
  await node('medical').click();
  await panel.getByText('配方',{exact:true}).click();
  await panel.getByRole('button',{name:'开始生产',exact:true}).first().click();
  await node('living').click();
  await panel.getByText('配方',{exact:true}).click();
  await panel.getByRole('button',{name:'开始生产',exact:true}).first().click();
  saved=await readSave();
  assert.ok(saved.facilities.medical.production&&saved.facilities.living.production);
  await advance(121);
  await node('medical').click();
  await panel.getByRole('button',{name:'领取产物'}).click();
  assert.ok(!(await readSave()).facilities.medical.production);
  await node('living').click();
  await panel.getByRole('button',{name:'领取产物'}).click();
  assert.equal((await readSave()).stash.filter(entry=>entry.id==='loot_bottled_water').length,2);

  await click('进入藏身处');
  const interior=page.getByRole('dialog',{name:'藏身处室内'});
  await interior.getByLabel('地图三维视口').waitFor();
  await interior.getByRole('button',{name:'步行探索'}).click();
  await page.waitForFunction(()=>document.pointerLockElement?.closest('.hideout-interior'));
  await page.keyboard.down('w');
  try {await page.waitForFunction(()=>window.deadFrequencyState().hideoutPosition?.x>=-7.62);}
  finally {await page.keyboard.up('w');}
  await page.keyboard.down('a');
  try {await page.waitForFunction(()=>window.deadFrequencyState().hideoutPosition?.z<-2.12);}
  finally {await page.keyboard.up('a');}
  await page.keyboard.press('e');
  await interior.waitFor({state:'hidden'});
  assert.match(await panel.locator('h2').textContent(),/仓库/);
  await overview.waitFor();

  for (const width of [1440,860,390,320]) {
    await page.setViewportSize({width,height:940});
    assert.equal(await overview.evaluate(room=>room.scrollWidth>room.clientWidth),false);
    assert.equal(await overview.locator('[data-action="facility-select"]:visible').count(),7);
  }
  await page.setViewportSize({width:1440,height:920});
  await node('medical').click();
  await mkdir('test-output',{recursive:true});
  await page.screenshot({path:'test-output/hideout-overview.png'});
  assert.deepEqual(errors,[]);
  console.log('Hideout routes, parallel construction, production, room preview and responsive layout passed.');
} finally {
  await browser.close();
  await server.close();
}
