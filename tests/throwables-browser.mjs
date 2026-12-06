import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{
  name:'throwables-test-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('map.starts[Math.floor(Math.random()*map.starts.length)]','map.starts[0]')
        .replace('    this.render();','    Object.assign(window,{throwablesRaid:this});\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const state=()=>page.evaluate(()=>window.deadFrequencyState());
  const lock=async()=>{
    const prompt=button('点击继续行动');
    await page.waitForFunction(()=>document.pointerLockElement || !document.querySelector('.pointer-prompt')?.hidden);
    if (await prompt.isVisible()) await prompt.click({timeout:2000}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa`);
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const profile=newProfile();
    profile.kit.gear.primary=stack('ar56');
    profile.kit.gear.rig=stack('rigLight');
    profile.kit.gear.backpack=stack('packSmall');
    profile.kit.pockets.forEach(pocket=>pocket.length=0);
    insert(profile.kit.pockets[0],stack('throwable_frag'));
    insert(profile.kit.pockets[1],stack('throwable_smoke'));
    insert(profile.kit.gear.rig.contents[0],stack('throwable_fire'));
    ['throwable_frag_standard','throwable_impact','throwable_frag_heavy'].forEach((id,index)=>
      insert(profile.kit.gear.rig.contents[index+1],stack(id)));
    insert(profile.kit.bag,stack('throwable_flash'));
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  await button('行动简报').click();
  await button('开始出击').click();
  await lock();
  await page.evaluate(()=>{
    const raid=window.throwablesRaid;
    for (const unit of raid.enemies.units) {unit.gone=true;unit.model.root.visible=false;}
    window.initialRounds=raid.combat.entry.rounds;
    window.launches=[];
    const launch=raid.throwableWorld.launch.bind(raid.throwableWorld);
    raid.throwableWorld.launch=(...args)=>{window.launches.push(args.slice(0,2));launch(...args);};
  });
  await page.keyboard.press('g');
  await page.waitForFunction(()=>window.deadFrequencyState().hud.weapon==='轻型破片手雷');
  await mkdir('test-output',{recursive:true});
  const trajectory=async ()=>page.waitForFunction(()=>{
    const line=window.throwablesRaid.view.dynamic.getObjectByName('throwable-trajectory');
    return line && line.geometry.drawRange.count>2 && line.material.color.getHex()===0xffffff;
  });
  await page.mouse.down();
  await trajectory();
  await page.waitForTimeout(350);
  assert.deepEqual(await page.evaluate(()=>window.launches),[]);
  await page.screenshot({path:'test-output/throwable-held.png'});
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>window.deadFrequencyState().panel==='inventory');
  await page.mouse.up();
  assert.equal(await page.evaluate(()=>Boolean(window.throwablesRaid.view.dynamic.getObjectByName('throwable-trajectory'))),false);
  assert.equal((await state()).bag.find(item=>item.id==='throwable_frag').qty,1);
  assert.deepEqual(await page.evaluate(()=>window.launches),[]);
  await page.keyboard.press('Tab');await lock();
  await page.keyboard.press('g');
  await page.waitForFunction(()=>window.deadFrequencyState().hud.weapon==='轻型破片手雷');
  await page.keyboard.press('r');
  await page.waitForFunction(()=>window.deadFrequencyState().hud.weapon==='燃烧瓶');
  await page.keyboard.press('r');
  await page.waitForFunction(()=>window.deadFrequencyState().hud.weapon==='烟雾弹');
  for (const name of ['标准破片手雷','触发式手雷','重型破片手雷','轻型破片手雷','燃烧瓶','烟雾弹']) {
    await page.keyboard.press('r');
    await page.waitForFunction(expected=>window.deadFrequencyState().hud.weapon===expected,name);
  }
  await page.mouse.down();await trajectory();
  await page.keyboard.press('1');
  await page.waitForFunction(()=>window.deadFrequencyState().hud.weapon==='M4A1');
  await page.mouse.up();
  assert.equal((await state()).bag.find(item=>item.id==='throwable_smoke').qty,1);
  await page.keyboard.press('g');
  await page.waitForFunction(()=>window.deadFrequencyState().hud.weapon==='烟雾弹');
  await page.mouse.down({button:'right'});
  await trajectory();
  await page.waitForTimeout(350);
  assert.deepEqual(await page.evaluate(()=>window.launches),[]);
  await page.mouse.up({button:'right'});
  await page.waitForFunction(()=>window.launches.length===1&&window.deadFrequencyState().hud.weapon==='M4A1');
  assert.equal((await state()).bag.some(item=>item.id==='throwable_smoke'),false);
  assert.deepEqual(await page.evaluate(()=>window.launches),[['throwable_smoke',true]]);
  assert.equal((await state()).hud.rounds,await page.evaluate(()=>window.initialRounds));
  await page.waitForFunction(()=>window.throwablesRaid.throwableWorld.smoke.length===1);
  await page.evaluate(()=>document.exitPointerLock());
  await page.waitForFunction(()=>window.deadFrequencyState().panel==='pause');
  const age=()=>page.evaluate(()=>window.throwablesRaid.throwableWorld.smoke[0].zone.age);
  const paused=await age();await page.waitForTimeout(400);assert.equal(await age(),paused);

  const visuals=await page.evaluate(()=>{
    const raid=window.throwablesRaid, world=raid.throwableWorld;
    const {zone}=world.smoke[0], camera={...zone.position,y:zone.position.y+1.5};
    const start=zone.age;
    world.update(2-start-.01,camera);
    const detect=()=>world.blocksSight(camera.x,camera.y,camera.z,camera.x+8,camera.y,camera.z);
    const before=detect();world.update(.02,camera);
    const on=detect();world.update(.4,camera);
    const fog=world.smokeFog;
    raid.player.x=camera.x;raid.player.z=camera.z;raid.player.feet=zone.position.y;
    raid.render();
    const inside=raid.view.canvas.toDataURL();
    raid.view.aim(camera.x,camera.y,camera.z+8,0,0,71);
    world.render(raid.view.camera.quaternion);
    raid.view.draw(false);
    return {before,on,fog,inside,outside:raid.view.canvas.toDataURL()};
  });
  assert.deepEqual([visuals.before,visuals.on],[false,true]);assert.ok(visuals.fog>.99);
  for (const key of ['inside','outside'])
    await writeFile(`test-output/throwable-smoke-${key}.png`,Buffer.from(visuals[key].split(',')[1],'base64'));
  const performance=await page.evaluate(()=>{
    const raid=window.throwablesRaid,world=raid.throwableWorld;
    const camera={x:raid.player.x,y:raid.player.eyeY,z:raid.player.z};
    const p=world.smoke[0].zone.position;
    const original=world.blocksSight(camera.x,camera.y,camera.z,camera.x+20,camera.y,camera.z);
    raid.render();
    const baseCalls=raid.view.renderer.info.render.calls;
    for (let n=0;n<23;n++) world.launch('throwable_smoke',true,p.x,p.y+.12,p.z,0,-Math.PI/2+.13);
    for (let frame=0;frame<150;frame++) world.update(1/60,camera);
    const overlap=world.smoke.filter(({zone})=>zone.occlusionActive).length;
    const currentFog=world.smokeFog;
    raid.render();
    const calls=raid.view.renderer.info.render.calls;
    const before=performanceNow();
    for (let n=0;n<10000;n++) world.blocksSight(camera.x-22,camera.y,camera.z-12,camera.x+22,camera.y,camera.z-12);
    const missMs=performanceNow()-before;
    function performanceNow() {return window.performance.now();}
    return {overlap,original,currentFog,calls,addedCalls:calls-baseCalls,missMs};
  });
  assert.equal(performance.overlap,24);assert.equal(performance.original,true);assert.equal(performance.currentFog,1);
  assert.ok(performance.addedCalls>0&&performance.addedCalls<=46);
  const lifecycle=await page.evaluate(()=>{
    const raid=window.throwablesRaid,world=raid.throwableWorld;
    const camera={x:raid.player.x,y:raid.player.eyeY,z:raid.player.z};
    world.update(27.99-world.smoke[0].zone.age,camera);
    const at27=world.smoke[0].zone.occlusionActive;
    world.update(.02,camera);
    const at28=world.smoke[0].zone.occlusionActive;
    world.update(4.6,camera);
    return {at27,at28,count:world.smoke.length,fog:world.smokeFog};
  });
  assert.deepEqual(lifecycle,{at27:true,at28:false,count:0,fog:0});
  // Abandon through the normal menu while an effect is still active.
  await page.evaluate(()=>{
    const raid=window.throwablesRaid,p=raid.player;
    raid.throwableWorld.launch('throwable_smoke',true,p.x,p.feet+.12,p.z,0,-Math.PI/2+.13);
  });
  await button('放弃行动').click();await button('确认弃离').click();
  await page.waitForFunction(()=>window.deadFrequencyState().state==='result');
  assert.equal(await page.evaluate(()=>window.throwablesRaid.throwableWorld.entities.length),0);
  assert.deepEqual(errors,[]);
  console.log('Throwables browser checks passed',performance);
} finally {
  await browser.close();await server.close();
}
