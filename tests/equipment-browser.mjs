import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from 'vite';

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.browser'))
  process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0,watch:null}});
let browser;
try {
  await vite.listen();
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1260,height:880}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/?qa');
  await page.evaluate(async()=>{
    const {Enemies}=await import('/src/enemies.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const update=Enemies.prototype.update;
    Enemies.prototype.update=function(dt,time,player) {
      if (!window.corpseFixture) {
        const unit=this.units.find(enemy=>enemy.kind==='scav');
        unit.kit.gear.backpack=stack('packSmall',1,true);
        unit.kit.gear.helmet=stack('knitCap',1,true);
        unit.model.updateGear();
        window.corpseHasKnitCap=()=>Boolean(unit.model.head.getObjectByName('knitCap'));
        insert(unit.kit.bag,stack('tape',1,true));
        insert(player.kit.bag,stack('medkit'));
        unit.kit.gear.primary.rounds=7;
        unit.kit.gear.primary2=stack('mp5',1,true);
        unit.x=player.x-Math.sin(player.yaw)*1.75;
        unit.z=player.z-Math.cos(player.yaw)*1.75;
        player.pitch=-.60;
        player.hurt(30,'head');
        this.damage(unit,999,player);
        window.corpseFixture={weapon:unit.kit.gear.primary.key,pack:unit.kit.gear.backpack.key};
      }
      return update.call(this,dt,time,player);
    };
  });
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const menu=label=>page.locator('.ctx-row').filter({hasText:label}).click();
  await click('商人');
  await page.locator('[data-action="merchant-open"][data-id="mara"]').click();
  for (const [id,price] of [['helmetLight','9,500'],['headsetScout','7,500'],['rigStandard','13,000']]) {
    await page.locator(`[data-grid="merchant-stock"] [data-id="${id}"]`).click();
    await click('买入 · '+price+' CR');
  }
  await click('仓库与整备');
  const player=page.getByRole('region',{name:'回收员',exact:true});
  const slotSizes=panel=>panel.locator('.gear-slot').evaluateAll(cards=>Object.fromEntries(cards.map(card=>{
    const {width,height}=card.getBoundingClientRect();
    const target=card.querySelector('.gear-target').getBoundingClientRect();
    return [card.dataset.slot,[width,height,target.width,target.height]];
  })));
  const assertSlotShapes=dimensions=>{
    for (const [slot,[width,height,targetWidth,targetHeight]] of Object.entries(dimensions)) {
      if (slot==='primary'||slot==='primary2') assert.ok(targetWidth>targetHeight,slot);
      else {
        assert.ok(Math.abs(targetWidth-targetHeight)<.05,slot+' display is square');
        assert.ok(height>width,slot+' has a separate label above the square');
      }
    }
  };
  const assertSideSlots=async panel=>{
    const cards=await panel.locator('.protection-layout .gear-slot').evaluateAll(cards=>Object.fromEntries(cards.map(card=>{
      const {x,y,width,height}=card.getBoundingClientRect();
      return [card.dataset.slot,{x,y,width,height}];
    })));
    assert.equal(cards.charm.x,cards.armor.x);
    assert.ok(cards.charm.y>cards.armor.y+cards.armor.height);
    assert.equal(cards.secondary.x,cards.headset.x);
    assert.equal(cards.secondary.y,cards.charm.y);
    if (cards.melee) {
      assert.equal(cards.secondary.x,cards.melee.x);
      assert.ok(cards.secondary.y>cards.melee.y+cards.melee.height);
    }
    for (const card of Object.values(cards)) {
      assert.equal(card.width,cards.armor.width);
      assert.equal(card.height,cards.armor.height);
    }
  };
  const initialSlotSizes=await slotSizes(player);
  assertSlotShapes(initialSlotSizes);
  await assertSideSlots(player);
  const removeGear=async slot=>{
    const element=player.locator(`[data-slot="${slot}"]`);
    await element.locator('.cell').click({button:'right'});
    await menu('卸下');
    await element.locator('.slot-empty').waitFor();
  };
  const equipGear=async title=>page.locator(`[data-grid="stash"] .cell[title="${title}"]`).click({modifiers:['Alt']});
  const preview=page.locator('[data-character-preview] canvas');
  await preview.waitFor();
  const before=await preview.screenshot();
  const previewBox=await preview.boundingBox();
  await page.mouse.move(previewBox.x+previewBox.width/2,previewBox.y+previewBox.height/2);
  await page.mouse.down();
  await page.mouse.move(previewBox.x+previewBox.width/2+38,previewBox.y+previewBox.height/2,{steps:4});
  await page.mouse.up();
  assert.notDeepEqual(await preview.screenshot(),before);
  for (const [item,slot] of [['轻型防护盔','头盔'],['巡听耳机','耳机'],['标准弹挂','弹挂']]) {
    await equipGear(item);
    await page.locator(`[aria-label="${slot}"] .cell[title="${item}"]`).waitFor();
    assert.deepEqual(await slotSizes(player),initialSlotSizes);
  }
  for (const [slot,item,menuLabel] of [['armor','旧芳纶背心','穿戴护甲'],['secondary','Glock 17','装备到副武器'],['backpack','旧式背包','穿戴背包']]) {
    await removeGear(slot);
    const empty=await slotSizes(player);
    if (slot==='armor'||slot==='secondary') assert.deepEqual(empty,initialSlotSizes);
    else {
      assert.ok(empty[slot][1]<initialSlotSizes[slot][1]);
      assert.deepEqual({...empty,[slot]:initialSlotSizes[slot]},initialSlotSizes);
    }
    await page.locator(`[data-grid="stash"] .cell[title="${item}"]`).click({button:'right'});
    await menu(menuLabel);
    await player.locator(`[data-slot="${slot}"] .cell`).waitFor();
    assert.deepEqual(await slotSizes(player),initialSlotSizes);
  }
  await equipGear('Remington 870');
  await player.locator('[data-slot="primary"] .cell').waitFor();
  const withPrimary=await slotSizes(player);
  assert.ok(withPrimary.primary[1]>initialSlotSizes.primary[1]);
  assert.deepEqual({...withPrimary,primary:initialSlotSizes.primary},initialSlotSizes);
  const first=player.locator('[data-slot="primary"] .cell');
  const second=player.locator('[data-slot="primary2"] .gear-target');
  const key=await first.getAttribute('data-key');
  await first.scrollIntoViewIfNeeded();
  await second.scrollIntoViewIfNeeded();
  const fromMain=await first.boundingBox(),toSecond=await second.boundingBox();
  await page.mouse.move(fromMain.x+fromMain.width/2,fromMain.y+fromMain.height/2);
  await page.mouse.down();
  await page.mouse.move(toSecond.x+toSecond.width/2,toSecond.y+toSecond.height/2,{steps:4});
  await page.locator('.inventory-highlight.valid').waitFor();
  await page.mouse.up();
  await second.locator(`[data-key="${key}"]`).waitFor();
  assert.equal(await first.count(),0);
  await removeGear('primary2');
  await page.locator(`[data-grid="stash"] [data-key="${key}"]`).click({button:'right'});
  await page.locator('.ctx-row').getByText('装备到主武器 2',{exact:true}).click();
  await second.locator(`[data-key="${key}"]`).waitFor();
  await removeGear('primary2');
  assert.deepEqual(await slotSizes(player),initialSlotSizes);
  await page.setViewportSize({width:1040,height:700});
  const narrowSlotSizes=await slotSizes(player);
  assertSlotShapes(narrowSlotSizes);
  await assertSideSlots(player);
  await removeGear('backpack');
  const emptyNarrow=await slotSizes(player);
  assert.ok(emptyNarrow.backpack[1]<narrowSlotSizes.backpack[1]);
  assert.deepEqual({...emptyNarrow,backpack:narrowSlotSizes.backpack},narrowSlotSizes);
  await equipGear('旧式背包');
  await player.locator('[data-slot="backpack"] .cell').waitFor();
  assert.deepEqual(await slotSizes(player),narrowSlotSizes);
  await page.setViewportSize({width:1260,height:880});
  assert.deepEqual(await player.locator('[data-carried]').evaluateAll(nodes=>nodes.map(node=>node.dataset.carried)),['rig','pockets','backpack','secure']);
  const ammo=page.locator('[data-grid="stash"] .cell[title="9×19mm RIP"]');
  const ammoDetails=async cell=>{
    await cell.click({button:'right'});
    await menu('查看详情');
    const detail=page.locator('dialog[open]');
    await detail.getByRole('heading',{name:'9×19mm RIP',exact:true}).waitFor();
    const values=await detail.locator('dl > div').evaluateAll(rows=>Object.fromEntries(rows.map(row=>[
      row.querySelector('dt').textContent,row.querySelector('dd').textContent,
    ])));
    await detail.getByRole('button',{name:'关闭详情'}).click();
    return values;
  };
  const fullStack=await ammoDetails(ammo);
  assert.deepEqual([fullStack.数量,fullStack.单发价值,fullStack.总价值,fullStack.总重量],['24 / 30','60 CR','1,440 CR','0.288 kg']);
  await ammo.click({button:'right'});
  await menu('拆分堆叠');
  await page.getByRole('spinbutton',{name:'拆出数量'}).fill('4');
  await page.getByRole('button',{name:'拆分',exact:true}).click();
  assert.equal(await ammo.count(),2);
  const splitStack=await ammoDetails(ammo.last());
  assert.deepEqual([splitStack.数量,splitStack.单发价值,splitStack.总价值,splitStack.总重量],['4 / 30','60 CR','240 CR','0.048 kg']);
  await ammo.last().click({modifiers:['Control']});
  assert.equal(await ammo.count(),1);
  const search=page.getByRole('searchbox',{name:'搜索仓库'});
  await search.fill('Glock');
  await search.selectText();
  assert.equal(await search.evaluate(input=>input.selectionEnd-input.selectionStart),5);
  await search.clear();
  const sidearm=player.locator('.cell[title="Glock 17"]');
  await sidearm.click({button:'right'});
  await menu('查看详情');
  const gunWindow=page.locator('.gun-window');
  await gunWindow.locator('canvas').waitFor();
  await page.keyboard.press('Escape');
  await gunWindow.waitFor({state:'hidden'});
  await player.locator('[data-carried="pockets"] .cell[title="压缩敷料"]').first().click({button:'right'});
  await menu('绑定 4');
  await equipGear('Remington 870');
  await player.locator('[data-slot="primary"] .cell[title="Remington 870"]').waitFor();
  await click('行动简报');
  await page.getByRole('button',{name:'开始出击',exact:true}).click();
  await page.waitForFunction(()=>window.deadFrequencyState().hud?.prompt.includes('尸体'));
  assert.equal(await page.evaluate(()=>window.deadFrequencyState().player.hp),79);
  await page.keyboard.press('Tab',{delay:100});
  await preview.waitFor();
  const fieldLayout=await slotSizes(player);
  const medkit=player.locator('[data-carried="backpack"] .cell[title="制式野战医疗包"]');
  await medkit.click({modifiers:['Control']});
  const movedMedkit=player.locator('[data-carried="pockets"] .cell[title="制式野战医疗包"],[data-carried="rig"] .cell[title="制式野战医疗包"]');
  await movedMedkit.waitFor();
  assert.equal(await page.evaluate(()=>window.deadFrequencyState().player.hp),79);
  await movedMedkit.click({modifiers:['Control']});
  // A quick move can choose another free carried grid first. Use the medicine wherever it landed.
  const fieldMedkit=player.locator('.cell[title="制式野战医疗包"]');
  await fieldMedkit.dblclick();
  await page.locator('[data-equipment-medical] [data-treatment-label]').filter({hasText:'准备中'}).waitFor();
  await page.waitForFunction(()=>window.deadFrequencyState().player.hp===89);
  await page.locator('[data-equipment-medical] [data-action="cancel-treatment"]').dispatchEvent('click');
  assert.equal(await page.evaluate(()=>window.deadFrequencyState().player.hp),89);
  assert.equal(await fieldMedkit.locator('[data-medical-capacity]').innerText(),'50 / 60');
  await fieldMedkit.dblclick();
  await page.waitForFunction(()=>window.deadFrequencyState().player.hp===100);
  assert.equal(await fieldMedkit.locator('[data-medical-capacity]').innerText(),'39 / 60');
  assert.equal(await page.evaluate(()=>window.getSelection().toString()),'');
  await click('状态');
  await page.getByRole('heading',{name:'行动状态'}).waitFor();
  const time=await page.locator('[data-equipment-clock]').textContent();
  await page.waitForFunction(previous=>document.querySelector('[data-equipment-clock]')?.textContent!==previous,time);
  await click('地图');
  await page.locator('.equipment-reading canvas[data-map]').waitFor();
  await page.keyboard.press('Tab',{delay:100});
  await page.waitForFunction(()=>window.deadFrequencyState().locked);
  const corpse=page.getByRole('region',{name:'拾荒者尸体',exact:true});
  const fixture=await page.evaluate(()=>window.corpseFixture);
  const weapon=corpse.locator(`.cell[data-key="${fixture.weapon}"]`);
  await page.keyboard.press('e',{delay:100});
  await corpse.waitFor();
  assert.deepEqual(await slotSizes(player),fieldLayout);
  await player.locator('[data-character-preview] canvas').waitFor();
  const corpseSlotSizes=await slotSizes(corpse);
  assertSlotShapes(corpseSlotSizes);
  await assertSideSlots(corpse);
  await corpse.locator('[data-slot="primary2"] .cell[title="MP5"]').waitFor();
  assert.equal(await weapon.getAttribute('data-key'),fixture.weapon);
  await weapon.click();
  assert.match(await page.locator('.item-tip').textContent(),/余弹 7/);
  const backpack=corpse.locator('.cell[title="小型背包"]');
  await corpse.locator('.cell[title="监听磁带"]').waitFor();
  const target=player.locator('[aria-label="背包"]');
  /* 面板新增「安全箱」区块后整体变高，拖拽前先把两端滚进可视区 */
  await backpack.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  const from=await backpack.boundingBox(), to=await target.boundingBox();
  await page.mouse.move(from.x+20,from.y+20);
  await page.mouse.down();
  await page.mouse.move(to.x+20,to.y+20,{steps:4});
  await page.locator('.inventory-highlight.valid').waitFor();
  await page.mouse.up();
  await player.locator('.cell[title="监听磁带"]').waitFor();
  assert.equal(await player.locator('.cell[title="小型背包"]').getAttribute('data-key'),fixture.pack);
  await corpse.locator('.cell[title="旧式背包"]').waitFor();
  await player.locator('.cell[title="小型背包"]').hover();
  await page.keyboard.press('Delete');
  await page.getByRole('button',{name:'确认丢弃'}).waitFor();
  await page.keyboard.press('Escape');
  await player.locator('.cell[title="监听磁带"]').waitFor();
  await weapon.dblclick();
  await gunWindow.waitFor();
  assert.equal(await weapon.count(),1);
  await page.keyboard.press('Escape');
  await gunWindow.waitFor({state:'hidden'});
  await weapon.click({modifiers:['Control']});
  await player.locator(`[data-slot="primary2"] .cell[data-key="${fixture.weapon}"]`).waitFor();
  assert.deepEqual(await slotSizes(corpse),corpseSlotSizes);
  assert.equal(await weapon.count(),0);
  const hat=corpse.locator('.cell[title="旧翻边毛线帽"]');
  assert.equal(await page.evaluate(()=>window.corpseHasKnitCap()),true);
  await hat.click({modifiers:['Control']});
  const carriedHat=player.locator('[data-carried] .cell[title="旧翻边毛线帽"]');
  await carriedHat.waitFor();
  await player.locator('[data-slot="helmet"] .cell[title="轻型防护盔"]').waitFor();
  await removeGear('helmet');
  await carriedHat.click({modifiers:['Control']});
  await player.locator('[data-slot="helmet"] .cell[title="旧翻边毛线帽"]').waitFor();
  assert.equal(await hat.count(),0);
  await page.getByRole('button',{name:'返回现场',exact:true}).click();
  await page.waitForFunction(()=>window.deadFrequencyState().locked);
  await page.waitForFunction(()=>!window.corpseHasKnitCap());
  await page.waitForFunction(()=>window.deadFrequencyState().hud?.prompt.includes('查看 拾荒者尸体'));
  await page.keyboard.press('e',{delay:100});
  await corpse.waitFor();
  assert.equal(await weapon.count(),0);
  assert.equal(await corpse.locator('.cell[title="监听磁带"]').count(),0);
  assert.equal(await player.locator('.cell[title="监听磁带"]').count(),1);
  await player.locator('.cell[title="9×19mm RIP"]').first().hover();
  await page.keyboard.press('Delete');
  await page.waitForFunction(()=>window.deadFrequencyState().caches.some(cache=>cache.kind==='drop'&&cache.entries.some(item=>item.id==='ammo_919_rip')));
  assert.deepEqual(errors,[]);
  console.log('Equipment browser: fixed slot sizes, preview rotation, Alt equip, Ctrl transfer, stack split, details, live status clock, Delete, corpse swap and persistent looting passed.');
} finally {
  await browser?.close();
  await vite.close();
}
