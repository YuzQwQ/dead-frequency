import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await vite.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage();
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    window.musicPlayers=new Set();
    HTMLMediaElement.prototype.play=function() {
      window.musicPlayers.add(this);
      return play.call(this);
    };
  });
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const playing=part=>page.waitForFunction(part=>[...window.musicPlayers].some(player=>
    player.currentSrc.includes(part)&&!player.paused&&player.readyState>=2),part);
  const advance=()=>page.evaluate(()=>{
    const current=[...window.musicPlayers].find(player=>!player.paused);
    current.currentTime=current.duration-.12;
  });
  await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/?qa`);
  await page.getByRole('button',{name:'商人',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.musicPlayers.size),0);
  await click('商人');
  await playing('bgm_base.ogg');
  await advance();
  await playing('bgm_no_one_answers.ogg');
  await advance();
  await playing('bgm_beyond_the_grey.ogg');
  await advance();
  await playing('bgm_base.ogg');

  await page.evaluate(()=>{[...window.musicPlayers][0].currentTime=12;});
  await page.locator('[data-action="merchant-open"][data-id="mara"]').click();
  await playing('bgm_business_as_usual.ogg');
  const parked=await page.evaluate(()=>{
    const [lobby,shop]=window.musicPlayers;
    return {time:lobby.currentTime,lobbyPaused:lobby.paused,shopLoop:shop.loop};
  });
  assert.ok(parked.lobbyPaused&&parked.shopLoop&&parked.time>=12);
  await click('商品出售');
  assert.equal(await page.evaluate(()=>window.musicPlayers.size),2);
  await click('‹ 商人总览');
  await playing('bgm_base.ogg');
  assert.ok(await page.evaluate(time=>{
    const [lobby,shop]=window.musicPlayers;
    return shop.paused&&Math.abs(lobby.currentTime-time)<2;
  },parked.time));

  await click('设置');
  await page.getByLabel('总音量').fill('0');
  await page.waitForFunction(()=>[...window.musicPlayers].every(player=>player.volume===0));
  await page.getByLabel('总音量').fill('0.55');
  await page.waitForFunction(()=>[...window.musicPlayers].every(player=>player.volume>0));
  await click('行动简报');
  await click('开始出击');
  await page.waitForFunction(()=>window.deadFrequencyState?.().player&&[...window.musicPlayers].every(player=>player.paused));
  await page.evaluate(()=>window.deadFrequencyClock(31*60));
  await click('返回藏身处');
  await playing('bgm_base.ogg');

  if (process.argv.includes('--offline')) {
    await page.goto(pathToFileURL(resolve('死寂频段.html')).href);
    await click('设置');
    await playing('data:audio/ogg');
  }
  console.log('Hideout music: playlist, shop loop, resumed position, master volume, raid silence and return passed.');
} finally {
  await browser.close();
  await vite.close();
}
