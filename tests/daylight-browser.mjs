import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??=resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'daylight-browser-fixture',enforce:'pre',
  transform(source,id) {
    const path=id.replaceAll('\\','/');
    if (path.endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    window.daylightTestRaid=this;\n    this.render();');
    if (path.endsWith('/src/view.ts'))
      return source.replace('    this.market?.dispose();',`    if (id==='supermarket'&&window.failDaylightLoad) throw Error('fixture load failure');\n    this.market?.dispose();`);
  },
}]});
await vite.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{
    if (message.type()==='error'&&message.text().includes('Shader Error')) errors.push(message.text());
  });
  await page.addInitScript(()=>{
    let now=50_000;
    performance.now=()=>now;
    window.advanceDaylightRealTime=seconds=>{now+=seconds*1000;};
  });
  await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/?qa`);
  const select=(name,id)=>page.locator(`button[data-action="${name}"]${id?`[data-id="${id}"]`:''}`);
  const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')));
  const clock=()=>page.evaluate(()=>window.deadFrequencyState().time);
  await page.evaluate(async ()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const profile=newProfile();
    profile.time={worldTime:23*3600+10*60,playTime:123};
    let startAt=profile.time.worldTime;
    profile.weather={regionId:'coast',seed:37,rngState:37,segments:[['clear',6],['rain',5],['fog',6],['overcast',6],['rain',5],['fog',6]].map(([type,hours])=>{
      const segment={startAt,endAt:startAt+hours*3600,type,intensity:.75};startAt=segment.endAt;return segment;
    })};
    profile.merchantStock.edgar.remaining.ammo_556_m855a1=20;
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  const initial=await data();
  assert.equal(await page.locator('[data-world-now]').innerText(),'第1日 23:10');
  assert.equal(await page.locator('[data-world-weather]').innerText(),'晴朗');
  await page.getByText('24 小时天气预报',{exact:true}).click();
  const forecast=page.locator('[data-weather-forecast]');
  assert.match(await forecast.innerText(),/第2日 05:10\s+降雨/);
  const initialForecast=await forecast.innerText();
  await page.reload();
  await page.getByText('24 小时天气预报',{exact:true}).click();
  assert.equal(await forecast.innerText(),initialForecast);
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  const target=page.locator('[data-departure-time]');
  const byName=name=>page.getByRole('button',{name,exact:true});
  await byName('+6 小时').click();
  assert.equal(await target.innerText(),'第2日 05:10');
  assert.equal(await page.locator('[data-departure-weather]').innerText(),'降雨');
  assert.equal(await page.locator('[data-departure-period]').innerText(),'清晨');
  await byName('立即').click();
  assert.equal(await target.innerText(),'第1日 23:10');
  await page.getByRole('slider',{name:'等待时间'}).evaluate(input=>{
    input.value='68';input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.equal(await target.innerText(),'第2日 00:18');
  assert.deepEqual((await data()).time,initial.time);
  await byName('+6 小时').click();
  await byName('确认等待').click();
  assert.equal(await page.locator('[data-world-now]').innerText(),'第2日 05:10');
  assert.equal(await page.locator('[data-world-weather]').innerText(),'降雨');
  assert.equal((await data()).time.playTime,123);
  assert.deepEqual((await data()).merchantStock,initial.merchantStock);

  const afterWait=await data();
  await select('raid-map','supermarket').click();
  await byName('+18 小时').click();
  await page.evaluate(()=>{window.failDaylightLoad=true;});
  await byName('等待后出击').click();
  await page.getByText('行动场景初始化失败',{exact:true}).waitFor();
  assert.deepEqual((await data()).time,afterWait.time);
  assert.equal((await clock()).worldTime,afterWait.time.worldTime);
  assert.equal((await data()).active,false);
  await page.evaluate(()=>{window.failDaylightLoad=false;});
  await select('raid-map','sector07').click();
  await byName('等待后出击').click();
  await page.waitForFunction(()=>window.deadFrequencyState().state==='raid');
  const night=await page.evaluate(()=>{
    const {view,enemies}=window.daylightTestRaid;
    let spots=0;view.world.traverse(object=>{if (object.isSpotLight) spots++;});
    return {dark:view.world.getObjectByName('daylight-sky').material.uniforms.dark.value,
      sight:enemies.daylightSight,fire:enemies.daylightFireRange,spots};
  });
  assert.deepEqual(night,{dark:1,sight:.6,fire:.65,spots:0});
  assert.equal((await clock()).worldDate,'第2日 23:10');
  assert.equal(await page.locator('[data-raid-weather]').innerText(),'降雨');
  assert.equal((await clock()).raid.elapsed,0);
  assert.equal((await data()).time.playTime,123);
  assert.deepEqual((await data()).merchantStock,initial.merchantStock);
  assert.equal(await page.locator('[data-departure-slider]').count(),0);
  assert.equal(await page.getByText('手电',{exact:true}).count(),0);
  const outsideRain=await page.evaluate(()=>{
    const raid=window.daylightTestRaid;
    Object.assign(raid.player,{x:21,z:3,feet:0});
    raid.render();
    return raid.view.world.getObjectByName('weather-rain').visible;
  });
  assert.equal(outsideRain,true);

  await mkdir('test-output/daylight',{recursive:true});
  const photos=await page.evaluate(async()=>{
    const {daylightAt}=await import('/src/daylight.ts');
    const {view}=window.daylightTestRaid;
    const photos={};
    const streetLights=view.world.getObjectByName('street-lights').children.filter(light=>light.isPointLight);
    const buildingLights=view.world.getObjectByName('building-lights').children;
    const lightState=()=>JSON.stringify([...streetLights,...buildingLights].map(light=>[light.intensity,...light.position]));
    const fixtures=lightState();
    if (streetLights.length<2||buildingLights.length<10||[...streetLights,...buildingLights].some(light=>light.intensity<=0))
      throw Error('Expected all of the fixed lights to be on');
    view.camera.position.set(21,2.2,3);
    view.camera.lookAt(132,8,48);
    for (const [name,hour] of [['noon',12],['dusk',18.5],['night',23]]) {
      view.setDaylight(daylightAt(hour*3600));
      view.draw(false);
      if (lightState()!==fixtures) throw Error('The fixed lights changed with daylight');
      photos[name]=view.canvas.toDataURL('image/png').split(',')[1];
    }
    const lamp=streetLights[0].position;
    view.camera.position.set(lamp.x+7,2.1,lamp.z+12);
    view.camera.lookAt(lamp.x+1,1.7,lamp.z);
    view.draw(false);
    photos['street-lamp']=view.canvas.toDataURL('image/png').split(',')[1];
    const brightness=()=>JSON.stringify([view.skyLight.intensity,view.gunFill.intensity,view.gunKey.intensity]);
    const outside=brightness();
    view.camera.position.set(105,1.64,-59);
    view.draw(true);
    if (lightState()!==fixtures||brightness()!==outside) throw Error('The camera crossing indoors changed the lighting');
    return photos;
  });
  for (const [name,photo] of Object.entries(photos)) await writeFile(`test-output/daylight/${name}.png`,Buffer.from(photo,'base64'));
  await page.evaluate(()=>window.advanceDaylightRealTime(1100));
  await page.waitForFunction(()=>window.deadFrequencyState().time.period==='清晨');
  await page.waitForFunction(()=>window.deadFrequencyState().weather==='fog');
  assert.equal(await page.locator('[data-raid-weather]').innerText(),'雾天');
  assert.equal(await page.evaluate(()=>window.daylightTestRaid.enemies.sightScale),.65);
  assert.ok(await page.evaluate(()=>window.daylightTestRaid.enemies.daylightSight>.6));
  assert.deepEqual(errors,[]);
  console.log('Daylight and weather: stable forecasts, independent waiting and stock, night lights, rain visuals, and in-raid fog transition passed.');
} finally {
  await browser.close();await vite.close();
}
