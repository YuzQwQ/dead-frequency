import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'medical-wheel-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    window.medicalWheelTestRaid=this;\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1280,height:820}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?qa');
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const profile=newProfile(),kit=profile.kit;
    kit.pockets.forEach(grid=>grid.splice(0));
    insert(kit.pockets[0],stack('med_bandage'));
    insert(kit.pockets[1],stack('med_splint'));
    insert(kit.pockets[2],stack('bandage'));
    insert(kit.pockets[3],stack('med_painkillers'));
    kit.quick={'5':kit.pockets[2][0].key};
    kit.gear.backpack=stack('packSmall');
    const bag=kit.gear.backpack.contents[0];
    insert(bag,stack('medkit'));
    const partial=stack('medkit');
    partial.integrity=24;
    insert(bag,partial);
    insert(bag,stack('med_combat_analgesic'));
    insert(kit.secure,stack('med_tourniquet'));
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.locator('[data-action="deploy"]').click();
  const lock=async()=>{
    await page.waitForFunction(()=>window.medicalWheelTestRaid &&
      (document.pointerLockElement||!document.querySelector('.pointer-prompt')?.hidden));
    const resume=page.locator('[data-action="restore-pointer"]');
    if (await resume.isVisible()) await resume.click({timeout:1500}).catch(()=>{});
    await page.waitForFunction(()=>document.pointerLockElement);
  };
  await lock();
  await page.evaluate(()=>{
    const raid=window.medicalWheelTestRaid;
    raid.enemies.update=()=>{};
    raid.player.hp=41;
  });

  const wheel=page.locator('[data-hud="medical-wheel"]'),shortcut=page.locator('[data-hud="quick-medicine"]');
  const treatment=page.locator('.hud [data-treatment-status]');
  const start=async name=>page.waitForFunction(id=>window.medicalWheelTestRaid.treatment?.id===id,name);
  const open=async()=>{
    await page.keyboard.down('5');
    await wheel.waitFor();
    assert.equal(await wheel.locator('[aria-selected="true"]').count(),0);
  };
  const choose=async id=>{
    const choices=wheel.locator('[data-medicine-id]');
    const ids=await choices.evaluateAll(nodes=>nodes.map(node=>node.dataset.medicineId));
    const angle=ids.indexOf(id)*Math.PI*2/ids.length;
    const pose=()=>page.evaluate(()=>[window.medicalWheelTestRaid.player.yaw,window.medicalWheelTestRaid.player.pitch]);
    const oldPose=await pose();
    await page.evaluate(([x,y])=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y,bubbles:true})),
      [Math.round(90*Math.sin(angle)),Math.round(-90*Math.cos(angle))]);
    const selected=wheel.locator(`[data-medicine-id="${id}"][aria-selected="true"]`);
    await selected.waitFor();
    assert.deepEqual(await pose(),oldPose);
  };

  assert.match(await shortcut.innerText(),/敷料/);
  await page.keyboard.press('5');
  await start('bandage');
  await page.evaluate(()=>{window.originalTreatment=window.medicalWheelTestRaid.treatment;});
  await page.keyboard.press('5');
  assert.equal(await page.evaluate(()=>window.originalTreatment===window.medicalWheelTestRaid.treatment),true);

  await open();
  const kit=wheel.locator('[data-medicine-id="medkit"]');
  assert.equal(await kit.count(),1);
  assert.match(await kit.innerText(),/×2 · 24\/60 HP/);
  assert.equal(await wheel.locator('[data-medicine-id="med_tourniquet"]').count(),0);
  await choose('medkit');
  if (process.env.MEDICAL_WHEEL_SCREENSHOT) {
    await mkdir('.tmp/medical-wheel',{recursive:true});
    await page.screenshot({path:'.tmp/medical-wheel/raid.png'});
  }
  await page.keyboard.up('5');
  await start('medkit');
  assert.equal(await page.evaluate(()=>window.medicalWheelTestRaid.treatment.entry.integrity),24);
  assert.match(await shortcut.innerText(),/医疗包/);
  await page.keyboard.press('x');
  await treatment.waitFor({state:'hidden'});

  await open();
  await page.keyboard.up('5');
  await wheel.waitFor({state:'hidden'});
  assert.equal(await treatment.isHidden(),true);
  await open();
  await choose('med_combat_analgesic');
  await page.keyboard.press('x');
  await wheel.waitFor({state:'hidden'});
  await page.keyboard.up('5');
  assert.equal(await treatment.isHidden(),true);
  assert.match(await shortcut.innerText(),/医疗包/);

  await open();
  await choose('med_painkillers');
  await page.keyboard.press('Tab');
  await page.locator('[data-inventory-screen="inventory"]').waitFor();
  await page.keyboard.up('5');
  await page.keyboard.press('Tab');
  await lock();
  assert.equal(await treatment.isHidden(),true);
  await page.keyboard.press('5');
  await start('medkit');
  assert.deepEqual(errors,[]);
  console.log('Medical wheel browser: legacy default, tap, hold, item groups, mouse selection, switching and cancellation passed.');
} finally {
  await browser.close();
  await server.close();
}
