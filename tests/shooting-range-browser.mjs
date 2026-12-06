import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'range-test-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    Object.assign(window,{rangeTestRaid:this});\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:870}});
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/?qa';
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const locked=async()=>{
    await page.waitForFunction(()=>document.pointerLockElement || !document.querySelector('.pointer-prompt')?.hidden);
    if (await button('点击继续行动').isVisible()) await button('点击继续行动').click({timeout:1500}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };
  await page.goto(url);
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {stack}=await import('/src/inventory.ts');
    const profile=newProfile();
    profile.kit.gear.primary=stack('mp5');
    profile.kit.gear.primary.attachments={optic:stack('optic_test_02')};
    profile.kit.gear.primary.rounds=0;
    profile.kit.gear.primary.loadedAmmo=[];
    profile.kit.gear.primary2=stack('sks');
    profile.kit.gear.primary2.rounds=0;
    profile.kit.gear.primary2.loadedAmmo=[];
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  await button('行动简报').waitFor();
  const saved=()=>page.evaluate(()=>{
    const {time,...profile}=JSON.parse(localStorage.getItem('dead-frequency.profile'));
    return profile;
  });
  const before=await saved();
  await button('行动简报').click();
  await button('丰裕超市').click();
  await button('进入靶场').click();
  await locked();
  assert.equal((await page.locator('[data-hud="reserve"]').innerText()).trim(),'/ ∞');
  assert.equal(await page.locator('[data-hud="clock"]').innerText(),'不限时');
  assert.equal(await page.evaluate(()=>window.deadFrequencyState().combat),'mp5');
  await page.keyboard.press('q');
  await page.waitForFunction(()=>window.deadFrequencyState().combat==='sks');
  assert.equal(await page.evaluate(()=>window.deadFrequencyState().hud.rounds),10);
  await page.mouse.move(720,435);
  await page.mouse.wheel(0,120);
  await page.waitForFunction(()=>window.deadFrequencyState().combat==='k9');
  await page.mouse.wheel(0,-120);
  await page.waitForFunction(()=>window.deadFrequencyState().combat==='sks');
  await page.keyboard.press('1');
  await page.waitForFunction(()=>window.deadFrequencyState().combat==='mp5');
  await page.waitForFunction(()=>window.rangeTestRaid.combat.equipProgress===1);
  await mkdir('test-output',{recursive:true});
  await page.screenshot({path:'test-output/shooting-range.png'});
  const distances=await page.evaluate(async()=>{
    const {targetPositions}=await import('/src/shooting-range.ts');
    window.rangeTestRaid.advanceClock(6000);
    return targetPositions.map(({x,z})=>Math.hypot(x,z));
  });
  distances.forEach((distance,i)=>assert.ok(Math.abs(distance-[10,20,50][i])<1e-8));

  await page.evaluate(async()=>{
    const {Vector3}=await import('/node_modules/three/build/three.module.js');
    const raid=window.rangeTestRaid,view=raid.view,trace=view.tracer.bind(view);
    window.rangeTraceSamples=[];
    view.tracer=(...points)=>{
      const muzzle=view.mountedGun.flash.getWorldPosition(new Vector3()).project(view.gunCamera);
      const origin=new Vector3(...points.slice(0,3)).project(view.camera);
      window.rangeTraceSamples.push({
        error:Math.hypot(muzzle.x-origin.x,muzzle.y-origin.y),
        ads:raid.player.ads,device:Boolean(view.mountedGun.root.getObjectByName('muzzle_short_suppressor')),
      });
      trace(...points);
    };
  });
  await page.mouse.click(720,435);
  await page.waitForFunction(()=>window.rangeTraceSamples.some(sample=>sample.ads===0&&!sample.device));
  await page.evaluate(()=>{
    const raid=window.rangeTestRaid;
    raid.combat.entry.attachments.muzzle={id:'muzzle_short_suppressor',key:'range-test-muzzle',qty:1};
  });
  await page.mouse.down({button:'right'});
  await page.waitForFunction(()=>window.deadFrequencyState().hud.aimSettle===1);
  for (const i of [0,1,2]) {
    await page.evaluate(async i=>{
      const {targetPositions}=await import('/src/shooting-range.ts');
      const raid=window.rangeTestRaid,player=raid.player,combat=raid.combat;
      const {x,z}=targetPositions[i];
      player.yaw=Math.atan2(player.x-x,player.z-z);
      player.pitch=Math.atan2(1.25-player.eyeY,Math.hypot(x-player.x,z-player.z));
      combat.gunplay.reset();
      combat.interval=0;
      combat.hit=0;
    },i);
    await page.mouse.down();
    await page.waitForFunction(()=>window.deadFrequencyState().hud.hit>0);
    await page.mouse.up();
  }
  const tracers=await page.evaluate(()=>window.rangeTraceSamples);
  assert.ok(tracers.some(sample=>sample.ads===1&&sample.device));
  assert.ok(tracers.every(sample=>sample.error<1e-7),'Trails start at the rendered muzzle on screen');
  await page.mouse.up({button:'right'});
  await page.keyboard.press('r',{delay:65});
  await page.waitForFunction(()=>window.deadFrequencyState().hud.rounds===30);
  await page.keyboard.down('r');
  await page.waitForFunction(()=>!document.querySelector('[data-hud="ammo-wheel"]').hidden);
  assert.match(await page.locator('[data-hud="ammo-wheel"]').innerText(),/备弹 ∞/);
  await page.keyboard.up('r');
  await page.waitForFunction(()=>document.querySelector('[data-hud="ammo-wheel"]').hidden);
  await page.keyboard.press('F7');
  const tuning=page.getByRole('complementary',{name:'开镜抖动调试'});
  await tuning.waitFor();
  assert.equal(await page.locator('[data-hud="cross"]').isVisible(),false);
  const sway=tuning.getByRole('slider',{name:'步行摆动'});
  const pitch=tuning.getByRole('slider',{name:'开火上抬'});
  const slide=tuning.getByRole('slider',{name:'开火后移'});
  const kickTravel=ads=>page.evaluate(ads=>{
    const {combat,view}=window.rangeTestRaid;
    const sample=kick=>{
      view.weapon(combat.id,ads,0,kick,0,0,false,0,{x:0,z:0},0,1,combat.entry);
      return {z:view.mount.position.z,pitch:view.mount.rotation.x};
    };
    const idle=sample(0),fired=sample(1);
    return {z:fired.z-idle.z,pitch:fired.pitch-idle.pitch};
  },ads);
  await sway.fill('0');
  const previewX=()=>page.evaluate(()=>{
    const raid=window.rangeTestRaid;
    raid.render({phase:Math.PI/2,pace:.7,kickEnvelope:0});
    return raid.view.mount.position.x;
  });
  assert.ok(Math.abs(await previewX())<1e-8);
  await sway.fill('17');
  assert.ok((await previewX())>.004);
  await pitch.fill('12');
  await slide.fill('32');
  assert.ok(Math.abs((await kickTravel(1)).z-.18*.32)<1e-8);
  await tuning.getByRole('button',{name:'模拟开火'}).click();
  assert.equal(await page.evaluate(()=>window.deadFrequencyState().hud.rounds),30);
  const exporting=page.waitForEvent('download');
  await tuning.getByRole('button',{name:'导出 JSON'}).click();
  const download=await exporting;
  assert.equal(download.suggestedFilename(),'dead-frequency-ads-motion.json');
  assert.deepEqual(JSON.parse(await readFile(await download.path(),'utf8')),
    {version:1,adsMotion:{walkSway:.17,kickPitch:.12,kickSlide:.32}});
  await page.screenshot({path:'test-output/shooting-range-ads-tuning.png'});
  await tuning.getByRole('button',{name:'恢复默认'}).click();
  assert.deepEqual(await Promise.all([sway,pitch,slide].map(control=>control.inputValue())),['24','34','100']);
  const hipKick=await kickTravel(0),adsKick=await kickTravel(1);
  assert.ok(Math.abs(hipKick.z-.18)<1e-8 && Math.abs(adsKick.z-.18)<1e-8);
  assert.ok(Math.abs(hipKick.pitch-.21)<1e-8 && Math.abs(adsKick.pitch-.21*.34)<1e-8);
  await tuning.getByRole('button',{name:'返回练习'}).click();
  await locked();
  if (await page.evaluate(()=>window.rangeTestRaid.input.capturesEscape)) await page.keyboard.press('Escape');
  else await page.evaluate(()=>document.exitPointerLock());
  await button('退出靶场').filter({visible:true}).click();
  await button('进入靶场').waitFor();
  assert.deepEqual(await saved(),before);
  assert.equal(await button('丰裕超市').getAttribute('aria-pressed'),'true');

  await button('进入靶场').click();
  await locked();
  await page.keyboard.press('x');
  await button('进入靶场').waitFor();
  assert.deepEqual(await saved(),before);
  assert.deepEqual(errors,[]);
  console.log('Shooting range: three distances, hit markers, infinite ammo, and both exits passed without changing inventory or raid stats.');
} finally {
  await browser.close();
  await server.close();
}
