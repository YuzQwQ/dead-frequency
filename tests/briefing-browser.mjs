import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'briefing-view-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/view.ts'))
      return source.replace('    this.previewStartedAt??=time;','    window.briefingView=this;\n    this.previewStartedAt??=time;');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if (message.type()==='error') errors.push(message.text());});
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await page.getByRole('button',{name:'行动简报',exact:true}).waitFor();
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const profile=newProfile();
    profile.time.worldTime=12*3600;
    profile.weather.segments=[
      {type:'clear',startAt:12*3600,endAt:18*3600,intensity:.75},
      {type:'overcast',startAt:18*3600,endAt:23*3600,intensity:.75},
      {type:'rain',startAt:23*3600,endAt:29*3600,intensity:.85},
    ];
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  await click('行动简报');
  const root=page.locator('.brief-grid'),card=root.locator('.brief-map');
  const toggle=root.locator('[data-action="briefing-map-toggle"]');
  const snapshot=()=>page.evaluate(()=>{
    const view=window.briefingView;
    return {pos:view.camera.position.toArray(),fov:view.camera.fov,dark:view.dayLight.dark,weather:view.sceneWeather};
  });
  await mkdir('test-output/briefing',{recursive:true});
  for (const [id,name] of [['sector07','07 号转播站'],['supermarket','丰裕超市'],['coastal_highway','临海公路街区']]) {
    await root.locator(`[data-action="raid-map"][data-id="${id}"]`).click();
    await page.waitForFunction(name=>window.briefingView?.canvas.getAttribute('aria-label')===`${name} 3D 封锁区`,name);
    if (id==='supermarket') {
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert.equal(await card.isVisible(),false);
      await toggle.press('Enter');
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      assert.equal(await card.isVisible(),true);
    }
    assert.equal(await card.getByRole('heading').innerText(),name);
    assert.deepEqual(await card.locator('canvas').evaluate(canvas=>[canvas.width,canvas.height]),[768,480]);
    assert.match(await card.locator('.map-key').innerText(),/候选出生点[\s\S]*撤离点/);
    assert.equal(await root.getByText(/携带武器|负重/).count(),0);
    const start=await snapshot();
    await page.waitForFunction(({before,station})=>{
      const {camera}=window.briefingView;
      return Math.abs(camera.position.x-before.pos[0])>.025&&(station||Math.abs(camera.fov-before.fov)>.025);
    },{before:start,station:id==='sector07'});
    const frame=await snapshot();
    if (id==='sector07') {
      assert.deepEqual(frame.pos.slice(1),[13.4,-113]);
      assert.ok(Math.abs(frame.pos[0]-154)<=3.2);
      assert.equal(frame.fov,62);
    } else {
      assert.ok(frame.pos[1]<=8);
      assert.ok(Math.hypot(frame.pos[0]-start.pos[0],frame.pos[2]-start.pos[2])<.55);
      assert.ok(Math.abs(frame.fov-start.fov)<.65);
    }
    if (id==='supermarket') assert.equal(await page.evaluate(()=>
      Boolean(window.briefingView.market.root.getObjectByName('market-ceiling'))),true);
    await page.screenshot({path:`test-output/briefing/${id}.png`});
    if (id==='sector07') {
      const mapBox=await card.boundingBox(),buttonBox=await toggle.boundingBox();
      assert.equal(await toggle.getAttribute('aria-controls'),await card.getAttribute('id'));
      const right=mapBox.x+mapBox.width-buttonBox.x-buttonBox.width;
      const bottom=mapBox.y+mapBox.height-buttonBox.y-buttonBox.height;
      assert.ok(right>=0&&right<18&&bottom>=0&&bottom<18);
      await toggle.click();
      assert.equal(await toggle.innerText(),'展开地图');
      assert.equal(await card.isVisible(),false);
      assert.deepEqual(await toggle.boundingBox(),buttonBox);
    }
  }
  const day=await snapshot();
  await click('+12 小时');
  assert.equal(await root.locator('[data-departure-period]').innerText(),'夜晚');
  assert.equal(await root.locator('[data-departure-weather]').innerText(),'降雨');
  await page.waitForFunction(()=>window.briefingView.sceneWeather==='rain'&&window.briefingView.dayLight.dark>.9);
  assert.ok((await snapshot()).dark>day.dark);
  assert.equal(await page.evaluate(()=>window.briefingView.world.getObjectByName('weather-rain').visible),true);
  await click('立即');

  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>window.briefingView.camera.fov===58);
  const still=await snapshot();
  for (const [width,height] of [[1920,1080],[1366,768],[1280,500],[960,600],[960,500],[720,500],
    [700,831],[700,760],[500,800],[390,844],[375,812],[320,620]]) {
    await page.setViewportSize({width,height});
    const fit=await page.locator('.hideout.brief').evaluate(el=>({
      overflowX:el.scrollWidth-el.clientWidth,overflowY:el.scrollHeight-el.clientHeight,
      deploy:el.querySelector('[data-action="deploy"]').getBoundingClientRect().bottom,
    }));
    assert.equal(fit.overflowX,0,`${width} × ${height}`);
    assert.ok(fit.overflowY<=1&&fit.deploy<=height,`${width} × ${height}: ${JSON.stringify(fit)}`);
  }
  assert.deepEqual((await snapshot()).pos,still.pos);
  assert.equal(await toggle.isVisible(),false);
  await click('地图总览');
  const dialog=page.getByRole('dialog',{name:'地图总览',exact:true});
  await dialog.getByRole('heading',{name:'临海公路街区',exact:true}).waitFor();
  assert.equal(await dialog.locator('canvas').evaluate(canvas=>canvas.getContext('2d').getImageData(0,0,1,1).data[3]),255);
  await dialog.getByRole('button',{name:'关闭地图',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('Briefing map templates, card toggle, weather, camera movement, single-screen layouts and compact map dialog passed.');
} finally {
  await browser.close();await server.close();
}
