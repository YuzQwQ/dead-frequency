import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'coastal-browser-fixture',enforce:'pre',
  transform(source,id) {
    const path=id.replaceAll('\\','/');
    if (path.endsWith('/src/raid.ts')) return source.replace('    this.render();',
      '    if (map.id===\'coastal_highway\') Object.assign(window,{testCoastalRaid:this});\n    this.render();');
    if (path.endsWith('/src/main.ts')) return source.replace('const game=new Game();',
      'const game=new Game(); Object.assign(window,{coastalTestGame:game});');
  },
}]});
await vite.listen();
const browser=await chromium.launch({args:process.env.DF_COASTAL_GPU==='1' ? ['--enable-gpu'] :
  ['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const out=process.env.DF_COASTAL_SCREENSHOTS??'art/previews';
await mkdir(out,{recursive:true});

try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[],metrics=[],released=[];
  page.on('pageerror',error=>errors.push(error.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const state=()=>page.evaluate(()=>window.deadFrequencyState());
  let graphics;
  const press=key=>page.keyboard.press(key,{delay:90});
  const lock=async()=>{
    const resume=page.locator('button[data-action="restore-pointer"]');
    await page.waitForFunction(()=>document.pointerLockElement || !document.querySelector('.pointer-prompt')?.hidden);
    if (await resume.isVisible()) await resume.click({timeout:1600}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };
  const screenshot=name=>page.screenshot({path:out+'/coastal-'+name+'.png',timeout:25000});
  const place=(x,z,yaw=0,pitch=0,feet=0)=>page.evaluate(({x,z,yaw,pitch,feet})=>{
    const raid=window.testCoastalRaid;
    if (raid.collision.blocked(x,z,.30,feet)) throw Error(`Blocked fixture: ${x},${z},${feet}`);
    Object.assign(raid.player,{x,z,yaw,pitch,feet});
  },{x,z,yaw,pitch,feet});
  const planPlace=(x,z,...pose)=>place(x-300,z-100,...pose);
  const walkUntil=async predicate=>{
    await page.keyboard.down('w');
    try {await page.waitForFunction(predicate);}
    finally {await page.keyboard.up('w');}
  };
  const measure=async name=>metrics.push(await page.evaluate(async name=>{
    const samples=[];
    let then=performance.now();
    for (let i=0;i<22;i++) await new Promise(resolve=>requestAnimationFrame(now=>{
      if (i>1) samples.push(now-then);
      then=now;resolve();
    }));
    samples.sort((a,b)=>a-b);
    return {name,...window.deadFrequencyState().rendering,p50:samples[Math.floor(samples.length*.5)],
      p95:samples[Math.ceil(samples.length*.95)-1]};
  },name));

  await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/?qa');
  await button('行动简报').click();
  await button('临海公路街区').click();
  await page.waitForFunction(()=>document.querySelector('canvas[data-map="compact"]')?.getContext('2d').getImageData(0,0,1,1).data[3]>0);
  const map=await page.locator('canvas[data-map="compact"]').evaluate(canvas=>{
    if (canvas.width/canvas.height!==3) throw Error('Coastal navigation must be 3:1');
    return canvas.toDataURL().split(',')[1];
  });
  await writeFile(out+'/coastal-map.png',Buffer.from(map,'base64'));

  const exitFor=['EX02','EX03','EX02','EX01','EX04','EX01'];
  const weather=['clear','overcast','fog'];
  for (let index=0;index<6;index++) {
    const startId='S0'+(index+1);
    await page.evaluate(async ({startId,weather})=>{
      const {coastalStarts}=await import('/src/coastal-layout.ts');
      const {newWeather,fillWeather}=await import('/src/coastal-weather.ts');
      window.coastalTestStarts??=[...coastalStarts];
      coastalStarts.splice(0,coastalStarts.length,window.coastalTestStarts.find(entry=>entry.id===startId));
      const profile=window.coastalTestGame.saves.profile;
      const timeline=newWeather(profile.time.worldTime,37);
      timeline.segments[0].type=weather;
      fillWeather(timeline,profile.time.worldTime);
      profile.weather=timeline;
      window.testCoastalRaid=undefined;
    },{startId,weather:weather[index%3]});
    await button('开始出击').click();
    await lock();
    await page.waitForFunction(()=>Boolean(window.testCoastalRaid));
    const started=await state();
    assert.equal(started.map,'coastal_highway');
    assert.equal(started.coastalWeather,weather[index%3]);
    assert.equal(started.hud.hp,100);
    assert.ok(started.hud.time>1770);
    assert.equal(started.caches.filter(site=>site.kind!=='drop').length,50);
    assert.equal(started.enemies.length,20);
    assert.deepEqual(started.availableExits,index<3 ? ['EX02','EX03']:['EX01','EX04']);
    const weatherEffects=await page.evaluate(()=>{
      const {view,enemies}=window.testCoastalRaid;
      return {fog:view.world.fog.far,vision:enemies.sightScale};
    });
    assert.deepEqual(weatherEffects,{fog:[890,660,181][index%3],vision:index%3===2?.65:1});
    graphics??=await page.evaluate(()=>{
      const gl=window.testCoastalRaid.view.renderer.getContext();
      const debug=gl.getExtension('WEBGL_debug_renderer_info');
      return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    if (index===0) await page.waitForFunction(initial=>window.deadFrequencyState().enemies.some((unit,i)=>
      Math.hypot(unit.x-initial[i].x,unit.z-initial[i].z)>.35),started.enemies);
    // Freeze patrols for reproducible camera paths, keeping the normal proximity visibility and cleanup.
    await page.evaluate(()=>{
      const {enemies}=window.testCoastalRaid;
      enemies.update=(_dt,_time,player)=>{
        for(const unit of enemies.units)
          unit.model.root.visible=Math.hypot(unit.x-player.x,unit.z-player.z)<112;
      };
    });

    if (index===0) {
      await planPlace(75,97,-Math.PI/2,-.015);
      await measure('主公路');
      await planPlace(19,86,-.60,.02);
      await screenshot('service');
      await planPlace(180,74,0);
      await walkUntil(()=>window.deadFrequencyState().player.z < -28);
      await screenshot('residential');
      await measure('住宅小巷');
      await planPlace(315,166,1.25,-.025);
      await screenshot('commercial');
      await planPlace(395,70,0,-.025);
      await screenshot('public');
      await planPlace(551,117,0,-.025);
      await screenshot('logistics');
      const stair=await page.evaluate(async()=>{
        const {coastalBuildings}=await import('/src/coastal-layout.ts');
        const {flightFor}=await import('/src/sector-interiors.ts');
        const hotel=coastalBuildings.find(entry=>entry.id==='hotel');
        return flightFor(hotel,0);
      });
      await place(stair.x,stair.low-stair.direction,stair.direction<0?0:Math.PI);
      await screenshot('hotel-stairs');
      await walkUntil(()=>window.deadFrequencyState().player.y>=3.23);
      await measure('多层室内');
      const upper=await page.evaluate(()=>{
        const raid=window.testCoastalRaid;
        const cache=raid.caches.find(c=>c.name==='高资客房保险箱');
        for(const [dx,dz] of [[0,1.55],[0,-1.55],[1.55,0],[-1.55,0],[1,1],[-1,1],[1,-1],[-1,-1]]) {
          const x=cache.x+dx,z=cache.z+dz;
          if (raid.collision.blocked(x,z,.32,cache.y) || Math.abs(raid.collision.floor(x,z,.31,cache.y)-cache.y)>.01) continue;
          const yaw=Math.atan2(dx,dz),pitch=Math.atan2(Math.max(.23,cache.h*.76)-raid.player.eye,Math.hypot(dx,dz));
          Object.assign(raid.player,{x,z,yaw,pitch,feet:cache.y});
          raid.findTarget();
          if (raid.target===cache) return {name:cache.name,x,z,y:cache.y,yaw,pitch};
        }
        throw Error('No accessible upper-floor loot fixture');
      });
      await place(upper.x,upper.z,upper.yaw,upper.pitch,upper.y);
      await page.waitForFunction(name=>window.deadFrequencyState().hud.prompt.includes(name),upper.name);
      await press('e');
      const cacheItem=page.locator('[data-inventory-scroll="loot"] .inventory-item .cell[data-key]').first();
      await cacheItem.waitFor();
      await screenshot('hotel-loot');
      await cacheItem.click({modifiers:['Control']});
      await page.waitForFunction(()=>window.deadFrequencyState().bag.some(entry=>entry.found));
      await press('e');
      await lock();
      const locked=await page.evaluate(async()=>(await import('/src/coastal-layout.ts')).coastalExits.find(exit=>exit.id==='EX01'));
      await place(locked.x,locked.z);
      await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('未开放'));
      await press('e');
      assert.equal(await page.evaluate(()=>window.testCoastalRaid.activeExit),undefined);
    }
    if (index===1) {
      // Sample a clear warehouse sightline even if a rack layout has shifted.
      const site=await page.evaluate(async()=>{
        const {coastalBuildings}=await import('/src/coastal-layout.ts');
        const warehouse=coastalBuildings.find(entry=>entry.id==='freight');
        for(const dz of [0,3,-3,6,-6]) for(const dx of [0,3,-3,6,-6])
          if(!window.testCoastalRaid.collision.blocked(warehouse.x+dx,warehouse.z+dz,.32)) return {x:warehouse.x+dx,z:warehouse.z+dz};
        throw Error('No clear point in warehouse');
      });
      await place(site.x,site.z,0,-.025);
      await screenshot('warehouse');
      await measure('货运仓库');
      await press('m');
      await page.locator('canvas[data-map="detail"]').waitFor();
      await screenshot('in-raid-map');
      await press('Tab');
      await lock();
    }
    if (index===2) {
      const target=await page.evaluate(()=>{
        const {enemies,collision}=window.testCoastalRaid;
        for(const [i,unit] of enemies.units.entries()) {
          if(unit.kind!=='scav') continue;
          for(const [dx,dz] of [[0,3],[3,0],[-3,0],[0,-3]]) {
            const x=unit.x+dx,z=unit.z+dz;
            if(!collision.blocked(x,z,.35) && collision.visible(x,1.64,z,unit.x,1.25,unit.z))
              return {i,x,z,yaw:Math.atan2(dx,dz),pitch:Math.atan2(1.25-1.64,3),hp:unit.hp};
          }
        }
        throw Error('No clear shooting fixture');
      });
      await place(target.x,target.z,target.yaw,target.pitch);
      await page.mouse.down();
      try {await page.waitForFunction(({i,hp})=>window.deadFrequencyState().enemies[i].hp<hp,target,{timeout:4000});}
      finally { await page.mouse.up(); }
    }
    if (index<2) {
      const transfer=await page.evaluate(async index=>(await import('/src/coastal-layout.ts')).coastalTransfers[index],index);
      await place(transfer.x,transfer.z+1.8,0,Math.atan2(1.3-1.64,1.8));
      await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('路线暂未开放'));
      await press('e');
      assert.equal((await state()).state,'raid');
      await page.getByText(/路线暂未开放/).first().waitFor();
    }

    const exit=await page.evaluate(async id=>(await import('/src/coastal-layout.ts')).coastalExits.find(exit=>exit.id===id),exitFor[index]);
    await place(exit.x,exit.z);
    await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('请求撤离'));
    await press('e');
    await page.locator('.result-dialog.success').waitFor();
    assert.ok((await page.locator('.result-dialog').innerText()).includes(exit.name));
    released.push(await page.evaluate(()=>{
      const {view}=window.testCoastalRaid;
      return {geometries:view.renderer.info.memory.geometries,textures:view.renderer.info.memory.textures,
        dynamic:view.dynamic.children.length,coast:Boolean(view.coastal || view.coastalSky || view.world.getObjectByName('coastal-highway'))};
    }));
    await page.locator('button[data-action="hideout"]').click();
    if (index+1<exitFor.length) await button('行动简报').click();
  }
  await writeFile(out+'/coastal-test-metrics.json',JSON.stringify({graphics,metrics,released},null,2));
  assert.ok(released.every(row=>!row.coast));
  assert.ok(released.every(row=>row.dynamic===released[0].dynamic),JSON.stringify(released));
  assert.ok(released.at(-1).textures<=released[0].textures+2,JSON.stringify(released));
  assert.deepEqual(errors,[]);
  console.log('Coastal: six starts, four extractions, two reserved links, navigation, walking, stairs and loot passed.',metrics);
} finally {
  await browser.close();await vite.close();
}
