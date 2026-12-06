/* 投放式破解（T6 电子保险柜 / 机密封存箱）的端到端验证。
   headless 的软件渲染每帧很慢，破解的墙钟不靠真实帧数推进，
   而是直接调 updateCracks(dt) 把 20 秒压进一次 evaluate；HUD 那一段才推真帧。
   跑法：node tests/container-crack-browser.mjs */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await vite.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url='http://127.0.0.1:'+vite.httpServer.address().port+'/?qa';
const page=await browser.newPage({viewport:{width:1280,height:800}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if (m.type()==='error') errors.push('console: '+m.text());});
await page.goto(url);

await page.evaluate(async()=>{
  const {starts}=await import('/src/sector.ts');
  starts.splice(0,starts.length,starts[0]);
  const {Raid}=await import('/src/raid.ts');
  const update=Raid.prototype.update;
  Raid.prototype.update=function(dt) {window.sectorRaid=this;return update.call(this,dt);};
});
await page.getByRole('button',{name:'行动简报',exact:true}).click();
await page.getByRole('button',{name:'开始出击',exact:true}).click();
await page.waitForFunction(()=>window.sectorRaid && window.deadFrequencyState().locked);

/* 1. 接线：interact 只起 2 秒读条，mode 必须是 wire */
const wire=await page.evaluate(async()=>{
  const {stack}=await import('/src/inventory.ts');
  const raid=window.sectorRaid,p=raid.player;
  const cache=raid.spawnCache('safeElectronic','电子保险柜',p.x+2.2,p.z, [stack('datalogger'),stack('crystal')], false);
  raid.target=cache;
  raid.interact();
  const search=raid.search && {mode:raid.search.mode,duration:raid.search.duration};
  return {search,entries:cache.entries.length};
});
assert.deepEqual(wire.search,{mode:'wire',duration:2},'按 E 应该起 2 秒接线');
console.log('接线读条',JSON.stringify(wire.search));

/* 2. 破解期：20 秒墙钟、每秒一滴、最后 5 秒升调、每 5 秒阶段声、结束一记完成音。
      完成即出队，不再挂取物倒计时；箱内物品一件不少。 */
const lifecycle=await page.evaluate(()=>{
  const raid=window.sectorRaid;
  raid.search=undefined;
  const cache=raid.caches.find(c=>c.kind==='safeElectronic');
  const log={ticks:0,urgent:0,stages:0,done:0};
  raid.audio.crackTick=(_src,urgent)=>{log.ticks++;if(urgent)log.urgent++;};
  raid.audio.crackStage=()=>log.stages++;
  raid.audio.crackDone=()=>log.done++;
  const before=cache.entries.length;
  raid.beginCrack(cache);
  const hudA=raid.hud().crack;
  for (let i=0;i<205;i++) raid.updateCracks(0.1);
  return {log,hudA,hudB:raid.hud().crack,cracked:Boolean(cache.cracked),
    before,after:cache.entries.length,left:raid.cracks.length};
});
/* 20 秒里一秒一记；最后一记和完成音在同一帧，浮点会让它偶尔被吞掉 */
assert.ok(lifecycle.log.ticks>=19&&lifecycle.log.ticks<=20,'20 秒里一秒一记滴声: '+lifecycle.log.ticks);
assert.ok(lifecycle.log.urgent>=4&&lifecycle.log.urgent<=5,'最后 5 秒升调: '+lifecycle.log.urgent);
assert.ok(lifecycle.log.stages>=4&&lifecycle.log.stages<=5,'起手 + 每 5 秒一记阶段声');
assert.equal(lifecycle.log.done,1,'完成一记尖峰');
assert.ok(lifecycle.cracked,'破解完成应把容器标成可搜索');
assert.equal(lifecycle.left,0,'完成即出队，不留取物定时器');
assert.equal(lifecycle.after,lifecycle.before,'破解过程中箱内物品一件不少');
assert.ok(/破解 \d+ 秒/.test(lifecycle.hudA),'HUD 常驻倒计时: '+lifecycle.hudA);
assert.equal(lifecycle.hudB,'','完成后 HUD 条应直接消失，不再报取物倒计时');
console.log('滴声',lifecycle.log.ticks,'升调',lifecycle.log.urgent,'阶段声',lifecycle.log.stages,'完成音',lifecycle.log.done);
console.log('HUD:',lifecycle.hudA,'→ (空)','物品',lifecycle.before,'→',lifecycle.after);

/* 3. 破解中再按 E：只报剩余时间，不重开也不给取消入口 */
const noCancel=await page.evaluate(async()=>{
  const {stack}=await import('/src/inventory.ts');
  const raid=window.sectorRaid,p=raid.player;
  const cache=raid.spawnCache('sealedCrate','机密封存箱',p.x+2.4,p.z+.9,[stack('crystal')],false);
  raid.beginCrack(cache);
  const before=raid.cracks.length;
  raid.target=cache;
  raid.interact();
  return {before,after:raid.cracks.length,search:Boolean(raid.search),prompt:raid.hud().prompt};
});
assert.equal(noCancel.after,noCancel.before,'破解中按 E 不该重开');
assert.equal(noCancel.search,false,'破解中按 E 不该起读条，也就是没有取消入口');
assert.ok(/破解中 · 剩余 \d+ 秒/.test(noCancel.prompt),'提示只报剩余时间: '+noCancel.prompt);
console.log('破解中按 E:',JSON.stringify(noCancel.prompt));
await page.evaluate(()=>{const raid=window.sectorRaid;raid.cracks.splice(0,raid.cracks.length);});

/* 4. 高噪音保留：破解期每 0.55s 刷一次大半径，完成瞬间还有一记更大的尖峰 */
const noise=await page.evaluate(async()=>{
  const {stack}=await import('/src/inventory.ts');
  const {opening}=await import('/src/loot-search.ts');
  const raid=window.sectorRaid,p=raid.player;
  const cache=raid.spawnCache('sealedCrate','机密封存箱',p.x+2.6,p.z+1.2,[stack('crystal')],false);
  const radii=[];
  const original=raid.enemies.alert.bind(raid.enemies);
  raid.enemies.alert=(x,z,r,t,g)=>{radii.push(r);return original(x,z,r,t,g);};
  raid.beginCrack(cache);
  for (let i=0;i<205;i++) raid.updateCracks(0.1);
  raid.enemies.alert=original;
  return {radii,noise:opening.sealedCrate.crack.noise,end:opening.sealedCrate.crack.end};
});
assert.ok(noise.radii.filter(r=>r===noise.noise).length>30,'破解期应持续刷高噪音: '+noise.radii.length);
assert.ok(noise.radii.includes(noise.end),'完成瞬间应有一记更大的尖峰');
console.log('破解期噪音',noise.noise,'×',noise.radii.filter(r=>r===noise.noise).length,'次，完成尖峰',noise.end);

/* 5. 不再被偷：把回收员摆到箱边，破解完成后再多推 3 秒，箱内一件不少。
      完成后按 E 应直接进入普通开箱，而不是重新接一次线。 */
const safe=await page.evaluate(async()=>{
  const {stack}=await import('/src/inventory.ts');
  const raid=window.sectorRaid,p=raid.player;
  const cache=raid.spawnCache('safeElectronic','电子保险柜',p.x+2.8,p.z+1.6,
    [stack('datalogger'),stack('crystal'),stack('waxSeal')],false);
  const rival=raid.enemies.units.find(unit=>unit.kind==='salvager');
  if (rival) {rival.x=cache.x+.8;rival.z=cache.z+.3;rival.state='investigate';rival.alert=6;}
  const before=cache.entries.length;
  raid.beginCrack(cache);
  for (let i=0;i<205;i++) raid.updateCracks(0.1);
  raid.updateCracks(3.05);
  const result={before,after:cache.entries.length,cracks:raid.cracks.length,hud:raid.hud().crack};
  raid.target=cache;
  raid.interact();
  result.reopen=raid.search?.mode;
  result.reopenCracks=raid.cracks.length;
  raid.search=undefined;
  return result;
});
assert.equal(safe.after,safe.before,'破解完成后箱子不该再掉物品');
assert.equal(safe.cracks,0,'破解完成即出队，不再挂取物定时器');
assert.equal(safe.hud,'','完成后 HUD 条应消失');
assert.equal(safe.reopen,'open','破解完成后按 E 应直接开箱');
assert.equal(safe.reopenCracks,0,'按 E 不该重新接线');
console.log('无被偷',JSON.stringify(safe));

/* 6. 截图：清掉旧状态，摆一个正在破解的机密封存箱，HUD 显示紧急态 */
await page.evaluate(async()=>{
  const {stack}=await import('/src/inventory.ts');
  const raid=window.sectorRaid,p=raid.player;
  raid.cracks.splice(0,raid.cracks.length);
  const bx=p.x-Math.sin(p.yaw)*3.1, bz=p.z-Math.cos(p.yaw)*3.1;
  const cache=raid.spawnCache('sealedCrate','机密封存箱',bx,bz,[stack('crystal')],false);
  raid.beginCrack(cache);
  raid.cracks[raid.cracks.length-1].remaining=3.2;
  p.pitch=-0.32;
});
/* headless 的软件渲染每帧很慢，手工推几帧让 HUD 刷新 */
for (let i=0;i<5;i++) await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r())));
const crackHud=await page.locator('.hud-crack').innerText();
const urgent=await page.locator('.hud-crack').evaluate(el=>el.classList.contains('urgent'));
console.log('HUD DOM:',JSON.stringify(crackHud),'urgent',urgent);
assert.ok(/机密封存箱 · 破解 \d+ 秒/.test(crackHud),'HUD 应常驻破解倒计时: '+crackHud);
assert.ok(urgent,'最后 5 秒应为紧急态');
await page.screenshot({path:'art/previews/crack-hud.png'});

assert.equal(errors.length,0,'运行期不应有报错: '+errors.slice(0,3).join(' | '));
console.log('ok');
await browser.close();
await vite.close();
