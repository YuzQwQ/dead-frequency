import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const browserCache = new URL('../.browser/', import.meta.url);
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(browserCache)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = fileURLToPath(browserCache);
}
const {chromium} = await import('playwright');
const offline = new URL('../死寂频段.html', import.meta.url);
assert.ok(existsSync(offline), 'Run pnpm build:offline before testing.');
const audioCount=(await readdir(new URL('../src/audio/',import.meta.url))).filter(name=>name.endsWith('.wav')).length;

const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
try {
  const context = await browser.newContext({offline: true, viewport: {width: 1080, height: 700}});
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  context.on('request', request => {
    const url = request.url();
    // GLTFLoader decodes embedded textures through local object URLs.
    if (url !== offline.href && !url.startsWith('data:') && !url.startsWith('blob:null/')) requests.push(url);
  });
  context.on('weberror', event => errors.push(event.error().message));
  await page.addInitScript(() => {
    window.decodedSamples = 0;
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function(...args) {
      const buffer = await decode.apply(this, args);
      window.decodedSamples++;
      return buffer;
    };
  });
  /* 关面板时浏览器可能拒绝「同一次点击手势里」发起的重新锁定，
     游戏会按设计弹出「点击继续行动」。测试跟真实玩家一样点一下再等锁定。 */
  const relock = async () => {
    const prompt = page.getByRole('button', {name:'点击继续行动', exact:true});
    /* 自动重锁和提示出现有先后，逐次轮询：已锁定直接走，提示还在就点一下，
       点击过程中提示被自动重锁收起也不算失败。 */
    for (let i=0;i<25;i++) {
      if (await page.evaluate(() => Boolean(document.pointerLockElement))) return;
      if (await prompt.isVisible()) await prompt.click({timeout:800}).catch(() => {});
      await page.waitForTimeout(120);
    }
    await page.waitForFunction(() => Boolean(document.pointerLockElement), null, {timeout:8000});
  };

  await page.goto(offline.href);
  await page.setViewportSize({width:1200,height:720});
  await page.getByRole('button', {name:'商人', exact:true}).click();
  await page.waitForFunction(()=>{
    const portraits=[...document.querySelectorAll('.merchant-card-picture img')];
    return portraits.length===5 && portraits.every(image=>image.complete && image.naturalWidth>0);
  });
  await mkdir('test-output',{recursive:true});
  await page.screenshot({path:'test-output/merchant-overview.png'});
  await page.locator('[data-action="merchant-open"][data-id="edgar"]').click();
  const rifle=page.locator('[data-grid="merchant-stock"] [data-id="ar56"]');
  await rifle.click();
  assert.deepEqual(await rifle.evaluate(button=>[button.parentElement.offsetWidth,button.parentElement.offsetHeight]),[300,120]);
  await page.screenshot({path:'test-output/merchant-shop.png'});
  await page.getByRole('button', {name:'‹ 商人总览', exact:true}).click();
  await page.locator('[data-action="merchant-open"][data-id="lin"]').click();
  await page.locator('[data-grid="merchant-stock"] [data-id="bandage"]').click();
  const balance=await page.locator('.balance strong').textContent();
  await page.locator('.merchant-details button[data-action="buy"]').click();
  assert.notEqual(await page.locator('.balance strong').textContent(),balance);
  await page.getByRole('button',{name:'商品出售',exact:true}).click();
  assert.equal(await page.locator('[data-market-banner] strong').textContent(),'1000');
  assert.match(await page.locator('[data-market-countdown]').textContent(),/^\d\d:[0-5]\d$/);
  await page.setViewportSize({width:1080,height:700});
  await page.getByRole('button', {name: '仓库与整备', exact: true}).click();
  const stashGrid=page.locator('[data-grid="stash"]'),bagGrid=page.locator('[data-carried="backpack"] .inventory-grid');
  const stashUnit=await stashGrid.evaluate(node=>{
    const columns=getComputedStyle(node).gridTemplateColumns.split(' ');
    return {count:columns.length,unit:node.getBoundingClientRect().width/columns.length};
  });
  assert.equal(stashUnit.count,10);
  assert.ok(stashUnit.unit>0&&stashUnit.unit<60);
  const carried=page.locator('[data-inventory-scroll="carried-true"]');
  assert.equal(await carried.evaluate(node=>node.scrollWidth-node.clientWidth),0);
  await page.locator('.stash-toolbar [data-stash-search]').hover();
  await page.mouse.wheel(0,240);
  await page.waitForFunction(()=>document.querySelector('[data-inventory-scroll="stash"]').scrollTop>0);
  await stashGrid.hover({position:{x:22,y:260}});
  await page.mouse.wheel(0,-1200);
  await page.waitForFunction(()=>document.querySelector('[data-inventory-scroll="stash"]').scrollTop===0);
  const shotgun=grid=>grid.locator('.inventory-item').filter({has:page.locator('.cell[title="Remington 870"]')});
  const startDrag=async item=>{
    await item.scrollIntoViewIfNeeded();
    const box=await item.boundingBox();
    const unit=await item.evaluate(el=>{
      const grid=el.closest('.inventory-grid');
      return grid.getBoundingClientRect().width/Number(grid.style.getPropertyValue('--columns'));
    });
    await page.mouse.move(box.x+unit*.35,box.y+unit*.35);
    await page.mouse.down();
    await page.locator('.inventory-ghost').waitFor();
  };
  const aimGrid=async (grid,x,y)=>{
    const point=await grid.evaluate((node,{x,y})=>{
      const parent=node.parentElement;
      const unit=node.getBoundingClientRect().width/Number(node.style.getPropertyValue('--columns'));
      parent.scrollTo({left:Math.max(0,(x+1)*unit-parent.clientWidth),top:Math.max(0,(y+1)*unit-parent.clientHeight)});
      const rect=node.getBoundingClientRect(),scroll=node.closest('[data-inventory-scroll]');
      const clip=scroll.getBoundingClientRect();
      scroll.scrollTop+=Math.max(0,rect.top+(y+1)*unit-clip.bottom+12);
      scroll.scrollLeft+=Math.max(0,rect.left+(x+1)*unit-clip.right+12);
      const after=node.getBoundingClientRect();
      return {x:after.x+(x+.75)*unit,y:after.y+(y+.5)*unit};
    },{x,y});
    await page.mouse.move(point.x,point.y);
  };
  await startDrag(shotgun(stashGrid));
  await page.keyboard.down('r');
  const ghost=page.locator('.inventory-ghost');
  assert.equal(await ghost.getAttribute('data-rotated'),'true');
  assert.ok(Math.abs((await ghost.boundingBox()).height-6*stashUnit.unit)<.1);
  const icon=ghost.locator('.cell-img, .cell-mark');
  assert.match(await icon.evaluate(node=>getComputedStyle(node).transform),/^matrix\(0, 1, -1, 0,/);
  await page.keyboard.down('r'); // repeat must not rotate a second time
  await page.keyboard.up('r');
  assert.equal(await ghost.getAttribute('data-rotated'),'true');
  await aimGrid(bagGrid,4,0);
  await page.locator('.inventory-highlight.valid').waitFor();
  await page.mouse.up();
  await shotgun(bagGrid).waitFor();
  const savedPosition=await shotgun(bagGrid).getAttribute('style');
  await page.reload();
  await page.getByRole('button', {name:'仓库与整备',exact:true}).click();
  assert.equal(await shotgun(bagGrid).getAttribute('style'),savedPosition);
  assert.equal(await shotgun(bagGrid).getAttribute('data-rotated'),'true');
  await startDrag(shotgun(bagGrid));
  await aimGrid(bagGrid,5,1);
  await page.locator('.inventory-highlight:not(.valid)').waitFor();
  await page.mouse.up();
  assert.equal(await shotgun(bagGrid).getAttribute('style'),savedPosition);
  await startDrag(shotgun(bagGrid));
  await page.keyboard.press('r');
  assert.equal(await ghost.getAttribute('data-rotated'),'false');
  await page.keyboard.press('r');
  assert.equal(await ghost.getAttribute('data-rotated'),'true');
  await page.keyboard.press('Escape');
  await ghost.waitFor({state:'hidden'});
  await page.mouse.up();
  assert.equal(await shotgun(bagGrid).getAttribute('style'),savedPosition);
  await startDrag(shotgun(bagGrid));
  await aimGrid(bagGrid,5,0);
  await page.mouse.up();
  assert.notEqual(await shotgun(bagGrid).getAttribute('style'),savedPosition);
  await startDrag(shotgun(bagGrid));
  await aimGrid(stashGrid,1,1);
  await page.locator('.inventory-highlight.valid').waitFor();
  await page.mouse.up();
  await shotgun(stashGrid).waitFor();
  for (const [item,action] of [['Remington 870','主武器'], ['12×70mm 00 Buckshot','放入背包']]) {
    await page.locator(`.screen .cell[title="${item}"]`).first().click({button:'right'});
    await page.locator('.ctx-row').filter({hasText:action}).first().click();
  }
  await page.getByRole('button', {name: '行动简报', exact: true}).click();
  await page.getByRole('button', {name: '开始出击', exact: true}).click();
  await page.waitForFunction(() => document.pointerLockElement === document.querySelector('#viewport canvas') &&
    document.pointerLockElement !== null);
  await page.waitForFunction(expected => window.decodedSamples === expected,audioCount);
  const strike=async (button='left')=>{
    await page.mouse.down({button});
    await page.mouse.up({button});
  };
  await strike();
  await page.waitForFunction(() => document.querySelector('[data-hud="rounds"]')?.textContent === '04');
  await page.waitForFunction(() => document.querySelector('[data-hud="ammo"]')?.textContent !== '泵动中');
  await page.keyboard.press('r', {delay: 80});
  await page.waitForFunction(() => document.querySelector('[data-hud="rounds"]')?.textContent === '05' &&
    document.querySelector('[data-hud="reserve"]')?.textContent.trim() === '/ 9');

  await page.keyboard.press('3',{delay:80});
  await page.waitForFunction(() => document.querySelector('[data-hud="ammo-count"]').hidden);
  await page.screenshot({path:'test-output/knife-first-person.png'});
  for (const side of ['左侧轻击','右侧轻击']) {
    await strike();
    await page.waitForFunction(side=>document.querySelector('[data-hud="ammo"]')?.textContent===side,side);
    await page.waitForFunction(() => document.querySelector('[data-hud="ammo"]')?.textContent.includes('右键'));
  }
  await strike('right');
  await page.waitForFunction(() => document.querySelector('[data-hud="ammo"]')?.textContent==='重击蓄势');
  await page.waitForFunction(() => document.querySelector('[data-hud="ammo"]')?.textContent==='重刺收势');
  await page.waitForFunction(() => document.querySelector('[data-hud="ammo"]')?.textContent.includes('右键'));
  await page.keyboard.press('F8');
  const preview=page.getByRole('complementary',{name:'ViewModel 调试'});
  await preview.waitFor();
  await page.waitForFunction(()=>document.pointerLockElement===null);
  await preview.getByRole('button',{name:'回到静态'}).click();
  await preview.getByRole('spinbutton',{name:'ViewModel FOV'}).fill('62');
  await preview.getByRole('spinbutton',{name:'四指第二节 °'}).fill('16');
  await preview.getByRole('checkbox',{name:'显示旋转轴'}).check();
  await preview.getByRole('group',{name:'ItemSocket 局部'}).getByRole('spinbutton',{name:'位置 X'}).fill('0.04');
  const [configuration]=await Promise.all([
    page.waitForEvent('download'),
    preview.getByRole('button',{name:'导出 JSON'}).click(),
  ]);
  const config=JSON.parse(await readFile(await configuration.path(),'utf8'));
  assert.equal(config.fov,62);
  assert.equal(config.joints.fingerMiddle,16);
  assert.equal(config.itemSocket.position[0],.04);
  assert.equal(config.animation.paused,true);
  await preview.getByRole('button',{name:'预览动画'}).click();
  await preview.getByRole('checkbox',{name:'模拟步行'}).check();
  await preview.getByRole('button',{name:'暂停动画'}).click();
  await preview.getByRole('button',{name:'恢复默认'}).click();
  assert.equal(await preview.getByRole('spinbutton',{name:'ViewModel FOV'}).inputValue(),'55');
  assert.equal(await preview.getByRole('spinbutton',{name:'四指第二节 °'}).inputValue(),'-30');
  await page.screenshot({path:'test-output/knife-viewmodel-panel.png'});
  await preview.getByRole('button',{name:'返回现场'}).click();
  await preview.waitFor({state:'hidden'});
  await relock();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.keyboard.press('1',{delay:80});
  await page.waitForFunction(() => !document.querySelector('[data-hud="ammo-count"]').hidden &&
    document.querySelector('[data-hud="rounds"]').textContent==='05');

  await page.keyboard.press('Tab', {delay: 80});
  await page.getByRole('heading', {name: '背包与装备', exact: true}).waitFor();
  assert.equal(await page.evaluate(() => document.pointerLockElement), null);
  const raidClock=page.locator('[data-hud="clock"]');
  const bagTime=await raidClock.textContent();
  await page.waitForFunction(before => document.querySelector('[data-hud="clock"]').textContent!==before,bagTime);
  const setBackground=(hidden,target=page)=>target.evaluate(hidden=>{
    if (hidden) Object.defineProperty(document,'hidden',{configurable:true,value:true});
    else delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  await setBackground(true);
  await page.getByRole('heading',{name:'信号待命',exact:true}).waitFor();
  const frozenTime=await raidClock.textContent();
  const savedTime=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')).time);
  const pausedTime=await savedTime();
  await page.waitForTimeout(1150);
  await setBackground(false);
  assert.equal(await raidClock.textContent(),frozenTime);
  assert.deepEqual(await savedTime(),pausedTime);
  await page.getByRole('button', {name: '返回现场', exact: true}).click();
  await page.getByRole('heading', {name: '背包与装备', exact: true}).waitFor();
  await page.waitForFunction(before => document.querySelector('[data-hud="clock"]').textContent!==before,frozenTime);
  await page.getByRole('button', {name: '返回现场', exact: true}).click();
  await relock();
  await page.getByRole('heading', {name: '背包与装备', exact: true}).waitFor({state:'hidden'});
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: '放弃行动', exact: true}).click();
  await page.getByRole('button', {name: '确认弃离', exact: true}).click();
  await page.getByRole('heading', {name: '行动弃离', exact: true}).waitFor();

  await page.close();
  const reopened = await context.newPage();
  // A second page in the same browser context shares this file's LocalStorage.
  await reopened.goto(offline.href);
  await reopened.getByRole('main',{name:'藏身处'}).waitFor();
  const knifeDeployment=reopened.getByRole('button', {name: '持刀出击', exact: true});
  const profile = await reopened.evaluate(() => JSON.parse(localStorage.getItem('dead-frequency.profile')));
  assert.equal(profile.stats.raids, 1);
  assert.ok(profile.time.playTime>pausedTime.playTime);
  assert.ok(Math.abs(profile.time.worldTime-21_600-20*profile.time.playTime)<1e-6);
  assert.equal(profile.active, false);
  assert.deepEqual(Object.keys(profile.kit.gear), ['secure']);
  assert.equal(profile.kit.gear.secure.id, 'secureAtom');
  assert.deepEqual(profile.kit.gear.secure.contents, [[]]);
  assert.deepEqual(profile.kit.pockets, [[], [], [], []]);
  const readReopenedTime=()=>reopened.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')).time);
  await setBackground(true,reopened);
  const beforeHideoutWait=await readReopenedTime();
  await reopened.waitForTimeout(1150);
  await setBackground(false,reopened);
  const afterHideoutWait=await readReopenedTime();
  const playDelta=afterHideoutWait.playTime-beforeHideoutWait.playTime;
  assert.ok(playDelta>=1);
  assert.ok(Math.abs(afterHideoutWait.worldTime-beforeHideoutWait.worldTime-20*playDelta)<1e-6);
  await reopened.getByRole('button',{name:'行动简报',exact:true}).click();
  await reopened.getByRole('button',{name:'丰裕超市',exact:true}).click();
  await reopened.locator('canvas[aria-label="丰裕超市导航图"]').waitFor();
  await knifeDeployment.click();
  await reopened.waitForFunction(() => Boolean(document.pointerLockElement) &&
    document.querySelector('[data-hud="weapon"]')?.textContent==='简易小刀');
  assert.ok((await reopened.locator('.hud-location').innerText()).includes('丰裕超市'));
  await reopened.keyboard.press('m',{delay:80});
  await reopened.locator('[data-exit-reports] span').first().waitFor();
  assert.equal(await reopened.locator('[data-exit-reports] span').filter({hasText:'尚未激活'}).count(),2);
  await reopened.close();

  const coast = await context.newPage();
  await coast.goto(offline.href);
  const currentWeather=await coast.locator('[data-world-weather]').innerText();
  await coast.getByRole('button',{name:'行动简报',exact:true}).click();
  await coast.getByRole('button',{name:'临海公路街区',exact:true}).click();
  const coastBrief=coast.locator('canvas[data-map="compact"][aria-label="临海公路街区导航图"]');
  assert.equal(await coastBrief.evaluate(canvas=>canvas.width/canvas.height),1.6);
  await coast.getByRole('button',{name:'持刀出击',exact:true}).click();
  await coast.waitForFunction(weather=>Boolean(document.pointerLockElement) &&
    document.querySelector('[data-coastal-weather]')?.textContent===weather,currentWeather);
  await coast.keyboard.press('m',{delay:80});
  await coast.locator('[data-coastal-routes]').waitFor();
  const coastMap=coast.locator('canvas[data-map="detail"][aria-label="临海公路街区导航图"]');
  assert.equal(await coastMap.evaluate(canvas=>canvas.width/canvas.height),3);
  assert.equal(await coast.locator('[data-coastal-exit]').filter({hasText:'E 撤离'}).count(),2);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log('Offline file: inventory, persistence, combat, ViewModel, supermarket and coastal navigation passed.');
} finally {
  await browser.close();
}
