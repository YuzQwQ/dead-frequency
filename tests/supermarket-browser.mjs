import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { marketContainers, marketDistance, marketExits, marketFixtures, marketRoomDoors } from '../src/supermarket.ts';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0},plugins:[{
  name:'supermarket-browser-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    Object.assign(window,{marketTestRaid:this});\n    this.render();');
  },
}]});
await vite.listen();
const browser=await chromium.launch({args:process.env.DF_MARKET_GPU==='1' ? ['--enable-gpu'] :
  ['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const out=process.env.DF_MARKET_SCREENSHOTS??'art/previews';
await mkdir(out,{recursive:true});

try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[],stats=[],released=[];
  page.on('pageerror',error=>errors.push(error.message));
  const action=(name,id)=>page.locator(`button[data-action="${name}"]${id ? `[data-id="${id}"]` : ''}`).first();
  const state=()=>page.evaluate(()=>window.deadFrequencyState());
  const press=key=>page.keyboard.press(key,{delay:100});
  const lock=async()=>{
    const resume=action('restore-pointer');
    await page.waitForFunction(()=>document.pointerLockElement||!document.querySelector('.pointer-prompt')?.hidden);
    if (await resume.isVisible()) await resume.click({timeout:1500}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };
  const placeWorld=(x,z,yaw=0,pitch=0)=>page.evaluate(({x,z,yaw,pitch})=>{
    Object.assign(window.marketTestRaid.player,{x,z,yaw,pitch,feet:0});
  },{x,z,yaw,pitch});
  const place=(x,z,yaw=0,pitch=0)=>placeWorld(marketDistance(x),marketDistance(z),yaw,pitch);
  const aimAtContainer=(name,offset,height)=>{
    const site=marketContainers.find(entry=>entry.name===name);
    return placeWorld(site.x,site.z+offset,offset<0?Math.PI:0,Math.atan2(height-1.6,Math.abs(offset)));
  };
  const aimDoor=(id,side)=>{
    const door=marketRoomDoors.find(site=>site.id===id);
    return door.alongX ? placeWorld(door.x,door.z+side*1.6,side===1?0:Math.PI) :
      placeWorld(door.x+side*1.6,door.z,side*Math.PI/2);
  };
  const doorPrompt=text=>page.waitForFunction(text=>window.deadFrequencyState().hud.prompt.includes(text),text);
  const opening=id=>page.waitForFunction(id=>window.marketTestRaid.view.market.roomDoors
    .find(entry=>entry.door.site.id===id).door.passable,id);
  const status=(id,expected)=>page.waitForFunction(([id,expected])=>
    window.deadFrequencyState().exits.some(e=>e.id===id&&e.status===expected),[id,expected]);
  await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/?qa&market-debug');
  await action('raid-map','sector07').click();
  await action('raid-map','supermarket').click();
  await page.waitForFunction(()=>document.querySelector('canvas[data-map=compact]')?.getContext('2d').getImageData(0,0,1,1).data[3]===255);
  const mapData=await page.locator('canvas[data-map=compact]').evaluate(canvas=>canvas.toDataURL().split(',')[1]);
  await writeFile(out+'/supermarket-map.png',Buffer.from(mapData,'base64'));
  for (const id of ['A','B']) {
    await action('deploy').click();
    await lock();
    assert.equal((await state()).map,'supermarket');
    assert.deepEqual((await state()).exits.map(e=>e.status),['LOCKED','LOCKED']);
    assert.equal((await state()).enemies.length,7);
    await page.evaluate(()=>{window.marketTestRaid.enemies.units.forEach(unit=>{unit.hp=0;unit.state='dead';});});
    await place(-1.3,1.15,-1.12,.015);
    await page.waitForFunction(()=>window.deadFrequencyState().rendering.calls>0);
    if (id==='A') {
      const furnitureIds=[...new Set(marketFixtures.flatMap(fixture=>fixture.placement?[fixture.placement.id]:[]))];
      assert.equal(furnitureIds.length,22);
      assert.ok(await page.evaluate(ids=>ids.every(id=>window.marketTestRaid.view.market.root.getObjectByName(id)?.isInstancedMesh),furnitureIds));
      const leafCounts=await page.evaluate(ids=>ids.map(id=>window.marketTestRaid.view.market.root
        .getObjectByName('room-door:'+id).children.filter(child=>child.name==='door-leaf').length),['stockroom','maintenance','manager']);
      assert.deepEqual(leafCounts,[2,1,1]);
      await aimDoor('stockroom',1);
      await doorPrompt('打开 后勤仓库门');
      await press('e');
      await opening('stockroom');
      await aimDoor('maintenance',1);
      await doorPrompt('打开 设备维护室门');
      await press('e');
      await opening('maintenance');
      await aimDoor('valuables',-1);
      await doorPrompt('已上锁');
      await press('e');
      await doorPrompt('已上锁');
      assert.ok(await page.evaluate(async ()=>{
        const {carriedGrids,transfer}=await import('/src/inventory.ts');
        const {caches,player}=window.marketTestRaid;
        const box=caches.find(cache=>cache.name==='物流办公室文件箱');
        const key=box.entries.find(entry=>entry.id==='marketStockKey');
        return Boolean(key&&carriedGrids(player.kit).some(grid=>transfer(box.entries,grid,key)));
      }));
      await doorPrompt('用钥匙打开');
      await press('e');
      await opening('valuables');
      await aimDoor('manager',1);
      await doorPrompt('从另一侧踹开');
      await press('e');
      await doorPrompt('从另一侧踹开');
      await aimDoor('manager',-1);
      await doorPrompt('踹开 经理办公室门');
      await press('e');
      await opening('manager');
      await page.evaluate(()=>{if (window.marketTestRaid.view.market.roomDoors
        .find(entry=>entry.door.site.id==='manager').door.mode.kind!=='normal') throw Error('Door did not become normal');});
      await place(-1.3,1.15,-1.12,.015);
      await page.waitForFunction(()=>{
        const root=window.marketTestRaid.view.market.root;
        return ['floor-entry-mat','ceiling-steel-deck','wall-washable-panel'].every(id=>
          root.getObjectByName('market-'+id)?.material.map.image?.naturalWidth===512);
      });
      await page.screenshot({path:out+'/supermarket-sales.png'});
      const frames=await page.evaluate(async()=>{
        const times=[];
        let then=performance.now();
        for (let i=0;i<12;i++) await new Promise(resolve=>requestAnimationFrame(now=>{
          times.push(now-then);then=now;resolve();
        }));
        return times.slice(1).sort((a,b)=>a-b);
      });
      stats.push({...((await state()).rendering),medianFrameMs:frames[Math.floor(frames.length/2)]});
      for (const [name,x,z,yaw,pitch] of [
        ['entry-mat',-.5,16.75,Math.PI,-.28],['warehouse-deck',0,-30,0,.24],['kitchen-wall',15.5,-14.8,0,.06],
      ]) {
        assert.equal(await page.evaluate(([x,z])=>!window.marketTestRaid.collision.blocked(x,z,.32),
          [marketDistance(x),marketDistance(z)]),true,name);
        await place(x,z,yaw,pitch);
        await page.screenshot({path:out+'/supermarket-finish-'+name+'.png'});
      }
      for(const [name,x,z,yaw,pitch] of [
        ['racks',2,-30,.9,-.04],['office',24.8,-34.4,.72,-.24],
        ['packing',-21,-24.7,.67,-.15],['deli',7.9,9.25,-1.18,-.16],
      ]) {
        assert.equal(await page.evaluate(([x,z])=>!window.marketTestRaid.collision.blocked(x,z,.32),
          [marketDistance(x),marketDistance(z)]),true,name);
        await place(x,z,yaw,pitch);
        await page.screenshot({path:out+'/supermarket-furniture-'+name+'.png'});
      }
      await place(-1.3,1.15,-1.12,.015);
      await page.mouse.click(640,400,{delay:100});
      await page.waitForFunction(()=>window.deadFrequencyState().hud.rounds===11);
      await aimAtContainer('收银机 02',2.16,1.11);
      await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('收银机 02'));
      await page.screenshot({path:out+'/studio-market-checkout.png'});
      await press('e');
      await page.locator('.external-column .cell[data-key]').first().waitFor();
      await press('e');
      await lock();
      await place(0,-17.4);
      await page.keyboard.down('w');
      try {await page.waitForFunction(z=>window.deadFrequencyState().player.z<z,marketDistance(-20.9));}
      finally {await page.keyboard.up('w');}
      await page.waitForFunction(()=>window.deadFrequencyState().hud.area==='仓储大厅');
      await page.screenshot({path:out+'/supermarket-warehouse.png'});
      await aimAtContainer('收货区补给箱',1.5,.65*.76);
      await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('收货区补给箱'));
      await press('e');
      await page.locator('.external-column .cell[data-key]').first().waitFor();
      await press('e');
      await lock();
      await aimAtContainer('员工医疗箱',-1.5,.7*.76);
      await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('员工医疗箱'));
      await press('e');
      await page.locator('.external-column .cell[data-key]').first().waitFor();
      await action('collect-all').click();
      assert.ok((await state()).bag.some(item=>item.found));
      await press('e');
      await lock();
    }
    const exit=marketExits.find(site=>site.id===id), sign=id==='A'?1:-1;
    await placeWorld(exit.control.x+sign*1.5,exit.control.z,sign*Math.PI/2,-.23);
    await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('尚未激活'));
    await press('e');
    assert.deepEqual((await state()).exits.map(e=>e.status),['LOCKED','LOCKED']);
    await page.evaluate(id=>window.deadFrequencyMarket(300,id),id);
    await status(id,'READY');
    await status(id==='A'?'B':'A','UNAVAILABLE');
    await press('m');
    await page.locator('[data-exit-reports]').getByText(/前往/).waitFor();
    if (id==='A') await page.locator('.equipment-reading').screenshot({path:out+'/supermarket-navigation.png'});
    await press('Tab');
    await lock();
    await press('e');
    if (id==='A') {
      await status(id,'OPENING');
      await place(0,-38,0,-.1);
      await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('开启中'));
      await press('e');
      assert.equal((await state()).hud.extraction,0);
      await page.evaluate(()=>window.deadFrequencyMarket(7));
      await place(0,-35,0,-.06);
      await page.screenshot({path:out+'/supermarket-freight.png'});
      await page.evaluate(()=>window.deadFrequencyMarket(8));
    }
    await status(id,'OPEN');
    const gate=id==='A'?[0,-38,0]:[-.5,18,Math.PI];
    await place(...gate);
    await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('请求撤离'));
    await press('e');
    await place(0,1);
    await page.waitForFunction(()=>window.deadFrequencyState().hud.extraction===0);
    await place(...gate);
    await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('请求撤离'));
    await press('e');
    await page.locator('.result-dialog.success').waitFor();
    assert.ok((await page.locator('.result-dialog').innerText()).includes(id==='A'?'货运出口':'超市正门'));
    released.push(await page.evaluate(()=>{
      const {view}=window.marketTestRaid;
      return {geometries:view.renderer.info.memory.geometries,textures:view.renderer.info.memory.textures,
        marketAttached:Boolean(view.market),dynamicChildren:view.dynamic.children.length};
    }));
    await action('hideout').click();
  }
  await action('raid-map','sector07').click();
  await action('deploy').click();
  await lock();
  const other=await state();
  assert.equal(other.map,'sector07');
  assert.ok(other.hud.time>1790);
  assert.deepEqual(other.exits,[]);
  assert.ok(released.every(row=>!row.marketAttached),JSON.stringify(released));
  assert.equal(released[0].dynamicChildren,released[1].dynamicChildren);
  // Cached item/effect assets can be compiled on first use, while market-specific resources are released.
  assert.ok(released[1].textures<=released[0].textures+2,JSON.stringify(released));
  assert.deepEqual(errors,[]);
  console.log('Supermarket: both controls and withdrawals, loot, start/reset, isolated debug and map switch passed.',stats,released);
} finally {
  await browser.close();await vite.close();
}
