import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa`);
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const profile=newProfile();
    profile.credits=3_000_000;
    profile.stash.length=0;
    profile.kit.gear={backpack:stack('packLegacy')};
    insert(profile.kit.bag,stack('copper'));
    for (const pocket of profile.kit.pockets) pocket.length=0;
    const gun=stack('k9');
    gun.rounds=0;gun.loadedAmmo=[];
    for (const entry of [gun,stack('relay'),stack('board'),stack('ammo_919_rip',30),stack('packPatrol'),stack('rigTactical')])
      insert(profile.stash,entry);
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  const button=name=>page.getByRole('button',{name,exact:true});
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dead-frequency.profile')));
  const buy=async (vendor,id,price)=>{
    await page.getByRole('button',{name:new RegExp(vendor)}).click();
    const tile=page.locator(`.merchant-shelves [data-id="${id}"]`);
    await tile.click();
    assert.ok(await tile.locator('img').evaluate(async img=>{
      await img.decode();
      return img.naturalWidth>0;
    }));
    await button(`买入 · ${price} CR`).click();
    await page.locator('[data-action="merchant-back"]').click();
  };
  await button('商人').click();
  await buy('维克托','junkCase','1,600,000');
  await buy('埃德加','ammoCase','600,000');
  assert.equal((await saved()).credits,800_000);
  await button('仓库与整备').click();

  const main=page.locator('[data-stash-grid]');
  const item=name=>main.locator(`.cell[title="${name}"]`);
  const casePane=name=>page.getByRole('region',{name:`${name}内部库存`});
  const windows=page.locator('[data-stash-window]');
  const quick=locator=>locator.click({modifiers:['Control']});
  const moveWindow=async (pane,x,y)=>{
    const box=await pane.boundingBox();
    await page.mouse.move(box.x+15,box.y+16);
    await page.mouse.down();
    await page.mouse.move(x+15,y+16,{steps:8});
    await page.mouse.up();
    const after=await pane.boundingBox();
    assert.ok(Math.abs(after.x-x)<1 && Math.abs(after.y-y)<1);
  };
  const drag=async (source,target)=>{
    await source.scrollIntoViewIfNeeded();
    const start=await source.boundingBox(),end=await target.boundingBox();
    const columns=await target.evaluate(element=>Number(element.style.getPropertyValue('--columns')));
    const unit=end.width/columns;
    await page.mouse.move(start.x+7,start.y+7);
    await page.mouse.down();
    await page.mouse.move(end.x+unit*.4,end.y+unit*.4,{steps:12});
    await page.mouse.up();
  };
  const bag=page.locator('[data-carried="backpack"] .storage-part .inventory-grid');
  await drag(item('弹药盒'),bag);
  await page.getByText('此类物品不可携带',{exact:true}).waitFor();

  const relay=await item('氧化继电器').boundingBox(),caseCard=await item('杂物箱').boundingBox();
  await page.mouse.move(relay.x+7,relay.y+7);
  await page.mouse.down();
  await page.mouse.move(caseCard.x+caseCard.width/2,caseCard.y+caseCard.height/2,{steps:12});
  await item('杂物箱').locator('.inventory-highlight.valid').waitFor();
  assert.equal((await saved()).stash.find(entry=>entry.id==='junkCase').contents[0].length,0);
  await page.mouse.up();
  const placedRelay=(await saved()).stash.find(entry=>entry.id==='junkCase').contents[0][0];
  assert.deepEqual([placedRelay.id,placedRelay.x,placedRelay.y],['relay',0,0]);
  assert.equal(await windows.count(),0);
  await item('杂物箱').dblclick();
  const junk=casePane('杂物箱');
  await junk.waitFor();
  await moveWindow(junk,16,100);
  const junkGrid=junk.locator('.inventory-grid');
  await junk.locator('.cell[title="氧化继电器"]').waitFor();
  const dragBoard=async (region,x,y,expected)=>{
    const source=region.locator('.cell[title="电路板"]').locator('..');
    await source.scrollIntoViewIfNeeded();
    const start=await source.boundingBox(),end=await junkGrid.boundingBox();
    const cell=end.width/8;
    await page.mouse.move(start.x+start.width/3*.65,start.y+start.height*.65);
    await page.mouse.down();
    const pointerX=end.x+(x+.65)*cell,pointerY=end.y+(y+.65)*cell;
    await page.mouse.move(pointerX,pointerY,{steps:12});
    const frame=page.locator(expected?'.inventory-highlight.valid':'.inventory-highlight:not(.valid)');
    await frame.waitFor();
    const image=page.locator('.inventory-ghost');
    const ghost=await image.boundingBox();
    const card=await image.locator('.cell').evaluate(el=>{
      const {backgroundColor,borderTopStyle,borderTopColor}=getComputedStyle(el);
      return {backgroundColor,borderTopStyle,borderTopColor};
    });
    assert.notEqual(card.backgroundColor,'rgba(0, 0, 0, 0)');
    assert.equal(card.borderTopStyle,'solid');
    assert.notEqual(card.borderTopColor,'rgba(0, 0, 0, 0)');
    assert.ok(Math.abs(ghost.width-start.width)<.5);
    assert.ok(Math.abs(ghost.x-(pointerX-start.width/3*.65))<1.5);
    assert.ok(Math.abs(ghost.y-(pointerY-start.height*.65))<1.5);
    if (expected) {
      const outline=await frame.boundingBox();
      const inset=await source.evaluate(el=>parseFloat(getComputedStyle(el).paddingLeft));
      assert.ok(Math.abs(outline.x-(end.x+expected[0]*cell+inset))<.5);
      assert.ok(Math.abs(outline.y-(end.y+expected[1]*cell+inset))<.5);
      assert.equal(await frame.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
      await page.mouse.move(pointerX+3,pointerY+2);
      const moved=await image.boundingBox();
      assert.ok(Math.abs(moved.x-ghost.x-3)<.5 && Math.abs(moved.y-ghost.y-2)<.5);
      assert.deepEqual(await frame.boundingBox(),outline);
    }
    await page.mouse.up();
    const placed=(await saved()).stash.find(entry=>entry.id==='junkCase').contents[0].find(entry=>entry.id==='board');
    assert.deepEqual([placed.x,placed.y],expected??[1,0]);
  };
  // Grab off-center. A slightly overhanging left edge should align to the first column.
  await dragBoard(main,-.33,1.67,[0,2]);
  // The relay blocks origin (0,0). A small nudge towards the adjacent position should snap to (1,0).
  await dragBoard(junk,.46,0,[1,0]);
  // A deliberate drop directly on the occupied position must keep the board in place.
  await dragBoard(junk,.04,0,undefined);
  const copper=junk.locator('.cell[title="密封铜线卷"]');
  // Move the open case aside to reach the equipped backpack.
  await moveWindow(junk,590,100);
  await quick(bag.locator('.cell[title="密封铜线卷"]'));
  await copper.waitFor();
  const storedCopper=(await saved()).stash.find(entry=>entry.id==='junkCase').contents[0].find(entry=>entry.id==='copper');
  assert.deepEqual([storedCopper.x,storedCopper.y],[4,0]);
  await quick(copper);
  await moveWindow(junk,16,100);
  await item('密封铜线卷').waitFor();
  await drag(item('9×19mm RIP'),junkGrid);
  await page.getByText('杂物箱只可存放收藏品和工业材料',{exact:true}).waitFor();

  await item('弹药盒').dblclick();
  const ammo=casePane('弹药盒');
  await ammo.waitFor();
  await moveWindow(ammo,330,235);
  assert.equal(await windows.count(),2);
  const topAtOverlap=()=>page.evaluate(()=>document.elementFromPoint(380,270)?.closest('[data-stash-window]')?.getAttribute('aria-label'));
  assert.equal(await topAtOverlap(),'弹药盒内部库存');
  await junk.locator('.stash-window-scroller').click({position:{x:80,y:75}});
  assert.equal(await topAtOverlap(),'杂物箱内部库存');
  assert.equal(await junk.evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(131, 226, 230)');
  assert.notEqual(await ammo.evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(131, 226, 230)');
  const beforeWrongCase=await saved();
  await quick(item('9×19mm RIP'));
  await page.getByText('杂物箱空间不足或无法收纳此物品',{exact:true}).waitFor();
  assert.deepEqual(await saved(),beforeWrongCase);
  await ammo.locator('header>span').click();
  assert.equal(await topAtOverlap(),'弹药盒内部库存');
  const boxedAmmo=ammo.locator('.cell[title="9×19mm RIP"]');
  await quick(item('9×19mm RIP'));
  await boxedAmmo.waitFor();
  await quick(boxedAmmo);
  await item('9×19mm RIP').waitFor();
  await quick(item('9×19mm RIP'));
  await boxedAmmo.waitFor();
  assert.equal(await topAtOverlap(),'弹药盒内部库存');
  assert.equal((await junk.boundingBox()).x,16);
  assert.equal((await ammo.boundingBox()).y,235);

  await item('轻型巡逻背包').dblclick();
  const patrol=casePane('轻型巡逻背包');
  assert.equal(await patrol.locator('.storage-part').count(),6);
  await moveWindow(patrol,790,470);
  const patrolPocket=patrol.locator('.inventory-grid').first();
  await drag(junk.locator('.cell[title="氧化继电器"]'),patrolPocket);
  await patrol.locator('.cell[title="氧化继电器"]').waitFor();
  await drag(patrol.locator('.cell[title="氧化继电器"]'),junkGrid);
  await junk.locator('.cell[title="氧化继电器"]').waitFor();

  await item('多用途战术胸挂').dblclick();
  const rig=casePane('多用途战术胸挂');
  assert.equal(await rig.locator('.storage-part').count(),10);
  assert.equal((await saved()).kit.gear.rig,undefined);
  await rig.getByRole('button',{name:'关闭多用途战术胸挂浮窗'}).click();
  assert.equal(await windows.count(),3);
  await item('弹药盒').dblclick();
  assert.equal(await windows.count(),3);
  assert.equal(await ammo.evaluate(el=>el.classList.contains('is-foremost')),true);
  assert.equal((await ammo.boundingBox()).y,235);
  await mkdir('test-output',{recursive:true});
  await page.mouse.move(20,125);
  await page.screenshot({path:'test-output/warehouse-cases.png'});

  await page.setViewportSize({width:920,height:680});
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-stash-window]')].every(el=>{
    const box=el.getBoundingClientRect();
    return box.left>=0&&box.top>=0&&box.right<=innerWidth&&box.bottom<=innerHeight;
  }));
  await page.setViewportSize({width:1440,height:900});
  for (const name of ['轻型巡逻背包','弹药盒','杂物箱'])
    await casePane(name).getByRole('button',{name:`关闭${name}浮窗`}).click();

  await item('Glock 17').click({button:'right'});
  await page.getByText('装弹',{exact:true}).click();
  await page.getByRole('button',{name:'9×19mm RIP · 库存 30 发'}).click();
  assert.equal((await saved()).stash.find(entry=>entry.id==='k9').rounds,12);
  assert.equal((await saved()).stash.find(entry=>entry.id==='ammoCase').contents[0][0].qty,18);
  await page.reload();
  await button('仓库与整备').click();
  await item('杂物箱').dblclick();
  await junk.locator('.cell[title="氧化继电器"]').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Warehouse cases: purchases, storage filters, carry rejection, draggable windows, stacking, cross-window moves, and save/reload passed.');
} finally {
  await browser?.close();
  await server.close();
}
