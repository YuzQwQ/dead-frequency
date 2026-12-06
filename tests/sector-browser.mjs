
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await vite.listen();
const browser=await chromium.launch({args:process.env.DF_SECTOR_GPU==='1' ? ['--enable-gpu'] :
  ['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url='http://127.0.0.1:'+vite.httpServer.address().port+'/?qa';
const output=process.env.DF_SECTOR_SCREENSHOTS??'test-output';
const version='sector-v20';
await mkdir(output,{recursive:true});
const measurements=[];

async function deploy(id) {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  const spawn=await page.evaluate(async id=>{
    const {starts}=await import('/src/sector.ts');
    const {Raid}=await import('/src/raid.ts');
    const start=starts.find(start=>start.id===id);
    starts.splice(0,starts.length,start);
    const update=Raid.prototype.update;
    Raid.prototype.update=function(dt) {window.sectorRaid=this;return update.call(this,dt);};
    return start;
  },id);
  if (id==='S03') {
    // All markers remain on the in-raid map in normal play; capture the untouched map separately.
    const overview=await browser.newPage({viewport:{width:1280,height:800}});
    await overview.goto(url);
    const map=await overview.evaluate(async()=>{
      const {drawSectorMap}=await import('/src/sector-map.ts');
      const canvas=document.createElement('canvas');canvas.width=880;canvas.height=880;
      drawSectorMap(canvas);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await writeFile(output+'/'+version+'-map.png',Buffer.from(map,'base64'));
    await overview.close();
  }
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.getByRole('button',{name:'开始出击',exact:true}).click();
  await page.waitForFunction(()=>window.sectorRaid && window.deadFrequencyState().locked);
  const state=await page.evaluate(()=>window.deadFrequencyState());
  assert.equal(state.player.x,spawn.x);
  assert.equal(state.player.z,spawn.z);
  assert.equal(state.player.hp,100);
  assert.ok(state.hud.time>1740 && state.hud.time<=1800,state.hud.time);
  assert.ok(state.rendering.calls>0 && state.rendering.calls<400,state.rendering.calls);
  measurements.push([id,state.rendering.calls]);
  await page.keyboard.down('w');
  await page.waitForFunction(start=>{
    const p=window.sectorRaid.player;
    return Math.hypot(p.x-start.x,p.z-start.z)>1.3;
  },spawn);
  await page.keyboard.up('w');
  assert.equal(await page.evaluate(()=>window.sectorRaid.player.hp),100);
  if (id==='S03') await page.screenshot({path:output+'/'+version+'-northeast.png'});
  return {page,errors};
}

async function extract(page,id) {
  await page.evaluate(async id=>{
    const {exits,reservedExits}=await import('/src/sector.ts');
    const location=[...exits,...reservedExits].find(exit=>exit.id===id);
    const raid=window.sectorRaid;
    for(const unit of raid.enemies.units){unit.state='dead';unit.deadTime=.6;}
    Object.assign(raid.player,{x:location.x,z:location.z,feet:0,pitch:0});
  },id);
  if (id==='C'||id==='D') {
    await page.waitForFunction(()=>!window.sectorRaid.hud().exit);
    await page.keyboard.press('e',{delay:100});
    // Let the raid consume the interaction before teleporting to an active exit.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(()=>window.sectorRaid.hud().extraction),0);
    return;
  }
  await page.waitForFunction(()=>window.sectorRaid.hud().prompt.includes('请求撤离'));
  await page.keyboard.press('e',{delay:100});
  await page.waitForFunction(()=>window.sectorRaid.hud().extraction>0);
  const name=id==='A'?'西北维护出口':'东侧应急出口';
  await page.getByText(name+' · 装备与战利品已随身带回。',{exact:true}).waitFor({timeout:26000});
}
try {
  const southwest=await deploy('S01');
  await extract(southwest.page,'C');
  await extract(southwest.page,'A');
  assert.deepEqual(southwest.errors,[]);
  await southwest.page.close();
  const southeast=await deploy('S02');
  await extract(southeast.page,'D');
  await extract(southeast.page,'B');
  assert.deepEqual(southeast.errors,[]);
  await southeast.page.close();
  const northwest=await deploy('S04');
  assert.deepEqual(northwest.errors,[]);
  await northwest.page.close();
  const {page,errors}=await deploy('S03');
  await page.waitForFunction(()=>{
    const finishes=window.sectorRaid.view.world.getObjectByName('sector-finishes');
    return finishes?.children.length===14 && finishes.children.every(mesh=>mesh.material.map.image?.naturalWidth===512);
  });
  if(process.env.DF_SECTOR_FINISH_PREVIEWS==='1') {
    const poses=[
      ['research-exterior',-83,-96,.7,-.06],
      ['research-interior',-101,-120,.2,-.12],
      ['pump',-149,-55,0,-.20],
      ['broadcast-exterior',111,-34,.27,-.03],
      ['warehouse',-92,84,Math.PI/2,-.04],
      ['medical',151,83,.32,-.15],
    ];
    for(const [name,x,z,yaw,pitch] of poses) {
      const clear=await page.evaluate(({x,z,yaw,pitch})=>{
        const raid=window.sectorRaid;
        if(raid.collision.blocked(x,z,.32)) return false;
        Object.assign(raid.player,{x,z,yaw,pitch,feet:0});
        return true;
      },{x,z,yaw,pitch});
      assert.ok(clear,`Blocked preview: ${name}`);
      await page.screenshot({path:output+'/sector-finish-'+name+'.png'});
    }
  }
  await page.evaluate(()=>{
    const raid=window.sectorRaid;
    Object.assign(raid.player,{x:9,z:9,yaw:Math.PI/4,pitch:-.08,feet:0});
  });
  await page.waitForFunction(()=>window.deadFrequencyState().hud.area==='中央广场');
  await page.screenshot({path:output+'/'+version+'-plaza.png'});

  const first=await page.evaluate(async()=>{
    const {buildings,flightFor}=await import('/src/sector.ts');
    const raid=window.sectorRaid;
    for(const unit of raid.enemies.units){unit.state='dead';unit.deadTime=.6;}
    const station=buildings.find(b=>b.id==='broadcast');
    const route=flightFor(station,0);
    Object.assign(raid.player,{x:route.x,z:route.low+1.15,feet:0,yaw:0,pitch:0});
    return route;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(route=>window.sectorRaid.player.feet>3.21 && window.sectorRaid.player.z<route.high-1.2,first);
  await page.keyboard.up('w');
  await page.waitForFunction(()=>window.sectorRaid.hud().area.endsWith('2F'));
  await page.keyboard.down('d');
  await page.waitForFunction(x=>window.sectorRaid.player.x>x+2.08,first.x);
  await page.keyboard.up('d');

  const second=await page.evaluate(async()=>{
    const {buildings,flightFor}=await import('/src/sector.ts');
    const route=flightFor(buildings.find(b=>b.id==='broadcast'),1);
    window.sectorRaid.player.yaw=Math.PI;
    return route;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(route=>window.sectorRaid.player.feet>6.45 && window.sectorRaid.player.z>route.high+.8,second);
  await page.keyboard.up('w');
  await page.waitForFunction(()=>window.sectorRaid.hud().area.endsWith('3F'));
  await page.evaluate(()=>{window.sectorRaid.player.yaw=0;window.sectorRaid.player.pitch=-.20;});
  await page.screenshot({path:output+'/'+version+'-broadcast-stairs.png'});

  const cacheName=await page.evaluate(()=>{
    const raid=window.sectorRaid,target=raid.caches.find(c=>c.kind==='vault' && c.x===76 && c.z===-66 && c.y>6);
    const p=raid.player;
    Object.assign(p,{x:target.x,z:target.z+1.8,feet:target.y,yaw:0});
    p.pitch=Math.atan2(target.y+target.h*.76-p.eyeY,1.8);
    return target.name;
  });
  await page.waitForFunction(name=>window.sectorRaid.hud().prompt.includes(name),cacheName);
  await page.keyboard.press('e',{delay:100});
  await page.getByRole('heading',{name:cacheName,exact:true}).waitFor();
  await page.getByRole('button',{name:'拾取已识别',exact:true}).click();
  await page.waitForFunction(()=>window.deadFrequencyState().bag.some(entry=>entry.found));
  await page.getByRole('button',{name:'地图',exact:true}).click();
  await page.locator('.equipment-reading canvas[data-map=detail]').waitFor();
  await page.locator('.equipment-reading canvas[data-map=detail]').screenshot({path:output+'/'+version+'-in-raid-map.png'});
  assert.deepEqual(errors,[]);
  console.log('Sector V2.0: all entries, A/B extraction, reserved C/D, central plaza, core stairs, upper-floor loot and map passed. Render counters '+JSON.stringify(measurements));
} finally {await browser.close();await vite.close();}
