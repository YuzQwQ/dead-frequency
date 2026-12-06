import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({cacheDir:'node_modules/.cache/hand-tuning-vite',server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'hand-tuning-test-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    Object.assign(window,{handTuningRaid:this});\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:860}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/?qa';
  const button=name=>page.getByRole('button',{name,exact:true});
  const panel=page.getByRole('complementary',{name:'持枪手部调试'});
  const slider=name=>panel.getByRole('slider',{name,exact:true});
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.ar56-hand.v1')));
  const locked=async()=>{
    await page.waitForFunction(()=>document.pointerLockElement||document.querySelector('.pointer-prompt:not([hidden])'));
    if (await button('点击继续行动').isVisible()) await button('点击继续行动').click({timeout:1500}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement&&window.deadFrequencyState?.().combat==='ar56');
  };
  async function open() {
    await page.keyboard.press('F9');
    await panel.waitFor();
    await page.waitForFunction(()=>!document.pointerLockElement);
  }
  await page.goto(url);
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {stack}=await import('/src/inventory.ts');
    const profile=newProfile();
    profile.kit.gear.primary=stack('ar56');
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
    localStorage.setItem('dead-frequency.ar56-hand.v1',JSON.stringify({
      version:1,poses:{foregrip_canted:{palmYaw:4,wristLimit:21}},
    }));
  });
  await page.reload();
  await button('行动简报').click();
  await button('丰裕超市').click();
  await button('进入靶场').click();
  await locked();
  const wrist=()=>page.evaluate(()=>{
    const {view}=window.handTuningRaid;
    return (view.mountedGun??view.gunModels.get('ar56')).root.getObjectByName('support-wrist-pivot').rotation.toArray();
  });
  const original=await wrist();
  await open();
  assert.match(await panel.innerText(),/原厂护木/);
  assert.equal(await slider('手腕弯曲上限').inputValue(),'25');
  await slider('手掌俯仰').fill('12');
  const sleeve=()=>page.evaluate(()=>{
    const {view}=window.handTuningRaid;
    const geometry=(view.mountedGun??view.gunModels.get('ar56')).root.getObjectByName('support-sleeve').geometry;
    return Array.from(geometry.getAttribute('position').array);
  });
  await page.waitForFunction(()=>window.handTuningRaid.view.tunedHand?.settings.palmPitch===12);
  const sleeveBefore=await sleeve();
  await slider('前臂外展').fill('18');
  await page.waitForFunction(()=>window.handTuningRaid.view.tunedHand?.settings.armOut===18);
  assert.notDeepEqual(await sleeve(),sleeveBefore);
  await slider('手腕弯曲上限').fill('14');
  await page.waitForFunction(()=>window.handTuningRaid.view.tunedHand?.settings.wristLimit===14);
  assert.notDeepEqual(await wrist(),original);
  const handPose=()=>page.evaluate(()=>{
    const {view}=window.handTuningRaid;
    const root=(view.mountedGun??view.gunModels.get('ar56')).root;
    const node=root.getObjectByName('support-wrist-pivot');
    return {at:node.position.toArray(),rotation:node.rotation.toArray(),
      finger:root.getObjectByName('support-index-tip-pivot').rotation.toArray()};
  });
  const centered=await handPose(),centeredSleeve=await sleeve();
  await slider('左右位移').fill('2.4');
  await slider('上下位移').fill('-1.6');
  await slider('前后位移').fill('3.1');
  await page.waitForFunction(()=>window.handTuningRaid.view.tunedHand?.settings.forwardCm===3.1);
  const shifted=await handPose();
  assert.deepEqual(shifted.at.map((coordinate,index)=>Math.round((coordinate-centered.at[index])*1000)),[24,-16,-31]);
  assert.deepEqual(shifted.rotation,centered.rotation);
  assert.deepEqual(shifted.finger,centered.finger);
  assert.notDeepEqual(await sleeve(),centeredSleeve);
  await panel.getByRole('checkbox',{name:'机瞄预览'}).check();
  assert.equal(await page.locator('[data-hud="cross"]').isVisible(),false);
  await panel.getByRole('checkbox',{name:'机瞄预览'}).uncheck();
  await button('保存本地').click();
  const factory=(await saved()).poses.factory;
  assert.deepEqual(factory,{rightCm:2.4,upCm:-1.6,forwardCm:3.1,
    palmPitch:12,palmYaw:0,palmRoll:0,armPitch:0,armOut:18,wristLimit:14});
  const exporting=page.waitForEvent('download');
  await button('导出 JSON').click();
  const download=await exporting;
  assert.equal(download.suggestedFilename(),'dead-frequency-ar56-hand.json');
  assert.deepEqual(JSON.parse(await readFile(await download.path(),'utf8')),await saved());
  if (process.argv[2]) await page.screenshot({path:process.argv[2]});
  await panel.getByRole('button',{name:'返回现场'}).click();
  await locked();
  await page.evaluate(async()=>{
    const {stack}=await import('/src/inventory.ts');
    window.handTuningRaid.combat.entry.attachments={
      handguard:stack('handguard_ar56_modular'),foregrip:stack('foregrip_canted'),
    };
  });
  await page.waitForFunction(()=>window.handTuningRaid.view.ar56HandPose?.variant==='foregrip_canted');
  await open();
  assert.match(await panel.innerText(),/斜向垂直握把/);
  assert.equal(await slider('手掌俯仰').inputValue(),'0');
  assert.equal(await slider('手掌侧偏').inputValue(),'4');
  assert.equal(await slider('手腕弯曲上限').inputValue(),'21');
  assert.equal(await slider('左右位移').inputValue(),'0');
  await slider('手掌翻转').fill('-7');
  await button('保存本地').click();
  assert.deepEqual((await saved()).poses.factory,factory);
  assert.equal((await saved()).poses.foregrip_canted.palmRoll,-7);

  await page.reload();
  await button('行动简报').click();
  await button('开始出击').click();
  await locked();
  await open();
  assert.equal(await slider('手掌俯仰').inputValue(),'12');
  assert.deepEqual(await Promise.all(['左右位移','上下位移','前后位移'].map(name=>slider(name).inputValue())),['2.4','-1.6','3.1']);
  await button('恢复默认').click();
  await page.waitForFunction(()=>!window.handTuningRaid.view.tunedHand);
  assert.equal(await slider('前后位移').inputValue(),'0');
  await button('保存本地').click();
  assert.equal((await saved()).poses.factory,undefined);
  assert.equal((await saved()).poses.foregrip_canted.palmRoll,-7);
  assert.deepEqual(errors,[]);
  console.log('Hand tuning: live mesh, ADS preview, per-grip saves, export, reload and reset passed.');
} finally {
  await browser.close();
  await server.close();
}
